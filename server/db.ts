import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { InsertUser, users } from "../drizzle/schema";
import { ENV } from './_core/env';

// The managed database closes a connection after about 340 seconds without
// traffic, and TCP keep-alive does not prevent it. Keep this pool when changing
// the file: it closes idle connections first, so a request after a quiet period
// does not pick up a connection the server already dropped.
const IDLE_TIMEOUT_MS = 240_000;
const CONNECTION_LOST_CODES = new Set(["PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EPIPE"]);

function isConnectionLost(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && CONNECTION_LOST_CODES.has(code);
}

function isReadStatement(query: unknown): boolean {
  const sql = typeof query === "string" ? query : (query as { sql?: unknown } | null)?.sql;
  return typeof sql === "string" && /^\s*(select|show)\b/i.test(sql);
}

function createDb(uri: string) {
  const pool = mysql.createPool({
    uri,
    connectionLimit: 10,
    // mysql2 closes idle connections only when maxIdle is below connectionLimit.
    maxIdle: 5,
    idleTimeout: IDLE_TIMEOUT_MS,
  });

  // Retry a read once on another connection when its connection was lost.
  // Writes are not retried: a lost connection cannot tell whether they applied.
  for (const method of ["query", "execute"] as const) {
    const run = pool[method].bind(pool) as (...args: unknown[]) => Promise<unknown>;
    const runWithRetry = async (...args: unknown[]) => {
      try {
        return await run(...args);
      } catch (error) {
        if (!isReadStatement(args[0]) || !isConnectionLost(error)) throw error;
        return run(...args);
      }
    };
    Object.assign(pool, { [method]: runWithRetry });
  }

  return drizzle(pool);
}

let _db: ReturnType<typeof createDb> | null = null;
let _emailAuthSchemaReady = false;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = createDb(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    throw new Error("Database is not available");
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  await ensureEmailAuthSchema(db);
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  await ensureEmailAuthSchema(db);
  const result = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return result[0];
}

async function ensureEmailAuthSchema(db: ReturnType<typeof createDb>) {
  if (_emailAuthSchemaReady) return;
  const [columnRows] = await db.execute(sql`SELECT COLUMN_NAME AS Field FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'`);
  const existingColumns = new Set(
    (columnRows as unknown as Array<{ Field?: string }>).map(column => column.Field).filter(Boolean)
  );
  const addColumn = async (statement: ReturnType<typeof sql>) => {
    await db.execute(statement);
  };
  if (!existingColumns.has("passwordHash")) await addColumn(sql`ALTER TABLE users ADD COLUMN passwordHash varchar(255)`);
  if (!existingColumns.has("passwordExpiresAt")) await addColumn(sql`ALTER TABLE users ADD COLUMN passwordExpiresAt timestamp`);
  if (!existingColumns.has("mustChangePassword")) await addColumn(sql`ALTER TABLE users ADD COLUMN mustChangePassword boolean NOT NULL DEFAULT false`);
  if (!existingColumns.has("referralCode")) await addColumn(sql`ALTER TABLE users ADD COLUMN referralCode varchar(32)`);
  if (!existingColumns.has("referredByCode")) await addColumn(sql`ALTER TABLE users ADD COLUMN referredByCode varchar(32)`);
  _emailAuthSchemaReady = true;
}

export async function setTemporaryPassword(userId: number, passwordHash: string, expiresAt: Date) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.update(users).set({ passwordHash, passwordExpiresAt: expiresAt, mustChangePassword: true, loginMethod: "temporary-password" }).where(eq(users.id, userId));
}

export async function createEmailUser(email: string, name: string, role: "user" | "admin", referredByCode?: string) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const openId = `email:${email}`;
  const referralCode = `BR-${randomReferralPart()}`;
  await db.insert(users).values({ openId, email, name, role, referralCode, referredByCode: referredByCode || null, loginMethod: "temporary-password" });
  return getUserByOpenId(openId);
}

function randomReferralPart() {
  return Math.random().toString(36).slice(2, 10).toUpperCase();
}

// TODO: add feature queries here as your schema grows.
