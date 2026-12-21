import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { Express, Request, Response } from "express";
import { parse as parseCookieHeader } from "cookie";
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { getSessionCookieOptions } from "./cookies";
import { sdk } from "./sdk";
import { upsertGoogleUser } from "../db";

/**
 * "Continue with Google" — OAuth 2.0 authorization-code flow with PKCE,
 * state (CSRF) and nonce, verified server-side against Google's JWKS.
 *
 * Required environment (names only — never commit values):
 *   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
 * Optional:
 *   APP_URL (canonical origin; otherwise derived from the request)
 *   GOOGLE_REDIRECT_URI (exact override; otherwise <origin>/api/auth/google/callback)
 */

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"];
const STATE_COOKIE = "britech_google_oauth";
const FLOW_TTL_MS = 10 * 60 * 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type GoogleAuthConfig = { clientId: string; clientSecret: string };

export function googleAuthConfig(env: NodeJS.ProcessEnv = process.env): GoogleAuthConfig | null {
  const clientId = env.GOOGLE_CLIENT_ID?.trim() ?? "";
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

export function isGoogleAuthConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return googleAuthConfig(env) !== null;
}

/** Canonical origin for the redirect URI: APP_URL wins, else the request. */
export function requestOrigin(req: Request, env: NodeJS.ProcessEnv = process.env): string {
  const appUrl = env.APP_URL?.trim();
  if (appUrl) {
    try { return new URL(appUrl).origin; } catch { /* fall through to request */ }
  }
  const forwardedProto = String(req.headers["x-forwarded-proto"] ?? "").split(",")[0].trim();
  const forwardedHost = String(req.headers["x-forwarded-host"] ?? "").split(",")[0].trim();
  const host = forwardedHost || req.headers.host || "localhost";
  const proto = forwardedProto || (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}

export function googleRedirectUri(req: Request, env: NodeJS.ProcessEnv = process.env): string {
  const override = env.GOOGLE_REDIRECT_URI?.trim();
  if (override) return override;
  return `${requestOrigin(req, env)}/api/auth/google/callback`;
}

function base64url(buffer: Buffer): string {
  return buffer.toString("base64url");
}

export function createPkcePair(): { verifier: string; challenge: string } {
  const verifier = base64url(randomBytes(32));
  const challenge = base64url(createHash("sha256").update(verifier).digest());
  return { verifier, challenge };
}

type FlowState = { state: string; nonce: string; verifier: string; returnTo: string };

function encodeFlow(flow: FlowState): string {
  return base64url(Buffer.from(JSON.stringify(flow), "utf8"));
}

function decodeFlow(value: string | undefined): FlowState | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as Partial<FlowState>;
    if (!parsed.state || !parsed.nonce || !parsed.verifier) return null;
    return {
      state: String(parsed.state),
      nonce: String(parsed.nonce),
      verifier: String(parsed.verifier),
      returnTo: safeReturnTo(parsed.returnTo),
    };
  } catch {
    return null;
  }
}

/** Only same-site paths may be used as the post-login destination. */
export function safeReturnTo(value: unknown): string {
  const path = typeof value === "string" ? value.trim() : "";
  return path.startsWith("/") && !path.startsWith("//") && !path.includes("\\") ? path.slice(0, 300) : "/";
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function flowCookieOptions(req: Request) {
  const secure = requestOrigin(req).startsWith("https://");
  // Lax: the cookie must survive Google's top-level redirect back to us,
  // which SameSite=Strict would block; state+PKCE still guard CSRF.
  return { httpOnly: true, path: "/api/auth/google", sameSite: "lax" as const, secure, maxAge: FLOW_TTL_MS };
}

export function buildGoogleAuthUrl(input: {
  config: GoogleAuthConfig;
  redirectUri: string;
  state: string;
  nonce: string;
  challenge: string;
}): string {
  const url = new URL(GOOGLE_AUTH_URL);
  url.searchParams.set("client_id", input.config.clientId);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", input.state);
  url.searchParams.set("nonce", input.nonce);
  url.searchParams.set("code_challenge", input.challenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

export type GoogleProfile = { sub: string; email: string; name: string; picture?: string };

/** Validate ID-token claims. Throws with a user-safe message on any problem. */
export function profileFromClaims(payload: JWTPayload, expectedNonce: string): GoogleProfile {
  if (typeof payload.nonce !== "string" || !safeEqual(payload.nonce, expectedNonce)) {
    throw new Error("Google sign-in could not be verified. Please try again.");
  }
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  if (!EMAIL_RE.test(email)) throw new Error("Your Google account did not share a valid email address.");
  if (payload.email_verified !== true && payload.email_verified !== "true") {
    throw new Error("Your Google email address is not verified. Verify it with Google, then try again.");
  }
  const sub = typeof payload.sub === "string" ? payload.sub : "";
  if (!sub) throw new Error("Google sign-in could not be verified. Please try again.");
  const name = typeof payload.name === "string" && payload.name.trim()
    ? payload.name.trim().slice(0, 120)
    : email.split("@")[0];
  const picture = typeof payload.picture === "string" && payload.picture.startsWith("https://")
    ? payload.picture
    : undefined;
  return { sub, email, name, picture };
}

export type GoogleAuthDeps = {
  config: () => GoogleAuthConfig | null;
  fetchImpl: typeof fetch;
  verifyIdToken: (idToken: string, clientId: string) => Promise<JWTPayload>;
  upsertUser: (profile: GoogleProfile) => Promise<{ openId: string; name: string | null }>;
  createSession: (openId: string, name: string) => Promise<string>;
};

const googleJwks = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

export const defaultGoogleAuthDeps: GoogleAuthDeps = {
  config: () => googleAuthConfig(),
  fetchImpl: fetch,
  verifyIdToken: async (idToken, clientId) => {
    const { payload } = await jwtVerify(idToken, googleJwks, {
      issuer: GOOGLE_ISSUERS,
      audience: clientId,
      algorithms: ["RS256"],
    });
    return payload;
  },
  upsertUser: async profile => {
    const user = await upsertGoogleUser(profile);
    return { openId: user.openId, name: user.name };
  },
  createSession: (openId, name) => sdk.createSessionToken(openId, { name, expiresInMs: ONE_YEAR_MS }),
};

// Small in-memory rate limit for the auth endpoints (per IP, per minute).
const attempts = new Map<string, { count: number; resetAt: number }>();
export function rateLimited(key: string, limit = 20, windowMs = 60_000, now = Date.now()): boolean {
  const entry = attempts.get(key);
  if (!entry || entry.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }
  entry.count += 1;
  return entry.count > limit;
}

function loginErrorRedirect(res: Response, message: string) {
  res.redirect(302, `/?auth_error=${encodeURIComponent(message)}`);
}

export function registerGoogleAuthRoutes(app: Express, deps: GoogleAuthDeps = defaultGoogleAuthDeps) {
  app.get("/api/auth/google/config", (_req, res) => {
    res.set("Cache-Control", "no-store").json({ enabled: deps.config() !== null });
  });

  app.get("/api/auth/google/start", (req, res) => {
    const config = deps.config();
    if (!config) {
      return loginErrorRedirect(res, "Google sign-in is being set up. Please use your email and password for now.");
    }
    if (rateLimited(`google-start:${req.ip ?? "unknown"}`)) {
      return loginErrorRedirect(res, "Too many sign-in attempts. Please wait a minute and try again.");
    }
    const { verifier, challenge } = createPkcePair();
    const flow: FlowState = {
      state: base64url(randomBytes(32)),
      nonce: base64url(randomBytes(32)),
      verifier,
      returnTo: safeReturnTo(req.query.returnTo),
    };
    res.cookie(STATE_COOKIE, encodeFlow(flow), flowCookieOptions(req));
    res.redirect(302, buildGoogleAuthUrl({
      config,
      redirectUri: googleRedirectUri(req),
      state: flow.state,
      nonce: flow.nonce,
      challenge,
    }));
  });

  app.get("/api/auth/google/callback", async (req, res) => {
    const clearFlow = () => res.clearCookie(STATE_COOKIE, { path: "/api/auth/google", httpOnly: true, sameSite: "lax", secure: requestOrigin(req).startsWith("https://") });
    try {
      const config = deps.config();
      if (!config) return loginErrorRedirect(res, "Google sign-in is being set up. Please use your email and password for now.");
      if (rateLimited(`google-callback:${req.ip ?? "unknown"}`)) {
        clearFlow();
        return loginErrorRedirect(res, "Too many sign-in attempts. Please wait a minute and try again.");
      }
      if (typeof req.query.error === "string" && req.query.error) {
        clearFlow();
        return loginErrorRedirect(res, "Google sign-in was cancelled. You can try again or use your email and password.");
      }
      const code = typeof req.query.code === "string" ? req.query.code : "";
      const state = typeof req.query.state === "string" ? req.query.state : "";
      const flow = decodeFlow(parseCookieHeader(req.headers.cookie ?? "")[STATE_COOKIE]);
      clearFlow();
      if (!code || !flow || !state || !safeEqual(state, flow.state)) {
        return loginErrorRedirect(res, "Google sign-in could not be verified. Please try again.");
      }

      const tokenResponse = await deps.fetchImpl(GOOGLE_TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: config.clientId,
          client_secret: config.clientSecret,
          redirect_uri: googleRedirectUri(req),
          grant_type: "authorization_code",
          code_verifier: flow.verifier,
        }),
      });
      const tokenBody = await tokenResponse.json().catch(() => null) as { id_token?: unknown } | null;
      if (!tokenResponse.ok || typeof tokenBody?.id_token !== "string") {
        return loginErrorRedirect(res, "Google sign-in failed. Please try again.");
      }

      const payload = await deps.verifyIdToken(tokenBody.id_token, config.clientId);
      const profile = profileFromClaims(payload, flow.nonce);
      const user = await deps.upsertUser(profile);
      const sessionToken = await deps.createSession(user.openId, user.name ?? profile.name);
      res.cookie(COOKIE_NAME, sessionToken, { ...getSessionCookieOptions(req), maxAge: ONE_YEAR_MS });
      const separator = flow.returnTo.includes("?") ? "&" : "?";
      return res.redirect(302, `${flow.returnTo}${separator}auth=google`);
    } catch (error) {
      clearFlow();
      const message = error instanceof Error && /Google|verified email/i.test(error.message)
        ? error.message
        : "Google sign-in failed. Please try again or use your email and password.";
      return loginErrorRedirect(res, message);
    }
  });
}
