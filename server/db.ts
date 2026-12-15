import { desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { InsertUser, users, documentDrafts, purchases, pricing } from "../drizzle/schema";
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
  return created;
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

let defaultPricingReady: Promise<void> | null = null;
async function ensureDefaultPricing() {
  if (!defaultPricingReady) {
    defaultPricingReady = (async () => {
      await ensureDocumentPaymentSchema();
      await ensureSiteSettingsSchema();
      const activePool = getPool();
      if (!activePool) return;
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
