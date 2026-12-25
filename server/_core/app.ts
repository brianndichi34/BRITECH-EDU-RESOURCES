import express from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerGoogleAuthRoutes } from "./googleAuth";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { registerStorageProxy } from "./storageProxy";
import { recordDiagnostic } from "./diagnostics";

/** Build the API app without binding a port, for local and serverless runtimes. */
export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      "Cross-Origin-Resource-Policy": "same-site",
    });
    next();
  });
  // CSRF/Origin defence for state-changing API calls (M-Pesa callback and
  // OAuth callbacks are server-to-server / top-level GETs, excluded).
  app.use((req, res, next) => {
    if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return next();
    if (req.path.includes("/mpesa/callback") || req.path.includes("/payments/mpesa/callback")) return next();
    const origin = req.headers.origin;
    if (!origin) return next();
    let host = ""; try { host = new URL(origin).hostname; } catch { /* block below */ }
    const allowed = host === "schemes.briantech.eu.cc" || host === "localhost" || host === "127.0.0.1" || host.endsWith(".vercel.app");
    if (!allowed) return res.status(403).json({ error: "Request origin not allowed." });
    return next();
  });
  app.use(express.json({ limit: "50mb" }));
  // Per-IP rate limits for auth + expensive public endpoints.
  const buckets = new Map<string, { count: number; reset: number }>();
  const limited = (key: string, max: number, windowMs: number) => {
    const now = Date.now();
    const b = buckets.get(key);
    if (!b || b.reset < now) { buckets.set(key, { count: 1, reset: now + windowMs }); return false; }
    b.count += 1;
    return b.count > max;
  };
  app.use((req, res, next) => {
    const ip = String(req.headers["x-forwarded-for"] ?? req.ip ?? "unknown").split(",")[0].trim();
    const email = typeof req.body?.email === "string" ? req.body.email.toLowerCase() : "";
    let rule: [string, number, number] | null = null;
    if (req.path === "/api/auth/login") rule = [`login:${ip}:${email}`, 10, 15 * 60 * 1000];
    else if (req.path === "/api/auth/request-temporary-password") rule = [`temp:${ip}:${email}`, 3, 60 * 60 * 1000];
    else if (req.path === "/api/auth/register") rule = [`register:${ip}`, 5, 60 * 60 * 1000];
    else if (req.path.startsWith("/api/auth/password-reset")) rule = [`reset:${ip}:${email}`, 5, 60 * 60 * 1000];
    else if (req.path.includes("generation.generate") || req.path.includes("extractTextbookToc")) rule = [`gen:${ip}`, 30, 60 * 60 * 1000];
    else if (req.path.includes("knecPapers.officialPreview") || req.path.includes("knecPapers.searchOnline")) rule = [`knec:${ip}`, 60, 60 * 60 * 1000];
    else if (req.path.includes("documents.previewPdf")) rule = [`preview:${ip}`, 60, 60 * 60 * 1000];
    if (rule && limited(rule[0], rule[1], rule[2])) {
      return res.status(429).json({ error: "Too many requests. Please wait a few minutes and try again." });
    }
    return next();
  });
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
        path,
      });
    });
    next();
  });
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/platform/config.js", (_req, res) => {
    res
      .set("Cache-Control", "no-store")
      .type("application/javascript")
      .send(publicPlatformScript());
  });
  const mpesaCallbackHandler = async (req: express.Request, res: express.Response) => {
    try {
      const { handleMpesaCallback } = await import("./mpesa");
      const result = await handleMpesaCallback(req.body);
      res.json({ ResultCode: 0, ResultDesc: result.accepted ? "Accepted" : "Ignored" });
    } catch (error) {
      recordDiagnostic({ level: "error", category: "payment", event: "M-Pesa callback processing failed", message: error instanceof Error ? error.message : "Unknown callback error", path: req.path });
      // Do not acknowledge a callback that could not be persisted; the purchase
      // must remain pending until a verified callback is successfully recorded.
      res.status(500).json({ ResultCode: 1, ResultDesc: "Callback processing failed. Please retry." });
    }
  };
  // Support the configured public callback URL and the original legacy endpoint.
  app.post("/api/payments/mpesa/callback", mpesaCallbackHandler);
  app.post("/api/mpesa/callback", mpesaCallbackHandler);
  // Document downloads use the verified-checkout tRPC PDF endpoint.\n  registerStorageProxy(app);
  registerOAuthRoutes(app);
  registerGoogleAuthRoutes(app);
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { registerTeacher } = await import("./emailAuth");
      const result = await registerTeacher(req.body?.email, req.body?.name, req.body?.phone, req.body?.referralCode);
      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create the account.";
      recordDiagnostic({ level: "error", category: "auth", event: "Teacher registration failed", message, path: "/api/auth/register" });
      res.status(400).json({ error: message });
    }
  });
  app.post("/api/auth/request-temporary-password", async (req, res) => {
    try {
      const { requestTemporaryPassword } = await import("./emailAuth");
      const result = await requestTemporaryPassword(req.body?.email, req.body?.role);
      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to send a temporary password.";
      recordDiagnostic({ level: "error", category: "email", event: "Password email failed", message, path: "/api/auth/request-temporary-password" });
      res.status(400).json({ error: message });
    }
  });
  app.post("/api/auth/password-reset/request", async (req, res) => {
    try {
      const { requestPasswordReset } = await import("./emailAuth");
      res.json(await requestPasswordReset(req.body?.email));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to send a password reset code.";
      recordDiagnostic({ level: "error", category: "email", event: "Password reset email failed", message, path: "/api/auth/password-reset/request" });
      res.status(400).json({ error: message });
    }
  });
  app.post("/api/auth/password-reset/confirm", async (req, res) => {
    try {
      const { resetAccountPassword } = await import("./emailAuth");
      res.json(await resetAccountPassword(req.body?.email, req.body?.token, req.body?.newPassword));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to reset the password.";
      recordDiagnostic({ level: "warning", category: "auth", event: "Password reset confirmation failed", message, path: "/api/auth/password-reset/confirm" });
      res.status(400).json({ error: message });
    }
  });
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { loginWithTemporaryPassword } = await import("./emailAuth");
      await loginWithTemporaryPassword(req, res, req.body?.email, req.body?.password, req.body?.role);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown sign-in error";
      recordDiagnostic({ level: "error", category: "auth", event: "Login failed", message, path: "/api/auth/login" });
      res.status(401).json({ error: "Unable to sign in with the temporary password." });
    }
  });
  app.use(
    "/api/trpc",
    createExpressMiddleware({ router: appRouter, createContext }),
  );
  return app;
}
