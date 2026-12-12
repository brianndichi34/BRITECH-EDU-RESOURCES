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
import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, decimal, boolean, json } from "drizzle-orm/mysql-core";
var users, curriculumResources, documentDrafts, pricing, purchases, aiProviders;
var init_schema = __esm({
  "drizzle/schema.ts"() {
    "use strict";
    users = mysqlTable("users", {
      id: int("id").autoincrement().primaryKey(),
      openId: varchar("openId", { length: 64 }).notNull().unique(),
      name: text("name"),
      email: varchar("email", { length: 320 }),
      loginMethod: varchar("loginMethod", { length: 128 }),
      passwordHash: varchar("passwordHash", { length: 255 }),
      passwordExpiresAt: timestamp("passwordExpiresAt"),
      mustChangePassword: boolean("mustChangePassword").default(false).notNull(),
      role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
      createdAt: timestamp("createdAt").defaultNow().notNull(),
      updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
      lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull()
    });
    curriculumResources = mysqlTable("curriculum_resources", {
      id: int("id").autoincrement().primaryKey(),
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
      createdAt: timestamp("createdAt").defaultNow().notNull(),
      updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
    });
    documentDrafts = mysqlTable("document_drafts", {
      id: int("id").autoincrement().primaryKey(),
      userId: int("userId"),
      documentType: varchar("documentType", { length: 100 }).notNull(),
      level: varchar("level", { length: 40 }).notNull(),
      grade: varchar("grade", { length: 20 }).notNull(),
      pathway: varchar("pathway", { length: 50 }),
      subject: varchar("subject", { length: 100 }).notNull(),
      title: varchar("title", { length: 255 }).notNull(),
      content: json("content").notNull(),
      status: mysqlEnum("status", ["draft", "generated", "purchased"]).default("draft").notNull(),
      createdAt: timestamp("createdAt").defaultNow().notNull(),
      updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull()
    });
    pricing = mysqlTable("pricing", { id: int("id").autoincrement().primaryKey(), documentType: varchar("documentType", { length: 100 }).notNull().unique(), amountKes: decimal("amountKes", { precision: 10, scale: 2 }).notNull(), isActive: boolean("isActive").default(true).notNull(), updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull() });
    purchases = mysqlTable("purchases", { id: int("id").autoincrement().primaryKey(), userId: int("userId"), draftId: int("draftId").notNull(), phoneNumber: varchar("phoneNumber", { length: 20 }).notNull(), amountKes: decimal("amountKes", { precision: 10, scale: 2 }).notNull(), status: mysqlEnum("status", ["pending", "success", "failed"]).default("pending").notNull(), merchantReference: varchar("merchantReference", { length: 100 }), checkoutRequestId: varchar("checkoutRequestId", { length: 120 }), mpesaReceipt: varchar("mpesaReceipt", { length: 80 }), createdAt: timestamp("createdAt").defaultNow().notNull(), verifiedAt: timestamp("verifiedAt") });
    aiProviders = mysqlTable("ai_providers", { id: int("id").autoincrement().primaryKey(), name: varchar("name", { length: 40 }).notNull().unique(), model: varchar("model", { length: 100 }), isActive: boolean("isActive").default(false).notNull(), isDefault: boolean("isDefault").default(false).notNull(), usageLimit: int("usageLimit"), createdAt: timestamp("createdAt").defaultNow().notNull(), updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull() });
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
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
function isConnectionLost(error) {
  const code = error?.code;
  return typeof code === "string" && CONNECTION_LOST_CODES.has(code);
}
function isReadStatement(query) {
  const sql2 = typeof query === "string" ? query : query?.sql;
  return typeof sql2 === "string" && /^\s*(select|show)\b/i.test(sql2);
}
function createDb(uri) {
  const pool = mysql.createPool({
    uri,
    connectionLimit: 10,
    // mysql2 closes idle connections only when maxIdle is below connectionLimit.
    maxIdle: 5,
    idleTimeout: IDLE_TIMEOUT_MS
  });
  for (const method of ["query", "execute"]) {
    const run = pool[method].bind(pool);
    const runWithRetry = async (...args) => {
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
async function getDb() {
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
async function upsertUser(user) {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }
  const db = await getDb();
  if (!db) {
    throw new Error("Database is not available");
  }
  try {
    const values = {
      openId: user.openId
    };
    const updateSet = {};
    const textFields = ["name", "email", "loginMethod"];
    const assignNullable = (field) => {
      const value = user[field];
      if (value === void 0) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };
    textFields.forEach(assignNullable);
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
    if (!values.lastSignedIn) {
      values.lastSignedIn = /* @__PURE__ */ new Date();
    }
    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = /* @__PURE__ */ new Date();
    }
    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}
async function getUserByOpenId(openId) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return void 0;
  }
  await ensureEmailAuthSchema(db);
  const result = await selectUser(db, eq(users.openId, openId));
  return result.length > 0 ? result[0] : void 0;
}
async function getUserByEmail(email) {
  const db = await getDb();
  if (!db) return void 0;
  await ensureEmailAuthSchema(db);
  const result = await selectUser(db, eq(users.email, email));
  return result[0];
}
async function ensureEmailAuthSchema(db) {
  if (_emailAuthSchemaReady || !_emailAuthSchemaSupported) return;
  const addColumn = async (statement) => {
    try {
      await db.execute(statement);
    } catch (error) {
      const root = error?.cause ?? error;
      if (root?.code === "ER_DUP_FIELDNAME") return;
      throw error;
    }
  };
  try {
    await addColumn(sql`ALTER TABLE users ADD COLUMN passwordHash varchar(255)`);
    await addColumn(sql`ALTER TABLE users ADD COLUMN passwordExpiresAt timestamp`);
    await addColumn(sql`ALTER TABLE users ADD COLUMN mustChangePassword boolean NOT NULL DEFAULT false`);
    _emailAuthSchemaReady = true;
  } catch (error) {
    _emailAuthSchemaSupported = false;
    console.warn("[Database] Password columns unavailable; using legacy auth metadata.");
  }
}
async function setTemporaryPassword(userId, passwordHash, expiresAt) {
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
async function selectUser(db, condition) {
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
    lastSignedIn: users.lastSignedIn
  }).from(users).where(condition).limit(1);
  return rows.map((user) => {
    const match = user.loginMethod?.match(/(?:^|\|)tp:([^:|]+):([0-9]+):([01])/);
    return {
      ...user,
      passwordHash: match?.[1] ?? null,
      passwordExpiresAt: match ? new Date(Number(match[2])) : null,
      mustChangePassword: match?.[3] === "1"
    };
  });
}
async function createEmailUser(email, name, role, referredByCode) {
  const db = await getDb();
  if (!db) throw new Error("Database is not available");
  const openId = `email:${email}`;
  const loginMethod = referredByCode ? `temporary-password|ref:${referredByCode.slice(0, 24)}` : "temporary-password";
  await db.insert(users).values({ openId, email, name, role, loginMethod });
  return getUserByOpenId(openId);
}
var IDLE_TIMEOUT_MS, CONNECTION_LOST_CODES, _db, _emailAuthSchemaReady, _emailAuthSchemaSupported;
var init_db = __esm({
  "server/db.ts"() {
    "use strict";
    init_schema();
    init_env();
    IDLE_TIMEOUT_MS = 24e4;
    CONNECTION_LOST_CODES = /* @__PURE__ */ new Set(["PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EPIPE"]);
    _db = null;
    _emailAuthSchemaReady = false;
    _emailAuthSchemaSupported = true;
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
      async getUserInfo(accessToken) {
        const data = await this.oauthService.getUserInfoByToken({
          accessToken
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
  const json2 = JSON.stringify(publicPlatformConfig(env)).replaceAll("<", "\\u003c");
  return `window.__MANUS_CONFIG__=${json2};`;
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

// server/_core/deepseek.ts
import { z as z2 } from "zod";
function getConfig() {
  const apiKey = (process.env.DEEPSEEK_API_KEY ?? "").trim();
  const baseUrl = (process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com").replace(/\/$/, "");
  const model = (process.env.DEEPSEEK_MODEL ?? "deepseek-chat").trim();
  return { apiKey, baseUrl, model };
}
function buildPrompt(input) {
  const guidance = documentGuidance[input.docType] ?? `Create a professional ${input.docType} suitable for a Kenyan teacher.`;
  return `Generate a classroom-ready ${input.docType} for BRITECH EDU RESOURCES.

Context:
- Curriculum section: ${input.level}
- Grade: ${input.grade}
- Pathway: ${input.pathway || "Not applicable"}
- Subject or learning area: ${input.subject}
- Academic term: ${input.term}
- Number of teaching weeks: ${input.weeks}
- School: ${input.school || "Not provided"}
- Teacher: ${input.teacher || "Not provided"}
- Additional instructions: ${input.additionalInstructions || "None"}

Requirements:
${guidance}
- Use clear professional English and Kenyan classroom context.
- Use markdown headings and tables where useful.
- Do not invent or claim an official strand, sub-strand, outcome, policy, or curriculum requirement that is not supplied in the prompt.
- Where official curriculum detail is uncertain, label it as "Teacher verification required" and provide a sensible editable placeholder instead of presenting it as official.
- Keep activities practical, learner-centred, inclusive, and competency-focused.
- Make the output useful for direct editing and later Word/PDF export.
- Return only the document content, without commentary about being an AI.`;
}
async function generateTeachingDocument(rawInput) {
  const input = deepSeekInput.parse(rawInput);
  const { apiKey, baseUrl, model } = getConfig();
  if (!apiKey) {
    throw new Error("DeepSeek generation is not configured. Add DEEPSEEK_API_KEY in the server environment.");
  }
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model,
      temperature: 0.35,
      max_tokens: 6e3,
      messages: [
        {
          role: "system",
          content: "You are a careful Kenyan CBE teaching-document assistant. Curriculum accuracy is more important than filling gaps."
        },
        { role: "user", content: buildPrompt(input) }
      ]
    })
  });
  if (!response.ok) {
    const providerMessage = await response.text().catch(() => "");
    console.error("[DeepSeek] Provider request failed", response.status, providerMessage.slice(0, 500));
    throw new Error("DeepSeek could not generate the document. Please try again.");
  }
  const payload = await response.json();
  const content = payload.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("DeepSeek returned an empty document. Please try again.");
  }
  return { content: content.trim(), provider: "DeepSeek", model };
}
function isDeepSeekConfigured() {
  return Boolean(getConfig().apiKey);
}
var deepSeekInput, documentGuidance;
var init_deepseek = __esm({
  "server/_core/deepseek.ts"() {
    "use strict";
    deepSeekInput = z2.object({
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
    documentGuidance = {
      "Schemes of Work": "Create a week-by-week scheme table with Week, Lesson, Strand, Sub-strand, Specific Learning Outcomes, Learning Experiences, Key Inquiry Questions, Core Competencies, PCIs, Values, Resources, Assessment, and Teacher Reflection columns.",
      "Lesson Plans": "Create a complete lesson plan with lesson details, specific learning outcomes, success criteria, resources, introduction, timed learning activities, differentiation, assessment for learning, closure, and teacher reflection.",
      "Lesson Notes": "Create structured teacher notes with key vocabulary, accurate explanations, worked examples, learner activities, misconceptions, checks for understanding, and a short assessment."
    };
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
    init_deepseek();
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
      generation: router({
        providerStatus: publicProcedure.query(() => ({
          provider: "DeepSeek",
          model: process.env.DEEPSEEK_MODEL ?? "deepseek-chat",
          configured: isDeepSeekConfigured()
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
      text: `Use this temporary ${role === "admin" ? "administrator" : "teacher"} password to sign in to BRITECH EDU RESOURCES: ${password}

It expires in 15 minutes. Sign in at ${appUrl}. Never share this password.`
    })
  });
  if (!response.ok) throw new Error(`Email provider rejected the message (${response.status}).`);
}
async function requestTemporaryPassword(emailInput, roleInput) {
  const email = normalizeEmail(emailInput);
  const role = roleInput === "admin" ? "admin" : "user";
  if (!EMAIL_RE.test(email)) throw new Error("Enter a valid email address.");
  const existing = await getUserByEmail(email);
  const adminEmail = configuredAdminEmail();
  if (role === "admin" && existing?.role !== "admin" && email !== adminEmail) {
    throw new Error("This email is not authorized for administrator access.");
  }
  let user = existing;
  if (!user) {
    if (role === "admin") throw new Error("Administrator account does not exist yet.");
    user = await createEmailUser(email, email.split("@")[0], "user");
  }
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
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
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
      res.status(400).json({ error: message });
    }
  });
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { loginWithTemporaryPassword: loginWithTemporaryPassword2 } = await Promise.resolve().then(() => (init_emailAuth(), emailAuth_exports));
      await loginWithTemporaryPassword2(req, res, req.body?.email, req.body?.password, req.body?.role);
    } catch {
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
