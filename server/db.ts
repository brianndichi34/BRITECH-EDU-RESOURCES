import { desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { InsertUser, users, documentDrafts, purchases, pricing } from "../drizzle/schema";
import { ENV } from "./_core/env";
import { normalizeDashboardCardSettings, type DashboardCardSettings } from "../shared/dashboardCards";
import { isAllowlistedAdminEmail, roleAfterVerifiedSignIn } from "./_core/adminAllowlist";
import { normalizeUserSettings, mergeUserSettings, DEFAULT_USER_SETTINGS, type UserSettings } from "../shared/userSettings";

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

let documentPaymentSchemaReady: Promise<void> | null = null;

/**
 * Payment tables are not part of the original users-only migration.
 * Create/upgrade them lazily before any pricing, purchase, callback or download query.
 */
async function ensureDocumentPaymentSchema() {
  if (!documentPaymentSchemaReady) {
    documentPaymentSchemaReady = (async () => {
      const activePool = getPool();
      if (!activePool) throw new Error("DATABASE_URL is not configured.");

      await activePool.query(`
        CREATE TABLE IF NOT EXISTS "document_drafts" (
          "id" SERIAL PRIMARY KEY,
          "userId" INTEGER,
          "documentType" VARCHAR(100) NOT NULL,
          "level" VARCHAR(40) NOT NULL,
          "grade" VARCHAR(20) NOT NULL,
          "pathway" VARCHAR(50),
          "subject" VARCHAR(100) NOT NULL,
          "title" VARCHAR(255) NOT NULL,
          "content" JSONB NOT NULL,
          "status" VARCHAR(20) NOT NULL DEFAULT 'draft',
          "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await activePool.query(`
        CREATE TABLE IF NOT EXISTS "pricing" (
          "id" SERIAL PRIMARY KEY,
          "documentType" VARCHAR(100) NOT NULL UNIQUE,
          "amountKes" NUMERIC(10, 2) NOT NULL DEFAULT 2,
          "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
          "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await activePool.query(`
        CREATE TABLE IF NOT EXISTS "purchases" (
          "id" SERIAL PRIMARY KEY,
          "userId" INTEGER,
          "draftId" INTEGER NOT NULL,
          "phoneNumber" VARCHAR(20) NOT NULL,
          "amountKes" NUMERIC(10, 2) NOT NULL,
          "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
          "merchantReference" VARCHAR(100),
          "checkoutRequestId" VARCHAR(120),
          "mpesaReceipt" VARCHAR(80),
          "receiptEmailSentAt" TIMESTAMP,
          "documentEmailSentAt" TIMESTAMP,
          "emailDeliveryError" TEXT,
          "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "verifiedAt" TIMESTAMP
        )
      `);

      await activePool.query(`ALTER TABLE "purchases" ADD COLUMN IF NOT EXISTS "receiptEmailSentAt" TIMESTAMP`);
      await activePool.query(`ALTER TABLE "purchases" ADD COLUMN IF NOT EXISTS "documentEmailSentAt" TIMESTAMP`);
      await activePool.query(`ALTER TABLE "purchases" ADD COLUMN IF NOT EXISTS "emailDeliveryError" TEXT`);
      await activePool.query(`CREATE INDEX IF NOT EXISTS "purchases_checkout_request_idx" ON "purchases" ("checkoutRequestId")`);
      await activePool.query(`CREATE INDEX IF NOT EXISTS "purchases_created_at_idx" ON "purchases" ("createdAt" DESC)`);
      await activePool.query(`CREATE INDEX IF NOT EXISTS "document_drafts_user_idx" ON "document_drafts" ("userId")`);
      await activePool.query(`CREATE INDEX IF NOT EXISTS "pricing_document_type_idx" ON "pricing" ("documentType")`);
    })().catch(error => {
      documentPaymentSchemaReady = null;
      console.error("[Database] Payment schema initialization failed:", error);
      throw new Error("Payment database initialization failed. Check DATABASE_URL permissions and payment table schema.");
    });
  }
  await documentPaymentSchemaReady;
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
        "phone" VARCHAR(20),
        "passwordResetTokenHash" VARCHAR(128),
        "passwordResetExpiresAt" TIMESTAMP,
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
        ADD COLUMN IF NOT EXISTS "phone" VARCHAR(20),
        ADD COLUMN IF NOT EXISTS "passwordResetTokenHash" VARCHAR(128),
        ADD COLUMN IF NOT EXISTS "passwordResetExpiresAt" TIMESTAMP,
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
    await activePool.query(`CREATE UNIQUE INDEX IF NOT EXISTS "users_phone_unique" ON "users" ("phone") WHERE "phone" IS NOT NULL`);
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

export async function getUserByPhone(phone: string) {
  await ensureEmailAuthSchema();
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const rows = await db.select().from(users).where(eq(users.phone, phone)).limit(1);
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

export async function setPasswordResetToken(userId: number, tokenHash: string, expiresAt: Date) {
  await ensureEmailAuthSchema();
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.update(users).set({ passwordResetTokenHash: tokenHash, passwordResetExpiresAt: expiresAt, updatedAt: new Date() }).where(eq(users.id, userId));
}

export async function getUserByResetTokenHash(tokenHash: string) {
  await ensureEmailAuthSchema();
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const rows = await db.select().from(users).where(eq(users.passwordResetTokenHash, tokenHash)).limit(1);
  return rows[0];
}

export async function setAccountPassword(userId: number, passwordHash: string) {
  await ensureEmailAuthSchema();
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.update(users).set({
    passwordHash,
    passwordExpiresAt: null,
    mustChangePassword: false,
    passwordResetTokenHash: null,
    passwordResetExpiresAt: null,
    updatedAt: new Date(),
  }).where(eq(users.id, userId));
}

export async function createEmailUser(email: string, name: string, role: "user" | "admin", referredByCode?: string, phone?: string): Promise<NonNullable<Awaited<ReturnType<typeof getUserByOpenId>>>> {
  await ensureEmailAuthSchema();
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const openId = `email:${email}`;
  const loginMethod = referredByCode ? `temporary-password|ref:${referredByCode.slice(0, 24)}` : "temporary-password";
  await db.insert(users).values({ openId, email, name, role, loginMethod, phone: phone ?? null });
  const created = await getUserByOpenId(openId);
  if (!created) throw new Error("Unable to create the account.");
  await ensureWalletReferralSchema(); const p = getPool();
  if (p) {
    const code = "BR" + String(created.id).padStart(6, "0");
    await p.query(`UPDATE "users" SET "referralCode"=COALESCE("referralCode",$2::varchar),"referredByCode"=$3::varchar WHERE "id"=$1::integer`, [created.id, code, referredByCode || null]);
    if (referredByCode) {
      const referrer = await p.query(`SELECT "id" FROM "users" WHERE "referralCode"=$1::varchar AND "id"<>$2::integer LIMIT 1`, [referredByCode, created.id]);
      if (referrer.rows[0]) await p.query(`INSERT INTO "teacher_referrals" ("referrerUserId","referredUserId","referralCode","status","rewardKes") VALUES ($1::integer,$2::integer,$3::varchar,'pending',5) ON CONFLICT ("referredUserId") DO NOTHING`, [referrer.rows[0].id, created.id, referredByCode]);
    }
  }
  return created;
}


let walletReferralSchemaReady: Promise<void> | null = null;
async function ensureWalletReferralSchema() {
  if (walletReferralSchemaReady) return walletReferralSchemaReady;
  walletReferralSchemaReady = (async () => {
    await ensureEmailAuthSchema(); const p = getPool(); if (!p) throw new Error("Database is not available.");
    await p.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "referralCode" VARCHAR(32), ADD COLUMN IF NOT EXISTS "referredByCode" VARCHAR(32)`);
    await p.query(`CREATE UNIQUE INDEX IF NOT EXISTS "users_referral_code_unique" ON "users" ("referralCode") WHERE "referralCode" IS NOT NULL`);
    await p.query(`CREATE TABLE IF NOT EXISTS "teacher_wallets" ("userId" INTEGER PRIMARY KEY, "balanceKes" NUMERIC(10,2) NOT NULL DEFAULT 0, "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
    await p.query(`CREATE TABLE IF NOT EXISTS "teacher_wallet_transactions" ("id" SERIAL PRIMARY KEY, "userId" INTEGER NOT NULL, "amountKes" NUMERIC(10,2) NOT NULL, "type" VARCHAR(30) NOT NULL, "reference" VARCHAR(120) NOT NULL UNIQUE, "description" TEXT NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
    await p.query(`CREATE TABLE IF NOT EXISTS "teacher_referrals" ("id" SERIAL PRIMARY KEY, "referrerUserId" INTEGER NOT NULL, "referredUserId" INTEGER NOT NULL UNIQUE, "referralCode" VARCHAR(32) NOT NULL, "status" VARCHAR(20) NOT NULL DEFAULT 'pending', "rewardKes" NUMERIC(10,2) NOT NULL DEFAULT 5, "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, "creditedAt" TIMESTAMP)`);
    await p.query(`CREATE INDEX IF NOT EXISTS "teacher_wallet_transactions_user_idx" ON "teacher_wallet_transactions" ("userId","createdAt" DESC)`);
    await p.query(`CREATE INDEX IF NOT EXISTS "teacher_referrals_referrer_idx" ON "teacher_referrals" ("referrerUserId","createdAt" DESC)`);
  })().catch(error => { walletReferralSchemaReady = null; throw error; });
  return walletReferralSchemaReady;
}

export async function getTeacherWalletDashboard(userId: number) {
  await ensureWalletReferralSchema(); const p = getPool(); if (!p) throw new Error("Database is not available.");
  const own = await p.query(`UPDATE "users" SET "referralCode" = COALESCE("referralCode", 'BR' || LPAD("id"::text, 6, '0')) WHERE "id" = $1::integer RETURNING "referralCode"`, [userId]);
  const code = own.rows[0]?.referralCode ?? null;
  await p.query(`INSERT INTO "teacher_wallets" ("userId") VALUES ($1::integer) ON CONFLICT ("userId") DO NOTHING`, [userId]);
  const [wallet, referrals, transactions] = await Promise.all([
    p.query(`SELECT "balanceKes" FROM "teacher_wallets" WHERE "userId"=$1::integer`, [userId]),
    p.query(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status='credited')::int AS credited, COALESCE(SUM("rewardKes") FILTER (WHERE status='credited'),0)::text AS earned, COALESCE(SUM("rewardKes") FILTER (WHERE status='pending'),0)::text AS pending FROM "teacher_referrals" WHERE "referrerUserId"=$1::integer`, [userId]),
    p.query(`SELECT "amountKes","type","description","createdAt" FROM "teacher_wallet_transactions" WHERE "userId"=$1::integer ORDER BY "createdAt" DESC LIMIT 30`, [userId]),
  ]);
  return { balanceKes: String(wallet.rows[0]?.balanceKes ?? "0"), referralCode: code, referralLink: code ? "https://britech-edu-resources.vercel.app/?referral_code=" + encodeURIComponent(code) : null, referrals: referrals.rows[0] ?? { total: 0, credited: 0, earned: "0", pending: "0" }, transactions: transactions.rows, rewardPerSuccessfulReferralKes: "5" };
}

async function awardReferralForFirstPurchase(userId: number | null | undefined, purchaseId: number) {
  if (!userId) return; await ensureWalletReferralSchema(); const p = getPool(); if (!p) return;
  const client = await p.connect();
  try {
    await client.query("BEGIN");
    const found = await client.query(`SELECT "id","referrerUserId","rewardKes" FROM "teacher_referrals" WHERE "referredUserId"=$1::integer AND "status"='pending' FOR UPDATE`, [userId]);
    const referral = found.rows[0];
    if (referral) {
      const ref = "referral:" + referral.id + ":purchase:" + purchaseId;
      const ledger = await client.query(`INSERT INTO "teacher_wallet_transactions" ("userId","amountKes","type","reference","description") VALUES ($1::integer,$2::numeric,'referral_reward',$3::varchar,'Reward for referred teacher first verified purchase') ON CONFLICT ("reference") DO NOTHING RETURNING "id"`, [referral.referrerUserId, referral.rewardKes, ref]);
      if (ledger.rows.length) {
        await client.query(`INSERT INTO "teacher_wallets" ("userId","balanceKes") VALUES ($1::integer,$2::numeric) ON CONFLICT ("userId") DO UPDATE SET "balanceKes"="teacher_wallets"."balanceKes"+EXCLUDED."balanceKes","updatedAt"=CURRENT_TIMESTAMP`, [referral.referrerUserId, referral.rewardKes]);
        await client.query(`UPDATE "teacher_referrals" SET "status"='credited',"creditedAt"=CURRENT_TIMESTAMP WHERE "id"=$1::integer`, [referral.id]);
      }
    }
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
}
export async function listAdminTeacherAccounts() {
  await ensureEmailAuthSchema();
  const activePool = getPool();
  if (!activePool) return [];
  const result = await activePool.query(
    `SELECT "id","name","email","phone","role","loginMethod","createdAt","lastSignedIn","mustChangePassword"
       FROM "users" ORDER BY "lastSignedIn" DESC NULLS LAST LIMIT 200`
  );
  return result.rows;
}

export async function saveTeacherDocumentDraft(input: {
  userId: number; documentType: string; level: string; grade: string; pathway?: string;
  subject: string; title: string; content: string; metadata?: Record<string, unknown>;
}) {
  await ensureDocumentPaymentSchema();
  const activePool = getPool();
  if (!activePool) throw new Error("Database is not available.");
  const result = await activePool.query(
    `INSERT INTO "document_drafts" ("userId","documentType","level","grade","pathway","subject","title","content","status","createdAt","updatedAt")
     VALUES ($1::integer,$2::varchar,$3::varchar,$4::varchar,$5::varchar,$6::varchar,$7::varchar,$8::jsonb,'draft',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
     RETURNING "id","documentType","level","grade","pathway","subject","title","content","createdAt","updatedAt"`,
    [input.userId,input.documentType,input.level,input.grade,input.pathway ?? null,input.subject,input.title,JSON.stringify({markdown:input.content,metadata:input.metadata ?? {}})]
  );
  return result.rows[0];
}

export async function listTeacherDocumentDrafts(userId: number) {
  await ensureDocumentPaymentSchema();
  const activePool = getPool();
  if (!activePool) return [];
  const result = await activePool.query(
    `SELECT "id","documentType","level","grade","pathway","subject","title","content","status","createdAt","updatedAt"
       FROM "document_drafts" WHERE "userId" = $1::integer
       ORDER BY "updatedAt" DESC LIMIT 100`,
    [userId]
  );
  return result.rows;
}

export async function deleteTeacherDocumentDraft(userId: number, draftId: number) {
  await ensureDocumentPaymentSchema();
  const activePool = getPool();
  if (!activePool) throw new Error("Database is not available.");
  const result = await activePool.query(
    `DELETE FROM "document_drafts" WHERE "id" = $1::integer AND "userId" = $2::integer AND "status" <> 'purchased' RETURNING "id"`,
    [draftId,userId]
  );
  return { success: result.rowCount === 1 };
}

export async function createDocumentPurchase(input: { userId?: number; documentType: string; level: string; grade: string; pathway?: string; subject: string; title: string; content: string; phoneNumber: string; amountKes: string }) {
  await ensureDocumentPaymentSchema();
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const [draft] = await db.insert(documentDrafts).values({ userId: input.userId, documentType: input.documentType, level: input.level, grade: input.grade, pathway: input.pathway, subject: input.subject, title: input.title, content: { markdown: input.content }, status: "generated" }).returning({ id: documentDrafts.id });
  if (!draft) throw new Error("Unable to create the document draft.");
  const [purchase] = await db.insert(purchases).values({ userId: input.userId, draftId: draft.id, phoneNumber: input.phoneNumber, amountKes: input.amountKes, status: "pending" }).returning({ id: purchases.id });
  if (!purchase) throw new Error("Unable to create the payment record.");
  return { draftId: draft.id, purchaseId: purchase.id };
}

export async function attachPurchaseCheckout(purchaseId: number, checkoutRequestId: string, merchantReference?: string) {
  await ensureDocumentPaymentSchema();
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.update(purchases).set({ checkoutRequestId, merchantReference }).where(eq(purchases.id, purchaseId));
}

export async function updatePurchaseFromCallback(input: { checkoutRequestId: string; status: "success" | "failed"; receipt?: string; merchantReference?: string }) {
  await ensureDocumentPaymentSchema();
  const activePool = getPool();
  if (!activePool) throw new Error("Database is not available");

  const existing = await activePool.query(
    `SELECT * FROM "purchases" WHERE "checkoutRequestId" = $1::varchar LIMIT 1`,
    [input.checkoutRequestId]
  );
  const purchase = existing.rows[0] as (typeof purchases.$inferSelect) | undefined;
  if (!purchase) return undefined;
  if (purchase.status === "success") return purchase;

  // Explicit parameter casts avoid PostgreSQL's "inconsistent types deduced"
  // error when optional callback metadata is absent on a failure callback.
  const result = await activePool.query(
    `UPDATE "purchases"
       SET "status" = $2::varchar,
           "mpesaReceipt" = COALESCE($3::varchar, "mpesaReceipt"),
           "merchantReference" = COALESCE($4::varchar, "merchantReference"),
           "verifiedAt" = CASE WHEN $2::varchar = 'success' THEN CURRENT_TIMESTAMP ELSE NULL END
     WHERE "id" = $1::integer
     RETURNING *`,
    [purchase.id, input.status, input.receipt ?? null, input.merchantReference ?? null]
  );
  const updatedPurchase = result.rows[0] as (typeof purchases.$inferSelect) | undefined;
  if (!updatedPurchase) return undefined;

  if (input.status === "success") {
    await activePool.query(
      `UPDATE "document_drafts" SET "status" = $2::varchar WHERE "id" = $1::integer`,
      [purchase.draftId, "purchased"]
    );
    await awardReferralForFirstPurchase(purchase.userId, purchase.id);
  }
  return updatedPurchase;
}

export async function getPurchaseStatus(purchaseId: number, checkoutRequestId: string) {
  await ensureDocumentPaymentSchema();
  const activePool = getPool();
  if (!activePool) return undefined;
  // The unpredictable Daraja CheckoutRequestID acts as a capability token for
  // guest checkouts; sequential purchase IDs alone must never reveal payment data.
  const result = await activePool.query(
    `SELECT "id","status","amountKes","mpesaReceipt","createdAt","verifiedAt","receiptEmailSentAt","documentEmailSentAt","emailDeliveryError"
       FROM "purchases"
       WHERE "id" = $1::integer AND "checkoutRequestId" = $2::varchar
       LIMIT 1`,
    [purchaseId, checkoutRequestId]
  );
  return result.rows[0];
}

export async function getPurchaseByCheckout(checkoutRequestId: string) {
  await ensureDocumentPaymentSchema();
  const db = await getDb();
  if (!db) return undefined;
  const [purchase] = await db.select().from(purchases).where(eq(purchases.checkoutRequestId, checkoutRequestId)).limit(1);
  return purchase;
}

export async function getPurchaseEmailDetails(purchaseId: number) {
  await ensureDocumentPaymentSchema();
  await ensureEmailAuthSchema();
  const activePool = getPool();
  if (!activePool) return undefined;
  const result = await activePool.query(
    `SELECT p."id", p."amountKes", p."phoneNumber", p."mpesaReceipt", p."verifiedAt",
            p."receiptEmailSentAt", p."documentEmailSentAt", p."emailDeliveryError",
            u."name" AS "customerName", u."email" AS "customerEmail",
            d."title" AS "documentTitle", d."content" AS "documentContent",
            d."grade", d."subject", d."documentType"
       FROM "purchases" p
       LEFT JOIN "users" u ON u."id" = p."userId"
       INNER JOIN "document_drafts" d ON d."id" = p."draftId"
       WHERE p."id" = $1::integer AND p."status" = 'success'
       LIMIT 1`,
    [purchaseId],
  );
  return result.rows[0] as (Record<string, unknown> | undefined);
}

export async function getPurchaseEmailPreferences() {
  await ensureSiteSettingsSchema();
  const activePool = getPool();
  if (!activePool) return { autoSendDocument: false };
  const result = await activePool.query(`SELECT "value" FROM "site_settings" WHERE "key" = $1 LIMIT 1`, ["purchase_email_preferences"]);
  const value = result.rows[0]?.value as { autoSendDocument?: boolean } | undefined;
  return { autoSendDocument: value?.autoSendDocument === true };
}

export async function savePurchaseEmailPreferences(value: { autoSendDocument: boolean }) {
  await ensureSiteSettingsSchema();
  const activePool = getPool();
  if (!activePool) throw new Error("Database is not available.");
  await activePool.query(
    `INSERT INTO "site_settings" ("key", "value", "updated_at") VALUES ($1, $2::jsonb, CURRENT_TIMESTAMP)
     ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value", "updated_at" = CURRENT_TIMESTAMP`,
    ["purchase_email_preferences", JSON.stringify(value)],
  );
  return { success: true, ...value };
}

export async function markPurchaseEmailResult(purchaseId: number, input: { receiptSent?: boolean; documentSent?: boolean; error?: string }) {
  await ensureDocumentPaymentSchema();
  const activePool = getPool();
  if (!activePool) throw new Error("Database is not available.");
  await activePool.query(
    `UPDATE "purchases"
       SET "receiptEmailSentAt" = CASE WHEN $2::boolean THEN CURRENT_TIMESTAMP ELSE "receiptEmailSentAt" END,
           "documentEmailSentAt" = CASE WHEN $3::boolean THEN CURRENT_TIMESTAMP ELSE "documentEmailSentAt" END,
           "emailDeliveryError" = $4::text
     WHERE "id" = $1::integer`,
    [purchaseId, Boolean(input.receiptSent), Boolean(input.documentSent), input.error ?? null],
  );
}

export async function getPurchaseDownload(purchaseId: number) {
  await ensureDocumentPaymentSchema();
  const db = await getDb();
  if (!db) return undefined;
  const [row] = await db.select({ purchase: purchases, draft: documentDrafts }).from(purchases).innerJoin(documentDrafts, eq(purchases.draftId, documentDrafts.id)).where(eq(purchases.id, purchaseId)).limit(1);
  return row?.purchase.status === "success" ? row : undefined;
}

export const DEFAULT_PRICED_DOCUMENT_TYPES = [
  "Schemes of Work", "Lesson Plans", "Lesson Notes", "Records of Work", "Assessment Tools",
  "CATs", "CATs & Exams", "Marking Schemes", "KNEC Past Paper Practice", "Question Banks",
  "Assessment Rubrics", "Learner Progress Reports", "Individual Support Plans", "Remedial Teaching Plans",
  "Enrichment Activities", "Practical Activity Guides", "Project-Based Learning Guides", "CBE Assessment Records",
  "Teacher PD Plans", "Departmental Work Plans", "Termly Teaching Reports", "Annual Teaching Plans", "Timetables",
  "Homework & Revision", "Resource Lists", "Intervention Reports", "Co-curricular Plans", "Attendance Registers",
  "Reflection Journals", "Observation Forms", "Classroom Observation Reports", "Teacher Professional Portfolio",
] as const;

let defaultPricingReady: Promise<void> | null = null;
async function ensureDefaultPricing() {
  if (!defaultPricingReady) {
    defaultPricingReady = (async () => {
      await ensureDocumentPaymentSchema();
      await ensureSiteSettingsSchema();
      const activePool = getPool();
      if (!activePool) return;
      // Seed every admin-priced document type (incl. CATs / KNEC practice)
      // so admin can set its price/activate it; existing admin prices win.
      for (const documentType of DEFAULT_PRICED_DOCUMENT_TYPES) {
        await activePool.query(
          `INSERT INTO "pricing" ("documentType", "amountKes", "isActive") VALUES ($1, '2', true) ON CONFLICT ("documentType") DO NOTHING`,
          [documentType]
        );
      }
      const marker = await activePool.query(`SELECT "key" FROM "site_settings" WHERE "key" = $1 LIMIT 1`, ["pricing_default_kes_2_v1"]);
      if (marker.rows.length) return;
      // One-time migration: set every existing document category to the new KSh 2 default.
      await activePool.query(`UPDATE "pricing" SET "amountKes" = '2', "updatedAt" = CURRENT_TIMESTAMP`);
      await activePool.query(
        `INSERT INTO "site_settings" ("key", "value", "updated_at") VALUES ($1, 'true'::jsonb, CURRENT_TIMESTAMP) ON CONFLICT ("key") DO NOTHING`,
        ["pricing_default_kes_2_v1"]
      );
    })().catch(error => { defaultPricingReady = null; throw error; });
  }
  await defaultPricingReady;
}

export async function listDocumentPrices() {
  await ensureDocumentPaymentSchema();
  const db = await getDb();
  if (!db) return [];
  await ensureDefaultPricing();
  return db.select().from(pricing).orderBy(pricing.documentType);
}

export async function getPricingForDocument(documentType: string) {
  await ensureDocumentPaymentSchema();
  const db = await getDb();
  if (!db) return undefined;
  await ensureDefaultPricing();
  await db.insert(pricing).values({ documentType, amountKes: "2", isActive: true }).onConflictDoNothing({ target: pricing.documentType });
  const [row] = await db.select().from(pricing).where(eq(pricing.documentType, documentType)).limit(1);
  return row;
}

export async function upsertDocumentPrice(documentType: string, amountKes: string, isActive = true) {
  await ensureDocumentPaymentSchema();
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.insert(pricing).values({ documentType, amountKes, isActive }).onConflictDoUpdate({ target: pricing.documentType, set: { amountKes, isActive, updatedAt: new Date() } });
  return getPricingForDocument(documentType);
}

export async function listPaymentSummary() {
  await ensureDocumentPaymentSchema();
  await ensureEmailAuthSchema();
  const activePool = getPool();
  if (!activePool) return { counts: { pending: 0, success: 0, failed: 0 }, payments: [] };
  // The registered account name and contacts are the trusted sender identity
  // available to BRITECH. Daraja STK callbacks provide the payer's phone and
  // receipt code, but do not reliably provide the payer's legal/display name.
  const result = await activePool.query(
    `SELECT
       p."id",
       p."userId",
       p."draftId",
       p."phoneNumber",
       p."amountKes",
       p."status",
       p."merchantReference",
       p."checkoutRequestId",
       p."mpesaReceipt",
       p."createdAt",
       p."verifiedAt",
       u."name" AS "senderName",
       u."email" AS "senderEmail",
       u."phone" AS "accountPhone",
       d."documentType",
       d."level",
       d."grade",
       d."pathway",
       d."subject",
       d."title" AS "documentTitle"
     FROM "purchases" p
     LEFT JOIN "users" u ON u."id" = p."userId"
     LEFT JOIN "document_drafts" d ON d."id" = p."draftId"
     ORDER BY p."createdAt" DESC
     LIMIT 100`
  );
  const rows = result.rows as Array<{ status: "pending" | "success" | "failed"; [key: string]: unknown }>;
  const counts = rows.reduce((summary, row) => { summary[row.status] += 1; return summary; }, { pending: 0, success: 0, failed: 0 });
  return { counts, payments: rows };
}



let mpesaTestSchemaReady: Promise<void> | null = null;
async function ensureMpesaTestSchema() {
  if (mpesaTestSchemaReady) return mpesaTestSchemaReady;
  mpesaTestSchemaReady = (async () => {
    const activePool = getPool();
    if (!activePool) throw new Error("DATABASE_URL is not configured.");
    await activePool.query(`
      CREATE TABLE IF NOT EXISTS "mpesa_test_transactions" (
        "id" SERIAL PRIMARY KEY,
        "admin_user_id" INTEGER NOT NULL,
        "phone_number" VARCHAR(20) NOT NULL,
        "amount_kes" NUMERIC(12,0) NOT NULL,
        "status" VARCHAR(20) NOT NULL DEFAULT 'pending',
        "checkout_request_id" VARCHAR(128) UNIQUE,
        "merchant_request_id" VARCHAR(128),
        "mpesa_receipt" VARCHAR(64),
        "result_description" TEXT,
        "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "verified_at" TIMESTAMP
      )
    `);
    await activePool.query(`CREATE INDEX IF NOT EXISTS "mpesa_test_created_idx" ON "mpesa_test_transactions" ("created_at" DESC)`);
  })().catch(error => { mpesaTestSchemaReady = null; throw error; });
  return mpesaTestSchemaReady;
}

export async function createMpesaTestTransaction(input: { adminUserId: number; phoneNumber: string; amountKes: string }) {
  await ensureMpesaTestSchema();
  const activePool = getPool();
  if (!activePool) throw new Error("Database is not available.");
  const result = await activePool.query(
    `INSERT INTO "mpesa_test_transactions" ("admin_user_id", "phone_number", "amount_kes") VALUES ($1, $2, $3) RETURNING "id", "phone_number" AS "phoneNumber", "amount_kes" AS "amountKes", "status", "created_at" AS "createdAt"`,
    [input.adminUserId, input.phoneNumber, input.amountKes]
  );
  return result.rows[0] as { id: number; phoneNumber: string; amountKes: string; status: string; createdAt: Date };
}

export async function attachMpesaTestCheckout(input: { testId: number; checkoutRequestId: string; merchantRequestId?: string }) {
  await ensureMpesaTestSchema();
  const activePool = getPool();
  if (!activePool) throw new Error("Database is not available.");
  await activePool.query(
    `UPDATE "mpesa_test_transactions" SET "checkout_request_id" = $2, "merchant_request_id" = $3 WHERE "id" = $1`,
    [input.testId, input.checkoutRequestId, input.merchantRequestId ?? null]
  );
}

export async function updateMpesaTestResult(input: { checkoutRequestId: string; status: "success" | "failed"; receipt?: string; resultDescription?: string }) {
  await ensureMpesaTestSchema();
  const activePool = getPool();
  if (!activePool) throw new Error("Database is not available.");
  const result = await activePool.query(
    `UPDATE "mpesa_test_transactions"
       SET "status" = $2::varchar,
           "mpesa_receipt" = COALESCE($3::varchar, "mpesa_receipt"),
           "result_description" = COALESCE($4::text, "result_description"),
           "verified_at" = CASE WHEN $2::varchar = 'success' THEN CURRENT_TIMESTAMP ELSE NULL END
     WHERE "checkout_request_id" = $1::varchar
       AND "status" = 'pending'
     RETURNING "id"`,
    [input.checkoutRequestId, input.status, input.receipt ?? null, input.resultDescription ?? null]
  );
  return { updated: result.rowCount === 1 };
}

export async function getMpesaTestByCheckout(checkoutRequestId: string) {
  await ensureMpesaTestSchema();
  const activePool = getPool();
  if (!activePool) return undefined;
  const result = await activePool.query(
    `SELECT "id", "phone_number" AS "phoneNumber", "amount_kes" AS "amountKes", "status", "checkout_request_id" AS "checkoutRequestId" FROM "mpesa_test_transactions" WHERE "checkout_request_id" = $1 LIMIT 1`,
    [checkoutRequestId]
  );
  return result.rows[0] as { id: number; phoneNumber: string; amountKes: string; status: string; checkoutRequestId: string } | undefined;
}

export async function getMpesaTestTransaction(testId: number) {
  await ensureMpesaTestSchema();
  const activePool = getPool();
  if (!activePool) return undefined;
  const result = await activePool.query(
    `SELECT "id", "phone_number" AS "phoneNumber", "amount_kes" AS "amountKes", "status", "checkout_request_id" AS "checkoutRequestId", "merchant_request_id" AS "merchantRequestId", "mpesa_receipt" AS "mpesaReceipt", "result_description" AS "resultDescription", "created_at" AS "createdAt", "verified_at" AS "verifiedAt" FROM "mpesa_test_transactions" WHERE "id" = $1 LIMIT 1`,
    [testId]
  );
  return result.rows[0];
}

export async function failMpesaTestInitiation(testId: number, message: string) {
  await ensureMpesaTestSchema();
  const activePool = getPool();
  if (!activePool) throw new Error("Database is not available.");
  await activePool.query(
    `UPDATE "mpesa_test_transactions" SET "status" = 'failed', "result_description" = $2 WHERE "id" = $1 AND "status" = 'pending'`,
    [testId, message.slice(0, 1000)]
  );
}

export async function listMpesaTestTransactions() {
  await ensureMpesaTestSchema();
  await ensureEmailAuthSchema();
  const activePool = getPool();
  if (!activePool) return [];
  const result = await activePool.query(
    `SELECT t."id", t."phone_number" AS "phoneNumber", t."amount_kes" AS "amountKes", t."status",
            t."checkout_request_id" AS "checkoutRequestId", t."mpesa_receipt" AS "mpesaReceipt",
            t."result_description" AS "resultDescription", t."created_at" AS "createdAt",
            t."verified_at" AS "verifiedAt", u."name" AS "initiatedByName",
            u."email" AS "initiatedByEmail", u."phone" AS "initiatedByPhone"
       FROM "mpesa_test_transactions" t
       LEFT JOIN "users" u ON u."id" = t."admin_user_id"
       ORDER BY t."created_at" DESC LIMIT 30`
  );
  return result.rows;
}


/** Promote an account only after the caller has verified the server-side admin email allowlist. */
/**
 * Find-or-create the account for a verified Google identity.
 * An existing email/password account with the same verified email is linked
 * (same row, role and password untouched) instead of duplicated. A brand-new
 * Google teacher gets a `google:<sub>` openId and the teacher role.
 */
export async function upsertGoogleUser(profile: { sub: string; email: string; name: string }) {
  await ensureEmailAuthSchema();
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const email = profile.email.trim().toLowerCase();
  // Caller (googleAuth) has verified the ID token and email_verified,
  // so an allowlisted owner address is promoted to admin here. This was
  // missing: Google sign-in always kept/created role "user", hiding the
  // admin free-download toggle from the owner.
  const allowlisted = isAllowlistedAdminEmail(email);
  const existing = await getUserByEmail(email);
  if (existing) {
    const methods = (existing.loginMethod ?? "").split("|").filter(Boolean);
    if (!methods.includes("google")) methods.push("google");
    await db.update(users).set({
      loginMethod: methods.join("|").slice(0, 128),
      name: existing.name?.trim() ? existing.name : profile.name,
      role: roleAfterVerifiedSignIn(email, existing.role),
      lastSignedIn: new Date(),
      updatedAt: new Date(),
    }).where(eq(users.id, existing.id));
    const linked = await getUserByOpenId(existing.openId);
    if (!linked) throw new Error("Unable to sign in with Google.");
    return linked;
  }
  const openId = `google:${profile.sub}`.slice(0, 64);
  await db.insert(users).values({ openId, email, name: profile.name, role: allowlisted ? "admin" : "user", loginMethod: "google" })
    .onConflictDoUpdate({ target: users.openId, set: { email, name: profile.name, ...(allowlisted ? { role: "admin" as const } : {}), lastSignedIn: new Date(), updatedAt: new Date() } });
  const created = await getUserByOpenId(openId);
  if (!created) throw new Error("Unable to create the account.");
  await ensureWalletReferralSchema();
  const p = getPool();
  if (p) {
    const code = "BR" + String(created.id).padStart(6, "0");
    await p.query(`UPDATE "users" SET "referralCode"=COALESCE("referralCode",$2::varchar) WHERE "id"=$1::integer`, [created.id, code]);
  }
  return created;
}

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
  const activePool = getPool();
  if (!activePool) return null;
  await ensureSiteSettingsSchema();
  const result = await activePool.query(`SELECT "value" FROM "site_settings" WHERE "key" = $1 LIMIT 1`, ["auth_appearance"]);
  return result.rows[0]?.value ?? null;
}
export async function getDashboardCardSettings(): Promise<DashboardCardSettings> {
  const activePool = getPool();
  if (!activePool) return normalizeDashboardCardSettings(null);
  await ensureSiteSettingsSchema();
  const result = await activePool.query(`SELECT "value" FROM "site_settings" WHERE "key" = $1 LIMIT 1`, ["dashboard_cards"]);
  return normalizeDashboardCardSettings(result.rows[0]?.value ?? null);
}
export async function saveDashboardCardSettings(value: DashboardCardSettings) {
  await ensureSiteSettingsSchema();
  const activePool = getPool();
  if (!activePool) throw new Error("Database is not available.");
  const normalized = normalizeDashboardCardSettings(value);
  await activePool.query(
    `INSERT INTO "site_settings" ("key", "value", "updated_at") VALUES ($1, $2::jsonb, CURRENT_TIMESTAMP) ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value", "updated_at" = CURRENT_TIMESTAMP`,
    ["dashboard_cards", JSON.stringify(normalized)]
  );
  return normalized;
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


let mediaLibrarySchemaReady: Promise<void> | null = null;
async function ensureMediaLibrarySchema() {
  if (!mediaLibrarySchemaReady) {
    mediaLibrarySchemaReady = (async () => {
      const activePool = getPool();
      if (!activePool) throw new Error("Database is not available.");
      await activePool.query(`CREATE TABLE IF NOT EXISTS "media_library" (
        "id" SERIAL PRIMARY KEY, "title" VARCHAR(160) NOT NULL, "category" VARCHAR(32) NOT NULL,
        "altText" VARCHAR(240) NOT NULL DEFAULT '', "storageKey" TEXT NOT NULL, "imageUrl" TEXT NOT NULL,
        "mimeType" VARCHAR(40) NOT NULL, "sizeBytes" INTEGER NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`);
      await activePool.query(`CREATE INDEX IF NOT EXISTS "media_library_category_created_idx" ON "media_library" ("category", "createdAt" DESC)`);
    })().catch(error => {
      mediaLibrarySchemaReady = null;
      console.error("[Database] Media library schema initialization failed:", error);
      throw new Error("Photo library database initialization failed.");
    });
  }
  await mediaLibrarySchemaReady;
}
export async function listAdminMedia() {
  await ensureMediaLibrarySchema();
  const activePool = getPool();
  if (!activePool) throw new Error("Database is not available.");
  const result = await activePool.query(`SELECT "id","title","category","altText","imageUrl","mimeType","sizeBytes","createdAt" FROM "media_library" ORDER BY "createdAt" DESC LIMIT 300`);
  return result.rows;
}
export async function saveAdminMedia(input: {
  title: string; category: string; altText: string; storageKey: string;
  imageUrl: string; mimeType: string; sizeBytes: number;
}) {
  await ensureMediaLibrarySchema();
  const activePool = getPool();
  if (!activePool) throw new Error("Database is not available.");
  const result = await activePool.query(
    `INSERT INTO "media_library" ("title","category","altText","storageKey","imageUrl","mimeType","sizeBytes") VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING "id","title","category","altText","imageUrl","mimeType","sizeBytes","createdAt"`,
    [input.title, input.category, input.altText, input.storageKey, input.imageUrl, input.mimeType, input.sizeBytes]
  );
  return result.rows[0];
}

/* ---------- Admin uploaded notes + preview gating ---------- */
import { normalizePreviewSettings, type PreviewSettings, type NotesMode } from "../shared/uploadedNotes";
import { createHash, randomUUID } from "node:crypto";

let uploadedNotesSchemaReady: Promise<void> | null = null;
async function ensureUploadedNotesSchema() {
  if (!uploadedNotesSchemaReady) {
    uploadedNotesSchemaReady = (async () => {
      const activePool = getPool();
      if (!activePool) throw new Error("DATABASE_URL is not configured.");
      await ensureSiteSettingsSchema();
      await activePool.query(`CREATE TABLE IF NOT EXISTS "uploaded_notes" (
        "id" SERIAL PRIMARY KEY, "title" VARCHAR(255) NOT NULL, "fileName" VARCHAR(255) NOT NULL,
        "format" VARCHAR(20) NOT NULL, "level" VARCHAR(40) NOT NULL DEFAULT '', "grade" VARCHAR(20) NOT NULL DEFAULT '',
        "subject" VARCHAR(120) NOT NULL DEFAULT '', "term" VARCHAR(20) NOT NULL DEFAULT '',
        "mode" VARCHAR(20) NOT NULL DEFAULT 'modified', "enabled" BOOLEAN NOT NULL DEFAULT TRUE,
        "rightsConfirmed" BOOLEAN NOT NULL DEFAULT FALSE, "content" TEXT NOT NULL,
        "contentHash" VARCHAR(64) NOT NULL, "wordCount" INTEGER NOT NULL DEFAULT 0,
        "qualityScore" INTEGER NOT NULL DEFAULT 0, "uploadedBy" INTEGER,
        "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`);
      await activePool.query(`CREATE UNIQUE INDEX IF NOT EXISTS "uploaded_notes_hash_idx" ON "uploaded_notes" ("contentHash")`);
      await activePool.query(`CREATE INDEX IF NOT EXISTS "uploaded_notes_match_idx" ON "uploaded_notes" ("grade","subject","term","enabled")`);
      await activePool.query(`CREATE TABLE IF NOT EXISTS "generated_document_tokens" (
        "token" VARCHAR(64) PRIMARY KEY, "userId" INTEGER, "documentType" VARCHAR(100) NOT NULL,
        "grade" VARCHAR(20) NOT NULL DEFAULT '', "subject" VARCHAR(120) NOT NULL DEFAULT '',
        "title" VARCHAR(255) NOT NULL DEFAULT '', "content" TEXT NOT NULL,
        "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "expiresAt" TIMESTAMP NOT NULL DEFAULT (CURRENT_TIMESTAMP + INTERVAL '30 days')
      )`);
    })().catch(error => { uploadedNotesSchemaReady = null; throw error; });
  }
  await uploadedNotesSchemaReady;
}
const uploadedNoteCols = `"id","title","fileName","format","level","grade","subject","term","mode","enabled","rightsConfirmed","wordCount","qualityScore","createdAt","updatedAt"`;
export async function listUploadedNotes() {
  await ensureUploadedNotesSchema();
  const activePool = getPool(); if (!activePool) throw new Error("Database is not available.");
  const r = await activePool.query(`SELECT ${uploadedNoteCols} FROM "uploaded_notes" ORDER BY "updatedAt" DESC LIMIT 500`);
  return r.rows;
}
export async function createUploadedNote(input: { title: string; fileName: string; format: string; level: string; grade: string; subject: string; term: string; mode: NotesMode; rightsConfirmed: boolean; content: string; wordCount: number; qualityScore: number; uploadedBy?: number }) {
  await ensureUploadedNotesSchema();
  const activePool = getPool(); if (!activePool) throw new Error("Database is not available.");
  const hash = createHash("sha256").update(input.content).digest("hex");
  const existing = await activePool.query(`SELECT ${uploadedNoteCols} FROM "uploaded_notes" WHERE "contentHash"=$1 LIMIT 1`, [hash]);
  if (existing.rows[0]) return { ...existing.rows[0], duplicate: true };
  const r = await activePool.query(
    `INSERT INTO "uploaded_notes" ("title","fileName","format","level","grade","subject","term","mode","enabled","rightsConfirmed","content","contentHash","wordCount","qualityScore","uploadedBy") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,TRUE,$9,$10,$11,$12,$13,$14) RETURNING ${uploadedNoteCols}`,
    [input.title, input.fileName, input.format, input.level, input.grade, input.subject, input.term, input.mode, input.rightsConfirmed, input.content, hash, input.wordCount, input.qualityScore, input.uploadedBy ?? null]);
  return { ...r.rows[0], duplicate: false };
}
export async function updateUploadedNote(id: number, input: { title?: string; grade?: string; level?: string; subject?: string; term?: string; mode?: NotesMode; enabled?: boolean }) {
  await ensureUploadedNotesSchema();
  const activePool = getPool(); if (!activePool) throw new Error("Database is not available.");
  const r = await activePool.query(
    `UPDATE "uploaded_notes" SET "title"=COALESCE($2,"title"),"grade"=COALESCE($3,"grade"),"level"=COALESCE($4,"level"),"subject"=COALESCE($5,"subject"),"term"=COALESCE($6,"term"),"mode"=COALESCE($7,"mode"),"enabled"=COALESCE($8,"enabled"),"updatedAt"=CURRENT_TIMESTAMP WHERE "id"=$1 RETURNING ${uploadedNoteCols}`,
    [id, input.title ?? null, input.grade ?? null, input.level ?? null, input.subject ?? null, input.term ?? null, input.mode ?? null, input.enabled ?? null]);
  if (!r.rows[0]) throw new Error("Uploaded notes not found.");
  return r.rows[0];
}
export async function deleteUploadedNote(id: number) {
  await ensureUploadedNotesSchema();
  const activePool = getPool(); if (!activePool) throw new Error("Database is not available.");
  const r = await activePool.query(`DELETE FROM "uploaded_notes" WHERE "id"=$1`, [id]);
  return { deleted: (r.rowCount ?? 0) > 0 };
}
export async function getUploadedNote(id: number) {
  await ensureUploadedNotesSchema();
  const activePool = getPool(); if (!activePool) throw new Error("Database is not available.");
  const r = await activePool.query(`SELECT * FROM "uploaded_notes" WHERE "id"=$1 LIMIT 1`, [id]);
  return r.rows[0] ?? null;
}
export async function findUploadedNotesForGeneration(grade: string, subject: string, term: string) {
  try {
    await ensureUploadedNotesSchema();
    const activePool = getPool(); if (!activePool) return null;
    const { gradesMatch, subjectsMatch } = await import("../shared/uploadedNotes");
    const r = await activePool.query(`SELECT * FROM "uploaded_notes" WHERE "enabled"=TRUE AND "rightsConfirmed"=TRUE ORDER BY "updatedAt" DESC LIMIT 200`);
    const rows = r.rows.filter((row: any) => gradesMatch(row.grade, grade) && subjectsMatch(row.subject, subject));
    if (!rows.length) return null;
    return rows.find((row: any) => !row.term || row.term.toLowerCase() === term.toLowerCase()) ?? rows[0];
  } catch { return null; }
}
export async function getPreviewSettings(): Promise<PreviewSettings> {
  const activePool = getPool();
  if (!activePool) return normalizePreviewSettings(null);
  try {
    await ensureSiteSettingsSchema();
    const r = await activePool.query(`SELECT "value" FROM "site_settings" WHERE "key"=$1 LIMIT 1`, ["preview_settings"]);
    return normalizePreviewSettings(r.rows[0]?.value ?? null);
  } catch { return normalizePreviewSettings(null); }
}
export async function savePreviewSettings(value: PreviewSettings) {
  await ensureSiteSettingsSchema();
  const activePool = getPool(); if (!activePool) throw new Error("Database is not available.");
  const normalized = normalizePreviewSettings(value);
  await activePool.query(`INSERT INTO "site_settings" ("key","value","updated_at") VALUES ($1,$2::jsonb,CURRENT_TIMESTAMP) ON CONFLICT ("key") DO UPDATE SET "value"=EXCLUDED."value","updated_at"=CURRENT_TIMESTAMP`, ["preview_settings", JSON.stringify(normalized)]);
  return normalized;
}
export async function storeGeneratedDocumentToken(input: { userId?: number; documentType: string; grade: string; subject: string; title: string; content: string }) {
  try {
    await ensureUploadedNotesSchema();
    const activePool = getPool(); if (!activePool) return null;
    const token = randomUUID().replace(/-/g, "") + randomUUID().replace(/-/g, "");
    await activePool.query(`INSERT INTO "generated_document_tokens" ("token","userId","documentType","grade","subject","title","content") VALUES ($1,$2,$3,$4,$5,$6,$7)`, [token, input.userId ?? null, input.documentType, input.grade, input.subject, input.title, input.content]);
    return token;
  } catch { return null; }
}
export async function getGeneratedDocumentByToken(token: string) {
  try {
    await ensureUploadedNotesSchema();
    const activePool = getPool(); if (!activePool) return null;
    const r = await activePool.query(`SELECT * FROM "generated_document_tokens" WHERE "token"=$1 AND "expiresAt">CURRENT_TIMESTAMP LIMIT 1`, [token]);
    return r.rows[0] ?? null;
  } catch { return null; }
}

/* Shared KNEC preview cache: one preview per level+area+year+docType for
   all users. DB table when available, in-memory fallback otherwise. */
const knecSharedMemory = new Map<string, { content: string; seed: number }>();
export async function getKnecSharedPreview(key: string) {
  const mem = knecSharedMemory.get(key); if (mem) return mem;
  try {
    await ensureUploadedNotesSchema();
    const activePool = getPool(); if (!activePool) return null;
    await activePool.query(`CREATE TABLE IF NOT EXISTS "knec_shared_previews" ("cacheKey" VARCHAR(255) PRIMARY KEY, "content" TEXT NOT NULL, "seed" INTEGER NOT NULL DEFAULT 0, "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
    const r = await activePool.query(`SELECT "content","seed" FROM "knec_shared_previews" WHERE "cacheKey"=$1 LIMIT 1`, [key]);
    if (r.rows[0]) { knecSharedMemory.set(key, r.rows[0]); return r.rows[0]; }
  } catch {}
  return null;
}
export async function storeKnecSharedPreview(key: string, content: string, seed: number) {
  knecSharedMemory.set(key, { content, seed });
  try {
    await ensureUploadedNotesSchema();
    const activePool = getPool(); if (!activePool) return;
    await activePool.query(`CREATE TABLE IF NOT EXISTS "knec_shared_previews" ("cacheKey" VARCHAR(255) PRIMARY KEY, "content" TEXT NOT NULL, "seed" INTEGER NOT NULL DEFAULT 0, "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
    await activePool.query(`INSERT INTO "knec_shared_previews" ("cacheKey","content","seed") VALUES ($1,$2,$3) ON CONFLICT ("cacheKey") DO UPDATE SET "content"=EXCLUDED."content","seed"=EXCLUDED."seed","updatedAt"=CURRENT_TIMESTAMP`, [key, content, seed]);
  } catch {}
}

import { normalizeAiPolishSettings, type AiPolishSettings } from "../shared/aiPolish";
export async function getAiPolishSettings(): Promise<AiPolishSettings> {
  const activePool = getPool();
  if (!activePool) return normalizeAiPolishSettings(null);
  try {
    await ensureSiteSettingsSchema();
    const r = await activePool.query(`SELECT "value" FROM "site_settings" WHERE "key"=$1 LIMIT 1`, ["ai_polish_settings"]);
    return normalizeAiPolishSettings(r.rows[0]?.value ?? null);
  } catch { return normalizeAiPolishSettings(null); }
}
export async function saveAiPolishSettings(value: AiPolishSettings) {
  await ensureSiteSettingsSchema();
  const activePool = getPool(); if (!activePool) throw new Error("Database is not available.");
  const normalized = normalizeAiPolishSettings(value);
  await activePool.query(`INSERT INTO "site_settings" ("key","value","updated_at") VALUES ($1,$2::jsonb,CURRENT_TIMESTAMP) ON CONFLICT ("key") DO UPDATE SET "value"=EXCLUDED."value","updated_at"=CURRENT_TIMESTAMP`, ["ai_polish_settings", JSON.stringify(normalized)]);
  return normalized;
}

// ---- Per-user settings (saved for next login, website + installed PWA) ----
let userSettingsSchemaReady: Promise<void> | null = null;
async function ensureUserSettingsSchema() {
  if (!userSettingsSchemaReady) {
    userSettingsSchemaReady = (async () => {
      const activePool = getPool();
      if (!activePool) throw new Error("DATABASE_URL is not configured.");
      await activePool.query(`CREATE TABLE IF NOT EXISTS "user_settings" ("userId" INTEGER PRIMARY KEY, "settings" JSONB NOT NULL DEFAULT '{}'::jsonb, "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
    })().catch(error => { userSettingsSchemaReady = null; throw error; });
  }
  return userSettingsSchemaReady;
}
export async function getUserSettings(userId: number): Promise<{ settings: UserSettings | null; updatedAt: string | null }> {
  const activePool = getPool();
  if (!activePool) return { settings: null, updatedAt: null };
  await ensureUserSettingsSchema();
  const r = await activePool.query(`SELECT "settings", "updatedAt" FROM "user_settings" WHERE "userId" = $1 LIMIT 1`, [userId]);
  if (!r.rows[0]) return { settings: null, updatedAt: null };
  return { settings: normalizeUserSettings(r.rows[0].settings), updatedAt: new Date(r.rows[0].updatedAt).toISOString() };
}
export async function saveUserSettings(userId: number, incoming: unknown, opts?: { mergeLocal?: unknown }) {
  await ensureUserSettingsSchema();
  const activePool = getPool();
  if (!activePool) throw new Error("Database is not available.");
  const existing = await getUserSettings(userId);
  const merged = existing.settings
    ? normalizeUserSettings({ ...existing.settings, ...(incoming && typeof incoming === "object" ? incoming as object : {}) })
    : mergeUserSettings(null, opts?.mergeLocal ?? incoming);
  const r = await activePool.query(
    `INSERT INTO "user_settings" ("userId", "settings", "updatedAt") VALUES ($1, $2::jsonb, CURRENT_TIMESTAMP)
     ON CONFLICT ("userId") DO UPDATE SET "settings" = EXCLUDED."settings", "updatedAt" = CURRENT_TIMESTAMP
     RETURNING "updatedAt"`,
    [userId, JSON.stringify(merged)]);
  return { settings: merged, updatedAt: new Date(r.rows[0].updatedAt).toISOString() };
}
export async function resetUserSettings(userId: number) {
  return saveUserSettings(userId, DEFAULT_USER_SETTINGS);
}

/* ---------- Real KNEC past papers (admin links + uploads) ---------- */
import { VERIFIED_KNEC_PAST_PAPERS, type KnecPastPaper } from "../shared/knecPastPapers";

let knecPapersSchemaReady: Promise<void> | null = null;
async function ensureKnecPapersSchema() {
  if (!knecPapersSchemaReady) {
    knecPapersSchemaReady = (async () => {
      const activePool = getPool();
      if (!activePool) throw new Error("DATABASE_URL is not configured.");
      await activePool.query(`CREATE TABLE IF NOT EXISTS "knec_past_papers" (
        "id" SERIAL PRIMARY KEY, "title" VARCHAR(255) NOT NULL, "level" VARCHAR(40) NOT NULL,
        "year" VARCHAR(20) NOT NULL DEFAULT '', "subject" VARCHAR(120) NOT NULL DEFAULT 'All subjects',
        "sourceName" VARCHAR(160) NOT NULL DEFAULT 'Admin', "sourceUrl" TEXT NOT NULL DEFAULT '',
        "markingSchemeUrl" TEXT NOT NULL DEFAULT '', "kind" VARCHAR(30) NOT NULL DEFAULT 'external-free',
        "access" VARCHAR(160) NOT NULL DEFAULT 'Free at source', "note" TEXT NOT NULL DEFAULT '',
        "mode" VARCHAR(20) NOT NULL DEFAULT 'original', "enabled" BOOLEAN NOT NULL DEFAULT TRUE,
        "rightsConfirmed" BOOLEAN NOT NULL DEFAULT FALSE, "content" TEXT NOT NULL DEFAULT '',
        "fileName" VARCHAR(255) NOT NULL DEFAULT '', "format" VARCHAR(20) NOT NULL DEFAULT '',
        "uploadedBy" INTEGER,
        "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`);
      await activePool.query(`CREATE INDEX IF NOT EXISTS "knec_past_papers_level_idx" ON "knec_past_papers" ("level","enabled")`);
    })().catch(error => { knecPapersSchemaReady = null; throw error; });
  }
  await knecPapersSchemaReady;
}
const knecPaperCols = `"id","title","level","year","subject","sourceName","sourceUrl","markingSchemeUrl","kind","access","note","mode","enabled","rightsConfirmed","fileName","format","createdAt","updatedAt"`;
function rowToKnecPaper(row: any): KnecPastPaper {
  return {
    id: `admin-${row.id}`, adminId: row.id, title: row.title, level: row.level, year: row.year,
    subject: row.subject, sourceName: row.sourceName, sourceUrl: row.sourceUrl,
    markingSchemeUrl: row.markingSchemeUrl || undefined, kind: row.kind, access: row.access,
    note: row.note || undefined, enabled: row.enabled, mode: row.mode,
  };
}
/** Public catalogue: verified external sources + enabled admin-added papers (no paper text). */
export async function listKnecPastPapers(): Promise<KnecPastPaper[]> {
  let adminPapers: KnecPastPaper[] = [];
  try {
    await ensureKnecPapersSchema();
    const activePool = getPool();
    if (activePool) {
      const r = await activePool.query(`SELECT ${knecPaperCols} FROM "knec_past_papers" WHERE "enabled"=TRUE ORDER BY "updatedAt" DESC LIMIT 500`);
      adminPapers = r.rows.map(rowToKnecPaper);
    }
  } catch { /* verified catalogue still serves without DB */ }
  return [...adminPapers, ...VERIFIED_KNEC_PAST_PAPERS];
}
export async function listAdminKnecPapers() {
  await ensureKnecPapersSchema();
  const activePool = getPool(); if (!activePool) throw new Error("Database is not available.");
  const r = await activePool.query(`SELECT ${knecPaperCols} FROM "knec_past_papers" ORDER BY "updatedAt" DESC LIMIT 500`);
  return r.rows.map((row: any) => ({ ...rowToKnecPaper(row), rightsConfirmed: row.rightsConfirmed, fileName: row.fileName, format: row.format }));
}
export async function createKnecPaper(input: { title: string; level: string; year: string; subject: string; sourceName: string; sourceUrl: string; markingSchemeUrl?: string; kind: string; access: string; note?: string; mode?: string; rightsConfirmed: boolean; content?: string; fileName?: string; format?: string; uploadedBy?: number }) {
  await ensureKnecPapersSchema();
  const activePool = getPool(); if (!activePool) throw new Error("Database is not available.");
  const r = await activePool.query(
    `INSERT INTO "knec_past_papers" ("title","level","year","subject","sourceName","sourceUrl","markingSchemeUrl","kind","access","note","mode","enabled","rightsConfirmed","content","fileName","format","uploadedBy") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,TRUE,$12,$13,$14,$15,$16) RETURNING ${knecPaperCols}`,
    [input.title, input.level, input.year, input.subject, input.sourceName, input.sourceUrl, input.markingSchemeUrl ?? "", input.kind, input.access, input.note ?? "", input.mode ?? "original", input.rightsConfirmed, input.content ?? "", input.fileName ?? "", input.format ?? "", input.uploadedBy ?? null]);
  return rowToKnecPaper(r.rows[0]);
}
export async function updateKnecPaper(id: number, input: { title?: string; level?: string; year?: string; subject?: string; sourceName?: string; sourceUrl?: string; markingSchemeUrl?: string; access?: string; note?: string; mode?: string; enabled?: boolean }) {
  await ensureKnecPapersSchema();
  const activePool = getPool(); if (!activePool) throw new Error("Database is not available.");
  const r = await activePool.query(
    `UPDATE "knec_past_papers" SET "title"=COALESCE($2,"title"),"level"=COALESCE($3,"level"),"year"=COALESCE($4,"year"),"subject"=COALESCE($5,"subject"),"sourceName"=COALESCE($6,"sourceName"),"sourceUrl"=COALESCE($7,"sourceUrl"),"markingSchemeUrl"=COALESCE($8,"markingSchemeUrl"),"access"=COALESCE($9,"access"),"note"=COALESCE($10,"note"),"mode"=COALESCE($11,"mode"),"enabled"=COALESCE($12,"enabled"),"updatedAt"=CURRENT_TIMESTAMP WHERE "id"=$1 RETURNING ${knecPaperCols}`,
    [id, input.title ?? null, input.level ?? null, input.year ?? null, input.subject ?? null, input.sourceName ?? null, input.sourceUrl ?? null, input.markingSchemeUrl ?? null, input.access ?? null, input.note ?? null, input.mode ?? null, input.enabled ?? null]);
  if (!r.rows[0]) throw new Error("Past paper not found.");
  return rowToKnecPaper(r.rows[0]);
}
export async function deleteKnecPaper(id: number) {
  await ensureKnecPapersSchema();
  const activePool = getPool(); if (!activePool) throw new Error("Database is not available.");
  const r = await activePool.query(`DELETE FROM "knec_past_papers" WHERE "id"=$1`, [id]);
  return { deleted: (r.rowCount ?? 0) > 0 };
}
export async function getKnecPaper(id: number) {
  await ensureKnecPapersSchema();
  const activePool = getPool(); if (!activePool) throw new Error("Database is not available.");
  const r = await activePool.query(`SELECT * FROM "knec_past_papers" WHERE "id"=$1 LIMIT 1`, [id]);
  return r.rows[0] ?? null;
}
