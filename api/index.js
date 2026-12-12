var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// shared/const.ts
var COOKIE_NAME, ONE_YEAR_MS, AXIOS_TIMEOUT_MS, UNAUTHED_ERR_MSG, NOT_ADMIN_ERR_MSG, OAUTH_STATE_COOKIE, decodeOAuthState;
var init_const = __esm({
  "shared/const.ts"() {
    "use strict";
    COOKIE_NAME = "webdev_app_session";
    ONE_YEAR_MS = 1e3 * 60 * 60 * 24 * 365;
    AXIOS_TIMEOUT_MS = 3e4;
    UNAUTHED_ERR_MSG = "Please login (10001)";
    NOT_ADMIN_ERR_MSG = "You do not have required permission (10002)";
    OAUTH_STATE_COOKIE = "__Host-oauth_state";
    decodeOAuthState = (state) => {
      let decoded;
      try {
        decoded = atob(state);
      } catch {
        return { redirectUri: "" };
      }
      try {
        const parsed = JSON.parse(decoded);
        if (parsed && typeof parsed.redirectUri === "string") return parsed;
      } catch {
      }
      return { redirectUri: decoded };
    };
  }
});

// drizzle/schema.ts
import { pgTable, serial, integer, text, varchar, timestamp, boolean, numeric, jsonb } from "drizzle-orm/pg-core";
var users, curriculumResources, documentDrafts, pricing, purchases, aiProviders;
var init_schema = __esm({
  "drizzle/schema.ts"() {
    "use strict";
    users = pgTable("users", {
      id: serial("id").primaryKey(),
      openId: varchar("openId", { length: 64 }).notNull().unique(),
      name: text("name"),
      email: varchar("email", { length: 320 }),
      loginMethod: varchar("loginMethod", { length: 128 }),
      passwordHash: varchar("passwordHash", { length: 255 }),
      passwordExpiresAt: timestamp("passwordExpiresAt", { mode: "date" }),
      mustChangePassword: boolean("mustChangePassword").default(false).notNull(),
      role: varchar("role", { length: 20 }).$type().default("user").notNull(),
      createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(),
      updatedAt: timestamp("updatedAt", { mode: "date" }).defaultNow().notNull(),
      lastSignedIn: timestamp("lastSignedIn", { mode: "date" }).defaultNow().notNull()
    });
    curriculumResources = pgTable("curriculum_resources", {
      id: serial("id").primaryKey(),
      level: varchar("level", { length: 40 }).notNull(),
      grade: varchar("grade", { length: 20 }).notNull(),
      pathway: varchar("pathway", { length: 50 }),
      subject: varchar("subject", { length: 100 }).notNull(),
      strand: varchar("strand", { length: 255 }),
      subStrand: varchar("subStrand", { length: 255 }),
      content: text("content").notNull(),
      sourceVersion: varchar("sourceVersion", { length: 80 }),
      isLegacy: boolean("isLegacy").default(false).notNull(),
      isPublished: boolean("isPublished").default(false).notNull(),
      createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(),
      updatedAt: timestamp("updatedAt", { mode: "date" }).defaultNow().notNull()
    });
    documentDrafts = pgTable("document_drafts", {
      id: serial("id").primaryKey(),
      userId: integer("userId"),
      documentType: varchar("documentType", { length: 100 }).notNull(),
      level: varchar("level", { length: 40 }).notNull(),
      grade: varchar("grade", { length: 20 }).notNull(),
      pathway: varchar("pathway", { length: 50 }),
      subject: varchar("subject", { length: 100 }).notNull(),
      title: varchar("title", { length: 255 }).notNull(),
      content: jsonb("content").notNull(),
      status: varchar("status", { length: 20 }).$type().default("draft").notNull(),
      createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(),
      updatedAt: timestamp("updatedAt", { mode: "date" }).defaultNow().notNull()
    });
    pricing = pgTable("pricing", {
      id: serial("id").primaryKey(),
      documentType: varchar("documentType", { length: 100 }).notNull().unique(),
      amountKes: numeric("amountKes", { precision: 10, scale: 2 }).notNull(),
      isActive: boolean("isActive").default(true).notNull(),
      updatedAt: timestamp("updatedAt", { mode: "date" }).defaultNow().notNull()
    });
    purchases = pgTable("purchases", {
      id: serial("id").primaryKey(),
      userId: integer("userId"),
      draftId: integer("draftId").notNull(),
      phoneNumber: varchar("phoneNumber", { length: 20 }).notNull(),
      amountKes: numeric("amountKes", { precision: 10, scale: 2 }).notNull(),
      status: varchar("status", { length: 20 }).$type().default("pending").notNull(),
      merchantReference: varchar("merchantReference", { length: 100 }),
      checkoutRequestId: varchar("checkoutRequestId", { length: 120 }),
      mpesaReceipt: varchar("mpesaReceipt", { length: 80 }),
      createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(),
      verifiedAt: timestamp("verifiedAt", { mode: "date" })
    });
    aiProviders = pgTable("ai_providers", {
      id: serial("id").primaryKey(),
      name: varchar("name", { length: 40 }).notNull().unique(),
      model: varchar("model", { length: 100 }),
      isActive: boolean("isActive").default(false).notNull(),
      isDefault: boolean("isDefault").default(false).notNull(),
      usageLimit: integer("usageLimit"),
      createdAt: timestamp("createdAt", { mode: "date" }).defaultNow().notNull(),
      updatedAt: timestamp("updatedAt", { mode: "date" }).defaultNow().notNull()
    });
  }
});

// server/_core/env.ts
var ENV;
var init_env = __esm({
  "server/_core/env.ts"() {
    "use strict";
    ENV = {
      get appId() {
        return process.env.MANUS_PROJECT_ID ?? "";
      },
      get cookieSecret() {
        return process.env.MANUS_JWT_SECRET ?? "";
      },
      get databaseUrl() {
        return process.env.DATABASE_URL ?? "";
      },
      get oAuthServerUrl() {
        return process.env.MANUS_OAUTH_API_URL ?? "";
      },
      // Preserve the legacy hint when supplied; otherwise roles remain application data.
      get ownerOpenId() {
        return process.env.OWNER_OPEN_ID ?? "";
      },
      get isProduction() {
        return process.env.NODE_ENV === "production";
      },
      get forgeApiUrl() {
        return process.env.MANUS_API_URL ?? "";
      },
      get forgeApiKey() {
        return process.env.MANUS_API_KEY ?? "";
      }
    };
  }
});

// server/db.ts
import { desc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
function getPool() {
  if (!pool && process.env.DATABASE_URL) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 10,
      idleTimeoutMillis: IDLE_TIMEOUT_MS,
      connectionTimeoutMillis: 1e4,
      keepAlive: true
    });
    pool.on("error", (error) => console.error("[Database] Idle PostgreSQL connection error:", error.message));
  }
  return pool;
}
async function getDb() {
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
async function upsertUser(user) {
  if (!user.openId) throw new Error("User openId is required for upsert");
  await ensureEmailAuthSchema();
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const values = { openId: user.openId };
  const updateSet = {};
  for (const field of ["name", "email", "loginMethod"]) {
    if (user[field] !== void 0) {
      values[field] = user[field] ?? null;
      updateSet[field] = user[field] ?? null;
    }
  }
  if (user.lastSignedIn !== void 0) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }
  if (user.role !== void 0) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = "admin";
    updateSet.role = "admin";
  }
  if (!values.lastSignedIn) values.lastSignedIn = /* @__PURE__ */ new Date();
  if (!Object.keys(updateSet).length) updateSet.lastSignedIn = /* @__PURE__ */ new Date();
  await db.insert(users).values(values).onConflictDoUpdate({ target: users.openId, set: updateSet });
}
async function getUserByOpenId(openId) {
  await ensureEmailAuthSchema();
  const db = await getDb();
  if (!db) return void 0;
  const rows = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return rows[0];
}
async function getUserByEmail(email) {
  await ensureEmailAuthSchema();
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return rows[0];
}
async function setTemporaryPassword(userId, passwordHash, expiresAt) {
  await ensureEmailAuthSchema();
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.update(users).set({ passwordHash, passwordExpiresAt: expiresAt, mustChangePassword: true }).where(eq(users.id, userId));
}
async function createEmailUser(email, name, role, referredByCode) {
  await ensureEmailAuthSchema();
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const openId = `email:${email}`;
  const loginMethod = referredByCode ? `temporary-password|ref:${referredByCode.slice(0, 24)}` : "temporary-password";
  await db.insert(users).values({ openId, email, name, role, loginMethod });
  const created = await getUserByOpenId(openId);
  if (!created) throw new Error("Unable to create the account.");
  return created;
}
async function createDocumentPurchase(input) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const [draft] = await db.insert(documentDrafts).values({ userId: input.userId, documentType: input.documentType, level: input.level, grade: input.grade, pathway: input.pathway, subject: input.subject, title: input.title, content: { markdown: input.content }, status: "generated" }).returning({ id: documentDrafts.id });
  if (!draft) throw new Error("Unable to create the document draft.");
  const [purchase] = await db.insert(purchases).values({ userId: input.userId, draftId: draft.id, phoneNumber: input.phoneNumber, amountKes: input.amountKes, status: "pending" }).returning({ id: purchases.id });
  if (!purchase) throw new Error("Unable to create the payment record.");
  return { draftId: draft.id, purchaseId: purchase.id };
}
async function attachPurchaseCheckout(purchaseId, checkoutRequestId, merchantReference) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.update(purchases).set({ checkoutRequestId, merchantReference }).where(eq(purchases.id, purchaseId));
}
async function updatePurchaseFromCallback(input) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const [purchase] = await db.select().from(purchases).where(eq(purchases.checkoutRequestId, input.checkoutRequestId)).limit(1);
  if (!purchase) return void 0;
  if (purchase.status === "success") return purchase;
  await db.update(purchases).set({ status: input.status, mpesaReceipt: input.receipt, merchantReference: input.merchantReference, verifiedAt: input.status === "success" ? /* @__PURE__ */ new Date() : null }).where(eq(purchases.id, purchase.id));
  if (input.status === "success") await db.update(documentDrafts).set({ status: "purchased" }).where(eq(documentDrafts.id, purchase.draftId));
  return { ...purchase, status: input.status, mpesaReceipt: input.receipt };
}
async function getPurchaseStatus(purchaseId) {
  const db = await getDb();
  if (!db) return void 0;
  const [purchase] = await db.select({ id: purchases.id, status: purchases.status, amountKes: purchases.amountKes, phoneNumber: purchases.phoneNumber, checkoutRequestId: purchases.checkoutRequestId, mpesaReceipt: purchases.mpesaReceipt, draftId: purchases.draftId, createdAt: purchases.createdAt, verifiedAt: purchases.verifiedAt }).from(purchases).where(eq(purchases.id, purchaseId)).limit(1);
  return purchase;
}
async function getPurchaseByCheckout(checkoutRequestId) {
  const db = await getDb();
  if (!db) return void 0;
  const [purchase] = await db.select().from(purchases).where(eq(purchases.checkoutRequestId, checkoutRequestId)).limit(1);
  return purchase;
}
async function getPurchaseDownload(purchaseId) {
  const db = await getDb();
  if (!db) return void 0;
  const [row] = await db.select({ purchase: purchases, draft: documentDrafts }).from(purchases).innerJoin(documentDrafts, eq(purchases.draftId, documentDrafts.id)).where(eq(purchases.id, purchaseId)).limit(1);
  return row?.purchase.status === "success" ? row : void 0;
}
async function getPricingForDocument(documentType) {
  const db = await getDb();
  if (!db) return void 0;
  const [row] = await db.select().from(pricing).where(eq(pricing.documentType, documentType)).limit(1);
  return row;
}
async function upsertDocumentPrice(documentType, amountKes, isActive = true) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.insert(pricing).values({ documentType, amountKes, isActive }).onConflictDoUpdate({ target: pricing.documentType, set: { amountKes, isActive, updatedAt: /* @__PURE__ */ new Date() } });
  return getPricingForDocument(documentType);
}
async function listPaymentSummary() {
  const db = await getDb();
  if (!db) return { counts: { pending: 0, success: 0, failed: 0 }, payments: [] };
  const rows = await db.select().from(purchases).orderBy(desc(purchases.createdAt)).limit(100);
  const counts = rows.reduce((result, row) => {
    result[row.status] += 1;
    return result;
  }, { pending: 0, success: 0, failed: 0 });
  return { counts, payments: rows };
}
async function promoteUserToAdmin(userId) {
  await ensureEmailAuthSchema();
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  await db.update(users).set({ role: "admin", updatedAt: /* @__PURE__ */ new Date() }).where(eq(users.id, userId));
}
async function ensureSiteSettingsSchema() {
  if (siteSettingsSchemaReady) return siteSettingsSchemaReady;
  siteSettingsSchemaReady = (async () => {
    const activePool = getPool();
    if (!activePool) throw new Error("DATABASE_URL is not configured.");
    await activePool.query(`CREATE TABLE IF NOT EXISTS "site_settings" ("key" TEXT PRIMARY KEY, "value" JSONB NOT NULL, "updated_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
  })().catch((error) => {
    siteSettingsSchemaReady = null;
    throw error;
  });
  return siteSettingsSchemaReady;
}
async function getSiteAppearance() {
  const activePool = getPool();
  if (!activePool) return null;
  await ensureSiteSettingsSchema();
  const result = await activePool.query(`SELECT "value" FROM "site_settings" WHERE "key" = $1 LIMIT 1`, ["auth_appearance"]);
  return result.rows[0]?.value ?? null;
}
async function saveSiteAppearance(value) {
  await ensureSiteSettingsSchema();
  const activePool = getPool();
  if (!activePool) throw new Error("Database is not available.");
  await activePool.query(
    `INSERT INTO "site_settings" ("key", "value", "updated_at") VALUES ($1, $2::jsonb, CURRENT_TIMESTAMP) ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value", "updated_at" = CURRENT_TIMESTAMP`,
    ["auth_appearance", JSON.stringify(value)]
  );
  return { success: true };
}
var IDLE_TIMEOUT_MS, pool, database, schemaReady, siteSettingsSchemaReady;
var init_db = __esm({
  "server/db.ts"() {
    "use strict";
    init_schema();
    init_env();
    IDLE_TIMEOUT_MS = 24e4;
    pool = null;
    database = null;
    schemaReady = null;
    siteSettingsSchemaReady = null;
  }
});

// server/_core/cookies.ts
function getSessionCookieOptions(_req) {
  return { httpOnly: true, path: "/", sameSite: "none", secure: true };
}
var init_cookies = __esm({
  "server/_core/cookies.ts"() {
    "use strict";
  }
});

// shared/_core/errors.ts
var HttpError, ForbiddenError;
var init_errors = __esm({
  "shared/_core/errors.ts"() {
    "use strict";
    HttpError = class extends Error {
      constructor(statusCode, message) {
        super(message);
        this.statusCode = statusCode;
        this.name = "HttpError";
      }
    };
    ForbiddenError = (msg) => new HttpError(403, msg);
  }
});

// server/_core/sdk.ts
import axios from "axios";
import { parse as parseCookieHeader } from "cookie";
import { SignJWT, jwtVerify } from "jose";
function buildCronUser(userInfo) {
  const now = /* @__PURE__ */ new Date();
  return {
    id: -1,
    openId: userInfo.openId,
    name: userInfo.name || "Manus Scheduled Task",
    email: null,
    loginMethod: null,
    role: "user",
    createdAt: now,
    updatedAt: now,
    lastSignedIn: now,
    taskUid: userInfo.taskUid ?? void 0,
    isCron: true
  };
}
var isNonEmptyString, EXCHANGE_TOKEN_PATH, GET_USER_INFO_PATH, GET_USER_INFO_WITH_JWT_PATH, OAuthService, createOAuthHttpClient, SDKServer, CRON_OPEN_ID_PREFIX, sdk;
var init_sdk = __esm({
  "server/_core/sdk.ts"() {
    "use strict";
    init_const();
    init_errors();
    init_db();
    init_env();
    isNonEmptyString = (value) => typeof value === "string" && value.length > 0;
    EXCHANGE_TOKEN_PATH = `/webdev.v1.WebDevAuthPublicService/ExchangeToken`;
    GET_USER_INFO_PATH = `/webdev.v1.WebDevAuthPublicService/GetUserInfo`;
    GET_USER_INFO_WITH_JWT_PATH = `/webdev.v1.WebDevAuthPublicService/GetUserInfoWithJwt`;
    OAuthService = class {
      constructor(client) {
        this.client = client;
        console.log("[OAuth] Initialized with baseURL:", ENV.oAuthServerUrl);
        if (!ENV.oAuthServerUrl) {
          console.error(
            "[OAuth] ERROR: MANUS_OAUTH_API_URL is not configured! Set MANUS_OAUTH_API_URL environment variable."
          );
        }
      }
      decodeState(state) {
        return decodeOAuthState(state).redirectUri;
      }
      async getTokenByCode(code, state) {
        const payload = {
          clientId: ENV.appId,
          grantType: "authorization_code",
          code,
          redirectUri: this.decodeState(state)
        };
        const { data } = await this.client.post(
          EXCHANGE_TOKEN_PATH,
          payload
        );
        return data;
      }
      async getUserInfoByToken(token) {
        const { data } = await this.client.post(
          GET_USER_INFO_PATH,
          {
            accessToken: token.accessToken
          }
        );
        return data;
      }
    };
    createOAuthHttpClient = () => axios.create({
      baseURL: ENV.oAuthServerUrl,
      timeout: AXIOS_TIMEOUT_MS
    });
    SDKServer = class {
      client;
      oauthService;
      constructor(client = createOAuthHttpClient()) {
        this.client = client;
        this.oauthService = new OAuthService(this.client);
      }
      deriveLoginMethod(platforms, fallback) {
        if (fallback && fallback.length > 0) return fallback;
        if (!Array.isArray(platforms) || platforms.length === 0) return null;
        const set = new Set(
          platforms.filter((p) => typeof p === "string")
        );
        if (set.has("REGISTERED_PLATFORM_EMAIL")) return "email";
        if (set.has("REGISTERED_PLATFORM_GOOGLE")) return "google";
        if (set.has("REGISTERED_PLATFORM_APPLE")) return "apple";
        if (set.has("REGISTERED_PLATFORM_MICROSOFT") || set.has("REGISTERED_PLATFORM_AZURE"))
          return "microsoft";
        if (set.has("REGISTERED_PLATFORM_GITHUB")) return "github";
        const first = Array.from(set)[0];
        return first ? first.toLowerCase() : null;
      }
      /**
       * Exchange OAuth authorization code for access token
       * @example
       * const tokenResponse = await sdk.exchangeCodeForToken(code, state);
       */
      async exchangeCodeForToken(code, state) {
        return this.oauthService.getTokenByCode(code, state);
      }
      /**
       * Get user information using access token
       * @example
       * const userInfo = await sdk.getUserInfo(tokenResponse.accessToken);
       */
      async getUserInfo(accessToken2) {
        const data = await this.oauthService.getUserInfoByToken({
          accessToken: accessToken2
        });
        const loginMethod = this.deriveLoginMethod(
          data?.platforms,
          data?.platform ?? data.platform ?? null
        );
        return {
          ...data,
          platform: loginMethod,
          loginMethod
        };
      }
      parseCookies(cookieHeader) {
        if (!cookieHeader) {
          return /* @__PURE__ */ new Map();
        }
        const parsed = parseCookieHeader(cookieHeader);
        return new Map(Object.entries(parsed));
      }
      getSessionSecret() {
        const secret = ENV.cookieSecret;
        if (!secret) throw new Error("MANUS_JWT_SECRET is unavailable");
        return new TextEncoder().encode(secret);
      }
      /**
       * Create a session token for a Manus user openId
       * @example
       * const sessionToken = await sdk.createSessionToken(userInfo.openId);
       */
      async createSessionToken(openId, options = {}) {
        return this.signSession(
          {
            openId,
            appId: ENV.appId,
            name: options.name || ""
          },
          options
        );
      }
      async signSession(payload, options = {}) {
        const issuedAt = Date.now();
        const expiresInMs = options.expiresInMs ?? ONE_YEAR_MS;
        const expirationSeconds = Math.floor((issuedAt + expiresInMs) / 1e3);
        const secretKey = this.getSessionSecret();
        return new SignJWT({
          openId: payload.openId,
          appId: payload.appId,
          name: payload.name
        }).setProtectedHeader({ alg: "HS256", typ: "JWT" }).setIssuedAt(Math.floor(issuedAt / 1e3)).setExpirationTime(expirationSeconds).sign(secretKey);
      }
      async verifySession(cookieValue) {
        if (!cookieValue) {
          console.warn("[Auth] Missing session cookie");
          return null;
        }
        try {
          const secretKey = this.getSessionSecret();
          const { payload } = await jwtVerify(cookieValue, secretKey, {
            algorithms: ["HS256"]
          });
          const { openId, appId, name } = payload;
          if (!isNonEmptyString(openId) || (!isNonEmptyString(appId) || appId !== ENV.appId) || typeof name !== "string") {
            console.warn("[Auth] Session payload missing required fields");
            return null;
          }
          return {
            openId,
            appId,
            name
          };
        } catch (error) {
          console.warn("[Auth] Session verification failed", String(error));
          return null;
        }
      }
      async getUserInfoWithJwt(jwtToken) {
        const payload = {
          jwtToken,
          projectId: ENV.appId
        };
        const { data } = await this.client.post(
          GET_USER_INFO_WITH_JWT_PATH,
          payload
        );
        const loginMethod = this.deriveLoginMethod(
          data?.platforms,
          data?.platform ?? data.platform ?? null
        );
        return {
          ...data,
          platform: loginMethod,
          loginMethod
        };
      }
      async authenticateRequest(req) {
        const cookies = this.parseCookies(req.headers.cookie);
        let sessionToken = cookies.get(COOKIE_NAME);
        if (!sessionToken && req.path.startsWith("/api/scheduled/")) {
          const ticket = cookies.get("app_session_id");
          const identity = await this.verifySession(ticket);
          if (identity?.openId.startsWith(CRON_OPEN_ID_PREFIX)) sessionToken = ticket;
        }
        if (!sessionToken) {
          const authHeader = req.headers.authorization;
          if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
            sessionToken = authHeader.slice(7);
          }
        }
        const session = await this.verifySession(sessionToken);
        if (!session) {
          throw ForbiddenError("Invalid session cookie");
        }
        if (session.openId.startsWith(CRON_OPEN_ID_PREFIX)) {
          const userInfo = await this.getUserInfoWithJwt(sessionToken ?? "");
          const taskUid = userInfo.taskUid ?? null;
          if (!taskUid) {
            throw ForbiddenError("Cron session missing task_uid");
          }
          return buildCronUser(userInfo);
        }
        const sessionUserId = session.openId;
        const signedInAt = /* @__PURE__ */ new Date();
        let user = await getUserByOpenId(sessionUserId);
        if (!user) {
          try {
            const userInfo = await this.getUserInfoWithJwt(sessionToken ?? "");
            await upsertUser({
              openId: userInfo.openId,
              name: userInfo.name || null,
              email: userInfo.email ?? null,
              loginMethod: userInfo.loginMethod ?? userInfo.platform ?? null,
              lastSignedIn: signedInAt
            });
            user = await getUserByOpenId(userInfo.openId);
          } catch (error) {
            console.error("[Auth] Failed to sync user from OAuth:", error);
            throw ForbiddenError("Failed to sync user info");
          }
        }
        if (!user) {
          throw ForbiddenError("User not found");
        }
        await upsertUser({
          openId: user.openId,
          lastSignedIn: signedInAt
        });
        return user;
      }
    };
    CRON_OPEN_ID_PREFIX = "cron_";
    sdk = new SDKServer();
  }
});

// server/_core/oauth.ts
import { parse as parseCookieHeader2 } from "cookie";
function getQueryParam(req, key) {
  const value = req.query[key];
  return typeof value === "string" ? value : void 0;
}
function registerOAuthRoutes(app) {
  app.get("/api/oauth/callback", async (req, res) => {
    const code = getQueryParam(req, "code");
    const state = getQueryParam(req, "state");
    if (!code || !state) {
      res.status(400).json({ error: "code and state are required" });
      return;
    }
    const { nonce } = decodeOAuthState(state);
    const expectedNonce = parseCookieHeader2(req.headers.cookie ?? "")[OAUTH_STATE_COOKIE];
    if (!nonce || nonce !== expectedNonce) {
      res.status(403).json({ error: "invalid oauth state" });
      return;
    }
    res.clearCookie(OAUTH_STATE_COOKIE, { path: "/", secure: true, sameSite: "none" });
    try {
      const tokenResponse = await sdk.exchangeCodeForToken(code, state);
      const userInfo = await sdk.getUserInfo(tokenResponse.accessToken);
      if (!userInfo.openId) {
        res.status(400).json({ error: "openId missing from user info" });
        return;
      }
      await upsertUser({
        openId: userInfo.openId,
        name: userInfo.name || null,
        email: userInfo.email ?? null,
        loginMethod: userInfo.loginMethod ?? userInfo.platform ?? null,
        lastSignedIn: /* @__PURE__ */ new Date()
      });
      const sessionToken = await sdk.createSessionToken(userInfo.openId, {
        name: userInfo.name || "",
        expiresInMs: ONE_YEAR_MS
      });
      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });
      res.redirect(302, "/");
    } catch (error) {
      console.error("[OAuth] Callback failed", error instanceof Error ? error.message : "unknown error");
      res.status(500).json({ error: "OAuth callback failed" });
    }
  });
}
var init_oauth = __esm({
  "server/_core/oauth.ts"() {
    "use strict";
    init_const();
    init_db();
    init_cookies();
    init_sdk();
  }
});

// server/_core/publicConfig.ts
function publicPlatformConfig(env = process.env) {
  return {
    projectId: env.MANUS_PROJECT_ID ?? "",
    oauthPortalUrl: env.MANUS_OAUTH_PORTAL_URL ?? "",
    apiUrl: env.MANUS_API_URL ?? "",
    apiBrowserKey: env.MANUS_API_BROWSER_KEY ?? ""
  };
}
function publicPlatformScript(env = process.env) {
  const json = JSON.stringify(publicPlatformConfig(env)).replaceAll("<", "\\u003c");
  return `window.__MANUS_CONFIG__=${json};`;
}
var init_publicConfig = __esm({
  "server/_core/publicConfig.ts"() {
    "use strict";
  }
});

// server/_core/notification.ts
import { TRPCError } from "@trpc/server";
async function notifyOwner(payload) {
  const { title, content } = validatePayload(payload);
  if (!ENV.forgeApiUrl) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Notification service URL is not configured."
    });
  }
  if (!ENV.forgeApiKey) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Notification service API key is not configured."
    });
  }
  const endpoint = buildEndpointUrl(ENV.forgeApiUrl);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        accept: "application/json",
        authorization: `Bearer ${ENV.forgeApiKey}`,
        "content-type": "application/json",
        "connect-protocol-version": "1"
      },
      body: JSON.stringify({ title, content })
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.warn(
        `[Notification] Failed to notify owner (${response.status} ${response.statusText})${detail ? `: ${detail}` : ""}`
      );
      return false;
    }
    return true;
  } catch (error) {
    console.warn("[Notification] Error calling notification service:", error);
    return false;
  }
}
var TITLE_MAX_LENGTH, CONTENT_MAX_LENGTH, trimValue, isNonEmptyString2, buildEndpointUrl, validatePayload;
var init_notification = __esm({
  "server/_core/notification.ts"() {
    "use strict";
    init_env();
    TITLE_MAX_LENGTH = 1200;
    CONTENT_MAX_LENGTH = 2e4;
    trimValue = (value) => value.trim();
    isNonEmptyString2 = (value) => typeof value === "string" && value.trim().length > 0;
    buildEndpointUrl = (baseUrl) => {
      const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
      return new URL(
        "webdevtoken.v1.WebDevService/SendNotification",
        normalizedBase
      ).toString();
    };
    validatePayload = (input) => {
      if (!isNonEmptyString2(input.title)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Notification title is required."
        });
      }
      if (!isNonEmptyString2(input.content)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Notification content is required."
        });
      }
      const title = trimValue(input.title);
      const content = trimValue(input.content);
      if (title.length > TITLE_MAX_LENGTH) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Notification title must be at most ${TITLE_MAX_LENGTH} characters.`
        });
      }
      if (content.length > CONTENT_MAX_LENGTH) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Notification content must be at most ${CONTENT_MAX_LENGTH} characters.`
        });
      }
      return { title, content };
    };
  }
});

// server/_core/trpc.ts
import { initTRPC, TRPCError as TRPCError2 } from "@trpc/server";
import superjson from "superjson";
var t, router, publicProcedure, requireUser, protectedProcedure, adminProcedure;
var init_trpc = __esm({
  "server/_core/trpc.ts"() {
    "use strict";
    init_const();
    t = initTRPC.context().create({
      transformer: superjson
    });
    router = t.router;
    publicProcedure = t.procedure;
    requireUser = t.middleware(async (opts) => {
      const { ctx, next } = opts;
      if (!ctx.user) {
        throw new TRPCError2({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
      }
      return next({
        ctx: {
          ...ctx,
          user: ctx.user
        }
      });
    });
    protectedProcedure = t.procedure.use(requireUser);
    adminProcedure = t.procedure.use(
      t.middleware(async (opts) => {
        const { ctx, next } = opts;
        if (!ctx.user || ctx.user.role !== "admin") {
          throw new TRPCError2({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
        }
        return next({
          ctx: {
            ...ctx,
            user: ctx.user
          }
        });
      })
    );
  }
});

// server/_core/systemRouter.ts
import { z } from "zod";
var systemRouter;
var init_systemRouter = __esm({
  "server/_core/systemRouter.ts"() {
    "use strict";
    init_notification();
    init_trpc();
    systemRouter = router({
      health: publicProcedure.input(
        z.object({
          timestamp: z.number().min(0, "timestamp cannot be negative")
        })
      ).query(() => ({
        ok: true
      })),
      notifyOwner: adminProcedure.input(
        z.object({
          title: z.string().min(1, "title is required"),
          content: z.string().min(1, "content is required")
        })
      ).mutation(async ({ input }) => {
        const delivered = await notifyOwner(input);
        return {
          success: delivered
        };
      })
    });
  }
});

// server/_core/diagnostics.ts
import { randomUUID } from "node:crypto";
function safeText(value, max = 220) {
  return String(value ?? "").replace(/[\r\n\t]+/g, " ").replace(/(bearer\s+)[^\s]+/ig, "$1[redacted]").replace(/(api[_-]?key|password|token|secret|authorization)=?\s*[:=]?\s*[^\s,;]+/ig, "$1=[redacted]").slice(0, max);
}
function recordDiagnostic(input) {
  const event = {
    id: randomUUID(),
    time: (/* @__PURE__ */ new Date()).toISOString(),
    level: input.level,
    category: input.category,
    event: safeText(input.event, 80),
    message: safeText(input.message),
    ...input.code ? { code: safeText(input.code, 80) } : {},
    ...input.status ? { status: input.status } : {},
    ...input.path ? { path: safeText(input.path, 120) } : {}
  };
  events.unshift(event);
  if (events.length > MAX_EVENTS) events.length = MAX_EVENTS;
  if (event.level !== "info") console.warn("[BRITECH_DIAGNOSTIC]", event);
}
function listDiagnostics(limit = 100, category) {
  const safeLimit = Math.max(1, Math.min(200, Math.floor(limit)));
  return events.filter((event) => !category || category === "all" || event.category === category).slice(0, safeLimit);
}
function clearDiagnostics() {
  const removed = events.length;
  events.length = 0;
  return removed;
}
var MAX_EVENTS, events;
var init_diagnostics = __esm({
  "server/_core/diagnostics.ts"() {
    "use strict";
    MAX_EVENTS = 300;
    events = [];
  }
});

// server/_core/aiProviders.ts
import { z as z2 } from "zod";
function buildPrompt(i) {
  return `Generate a classroom-ready ${i.docType} for BRITECH EDU RESOURCES.
Context: Curriculum section ${i.level}; Grade ${i.grade}; Pathway ${i.pathway || "Not applicable"}; Subject ${i.subject}; Term ${i.term}; Teaching weeks ${i.weeks}; School ${i.school || "Not provided"}; Teacher ${i.teacher || "Not provided"}; Additional instructions ${i.additionalInstructions || "None"}.
Requirements: ${guidance[i.docType] ?? `Create a professional ${i.docType} suitable for a Kenyan teacher.`}
Use professional English and Kenyan classroom context. Use markdown headings and tables where useful. Do not invent official curriculum strands, outcomes, policies or requirements not supplied. Where uncertain, label "Teacher verification required" and provide an editable placeholder. Keep activities practical, learner-centred, inclusive and competency-focused. Return only document content.`;
}
function getAIProviderStatus() {
  const ready = configured();
  return {
    provider: ready[0]?.name ?? "Built-in free document generator",
    configured: true,
    availableProviders: [...ready.map((p) => p.name), "Built-in free document generator"],
    configuredCount: ready.length,
    totalProviders: providers.length,
    fallbackEnabled: true,
    localFallback: true
  };
}
async function callProvider(p, prompt) {
  const key = process.env[p.key].trim();
  const signal = AbortSignal.timeout(5e4);
  let response;
  if (p.kind === "gemini") {
    response = await fetch(`${p.url}/${p.model}:generateContent?key=${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({ systemInstruction: { parts: [{ text: "You are a careful Kenyan CBE teaching-document assistant. Curriculum accuracy is more important than filling gaps." }] }, contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.35, maxOutputTokens: 6e3 } })
    });
  } else {
    response = await fetch(p.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...p.name === "OpenRouter" ? { "HTTP-Referer": "https://britech-edu-resources.vercel.app", "X-Title": "BRITECH EDU RESOURCES" } : {} },
      signal,
      body: JSON.stringify({ model: p.model, temperature: 0.35, max_tokens: 6e3, messages: [{ role: "system", content: "You are a careful Kenyan CBE teaching-document assistant. Curriculum accuracy is more important than filling gaps." }, { role: "user", content: prompt }] })
    });
  }
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    let code = "provider_error";
    try {
      const parsed = JSON.parse(body);
      code = parsed?.error?.code || parsed?.error?.type || parsed?.code || code;
    } catch {
    }
    throw Object.assign(new Error(`${p.name} returned HTTP ${response.status}`), { status: response.status, code });
  }
  const data = await response.json();
  const content = p.kind === "gemini" ? data?.candidates?.[0]?.content?.parts?.map((x) => x.text || "").join("\n") : data?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) throw new Error(`${p.name} returned an empty response`);
  return content.trim();
}
function localDocument(input) {
  const { level, grade, pathway, subject, docType, term, weeks, teacher, school, additionalInstructions } = input;
  const heading = `# ${docType}

**Learning level:** ${level}  
**Grade:** ${grade}  
**Pathway:** ${pathway || "Not applicable"}  
**Learning area/subject:** ${subject}  
**Term:** ${term}  
**Teaching weeks:** ${weeks}  
**School:** ${school || "To be completed"}  
**Teacher:** ${teacher || "To be completed"}
`;
  const note = "\n> **Curriculum accuracy note:** This document was produced by BRITECH's built-in offline template generator because no external AI service was available. Confirm the exact curriculum strand, sub-strand and official learning outcomes against the current KICD curriculum design before use. Replace editable prompts where necessary.\n";
  const table = (headers, rows) => [`| ${headers.join(" | ")} |`, `| ${headers.map(() => "---").join(" | ")} |`, ...rows.map((row) => `| ${row.map((x) => x.replace(/\\|/g, "/").replace(/\\n/g, " ")).join(" | ")} |`)].join("\n");
  const weeklyRows = Array.from({ length: weeks }, (_, index) => {
    const w = index + 1;
    return [String(w), "1", "Teacher to confirm", "Teacher to confirm", `By the end of the learning experience, learners should be able to explain, demonstrate or apply an aspect of ${subject} selected from the approved curriculum design.`, `Engage learners with a familiar local context; explore examples in pairs/groups; practise the skill; present findings; receive feedback.`, `How is this concept used in everyday life?`, "Communication; collaboration; critical thinking; creativity", "Inclusion; safety; environmental awareness where relevant", "Respect; responsibility; integrity", "Locally available materials; charts; textbooks; digital resources where available", "Observation; oral questions; learner tasks; exit ticket", ""];
  });
  let body = "";
  if (docType === "Schemes of Work" || docType === "Annual Teaching Plans") {
    body = `## Purpose and planning guidance
Plan learning progressively using the approved ${subject} curriculum design for ${grade}. Allocate lesson time according to the school timetable and learners' demonstrated needs.

## ${term} coverage plan

${table(["Week", "Lesson", "Strand", "Sub-strand", "Specific learning outcomes (verify)", "Learning experiences", "Key inquiry question", "Core competencies", "PCIs", "Values", "Resources", "Assessment", "Teacher reflection"], weeklyRows)}

## End-of-term reflection
- Concepts and skills adequately covered:
- Learners requiring additional support:
- Evidence of competency development:
- Adjustments for the next term:
`;
  } else if (docType === "Lesson Plans") {
    body = `## Lesson preparation
- **Strand/sub-strand:** To be selected from the approved curriculum design
- **Specific learning outcome:** By the end of the lesson, learners should be able to demonstrate or explain a selected concept/skill in ${subject}. (Teacher to verify exact wording.)
- ** Success criteria:** Learners can explain the idea, complete a relevant task and apply it to a familiar situation.
- **Resources:** Textbook, locally available materials, board, charts and learner exercise books.

## Lesson sequence

| Stage | Suggested time | Teacher activities | Learner activities | Assessment |
|---|---:|---|---|---|
| Introduction | 5 min | Connect the topic to prior learning and a familiar experience. | Share ideas and ask questions. | Diagnostic oral questions. |
| Exploration | 10 min | Demonstrate or present examples; guide safe investigation. | Observe, discuss and make predictions. | Targeted questions. |
| Development | 15 min | Model the key process and facilitate guided practice. | Work individually or collaboratively on tasks. | Observation and feedback. |
| Application | 7 min | Set a contextual problem or practical task. | Apply the learning and explain reasoning. | Task rubric/checklist. |
| Closure | 3 min | Summarise and assign a short follow-up task. | State what they learned and identify questions. | Exit ticket. |

## Differentiation and inclusion
- Provide worked examples, visuals and guided steps for learners needing support.
- Offer extension problems or independent investigation to learners ready for greater challenge.
- Use accessible language, varied participation methods and locally available resources.

## Teacher reflection
What worked? What evidence showed learning? Who needs support? What will be adjusted next lesson?
`;
  } else if (docType === "Lesson Notes") {
    body = `## Learning focus
Prepare notes on the specific concept in ${subject} selected from the approved ${grade} curriculum design.

## Key vocabulary
- **Term 1:** Definition to be completed from the approved textbook/curriculum source.
- **Term 2:** Definition to be completed from the approved textbook/curriculum source.
- **Term 3:** Definition to be completed from the approved textbook/curriculum source.

## Concept explanation
1. Introduce the concept using a familiar Kenyan context.
2. Explain the main principles in clear, sequenced steps.
3. Include labelled diagrams, worked examples or demonstrations where appropriate.
4. Connect the concept to practical applications and prior learning.

## Learner activity
Ask learners to discuss a real-life example, complete a short practical or written task, and explain their reasoning.

## Check for understanding
1. Define or describe the key concept in your own words.
2. Give one relevant example from everyday life.
3. Apply the concept to a new situation.

## Common misconceptions and correction
Record misconceptions observed during the lesson and address each using a counter-example, demonstration or guided practice.
`;
  } else if (docType === "Records of Work") {
    body = `## Record of curriculum implementation

${table(["Date", "Week", "Strand", "Sub-strand/topic", "Lesson/content covered", "Reference/resources", "Learner activities", "Assessment/evidence", "Teacher remarks"], weeklyRows.map((r, i) => ["To complete", r[0], r[2], r[3], "To be completed after teaching", "Approved curriculum design/textbook", "To be completed", "Learner work/observation", "To complete"]))}
`;
  } else {
    body = `## Purpose
This ${docType.toLowerCase()} supports teaching, learning and assessment in ${subject} for ${grade}. Adapt it to the specific strand, sub-strand, learner needs and school assessment policy.

## Preparation and implementation
1. Identify the relevant learning outcome from the approved curriculum design.
2. Prepare inclusive tasks and locally available learning resources.
3. Explain instructions and success criteria to learners.
4. Allow individual and collaborative participation as appropriate.
5. Collect evidence of learning and provide timely feedback.

## Editable activity / evidence template

${table(["Item", "Task / criterion", "Evidence to collect", "Teacher feedback / action"], Array.from({ length: Math.max(3, Math.min(weeks, 12)) }, (_, i) => [String(i + 1), "Insert curriculum-aligned task or criterion", "Learner response, observation or product", "Record feedback and next step"]))}

## Inclusion and learner support
Use clear instructions, varied examples, accessible materials and additional guided practice. Provide extension activities for learners who demonstrate readiness.

## Review
Record what learners achieved, areas requiring reinforcement and the next teaching action.
`;
  }
  return heading + "\n" + body + note + (additionalInstructions ? `
## Additional teacher instructions
${additionalInstructions}
` : "");
}
async function generateTeachingDocument(raw) {
  const input = inputSchema.parse(raw), ready = configured();
  if (!ready.length) {
    const content2 = localDocument(input);
    recordDiagnostic({ level: "info", category: "ai", event: "Built-in document generated", message: "No external AI key configured; generated with the free built-in template engine." });
    return { content: content2, provider: "Built-in free document generator", model: "local-template-v1" };
  }
  const failures = [];
  for (const provider of ready) {
    try {
      const content2 = await callProvider(provider, buildPrompt(input));
      recordDiagnostic({ level: "info", category: "ai", event: "Document generated", message: `Generation succeeded using ${provider.name}` });
      return { content: content2, provider: provider.name, model: provider.model };
    } catch (error) {
      const status = error?.status;
      const message = error instanceof Error ? error.message : "Unknown provider error";
      failures.push(message);
      recordDiagnostic({ level: "warning", category: "ai", event: "AI provider failed; trying fallback", message, code: String(error?.code || "provider_error"), status });
    }
  }
  const content = localDocument(input);
  recordDiagnostic({ level: "warning", category: "ai", event: "Using built-in generator fallback", message: `External AI providers failed (${failures.join("; ")}). A local editable document template was generated instead.` });
  return { content, provider: "Built-in free document generator (fallback)", model: "local-template-v1" };
}
var inputSchema, guidance, providers, configured;
var init_aiProviders = __esm({
  "server/_core/aiProviders.ts"() {
    "use strict";
    init_diagnostics();
    inputSchema = z2.object({
      level: z2.string().min(1).max(50),
      grade: z2.string().min(1).max(30),
      pathway: z2.string().max(60).optional(),
      subject: z2.string().min(1).max(120),
      docType: z2.string().min(1).max(100),
      term: z2.string().min(1).max(30),
      weeks: z2.coerce.number().int().min(1).max(52),
      teacher: z2.string().max(120).optional(),
      school: z2.string().max(160).optional(),
      additionalInstructions: z2.string().max(4e3).optional()
    });
    guidance = {
      "Schemes of Work": "Create a week-by-week scheme table with Week, Lesson, Strand, Sub-strand, Specific Learning Outcomes, Learning Experiences, Key Inquiry Questions, Core Competencies, PCIs, Values, Resources, Assessment, and Teacher Reflection columns.",
      "Lesson Plans": "Create a complete lesson plan with lesson details, specific learning outcomes, success criteria, resources, introduction, timed learning activities, differentiation, assessment for learning, closure, and teacher reflection.",
      "Lesson Notes": "Create structured teacher notes with key vocabulary, accurate explanations, worked examples, learner activities, misconceptions, checks for understanding, and a short assessment."
    };
    providers = [
      { name: "Groq", key: "GROQ_API_KEY", url: "https://api.groq.com/openai/v1/chat/completions", model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile", kind: "openai" },
      { name: "Google Gemini", key: "GEMINI_API_KEY", url: "https://generativelanguage.googleapis.com/v1beta/models", model: process.env.GEMINI_MODEL || "gemini-2.0-flash", kind: "gemini" },
      { name: "Cerebras", key: "CEREBRAS_API_KEY", url: "https://api.cerebras.ai/v1/chat/completions", model: process.env.CEREBRAS_MODEL || "llama-3.3-70b", kind: "openai" },
      { name: "SambaNova", key: "SAMBANOVA_API_KEY", url: "https://api.sambanova.ai/v1/chat/completions", model: process.env.SAMBANOVA_MODEL || "Meta-Llama-3.3-70B-Instruct", kind: "openai" },
      { name: "OpenRouter", key: "OPENROUTER_API_KEY", url: "https://openrouter.ai/api/v1/chat/completions", model: process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free", kind: "openai" },
      { name: "Hugging Face", key: "HUGGINGFACE_API_KEY", url: "https://router.huggingface.co/v1/chat/completions", model: process.env.HUGGINGFACE_MODEL || "meta-llama/Llama-3.3-70B-Instruct", kind: "openai" }
    ];
    configured = () => providers.filter((p) => Boolean(process.env[p.key]?.trim()));
  }
});

// server/_core/mpesa.ts
var mpesa_exports = {};
__export(mpesa_exports, {
  getDownloadContent: () => getDownloadContent,
  handleMpesaCallback: () => handleMpesaCallback,
  initiateTillStkPush: () => initiateTillStkPush,
  isMpesaConfigured: () => isMpesaConfigured,
  makeDownloadFile: () => makeDownloadFile,
  normalizeKenyanPhone: () => normalizeKenyanPhone
});
function config() {
  const environment = (process.env.MPESA_ENVIRONMENT ?? "production").toLowerCase();
  return {
    baseUrl: environment === "sandbox" ? "https://sandbox.safaricom.co.ke" : "https://api.safaricom.co.ke",
    consumerKey: process.env.MPESA_CONSUMER_KEY ?? "",
    consumerSecret: process.env.MPESA_CONSUMER_SECRET ?? "",
    passkey: process.env.MPESA_PASSKEY ?? "",
    shortcode: process.env.MPESA_SHORTCODE ?? process.env.MPESA_TILL_NUMBER ?? "",
    callbackUrl: process.env.MPESA_CALLBACK_URL ?? ""
  };
}
function normalizeKenyanPhone(value) {
  const compact = value.replace(/[\s-]/g, "");
  if (/^07\d{8}$/.test(compact) || /^01\d{8}$/.test(compact)) return `254${compact.slice(1)}`;
  if (/^254[17]\d{8}$/.test(compact)) return compact;
  if (/^\+254[17]\d{8}$/.test(compact)) return compact.slice(1);
  throw new Error("Enter a valid Kenyan M-Pesa number.");
}
function timestamp2() {
  const date = /* @__PURE__ */ new Date();
  return `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}${String(date.getHours()).padStart(2, "0")}${String(date.getMinutes()).padStart(2, "0")}${String(date.getSeconds()).padStart(2, "0")}`;
}
function isMpesaConfigured() {
  const value = config();
  return Boolean(value.consumerKey && value.consumerSecret && value.passkey && value.shortcode && value.callbackUrl);
}
async function accessToken() {
  const value = config();
  if (!value.consumerKey || !value.consumerSecret) throw new Error("M-Pesa Daraja credentials are not configured.");
  const response = await fetch(`${value.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, { headers: { Authorization: `Basic ${Buffer.from(`${value.consumerKey}:${value.consumerSecret}`).toString("base64")}` } });
  if (!response.ok) throw new Error("Safaricom authentication failed.");
  const body = await response.json();
  if (!body.access_token) throw new Error("Safaricom returned no access token.");
  return body.access_token;
}
async function initiateTillStkPush(input) {
  const value = config();
  if (!isMpesaConfigured()) throw new Error("M-Pesa Till payment is not configured on the server.");
  const phoneNumber = normalizeKenyanPhone(input.phoneNumber);
  const amount = Math.max(1, Math.round(Number(input.amountKes)));
  const transactionTimestamp = timestamp2();
  const token = await accessToken();
  const response = await fetch(`${value.baseUrl}/mpesa/stkpush/v1/processrequest`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      BusinessShortCode: value.shortcode,
      Password: Buffer.from(`${value.shortcode}${value.passkey}${transactionTimestamp}`).toString("base64"),
      Timestamp: transactionTimestamp,
      TransactionType: "CustomerBuyGoodsOnline",
      Amount: amount,
      PartyA: phoneNumber,
      PartyB: value.shortcode,
      PhoneNumber: phoneNumber,
      CallBackURL: value.callbackUrl,
      AccountReference: `BRITECH-${input.purchaseId}`,
      TransactionDesc: "BRITECH teaching document"
    })
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.ResponseCode !== "0" || !body.CheckoutRequestID) throw new Error(body.ResponseDescription || "Safaricom could not start the payment prompt.");
  return body;
}
async function handleMpesaCallback(payload) {
  const callback = payload?.Body?.stkCallback;
  if (!callback?.CheckoutRequestID) return { accepted: false };
  const purchase = await getPurchaseByCheckout(callback.CheckoutRequestID);
  if (!purchase) return { accepted: false };
  if (purchase.status === "success") return { accepted: true, duplicate: true };
  if (callback.ResultCode !== 0) {
    await updatePurchaseFromCallback({ checkoutRequestId: callback.CheckoutRequestID, status: "failed" });
    return { accepted: true, status: "failed" };
  }
  const items = callback.CallbackMetadata?.Item ?? [];
  const amount = Number(items.find((item) => item.Name === "Amount")?.Value ?? 0);
  const receipt = String(items.find((item) => item.Name === "MpesaReceiptNumber")?.Value ?? "");
  const phone = String(items.find((item) => item.Name === "PhoneNumber")?.Value ?? "");
  const phoneMatches = !phone || String(purchase.phoneNumber).endsWith(phone.slice(-9));
  if (amount !== Math.round(Number(purchase.amountKes)) || !receipt || !phoneMatches) {
    await updatePurchaseFromCallback({ checkoutRequestId: callback.CheckoutRequestID, status: "failed" });
    return { accepted: true, status: "failed" };
  }
  await updatePurchaseFromCallback({ checkoutRequestId: callback.CheckoutRequestID, status: "success", receipt });
  return { accepted: true, status: "success" };
}
async function getDownloadContent(purchaseId) {
  const result = await getPurchaseDownload(purchaseId);
  if (!result) return void 0;
  return { content: result.draft.content?.markdown ?? "", title: result.draft.title };
}
function makeDownloadFile(content, title) {
  const safeTitle = title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "britech-document";
  const escape = (value) => value.replace(/[&<>]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[character] ?? character);
  return { fileName: `${safeTitle}.doc`, body: `<html><head><meta charset="utf-8"><title>${escape(title)}</title></head><body><pre style="white-space:pre-wrap;font:14px Arial">${escape(content)}</pre></body></html>` };
}
var init_mpesa = __esm({
  "server/_core/mpesa.ts"() {
    "use strict";
    init_db();
  }
});

// server/routers.ts
import { z as z3 } from "zod";
var appRouter;
var init_routers = __esm({
  "server/routers.ts"() {
    "use strict";
    init_const();
    init_cookies();
    init_systemRouter();
    init_trpc();
    init_diagnostics();
    init_aiProviders();
    init_db();
    init_mpesa();
    appRouter = router({
      // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
      system: systemRouter,
      auth: router({
        me: publicProcedure.query((opts) => opts.ctx.user),
        logout: publicProcedure.mutation(({ ctx }) => {
          const cookieOptions = getSessionCookieOptions(ctx.req);
          ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
          return {
            success: true
          };
        })
      }),
      appearance: router({
        get: publicProcedure.query(async () => await getSiteAppearance()),
        update: adminProcedure.input(z3.object({
          tabMode: z3.enum(["specific", "rainbow", "gradual", "random"]),
          teacherColor: z3.string().regex(/^#[0-9a-fA-F]{6}$/),
          adminColor: z3.string().regex(/^#[0-9a-fA-F]{6}$/),
          registerColor: z3.string().regex(/^#[0-9a-fA-F]{6}$/),
          signInColor: z3.string().regex(/^#[0-9a-fA-F]{6}$/),
          resetColor: z3.string().regex(/^#[0-9a-fA-F]{6}$/),
          backgroundMode: z3.enum(["gradient", "solid", "rainbow"]),
          backgroundColor: z3.string().regex(/^#[0-9a-fA-F]{6}$/),
          backgroundAccent: z3.string().regex(/^#[0-9a-fA-F]{6}$/),
          cardColor: z3.string().regex(/^#[0-9a-fA-F]{6}$/)
        })).mutation(({ input }) => saveSiteAppearance(input))
      }),
      diagnostics: router({
        list: adminProcedure.input(z3.object({ limit: z3.number().int().min(1).max(200).default(100), category: z3.string().optional() }).optional()).query(({ input }) => ({
          events: listDiagnostics(input?.limit ?? 100, input?.category),
          note: "Runtime memory log. Entries may reset when a serverless instance restarts."
        })),
        clear: adminProcedure.mutation(() => ({ removed: clearDiagnostics() }))
      }),
      generation: router({
        providerStatus: publicProcedure.query(() => ({
          ...getAIProviderStatus()
        })),
        generate: publicProcedure.input(z3.object({
          level: z3.string().min(1).max(50),
          grade: z3.string().min(1).max(30),
          pathway: z3.string().max(60).optional(),
          subject: z3.string().min(1).max(120),
          docType: z3.string().min(1).max(100),
          term: z3.string().min(1).max(30),
          weeks: z3.number().int().min(1).max(52),
          teacher: z3.string().max(120).optional(),
          school: z3.string().max(160).optional(),
          additionalInstructions: z3.string().max(4e3).optional()
        })).mutation(({ input }) => generateTeachingDocument(input))
      }),
      payments: router({
        price: publicProcedure.input(z3.object({ documentType: z3.string().min(1).max(100) })).query(({ input }) => getPricingForDocument(input.documentType)),
        configuration: publicProcedure.query(() => ({ configured: isMpesaConfigured() })),
        initiate: publicProcedure.input(z3.object({ documentType: z3.string().min(1).max(100), level: z3.string().min(1).max(40), grade: z3.string().min(1).max(20), pathway: z3.string().max(50).optional(), subject: z3.string().min(1).max(100), title: z3.string().min(1).max(255), content: z3.string().min(1), phoneNumber: z3.string().min(9).max(20) })).mutation(async ({ input, ctx }) => {
          const configuredPrice = await getPricingForDocument(input.documentType);
          if (!configuredPrice?.isActive) throw new Error("This document type is not currently available for purchase.");
          const purchase = await createDocumentPurchase({ ...input, userId: ctx.user?.id, amountKes: configuredPrice.amountKes });
          try {
            const stk = await initiateTillStkPush({ purchaseId: purchase.purchaseId, amountKes: configuredPrice.amountKes, phoneNumber: input.phoneNumber });
            await attachPurchaseCheckout(purchase.purchaseId, stk.CheckoutRequestID, stk.MerchantRequestID);
            return { ...purchase, checkoutRequestId: stk.CheckoutRequestID, message: stk.ResponseDescription ?? "Payment prompt sent." };
          } catch (error) {
            throw new Error(error instanceof Error ? error.message : "Unable to start the M-Pesa payment.");
          }
        }),
        status: publicProcedure.input(z3.object({ purchaseId: z3.number().int().positive() })).query(({ input }) => getPurchaseStatus(input.purchaseId)),
        adminSummary: adminProcedure.query(() => listPaymentSummary()),
        updatePrice: adminProcedure.input(z3.object({ documentType: z3.string().min(1).max(100), amountKes: z3.string().regex(/^\d+(\.\d{1,2})?$/), isActive: z3.boolean() })).mutation(({ input }) => upsertDocumentPrice(input.documentType, input.amountKes, input.isActive))
      })
      // TODO: add feature routers here, e.g.
      // todo: router({
      //   list: protectedProcedure.query(({ ctx }) =>
      //     db.getUserTodos(ctx.user.id)
      //   ),
      // }),
    });
  }
});

// server/_core/context.ts
async function createContext(opts) {
  let user = null;
  try {
    user = await sdk.authenticateRequest(opts.req);
  } catch (error) {
    user = null;
  }
  return {
    req: opts.req,
    res: opts.res,
    user
  };
}
var init_context = __esm({
  "server/_core/context.ts"() {
    "use strict";
    init_sdk();
  }
});

// server/_core/storageProxy.ts
function isStorageGatewayKeyAllowed(rawKey, modeRaw) {
  if (!rawKey) return false;
  let current = rawKey;
  for (let i = 0; i < 3; i++) {
    let decoded = current;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      return false;
    }
    const cleaned = decoded.replace(/^\/+/, "");
    if (!cleaned || cleaned.includes("\\") || cleaned.includes("\0")) return false;
    const segs = cleaned.split("/");
    if (segs.some((seg) => !seg || seg === "." || seg === "..")) return false;
    if (segs[0].toLowerCase() === "private") return false;
    if (decoded === current) break;
    current = decoded;
  }
  const normalized = current.replace(/^\/+/, "");
  const mode = (modeRaw ?? "").trim();
  if (mode === "" || mode === "legacy_all") return true;
  if (mode === "strict_public_only") return normalized.startsWith("public/");
  return false;
}
function registerStorageProxy(app) {
  app.get("/manus-storage/*", async (req, res) => {
    const key = req.params[0];
    if (!key) {
      res.status(400).send("Missing storage key");
      return;
    }
    if (!isStorageGatewayKeyAllowed(key, process.env.MANUS_STORAGE_GATEWAY_MODE)) {
      res.set("Cache-Control", "no-store");
      res.status(404).send("Not Found");
      return;
    }
    if (!ENV.forgeApiUrl || !ENV.forgeApiKey) {
      res.status(500).send("Storage proxy not configured");
      return;
    }
    try {
      const forgeUrl = new URL(
        "v1/storage/presign/get",
        ENV.forgeApiUrl.replace(/\/+$/, "") + "/"
      );
      forgeUrl.searchParams.set("path", key);
      const forgeResp = await fetch(forgeUrl, {
        headers: { Authorization: `Bearer ${ENV.forgeApiKey}` }
      });
      if (!forgeResp.ok) {
        const body = await forgeResp.text().catch(() => "");
        console.error(`[StorageProxy] forge error: ${forgeResp.status} ${body}`);
        res.status(502).send("Storage backend error");
        return;
      }
      const { url } = await forgeResp.json();
      if (!url) {
        res.status(502).send("Empty signed URL from backend");
        return;
      }
      res.set("Cache-Control", "no-store");
      res.redirect(307, url);
    } catch (err) {
      console.error("[StorageProxy] failed:", err);
      res.status(502).send("Storage proxy error");
    }
  });
}
var init_storageProxy = __esm({
  "server/_core/storageProxy.ts"() {
    "use strict";
    init_env();
  }
});

// server/_core/emailAuth.ts
var emailAuth_exports = {};
__export(emailAuth_exports, {
  loginWithTemporaryPassword: () => loginWithTemporaryPassword,
  registerTeacher: () => registerTeacher,
  requestTemporaryPassword: () => requestTemporaryPassword
});
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}
function configuredAdminEmail() {
  return (process.env.BRITECH_ADMIN_EMAIL ?? "").trim().toLowerCase();
}
async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, 64);
  return `${salt.toString("base64url")}.${derived.toString("base64url")}`;
}
async function verifyPassword(password, encoded) {
  const [saltText, hashText] = encoded.split(".");
  if (!saltText || !hashText) return false;
  try {
    const salt = Buffer.from(saltText, "base64url");
    const expected = Buffer.from(hashText, "base64url");
    const actual = await scrypt(password, salt, expected.length);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}
function generateTemporaryPassword() {
  return randomBytes(10).toString("base64url").slice(0, 12);
}
async function sendTemporaryPasswordEmail(email, password, role) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    throw new Error("Email delivery is not configured. Set RESEND_API_KEY and EMAIL_FROM.");
  }
  const appUrl = process.env.APP_URL ?? "https://britech-edu-resources.vercel.app";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [email],
      subject: "Your BRITECH EDU RESOURCES temporary password",
      text: `Use this temporary ${role === "admin" ? "administrator" : "teacher"} password to sign in to BRITECH EDU RESOURCES.

TEMPORARY PASSWORD:
${password}

Copy the password above and paste it into the sign-in form. It expires in 15 minutes.
Sign in at ${appUrl}.
Never share this password.`,
      html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#172033"><p>Use this temporary ${role === "admin" ? "administrator" : "teacher"} password to sign in to <strong>BRITECH EDU RESOURCES</strong>.</p><p style="margin-bottom:8px"><strong>TEMPORARY PASSWORD</strong></p><p style="margin:0 0 18px;padding:14px 16px;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:8px;font-family:monospace;font-size:20px;font-weight:700;letter-spacing:1px;word-break:break-all">${password}</p><p>Copy the password above and paste it into the sign-in form. It expires in 15 minutes.</p><p>Sign in at <a href="${appUrl}">${appUrl}</a>.</p><p>Never share this password.</p></div>`
    })
  });
  if (!response.ok) throw new Error(`Email provider rejected the message (${response.status}).`);
}
async function requestTemporaryPassword(emailInput, roleInput) {
  const email = normalizeEmail(emailInput);
  const role = roleInput === "admin" ? "admin" : "user";
  if (!EMAIL_RE.test(email)) throw new Error("Enter a valid email address.");
  let existing = await getUserByEmail(email);
  const adminEmail = configuredAdminEmail();
  if (role === "admin") {
    if (!adminEmail || email !== adminEmail) {
      throw new Error("This email is not authorized for administrator access.");
    }
    if (!existing) {
      existing = await createEmailUser(email, email.split("@")[0], "admin");
    } else if (existing.role !== "admin") {
      await promoteUserToAdmin(existing.id);
      existing = await getUserByEmail(email);
    }
  } else if (!existing) {
    existing = await createEmailUser(email, email.split("@")[0], "user");
  }
  const user = existing;
  if (!user) throw new Error("Unable to create the account.");
  if (role === "admin" && user.role !== "admin") throw new Error("This account is not an administrator.");
  const password = generateTemporaryPassword();
  await setTemporaryPassword(user.id, await hashPassword(password), new Date(Date.now() + TEMP_PASSWORD_TTL_MS));
  await sendTemporaryPasswordEmail(email, password, role);
  return { ok: true, expiresInMinutes: 15 };
}
async function registerTeacher(emailInput, nameInput, referralInput) {
  const email = normalizeEmail(emailInput);
  const name = typeof nameInput === "string" ? nameInput.trim().slice(0, 120) : "";
  const referredByCode = typeof referralInput === "string" ? referralInput.trim().slice(0, 32) : "";
  if (!EMAIL_RE.test(email)) throw new Error("Enter a valid email address.");
  if (name.length < 2) throw new Error("Enter your name.");
  if (await getUserByEmail(email)) throw new Error("An account with this email already exists. Request a temporary password instead.");
  const user = await createEmailUser(email, name, "user", referredByCode || void 0);
  if (!user) throw new Error("Unable to create the account.");
  const password = generateTemporaryPassword();
  await setTemporaryPassword(user.id, await hashPassword(password), new Date(Date.now() + TEMP_PASSWORD_TTL_MS));
  await sendTemporaryPasswordEmail(email, password, "user");
  return { ok: true, expiresInMinutes: 15 };
}
async function loginWithTemporaryPassword(req, res, emailInput, passwordInput, roleInput) {
  const email = normalizeEmail(emailInput);
  const password = typeof passwordInput === "string" ? passwordInput : "";
  const role = roleInput === "admin" ? "admin" : "user";
  const user = await getUserByEmail(email);
  const valid = Boolean(user?.passwordHash && user.passwordExpiresAt && user.passwordExpiresAt.getTime() > Date.now() && await verifyPassword(password, user.passwordHash));
  if (!valid || (role === "admin" ? user?.role !== "admin" : user?.role === "admin")) {
    return res.status(401).json({ error: "Invalid or expired temporary password." });
  }
  const token = await sdk.createSessionToken(user.openId, { name: user.name ?? email });
  res.cookie(COOKIE_NAME, token, getSessionCookieOptions(req));
  return res.json({ ok: true, mustChangePassword: Boolean(user.mustChangePassword) });
}
var scrypt, TEMP_PASSWORD_TTL_MS, EMAIL_RE;
var init_emailAuth = __esm({
  "server/_core/emailAuth.ts"() {
    "use strict";
    init_const();
    init_db();
    init_sdk();
    init_cookies();
    scrypt = promisify(scryptCallback);
    TEMP_PASSWORD_TTL_MS = 15 * 60 * 1e3;
    EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  }
});

// server/_core/app.ts
var app_exports = {};
__export(app_exports, {
  createApp: () => createApp
});
import express from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
function createApp() {
  const app = express();
  app.use(express.json({ limit: "50mb" }));
  app.use((req, res, next) => {
    const started = Date.now();
    res.on("finish", () => {
      if (!req.path.startsWith("/api/") || req.path === "/api/health" || res.statusCode < 400) return;
      const path = req.path.replace(/\?.*$/, "");
      const category = path.includes("auth") ? "auth" : /payment|mpesa|daraja/i.test(path) ? "payment" : path.includes("trpc") ? "api" : "system";
      recordDiagnostic({
        level: res.statusCode >= 500 ? "error" : "warning",
        category,
        event: "API request failed",
        message: `${req.method} ${path} returned HTTP ${res.statusCode} after ${Date.now() - started}ms`,
        status: res.statusCode,
        path
      });
    });
    next();
  });
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });
  app.post("/api/mpesa/callback", async (req, res) => {
    try {
      const { handleMpesaCallback: handleMpesaCallback2 } = await Promise.resolve().then(() => (init_mpesa(), mpesa_exports));
      const result = await handleMpesaCallback2(req.body);
      res.json({ ResultCode: 0, ResultDesc: result.accepted ? "Accepted" : "Ignored" });
    } catch (error) {
      recordDiagnostic({ level: "error", category: "payment", event: "M-Pesa callback processing failed", message: error instanceof Error ? error.message : "Unknown callback error", path: "/api/mpesa/callback" });
      res.json({ ResultCode: 0, ResultDesc: "Accepted" });
    }
  });
  app.get("/api/payments/download/:purchaseId", async (req, res) => {
    try {
      const purchaseId = Number(req.params.purchaseId);
      if (!Number.isInteger(purchaseId) || purchaseId < 1) return res.status(400).json({ error: "Invalid purchase ID." });
      const { getDownloadContent: getDownloadContent2, makeDownloadFile: makeDownloadFile2 } = await Promise.resolve().then(() => (init_mpesa(), mpesa_exports));
      const document = await getDownloadContent2(purchaseId);
      if (!document) return res.status(403).json({ error: "Payment has not been verified yet." });
      const file = makeDownloadFile2(document.content, document.title);
      res.setHeader("Content-Disposition", `attachment; filename="${file.fileName}"`);
      res.type("application/msword").send(file.body);
    } catch (error) {
      recordDiagnostic({ level: "error", category: "payment", event: "Protected download failed", message: error instanceof Error ? error.message : "Unknown download error", path: "/api/payments/download" });
      res.status(500).json({ error: "Unable to prepare the document download." });
    }
  });
  registerStorageProxy(app);
  registerOAuthRoutes(app);
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { registerTeacher: registerTeacher2 } = await Promise.resolve().then(() => (init_emailAuth(), emailAuth_exports));
      const result = await registerTeacher2(req.body?.email, req.body?.name, req.body?.referralCode);
      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create the account.";
      recordDiagnostic({ level: "error", category: "auth", event: "Teacher registration failed", message, path: "/api/auth/register" });
      res.status(400).json({ error: message });
    }
  });
  app.post("/api/auth/request-temporary-password", async (req, res) => {
    try {
      const { requestTemporaryPassword: requestTemporaryPassword2 } = await Promise.resolve().then(() => (init_emailAuth(), emailAuth_exports));
      const result = await requestTemporaryPassword2(req.body?.email, req.body?.role);
      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to send a temporary password.";
      recordDiagnostic({ level: "error", category: "email", event: "Password email failed", message, path: "/api/auth/request-temporary-password" });
      res.status(400).json({ error: message });
    }
  });
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { loginWithTemporaryPassword: loginWithTemporaryPassword2 } = await Promise.resolve().then(() => (init_emailAuth(), emailAuth_exports));
      await loginWithTemporaryPassword2(req, res, req.body?.email, req.body?.password, req.body?.role);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown sign-in error";
      recordDiagnostic({ level: "error", category: "auth", event: "Login failed", message, path: "/api/auth/login" });
      res.status(401).json({ error: "Unable to sign in with the temporary password." });
    }
  });
  app.use(
    "/api/trpc",
    createExpressMiddleware({ router: appRouter, createContext })
  );
  return app;
}
var init_app = __esm({
  "server/_core/app.ts"() {
    "use strict";
    init_oauth();
    init_publicConfig();
    init_routers();
    init_context();
    init_storageProxy();
    init_diagnostics();
  }
});

// server/_core/vercelHandler.ts
var appPromise = Promise.resolve().then(() => (init_app(), app_exports)).then(({ createApp: createApp2 }) => createApp2());
async function handler(req, res) {
  try {
    const app = await appPromise;
    return app(req, res);
  } catch (error) {
    console.error("[Vercel API] Failed to initialize application", error);
    return res.status(500).json({ error: "API initialization failed." });
  }
}
export {
  handler as default
};
