import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Request, Response } from "express";
import { COOKIE_NAME } from "@shared/const";
import { getUserByEmail, getUserByOpenId, createEmailUser, setTemporaryPassword, setAccountPassword, promoteUserToAdmin } from "../db";
import { sdk } from "./sdk";
import { getSessionCookieOptions } from "./cookies";

const scrypt = promisify(scryptCallback);
const TEMP_PASSWORD_TTL_MS = 15 * 60 * 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Role = "user" | "admin";

function normalizeEmail(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function configuredAdminEmail(): string {
  return (process.env.BRITECH_ADMIN_EMAIL ?? "").trim().toLowerCase();
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt.toString("base64url")}.${derived.toString("base64url")}`;
}

async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const [saltText, hashText] = encoded.split(".");
  if (!saltText || !hashText) return false;
  try {
    const salt = Buffer.from(saltText, "base64url");
    const expected = Buffer.from(hashText, "base64url");
    const actual = (await scrypt(password, salt, expected.length)) as Buffer;
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function generateTemporaryPassword(): string {
  return randomBytes(10).toString("base64url").slice(0, 12);
}

async function sendTemporaryPasswordEmail(email: string, password: string, role: Role) {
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
      html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#172033"><p>Use this temporary ${role === "admin" ? "administrator" : "teacher"} password to sign in to <strong>BRITECH EDU RESOURCES</strong>.</p><p style="margin-bottom:8px"><strong>TEMPORARY PASSWORD</strong></p><p style="margin:0 0 18px;padding:14px 16px;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:8px;font-family:monospace;font-size:20px;font-weight:700;letter-spacing:1px;word-break:break-all">${password}</p><p>Copy the password above and paste it into the sign-in form. It expires in 15 minutes.</p><p>Sign in at <a href="${appUrl}">${appUrl}</a>.</p><p>Never share this password.</p></div>`,
    }),
  });
  if (!response.ok) throw new Error(`Email provider rejected the message (${response.status}).`);
}

export async function requestTemporaryPassword(emailInput: unknown, roleInput: unknown) {
  const email = normalizeEmail(emailInput);
  const role: Role = roleInput === "admin" ? "admin" : "user";
  if (!EMAIL_RE.test(email)) throw new Error("Enter a valid email address.");

  let existing = await getUserByEmail(email);
  const adminEmail = configuredAdminEmail();
  if (role === "admin") {
    if (!adminEmail || email !== adminEmail) {
      throw new Error("This email is not authorized for administrator access.");
    }
    // Bootstrap exactly one owner account from the server-side allowlist.
    // The email address is never accepted from an untrusted client as an admin grant.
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

export async function registerTeacher(emailInput: unknown, nameInput: unknown, referralInput: unknown) {
  const email = normalizeEmail(emailInput);
  const name = typeof nameInput === "string" ? nameInput.trim().slice(0, 120) : "";
  const referredByCode = typeof referralInput === "string" ? referralInput.trim().slice(0, 32) : "";
  if (!EMAIL_RE.test(email)) throw new Error("Enter a valid email address.");
  if (name.length < 2) throw new Error("Enter your name.");
  if (await getUserByEmail(email)) throw new Error("An account with this email already exists. Request a temporary password instead.");
  const user = await createEmailUser(email, name, "user", referredByCode || undefined);
  if (!user) throw new Error("Unable to create the account.");
  const password = generateTemporaryPassword();
  await setTemporaryPassword(user.id, await hashPassword(password), new Date(Date.now() + TEMP_PASSWORD_TTL_MS));
  await sendTemporaryPasswordEmail(email, password, "user");
  return { ok: true, expiresInMinutes: 15 };
}

export async function changeAccountPassword(openId: string, currentPasswordInput: unknown, newPasswordInput: unknown) {
  const currentPassword = typeof currentPasswordInput === "string" ? currentPasswordInput : "";
  const newPassword = typeof newPasswordInput === "string" ? newPasswordInput : "";
  if (newPassword.length < 8) throw new Error("Your new password must be at least 8 characters long.");
  if (newPassword.length > 128) throw new Error("Your new password is too long.");
  if (currentPassword === newPassword) throw new Error("Choose a new password different from your current password.");

  const user = await getUserByOpenId(openId);
  if (!user?.passwordHash) throw new Error("Password changes are not available for this sign-in method. Use your identity provider to manage your password.");
  if (!currentPassword || !(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new Error("Your current password is incorrect.");
  }

  await setAccountPassword(user.id, await hashPassword(newPassword));
  return { success: true };
}

export async function loginWithTemporaryPassword(req: Request, res: Response, emailInput: unknown, passwordInput: unknown, roleInput: unknown) {
  const email = normalizeEmail(emailInput);
  const password = typeof passwordInput === "string" ? passwordInput : "";
  const role: Role = roleInput === "admin" ? "admin" : "user";
  const user = await getUserByEmail(email);
  const valid = Boolean(user?.passwordHash && user.passwordExpiresAt && user.passwordExpiresAt.getTime() > Date.now() && await verifyPassword(password, user.passwordHash));
  if (!valid || (role === "admin" ? user?.role !== "admin" : user?.role === "admin")) {
    return res.status(401).json({ error: "Invalid or expired temporary password." });
  }
  const token = await sdk.createSessionToken(user!.openId, { name: user!.name ?? email });
  res.cookie(COOKIE_NAME, token, getSessionCookieOptions(req));
  return res.json({ ok: true, mustChangePassword: Boolean(user!.mustChangePassword) });
}
