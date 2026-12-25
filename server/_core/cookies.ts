import type { CookieOptions, Request } from "express";
import { ONE_YEAR_MS } from "../../shared/const";

export function getSessionCookieOptions(_req: Request): CookieOptions {
  // Preview is public HTTPS in a cross-site frame even when the upstream request is HTTP.
  // Persistent cookie (maxAge), not a browser-session cookie: teachers stay
  // signed in when they close and reopen the app, until they log out.
  // Email login previously set no maxAge, so the cookie died with the app
  // session and every tap demanded a fresh login.
  return { httpOnly: true, path: "/", sameSite: "none", secure: true, maxAge: ONE_YEAR_MS };
}
