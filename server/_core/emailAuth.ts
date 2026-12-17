import { createPdfBuffer, safePdfFileName } from "./pdf";
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Request, Response } from "express";
import { COOKIE_NAME } from "@shared/const";
import { getUserByEmail, getUserByPhone, getUserByOpenId, getUserByResetTokenHash, createEmailUser, setTemporaryPassword, setPasswordResetToken, setAccountPassword, promoteUserToAdmin } from "../db";
import { sdk } from "./sdk";
import { getSessionCookieOptions } from "./cookies";

const scrypt = promisify(scryptCallback);
const TEMP_PASSWORD_TTL_MS = 15 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type TransactionalEmail = {
  to: string;
  subject: string;
  text: string;
  html: string;
  category: "account-security" | "purchase-receipt";
  attachments?: Array<{ filename: string; content: string; content_type: string }>;
};

/**
 * Shared Resend transport for security emails.
 * Keep a useful plain-text alternative, a consistent verified sender,
 * and an optional monitored Reply-To address. No open/click tracking pixels
 * or rewritten links are added by this application.
 */
async function sendTransactionalEmail(message: TransactionalEmail): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  const replyTo = process.env.EMAIL_REPLY_TO?.trim();

  if (!apiKey || !from) {
    throw new Error("Email delivery is not configured. Set RESEND_API_KEY and EMAIL_FROM.");
  }
  if (!/^.+<[^<>\s]+@[^<>\s]+>$/.test(from) && !EMAIL_RE.test(from)) {
    throw new Error("EMAIL_FROM must be a valid address or a display name followed by a valid email address.");
  }
  if (replyTo && !EMAIL_RE.test(replyTo)) {
    throw new Error("EMAIL_REPLY_TO must be a valid monitored email address.");
  }

  const payload: Record<string, unknown> = {
    from,
    to: [message.to],
    subject: message.subject,
    text: message.text,
    html: message.html,
    tags: [{ name: "category", value: message.category }],
  };
  if (replyTo) payload.reply_to = replyTo;
  if (message.attachments?.length) payload.attachments = message.attachments;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const responseText = await response.text().catch(() => "");
  let providerMessage = "";
  let emailId = "";
  if (responseText) {
    try {
      const data = JSON.parse(responseText) as { message?: string; error?: { message?: string }; id?: string };
      providerMessage = data.message || data.error?.message || "";
      emailId = data.id || "";
    } catch {
      providerMessage = "";
    }
  }
  if (!response.ok) {
    throw new Error(
      `Resend could not accept the email (${response.status})${providerMessage ? `: ${providerMessage}` : "."}`,
    );
  }
  if (!emailId) {
    console.info("[Email] Resend accepted a transactional message.");
  }
}


export async function sendPurchaseReceiptEmail(input: {
  to: string; customerName?: string; purchaseId: number; amountKes: string;
  mpesaReceipt: string; phoneNumber: string; verifiedAt?: Date | string | null;
  documentTitle: string; grade: string; subject: string; documentContent: string;
  attachDocument: boolean;
}) {
  const email = normalizeEmail(input.to);
  if (!EMAIL_RE.test(email)) throw new Error("The account does not have a valid email address.");
  const esc = (value: unknown) => String(value ?? "—").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const paidAt = input.verifiedAt ? new Date(input.verifiedAt).toLocaleString("en-KE", { timeZone: "Africa/Nairobi", dateStyle: "medium", timeStyle: "short" }) : new Date().toLocaleString("en-KE", { timeZone: "Africa/Nairobi", dateStyle: "medium", timeStyle: "short" });
  const receiptText = [
    "## PAYMENT CONFIRMATION",
    "PAYMENT STATUS: PAID · SUCCESSFULLY VERIFIED",
    "AMOUNT PAID: KSh " + input.amountKes,
    "| Receipt detail | Verified information |",
    "| --- | --- |",
    "| Receipt number | BR-" + input.purchaseId + " |",
    "| Customer | " + (input.customerName || "Teacher") + " |",
    "| M-Pesa receipt code | " + input.mpesaReceipt + " |",
    "| Payment phone | " + input.phoneNumber + " |",
    "| Purchased resource | " + input.documentTitle + " |",
    "| Grade / class | " + input.grade + " |",
    "| Learning area | " + input.subject + " |",
    "| Payment date | " + paidAt + " (East Africa Time) |",
    "",
    "## AUTHENTICITY AND RECORD",
    "Payment method: Safaricom M-Pesa STK Push",
    "This receipt is generated from a successful server-verified payment record.",
    "BRITECH ORIGINAL · Keep this receipt for your records.",
    "",
    "Thank you for choosing BRITECH EDU RESOURCES."
  ].join("\n");
  const attachments: Array<{ filename: string; content: string; content_type: string }> = [{
    filename: "BRITECH-receipt-" + input.purchaseId + ".pdf",
    content: createPdfBuffer({ title: "BRITECH Payment Receipt", subtitle: "Official verified payment record · BR-" + input.purchaseId, content: receiptText, orientation: "portrait", variant: "receipt" }).toString("base64"),
    content_type: "application/pdf",
  }];
  if (input.attachDocument) {
    const isScheme = /scheme|annual teaching plan/i.test(input.documentTitle);
    attachments.push({
      filename: safePdfFileName(input.documentTitle),
      content: createPdfBuffer({
        title: input.documentTitle,
        subtitle: input.grade + " · " + input.subject + " · BRITECH EDU RESOURCES",
        content: input.documentContent,
        orientation: isScheme ? "landscape" : "portrait",
      }).toString("base64"),
      content_type: "application/pdf",
    });
  }
  await sendTransactionalEmail({
    to: email,
    subject: `BRITECH receipt for purchase #${input.purchaseId}`,
    category: "purchase-receipt",
    text: `Your M-Pesa payment of KSh ${input.amountKes} was verified. M-Pesa receipt: ${input.mpesaReceipt}. Document: ${input.documentTitle}. ${input.attachDocument ? "Your purchased document is attached." : "Your document is available in your BRITECH account."}`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;line-height:1.55;color:#172b3b;max-width:620px;margin:0 auto;border:3px double #15334d;border-radius:12px;padding:8px;background:#fff"><div style="background:#0b2b45;color:#fff;padding:22px;border-radius:7px;border-bottom:5px solid #15918e"><div style="font-size:19px;font-weight:800;letter-spacing:.5px">BRITECH EDU RESOURCES</div><div style="font-size:11px;letter-spacing:1.5px;color:#d9e8ef;margin-top:5px">OFFICIAL PAYMENT RECEIPT</div><div style="display:inline-block;margin-top:13px;background:#e8bd63;color:#102b40;padding:6px 12px;border-radius:20px;font-size:10px;font-weight:800">BRITECH ORIGINAL · AUTHENTIC RECORD</div></div><div style="padding:20px"><p>Hello ${esc(input.customerName || "Teacher")},</p><div style="background:#eaf6f4;border:1px solid #9bcfca;border-radius:8px;padding:16px;margin:14px 0"><div style="font-size:11px;color:#42636a;font-weight:700;letter-spacing:1px">AMOUNT PAID</div><div style="font-size:28px;font-weight:800;color:#0b2b45">KSh ${esc(input.amountKes)}</div><div style="display:inline-block;background:#dff3e6;color:#17623b;padding:4px 10px;border-radius:20px;font-size:11px;font-weight:800;margin-top:8px">✓ PAID · VERIFIED</div></div><table role="presentation" style="width:100%;border-collapse:collapse;font-size:13px"><tbody><tr><td style="padding:9px;border-bottom:1px solid #dbe5eb;color:#526575">Receipt number</td><td style="padding:9px;border-bottom:1px solid #dbe5eb;font-weight:700">BR-${input.purchaseId}</td></tr><tr><td style="padding:9px;border-bottom:1px solid #dbe5eb;color:#526575">M-Pesa receipt</td><td style="padding:9px;border-bottom:1px solid #dbe5eb;font-weight:700">${esc(input.mpesaReceipt)}</td></tr><tr><td style="padding:9px;border-bottom:1px solid #dbe5eb;color:#526575">Payment phone</td><td style="padding:9px;border-bottom:1px solid #dbe5eb">${esc(input.phoneNumber)}</td></tr><tr><td style="padding:9px;border-bottom:1px solid #dbe5eb;color:#526575">Purchased resource</td><td style="padding:9px;border-bottom:1px solid #dbe5eb">${esc(input.documentTitle)}</td></tr><tr><td style="padding:9px;border-bottom:1px solid #dbe5eb;color:#526575">Grade / learning area</td><td style="padding:9px;border-bottom:1px solid #dbe5eb">${esc(input.grade)} · ${esc(input.subject)}</td></tr><tr><td style="padding:9px;color:#526575">Payment date</td><td style="padding:9px">${esc(paidAt)} EAT</td></tr></tbody></table><p style="margin-top:18px">${input.attachDocument ? "Your purchased document is attached to this email." : "Your document is available in your BRITECH account."}</p><p style="font-size:11px;color:#526575;border-top:1px solid #dbe5eb;padding-top:12px">Verified using the server-confirmed Safaricom M-Pesa STK Push callback. This receipt is an official BRITECH EDU RESOURCES purchase record.</p><p style="font-weight:700;color:#0b2b45">Thank you for choosing BRITECH EDU RESOURCES.</p></div></div>`,
    attachments,
  });
}

type Role = "user" | "admin";

function normalizeEmail(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function normalizeKenyanPhone(value: unknown): string {
  const raw = typeof value === "string" ? value.trim() : "";
  const digits = raw.replace(/[\s()-]/g, "");
  const normalized = digits.startsWith("+") ? digits : digits.startsWith("254") ? `+${digits}` : digits.startsWith("0") ? `+254${digits.slice(1)}` : `+254${digits}`;
  if (!/^\+254[17]\d{8}$/.test(normalized)) throw new Error("Enter a valid Kenyan mobile number, e.g. 0712 345 678.");
  return normalized;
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
  const appUrl = (process.env.APP_URL ?? "https://britech-edu-resources.vercel.app").replace(/\/$/, "");
  const accountType = role === "admin" ? "administrator" : "teacher";
  await sendTransactionalEmail({
    to: email,
    subject: "Your BRITECH EDU RESOURCES sign-in password",
    category: "account-security",
    text: `Your BRITECH EDU RESOURCES ${accountType} account is ready.

TEMPORARY PASSWORD
${password}

Enter this password on the BRITECH sign-in page. It expires in 15 minutes and you will be asked to choose a new password after signing in.

Sign in: ${appUrl}

If you did not request this password, contact BRITECH support. Do not share this password with anyone.`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;line-height:1.55;color:#172033;max-width:560px;margin:0 auto"><h2 style="font-size:20px;margin:0 0 12px;color:#123d65">BRITECH EDU RESOURCES</h2><p>Your ${accountType} account sign-in password is ready.</p><p style="margin:18px 0 6px;font-weight:700">TEMPORARY PASSWORD</p><div style="padding:14px;border:1px solid #cbd5e1;border-radius:6px;background:#f8fafc;font-family:Consolas,monospace;font-size:21px;font-weight:700;letter-spacing:1px;overflow-wrap:anywhere">${password}</div><p>Enter this password on the BRITECH sign-in page. It expires in <strong>15 minutes</strong>. After signing in, choose a new password.</p><p><a href="${appUrl}" style="color:#14558f">Open BRITECH EDU RESOURCES</a></p><p style="font-size:12px;color:#64748b">If you did not request this password, contact BRITECH support. Never share your password.</p></div>`,
  });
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

export async function registerTeacher(emailInput: unknown, nameInput: unknown, phoneInput: unknown, referralInput: unknown) {
  const email = normalizeEmail(emailInput);
  const name = typeof nameInput === "string" ? nameInput.trim().slice(0, 120) : "";
  const referredByCode = typeof referralInput === "string" ? referralInput.trim().slice(0, 32) : "";
  const phone = typeof phoneInput === "string" ? phoneInput.replace(/[\\s()-]/g, "").slice(0, 20) : "";
  if (!EMAIL_RE.test(email)) throw new Error("Enter a valid email address.");
  if (name.length < 2) throw new Error("Enter your name.");
  if (!/^\\+?\\d{9,15}$/.test(phone)) throw new Error("Enter a valid phone number including country code where needed.");
  if (await getUserByEmail(email)) throw new Error("An account with this email already exists. Request a temporary password instead.");
  const user = await createEmailUser(email, name, "user", referredByCode || undefined, phone);
  if (!user) throw new Error("Unable to create the account.");
  const password = generateTemporaryPassword();
  await setTemporaryPassword(user.id, await hashPassword(password), new Date(Date.now() + TEMP_PASSWORD_TTL_MS));
  await sendTemporaryPasswordEmail(email, password, "user");
  return { ok: true, expiresInMinutes: 15 };
}


async function sendPasswordResetEmail(email: string, token: string) {
  await sendTransactionalEmail({
    to: email,
    subject: "Your BRITECH EDU RESOURCES password reset code",
    category: "account-security",
    text: `A password reset was requested for your BRITECH EDU RESOURCES account.

PASSWORD RESET CODE
${token}

Enter this 48-character code in the password reset form. It expires in 30 minutes and can only be used once.

If you did not request this reset, ignore this email. Your existing password will remain unchanged.`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;line-height:1.55;color:#172033;max-width:560px;margin:0 auto"><h2 style="font-size:20px;margin:0 0 12px;color:#123d65">BRITECH EDU RESOURCES</h2><p>A password reset was requested for your account.</p><p style="margin:18px 0 6px;font-weight:700">PASSWORD RESET CODE</p><div style="padding:14px;border:1px solid #cbd5e1;border-radius:6px;background:#f8fafc;font-family:Consolas,monospace;font-size:19px;font-weight:700;letter-spacing:1px;overflow-wrap:anywhere">${token}</div><p>Enter this 48-character code in the password reset form. It expires in <strong>30 minutes</strong> and can only be used once.</p><p style="font-size:12px;color:#64748b">If you did not request this reset, ignore this email. Your existing password will remain unchanged.</p></div>`,
  });
}

export async function requestPasswordReset(emailInput: unknown) {
  const email = normalizeEmail(emailInput);
  if (!EMAIL_RE.test(email)) throw new Error("Enter a valid email address.");
  const user = await getUserByEmail(email);
  // Do not disclose whether an account exists.
  if (!user) return { ok: true };
  const token = randomBytes(24).toString("hex");
  const tokenHash = (await scrypt(token, Buffer.from("briteched-reset-token"), 64) as Buffer).toString("hex");
  await setPasswordResetToken(user.id, tokenHash, new Date(Date.now() + PASSWORD_RESET_TTL_MS));
  await sendPasswordResetEmail(email, token);
  return { ok: true };
}

export async function resetAccountPassword(emailInput: unknown, tokenInput: unknown, newPasswordInput: unknown) {
  const email = normalizeEmail(emailInput);
  const token = typeof tokenInput === "string" ? tokenInput.trim() : "";
  const newPassword = typeof newPasswordInput === "string" ? newPasswordInput : "";
  if (!EMAIL_RE.test(email)) throw new Error("Enter a valid email address.");
  if (!/^[a-f0-9]{48}$/i.test(token)) throw new Error("Enter the 48-character reset code from your email.");
  if (newPassword.length < 8 || newPassword.length > 128) throw new Error("Your new password must be between 8 and 128 characters.");
  const tokenHash = (await scrypt(token, Buffer.from("briteched-reset-token"), 64) as Buffer).toString("hex");
  const user = await getUserByResetTokenHash(tokenHash);
  if (!user || user.email !== email || !user.passwordResetExpiresAt || user.passwordResetExpiresAt.getTime() <= Date.now()) {
    throw new Error("This reset code is invalid or has expired. Request a new one.");
  }
  await setAccountPassword(user.id, await hashPassword(newPassword));
  return { success: true };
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
  const valid = Boolean(user?.passwordHash && (!user.passwordExpiresAt || user.passwordExpiresAt.getTime() > Date.now()) && await verifyPassword(password, user.passwordHash));
  if (!valid || (role === "admin" ? user?.role !== "admin" : user?.role === "admin")) {
    return res.status(401).json({ error: "Invalid or expired temporary password." });
  }
  const token = await sdk.createSessionToken(user!.openId, { name: user!.name ?? email });
  res.cookie(COOKIE_NAME, token, getSessionCookieOptions(req));
  return res.json({ ok: true, mustChangePassword: Boolean(user!.mustChangePassword) });
}
