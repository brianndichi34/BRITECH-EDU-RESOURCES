import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { InsertUser, users } from "../drizzle/schema";
import { ENV } from "./_core/env";

const IDLE_TIMEOUT_MS = 240_000;
let pool: Pool | null = null;
let database: ReturnType<typeof drizzle> | null = null;
let schemaReady: Promise<void> | null = null;

function getPool() {
  if (!pool && process.env.DATABASE_URL) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 10,
      idleTimeoutMillis: IDLE_TIMEOUT_MS,
      connectionTimeoutMillis: 10_000,
      keepAlive: true,
    });
    pool.on("error", (error) => console.error("[Database] Idle PostgreSQL connection error:", error.message));
  }
  return pool;
}

export async function getDb() {
  if (!database) {
    const activePool = getPool();
    if (!activePool) return null;
    database = drizzle(activePool);
  }
  return database;
}

async function ensureEmailAuthSchema() {
  if (schemaReady) return schemaReady;
  schemaReady = (async () => {
    const activePool = getPool();
    if (!activePool) throw new Error("DATABASE_URL is not configured.");
    await activePool.query(`
      CREATE TABLE IF NOT EXISTS "users" (
        "id" SERIAL PRIMARY KEY,
        "openId" VARCHAR(64) NOT NULL UNIQUE,
        "name" TEXT,
        "email" VARCHAR(320),
        "loginMethod" VARCHAR(128),
        "passwordHash" VARCHAR(255),
        "passwordExpiresAt" TIMESTAMP,
        "mustChangePassword" BOOLEAN NOT NULL DEFAULT FALSE,
        "role" VARCHAR(20) NOT NULL DEFAULT 'user',
        "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "lastSignedIn" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await activePool.query(`
      ALTER TABLE "users"
        ADD COLUMN IF NOT EXISTS "openId" VARCHAR(64),
        ADD COLUMN IF NOT EXISTS "name" TEXT,
        ADD COLUMN IF NOT EXISTS "email" VARCHAR(320),
        ADD COLUMN IF NOT EXISTS "loginMethod" VARCHAR(128),
        ADD COLUMN IF NOT EXISTS "passwordHash" VARCHAR(255),
        ADD COLUMN IF NOT EXISTS "passwordExpiresAt" TIMESTAMP,
        ADD COLUMN IF NOT EXISTS "mustChangePassword" BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS "role" VARCHAR(20) NOT NULL DEFAULT 'user',
        ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        ADD COLUMN IF NOT EXISTS "lastSignedIn" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    `);
    await activePool.query(`CREATE UNIQUE INDEX IF NOT EXISTS "users_openId_unique" ON "users" ("openId")`);
    await activePool.query(`CREATE INDEX IF NOT EXISTS "users_email_idx" ON "users" ("email")`);
  })().catch((error) => {
    schemaReady = null;
    console.error("[Database] PostgreSQL schema initialization failed:", error);
    throw new Error("PostgreSQL database initialization failed. Check DATABASE_URL and Neon database permissions.");
  });
  return schemaReady;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  await ensureEmailAuthSchema();
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  for (const field of ["name", "email", "loginMethod"] as const) {
    if (user[field] !== undefined) {
      values[field] = user[field] ?? null;
      updateSet[field] = user[field] ?? null;
    }
  }
  if (user.lastSignedIn !== undefined) { values.lastSignedIn = user.lastSignedIn; updateSet.lastSignedIn = user.lastSignedIn; }
  if (user.role !== undefined) { values.role = user.role; updateSet.role = user.role; }
  else if (user.openId === ENV.ownerOpenId) { values.role = "admin"; updateSet.role = "admin"; }
  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (!Object.keys(updateSet).length) updateSet.lastSignedIn = new Date();
  await db.insert(users).values(values).onConflictDoUpdate({ target: users.openId, set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  await ensureEmailAuthSchema();
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return rows[0];
}

export async function getUserByEmail(email: string) {
  await ensureEmailAuthSchema();
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return rows[0];
}

export async function setTemporaryPassword(userId: number, passwordHash: string, expiresAt: Date) {
  await ensureEmailAuthSchema();
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.update(users).set({ passwordHash, passwordExpiresAt: expiresAt, mustChangePassword: true }).where(eq(users.id, userId));
}

export async function createEmailUser(email: string, name: string, role: "user" | "admin", referredByCode?: string) {
  await ensureEmailAuthSchema();
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const openId = `email:${email}`;
  const loginMethod = referredByCode ? `temporary-password|ref:${referredByCode.slice(0, 24)}` : "temporary-password";
  await db.insert(users).values({ openId, email, name, role, loginMethod });
  return getUserByOpenId(openId);
}


/** Promote an account only after the caller has verified the server-side admin email allowlist. */
export async function promoteUserToAdmin(userId: number): Promise<void> {
  await ensureEmailAuthSchema();
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.update(users).set({ role: "admin", updatedAt: new Date() }).where(eq(users.id, userId));
}


let siteSettingsSchemaReady: Promise<void> | null = null;
async function ensureSiteSettingsSchema() {
  if (siteSettingsSchemaReady) return siteSettingsSchemaReady;
  siteSettingsSchemaReady = (async () => {
    const activePool = getPool();
    if (!activePool) throw new Error("DATABASE_URL is not configured.");
    await activePool.query(`CREATE TABLE IF NOT EXISTS "site_settings" ("key" TEXT PRIMARY KEY, "value" JSONB NOT NULL, "updated_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
  })().catch(error => { siteSettingsSchemaReady = null; throw error; });
  return siteSettingsSchemaReady;
}
export async function getSiteAppearance() {
  await ensureSiteSettingsSchema();
  const activePool = getPool();
  if (!activePool) return null;
  const result = await activePool.query(`SELECT "value" FROM "site_settings" WHERE "key" = $1 LIMIT 1`, ["auth_appearance"]);
  return result.rows[0]?.value ?? null;
}
export async function saveSiteAppearance(value: Record<string, string>) {
  await ensureSiteSettingsSchema();
  const activePool = getPool();
  if (!activePool) throw new Error("Database is not available.");
  await activePool.query(
    `INSERT INTO "site_settings" ("key", "value", "updated_at") VALUES ($1, $2::jsonb, CURRENT_TIMESTAMP) ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value", "updated_at" = CURRENT_TIMESTAMP`,
    ["auth_appearance", JSON.stringify(value)]
  );
  return { success: true };
}
