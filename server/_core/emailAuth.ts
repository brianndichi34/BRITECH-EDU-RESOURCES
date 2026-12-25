import { createPdfBuffer, safePdfFileName, purchasedDocumentPdfOptions, verifiedReceiptMarkdown } from "./pdf";
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Request, Response } from "express";
import { COOKIE_NAME } from "@shared/const";
import { getUserByEmail, getUserByPhone, getUserByOpenId, getUserByResetTokenHash, createEmailUser, setTemporaryPassword, setPasswordResetToken, setAccountPassword, promoteUserToAdmin } from "../db";
import { sdk } from "./sdk";
import { getSessionCookieOptions } from "./cookies";
import { isAllowlistedAdminEmail } from "./adminAllowlist";

const scrypt = promisify(scryptCallback);
const TEMP_PASSWORD_TTL_MS = 15 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OFFICIAL_WEBSITE_URL = "https://schemes.briantech.eu.cc/";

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
    // Add the official website to every transactional email in both formats.
    text: `${message.text.trim()}\n\nBRITECH official website: ${OFFICIAL_WEBSITE_URL}`,
    html: `${message.html}<div style="margin:24px auto 0;padding:16px 12px;border-top:1px solid #dce8f1;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#64748b"><strong style="color:#123d65">BRITECH EDU RESOURCES</strong><br><a href="${OFFICIAL_WEBSITE_URL}" style="color:#14558f;font-weight:700;text-decoration:underline">Visit our official website: schemes.briantech.eu.cc</a><br><span>Official BRITECH website</span></div>`,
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
  documentPdfs?: Array<{ filename: string; contentBase64: string }>;
}) {
  const email = normalizeEmail(input.to);
  if (!EMAIL_RE.test(email)) throw new Error("The account does not have a valid email address.");
  const esc = (value: unknown) => String(value ?? "—").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const paidAt = input.verifiedAt ? new Date(input.verifiedAt).toLocaleString("en-KE", { timeZone: "Africa/Nairobi", dateStyle: "medium", timeStyle: "short" }) : new Date().toLocaleString("en-KE", { timeZone: "Africa/Nairobi", dateStyle: "medium", timeStyle: "short" });
  const receiptText = verifiedReceiptMarkdown({ purchaseId: input.purchaseId, customerName: input.customerName, amountKes: input.amountKes, mpesaReceipt: input.mpesaReceipt, phoneNumber: input.phoneNumber, documentTitle: input.documentTitle, grade: input.grade, subject: input.subject, verifiedAt: input.verifiedAt });
  const attachments: Array<{ filename: string; content: string; content_type: string }> = [{
    filename: "BRITECH-receipt-" + input.purchaseId + ".pdf",
    content: createPdfBuffer({ title: "BRITECH Payment Receipt", subtitle: "Official verified payment record · BR-" + input.purchaseId, content: receiptText, orientation: "portrait", variant: "receipt" }).toString("base64"),
    content_type: "application/pdf",
  }];
  if (input.attachDocument && input.documentPdfs?.length) {
    // Official KNEC paper copy (full PDF fetched server-side) + receipt.
    for (const f of input.documentPdfs) attachments.push({ filename: f.filename, content: f.contentBase64, content_type: "application/pdf" });
  } else if (input.attachDocument) {
    attachments.push({
      filename: safePdfFileName(input.documentTitle),
      content: createPdfBuffer(purchasedDocumentPdfOptions({ title: input.documentTitle, documentType: input.documentTitle, grade: input.grade, subject: input.subject, content: input.documentContent })).toString("base64"),
      content_type: "application/pdf",
    });
  }
  await sendTransactionalEmail({
    to: email,
    subject: `BRITECH receipt for purchase #${input.purchaseId}`,
    category: "purchase-receipt",
    text: `Your M-Pesa payment of KSh ${input.amountKes} was verified. M-Pesa receipt: ${input.mpesaReceipt}. Document: ${input.documentTitle}. ${input.attachDocument ? "Your purchased document copy is attached together with your receipt." : "Your document is available in your BRITECH account."}`,
    html: `<div style="margin:0;background:#eaf2f8;padding:32px 12px;font-family:Arial,Helvetica,sans-serif;color:#17324d"><div style="max-width:640px;margin:auto;background:#ffffff;border:2px solid #123c66;border-radius:22px;overflow:hidden;box-shadow:0 14px 40px rgba(16,55,91,.16)"><div style="height:8px;background:linear-gradient(90deg,#123c66 0%,#087e9b 42%,#13a77a 72%,#f3b33d 100%)"></div><div style="padding:26px 28px 24px;border:6px solid #eef5fa;margin:10px;border-radius:15px"><div style="display:flex;align-items:center;gap:12px;border-bottom:1px solid #dce8f1;padding-bottom:18px"><div style="width:48px;height:48px;border-radius:14px;background:linear-gradient(135deg,#123c66,#087e9b);color:#fff;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:900;letter-spacing:-2px">B<span style="font-size:15px;margin-left:1px">R</span></div><div><div style="font-size:19px;font-weight:900;letter-spacing:.8px;color:#123c66">BRITECH EDU RESOURCES</div><div style="font-size:10px;letter-spacing:1.4px;color:#73869a;margin-top:5px">BRIAN TECH EDUCATION · OFFICIAL PAYMENT RECEIPT</div></div></div><div style="margin:20px 0 14px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap"><span style="padding:9px 12px;border:1px solid #9bd9b8;border-radius:24px;background:#e4f8ee;color:#087747;font-weight:900;font-size:11px">✓ PAYMENT SUCCESSFUL · VERIFIED</span><span style="font-size:10px;color:#637b93;font-weight:700">RECEIPT ID: BR-${esc(input.purchaseId)}</span></div><div style="padding:21px 22px;border-radius:15px;background:linear-gradient(120deg,#103d68,#126da0 62%,#138a83);color:#fff;box-shadow:0 8px 18px rgba(16,61,104,.18)"><div style="font-size:10px;letter-spacing:1.5px;opacity:.86;text-transform:uppercase">Total amount received</div><div style="font-size:36px;font-weight:900;margin-top:5px">KSh ${esc(Number(input.amountKes).toLocaleString("en-KE"))}</div><div style="font-size:10px;opacity:.88;margin-top:5px">One-time payment · Safaricom M-Pesa STK Push</div></div><h3 style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#0d5485;margin:23px 0 9px">Transaction details</h3><div style="border:1px solid #d6e4ee;border-radius:13px;overflow:hidden"><div style="padding:12px 14px;background:#f4f8fb"><span style="color:#6b7f93;font-size:11px">Customer</span><strong style="float:right;color:#1c3550;font-size:11px;text-align:right">${esc(input.customerName || "Teacher")}</strong></div><div style="padding:12px 14px"><span style="color:#6b7f93;font-size:11px">Purchased resource</span><strong style="float:right;color:#1c3550;font-size:11px;text-align:right">${esc(input.documentTitle)} · ${esc(input.grade)} · ${esc(input.subject)}</strong></div><div style="padding:12px 14px;background:#f4f8fb"><span style="color:#6b7f93;font-size:11px">M-Pesa receipt code</span><strong style="float:right;color:#1c3550;font-size:11px">${esc(input.mpesaReceipt)}</strong></div><div style="padding:12px 14px"><span style="color:#6b7f93;font-size:11px">Payment phone</span><strong style="float:right;color:#1c3550;font-size:11px">${esc(input.phoneNumber)}</strong></div><div style="padding:12px 14px;background:#f4f8fb"><span style="color:#6b7f93;font-size:11px">Payment date</span><strong style="float:right;color:#1c3550;font-size:11px">${esc(paidAt)} (EAT)</strong></div><div style="padding:12px 14px"><span style="color:#6b7f93;font-size:11px">Payment status</span><strong style="float:right;color:#087747;font-size:11px">VERIFIED AND COMPLETED</strong></div></div><div style="margin-top:18px;padding:15px;border:1px solid #b8e1ce;border-left:5px solid #13a77a;border-radius:12px;background:#effaf4;color:#087747;font-size:11px;line-height:1.55"><strong>VERIFIED PAYMENT RECORD</strong><br><span style="color:#567466">This receipt was generated after successful server-side payment verification. ${input.attachDocument ? "Your purchased document is attached as a PDF." : "Your document remains available in your BRITECH account."}</span></div><div style="margin-top:18px;padding:13px 14px;border-radius:10px;background:#fff8e8;color:#765614;font-size:10px;line-height:1.55"><strong>Keep this receipt</strong><br>Use receipt ID BR-${esc(input.purchaseId)} or the M-Pesa receipt code when contacting BRITECH support.</div><p style="text-align:center;color:#73869a;font-size:10px;line-height:1.7;margin:22px 0 0;padding-top:16px;border-top:1px solid #e1ebf2"><strong style="color:#1a557d">Thank you for choosing BRITECH EDU RESOURCES.</strong><br>Supporting teachers with quality CBE resources.<br>Official digital receipt · East Africa Time (EAT)</p></div></div></div>`,
    attachments,
  });
}

type Role = "user" | "admin";

function normalizeEmail(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function normalizeKenyanPhone(value: unknown): string {
  const raw = typeof value === "string" ? value.trim() : "";
  // Teachers may enter a Kenyan number with +, spaces, brackets, hyphens,
  // dots, or other harmless separators. Store one canonical international form.
  const digits = raw.replace(/\D/g, "");
  const normalized = digits.startsWith("254") ? `+${digits}` : digits.startsWith("0") ? `+254${digits.slice(1)}` : `+254${digits}`;
  if (!/^\+254[17]\d{8}$/.test(normalized)) throw new Error("Enter a valid Kenyan mobile number, e.g. 0712 345 678 or 0112 345 678.");
  return normalized;
}

function configuredAdminEmail(): string {
  // Back-compat helper; allowlist checks use BRITECH_ADMIN_EMAILS
  // (comma-separated) and/or BRITECH_ADMIN_EMAIL via adminAllowlist.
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
  const appUrl = (process.env.APP_URL ?? OFFICIAL_WEBSITE_URL).replace(/\/$/, "");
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
  const allowlisted = isAllowlistedAdminEmail(email);
  if (role === "admin" && !allowlisted && existing?.role !== "admin") {
    throw new Error("This email is not authorized for administrator access.");
  }
  if (allowlisted) {
    // Owner bootstrap from the server-side allowlist (BRITECH_ADMIN_EMAILS /
    // BRITECH_ADMIN_EMAIL). The temporary password is emailed to this
    // address, so completing sign-in proves inbox ownership. This runs
    // whichever tab the owner used — previously promotion only happened
    // via the Administrator tab, leaving Google/teacher-tab owners as
    // role "user" with no admin free-download toggle.
    if (!existing) {
      existing = await createEmailUser(email, email.split("@")[0], "admin");
    } else if (existing.role !== "admin") {
      await promoteUserToAdmin(existing.id);
      existing = await getUserByEmail(email);
    }
  } else if (!existing) {
    existing = await createEmailUser(email, email.split("@")[0], "user");
  }
  void configuredAdminEmail;
  const user = existing;
  if (!user) throw new Error("Unable to create the account.");
  if (role === "admin" && user.role !== "admin") throw new Error("This account is not an administrator.");

  // Never overwrite a permanent password: anyone who knows an email could
  // otherwise lock the teacher out. Send a reset code instead.
  if (user.passwordHash && !user.mustChangePassword && !user.passwordExpiresAt) {
    await requestPasswordReset(email);
    return { ok: true, resetCodeSent: true, expiresInMinutes: 30 };
  }
  const password = generateTemporaryPassword();
  await setTemporaryPassword(user.id, await hashPassword(password), new Date(Date.now() + TEMP_PASSWORD_TTL_MS));
  await sendTemporaryPasswordEmail(email, password, role);
  return { ok: true, expiresInMinutes: 15 };
}

export async function registerTeacher(emailInput: unknown, nameInput: unknown, phoneInput: unknown, referralInput: unknown) {
  const email = normalizeEmail(emailInput);
  const name = typeof nameInput === "string" ? nameInput.trim().slice(0, 120) : "";
  const referredByCode = typeof referralInput === "string" ? referralInput.trim().slice(0, 32) : "";
  if (!EMAIL_RE.test(email)) throw new Error("Enter a valid email address.");
  if (name.length < 2) throw new Error("Enter your name.");
  const phone = normalizeKenyanPhone(phoneInput);
  if (await getUserByEmail(email)) throw new Error("An account with this email already exists. Request a temporary password instead.");
  const user = await createEmailUser(email, name, "user", referredByCode || undefined, phone);
  if (!user) throw new Error("Unable to create the account.");
  const password = generateTemporaryPassword();
  await setTemporaryPassword(user.id, await hashPassword(password), new Date(Date.now() + TEMP_PASSWORD_TTL_MS));
  let emailSent = true;
  try {
    await sendTemporaryPasswordEmail(email, password, "user");
  } catch (error) {
    // The account remains valid if the provider is temporarily unavailable;
    // the sign-in dialog can request a fresh temporary password safely.
    emailSent = false;
    console.error("[Email] Registration password delivery failed:", error instanceof Error ? error.message : error);
  }
  return { ok: true, email, emailSent, expiresInMinutes: 15 };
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
  let user = await getUserByEmail(email);
  const valid = Boolean(user?.passwordHash && (!user.passwordExpiresAt || user.passwordExpiresAt.getTime() > Date.now()) && await verifyPassword(password, user.passwordHash));
  if (!valid || !user) {
    return res.status(401).json({ error: "Invalid or expired temporary password." });
  }
  // Password was emailed to this inbox: ownership proven. Promote
  // allowlisted owners whichever tab they signed in through, and never
  // reject an admin for using the teacher tab.
  if (isAllowlistedAdminEmail(email) && user.role !== "admin") {
    await promoteUserToAdmin(user.id);
    user = await getUserByEmail(email) ?? user;
  }
  if (role === "admin" && user.role !== "admin") {
    return res.status(401).json({ error: "This account is not an administrator." });
  }
  const token = await sdk.createSessionToken(user.openId, { name: user.name ?? email });
  res.cookie(COOKIE_NAME, token, getSessionCookieOptions(req));
  return res.json({ ok: true, mustChangePassword: Boolean(user.mustChangePassword), role: user.role });
}

/** Admin-free official KNEC copy by email (no payment, no receipt). */
export async function sendOfficialKnecCopyEmail(input: { to: string; title: string; pdfs: Array<{ filename: string; contentBase64: string }> }) {
  const email = normalizeEmail(input.to);
  if (!EMAIL_RE.test(email)) throw new Error("The account does not have a valid email address.");
  await sendTransactionalEmail({
    to: email, subject: `${input.title} — BRITECH copy`, category: "purchase-receipt",
    text: `Your official KNEC paper copy is attached: ${input.title}. Sent from your BRITECH admin free download.`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;color:#17324d"><h2 style="color:#123c66">BRITECH EDU RESOURCES</h2><p>Your official KNEC paper copy is attached as PDF: <strong>${input.title.replace(/</g,"&lt;")}</strong>.</p><p>Admin free download — no payment was taken.</p></div>`,
    attachments: input.pdfs.map(f => ({ filename: f.filename, content: f.contentBase64, content_type: "application/pdf" })),
  });
}
