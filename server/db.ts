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
let _emailAuthSchemaSupported = true;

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
  const result = await selectUser(db, eq(users.openId, openId));

  return result.length > 0 ? result[0] : undefined;
}

export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  await ensureEmailAuthSchema(db);
  const result = await selectUser(db, eq(users.email, email));
  return result[0];
}

async function ensureEmailAuthSchema(db: ReturnType<typeof createDb>) {
  if (_emailAuthSchemaReady || !_emailAuthSchemaSupported) return;
  const addColumn = async (statement: ReturnType<typeof sql>) => {
    try {
      await db.execute(statement);
    } catch (error) {
      const root = (error as { cause?: { code?: unknown } } | null)?.cause ?? error;
      if ((root as { code?: unknown } | null)?.code === "ER_DUP_FIELDNAME") return;
      throw error;
    }
  };
  try {
    await addColumn(sql`ALTER TABLE users ADD COLUMN passwordHash varchar(255)`);
    await addColumn(sql`ALTER TABLE users ADD COLUMN passwordExpiresAt timestamp`);
    await addColumn(sql`ALTER TABLE users ADD COLUMN mustChangePassword boolean NOT NULL DEFAULT false`);
    _emailAuthSchemaReady = true;
  } catch (error) {
    // Some managed production databases deny runtime DDL. Fall back to the
    // existing loginMethod column rather than blocking authentication.
    _emailAuthSchemaSupported = false;
    console.warn("[Database] Password columns unavailable; using legacy auth metadata.");
  }
}

export async function setTemporaryPassword(userId: number, passwordHash: string, expiresAt: Date) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await ensureEmailAuthSchema(db);
  if (_emailAuthSchemaSupported) {
    await db.update(users).set({ passwordHash, passwordExpiresAt: expiresAt, mustChangePassword: true }).where(eq(users.id, userId));
    return;
  }
  const rows = await db.select({ loginMethod: users.loginMethod }).from(users).where(eq(users.id, userId)).limit(1);
  const referral = rows[0]?.loginMethod?.match(/(?:^|\|)ref:([^|]*)/)?.[1];
  const metadata = `tp:${passwordHash}:${expiresAt.getTime()}:1${referral ? `|ref:${referral}` : ""}`;
  await db.update(users).set({ loginMethod: metadata.slice(0, 128) }).where(eq(users.id, userId));
}

async function selectUser(db: ReturnType<typeof createDb>, condition: ReturnType<typeof eq>) {
  if (_emailAuthSchemaSupported) {
    return db.select().from(users).where(condition).limit(1);
  }
  const rows = await db.select({
    id: users.id,
    openId: users.openId,
    name: users.name,
    email: users.email,
    loginMethod: users.loginMethod,
    role: users.role,
    createdAt: users.createdAt,
    updatedAt: users.updatedAt,
    lastSignedIn: users.lastSignedIn,
  }).from(users).where(condition).limit(1);
  return rows.map((user) => {
    const match = user.loginMethod?.match(/(?:^|\|)tp:([^:|]+):([0-9]+):([01])/);
    return {
      ...user,
      passwordHash: match?.[1] ?? null,
      passwordExpiresAt: match ? new Date(Number(match[2])) : null,
      mustChangePassword: match?.[3] === "1",
    };
  });
}

export async function createEmailUser(email: string, name: string, role: "user" | "admin", referredByCode?: string) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const openId = `email:${email}`;
  const loginMethod = referredByCode ? `temporary-password|ref:${referredByCode.slice(0, 24)}` : "temporary-password";
  await db.insert(users).values({ openId, email, name, role, loginMethod });
  return getUserByOpenId(openId);
}

// TODO: add feature queries here as your schema grows.
