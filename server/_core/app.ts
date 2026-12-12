import express from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { registerStorageProxy } from "./storageProxy";
import { recordDiagnostic } from "./diagnostics";

/** Build the API app without binding a port, for local and serverless runtimes. */
export function createApp() {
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
  registerStorageProxy(app);
  registerOAuthRoutes(app);
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { registerTeacher } = await import("./emailAuth");
      const result = await registerTeacher(req.body?.email, req.body?.name, req.body?.referralCode);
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
