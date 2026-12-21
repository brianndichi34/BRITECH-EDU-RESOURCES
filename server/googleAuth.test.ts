import { afterEach, describe, expect, it, vi } from "vitest";
import express from "express";
import type { AddressInfo } from "node:net";
import {
  buildGoogleAuthUrl,
  createPkcePair,
  googleAuthConfig,
  profileFromClaims,
  registerGoogleAuthRoutes,
  safeReturnTo,
  type GoogleAuthDeps,
  type GoogleProfile,
} from "./_core/googleAuth";

const CONFIG = { clientId: "test-client-id", clientSecret: "test-secret" };
let server: ReturnType<express.Express["listen"]> | undefined;

afterEach(async () => {
  if (server) await new Promise<void>(resolve => server!.close(() => resolve()));
  server = undefined;
  vi.restoreAllMocks();
});

async function startApp(deps: Partial<GoogleAuthDeps>) {
  const app = express();
  registerGoogleAuthRoutes(app, {
    config: () => CONFIG,
    fetchImpl: vi.fn(async () => new Response(JSON.stringify({ id_token: "mock-id-token" }), { status: 200 })) as unknown as typeof fetch,
    verifyIdToken: async () => ({
      iss: "https://accounts.google.com",
      aud: CONFIG.clientId,
      sub: "google-sub-1",
      email: "Teacher@Example.com",
      email_verified: true,
      name: "Jane Teacher",
      nonce: currentNonce,
    }),
    upsertUser: async (profile: GoogleProfile) => ({ openId: `google:${profile.sub}`, name: profile.name }),
    createSession: async () => "session-token",
    ...deps,
  });
  server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  return `http://127.0.0.1:${port}`;
}

let currentNonce = "";

async function beginFlow(base: string) {
  const response = await fetch(`${base}/api/auth/google/start`, { redirect: "manual" });
  const location = response.headers.get("location") ?? "";
  const cookie = (response.headers.get("set-cookie") ?? "").split(";")[0];
  const url = new URL(location);
  currentNonce = url.searchParams.get("nonce") ?? "";
  return { response, url, cookie, state: url.searchParams.get("state") ?? "" };
}

describe("Google sign-in", () => {
  it("is unconfigured without both env vars", () => {
    expect(googleAuthConfig({})).toBeNull();
    expect(googleAuthConfig({ GOOGLE_CLIENT_ID: "id" })).toBeNull();
    expect(googleAuthConfig({ GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "secret" })).toEqual({ clientId: "id", clientSecret: "secret" });
  });

  it("builds an authorization URL with PKCE, state, nonce and scopes", () => {
    const { verifier, challenge } = createPkcePair();
    expect(verifier.length).toBeGreaterThan(40);
    const url = new URL(buildGoogleAuthUrl({
      config: CONFIG,
      redirectUri: "https://schemes.briantech.eu.cc/api/auth/google/callback",
      state: "state-1",
      nonce: "nonce-1",
      challenge,
    }));
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(url.searchParams.get("scope")).toBe("openid email profile");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("code_challenge")).toBe(challenge);
    expect(url.searchParams.get("redirect_uri")).toBe("https://schemes.briantech.eu.cc/api/auth/google/callback");
  });

  it("only allows same-site return paths", () => {
    expect(safeReturnTo("/dashboard")).toBe("/dashboard");
    expect(safeReturnTo("https://evil.example")).toBe("/");
    expect(safeReturnTo("//evil.example")).toBe("/");
  });

  it("rejects unverified email and nonce mismatch in claims", () => {
    expect(() => profileFromClaims({ sub: "1", email: "a@b.co", email_verified: false, nonce: "n" }, "n"))
      .toThrow(/not verified/);
    expect(() => profileFromClaims({ sub: "1", email: "a@b.co", email_verified: true, nonce: "x" }, "n"))
      .toThrow(/could not be verified/);
    expect(profileFromClaims({ sub: "1", email: "A@B.co", email_verified: true, nonce: "n", name: "Jane" }, "n"))
      .toMatchObject({ email: "a@b.co", name: "Jane" });
  });

  it("start redirects to Google and sets an httpOnly flow cookie", async () => {
    const base = await startApp({});
    const { response, url } = await beginFlow(base);
    expect(response.status).toBe(302);
    expect(url.hostname).toBe("accounts.google.com");
    expect(response.headers.get("set-cookie")).toContain("HttpOnly");
    const config = await (await fetch(`${base}/api/auth/google/config`)).json();
    expect(config).toEqual({ enabled: true });
  });

  it("unconfigured start/config report honestly instead of a broken redirect", async () => {
    const base = await startApp({ config: () => null });
    expect(await (await fetch(`${base}/api/auth/google/config`)).json()).toEqual({ enabled: false });
    const response = await fetch(`${base}/api/auth/google/start`, { redirect: "manual" });
    expect(response.headers.get("location")).toContain("auth_error=");
    expect(decodeURIComponent(response.headers.get("location") ?? "")).toContain("being set up");
  });

  it("callback rejects a state mismatch", async () => {
    const base = await startApp({});
    const { cookie } = await beginFlow(base);
    const response = await fetch(`${base}/api/auth/google/callback?code=abc&state=forged`, {
      redirect: "manual",
      headers: { cookie },
    });
    expect(decodeURIComponent(response.headers.get("location") ?? "")).toContain("could not be verified");
  });

  it("callback creates/links the user and sets the session cookie", async () => {
    const upsertUser = vi.fn(async (profile: GoogleProfile) => ({ openId: "email:teacher@example.com", name: profile.name }));
    const base = await startApp({ upsertUser });
    const { cookie, state } = await beginFlow(base);
    const response = await fetch(`${base}/api/auth/google/callback?code=abc&state=${encodeURIComponent(state)}`, {
      redirect: "manual",
      headers: { cookie },
    });
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/?auth=google");
    expect(response.headers.get("set-cookie")).toContain("webdev_app_session=session-token");
    // Existing email account is linked by verified email, not duplicated:
    // the upsert receives the normalised verified email and returns its openId.
    expect(upsertUser).toHaveBeenCalledWith(expect.objectContaining({ email: "teacher@example.com", sub: "google-sub-1" }));
  });

  it("callback rejects an unverified Google email", async () => {
    const base = await startApp({
      verifyIdToken: async () => ({
        sub: "google-sub-1",
        email: "teacher@example.com",
        email_verified: false,
        nonce: currentNonce,
      }),
    });
    const { cookie, state } = await beginFlow(base);
    const response = await fetch(`${base}/api/auth/google/callback?code=abc&state=${encodeURIComponent(state)}`, {
      redirect: "manual",
      headers: { cookie },
    });
    expect(decodeURIComponent(response.headers.get("location") ?? "")).toContain("not verified");
    expect(response.headers.get("set-cookie") ?? "").not.toContain("webdev_app_session=session");
  });
});
