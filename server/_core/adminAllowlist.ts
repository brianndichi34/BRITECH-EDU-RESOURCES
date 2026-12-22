/**
 * Owner/admin allowlist from server environment only — never hardcode
 * personal emails in the repo.
 *
 * Set in Vercel (Production):
 *   BRITECH_ADMIN_EMAILS=owner@example.com,second@example.com
 * The older single-value BRITECH_ADMIN_EMAIL is still honoured.
 *
 * An allowlisted address is promoted to role "admin" only after the
 * sign-in proves ownership of that inbox: a temporary password sent to
 * the address (email sign-in) or a Google ID token with
 * email_verified=true (Google sign-in). Non-allowlisted users are
 * never promoted by this module.
 */
export function parseAdminEmails(env: NodeJS.ProcessEnv = process.env): string[] {
  const raw = [env.BRITECH_ADMIN_EMAILS ?? "", env.BRITECH_ADMIN_EMAIL ?? ""].join(",");
  return [...new Set(raw.split(/[,\s;]+/).map(item => item.trim().toLowerCase()).filter(item => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(item)))];
}

export function isAllowlistedAdminEmail(email: unknown, env: NodeJS.ProcessEnv = process.env): boolean {
  if (typeof email !== "string") return false;
  const normalized = email.trim().toLowerCase();
  return Boolean(normalized) && parseAdminEmails(env).includes(normalized);
}

/** Role after a verified sign-in: allowlisted owners become admin. */
export function roleAfterVerifiedSignIn(
  email: unknown,
  currentRole: string | null | undefined,
  env: NodeJS.ProcessEnv = process.env,
): "admin" | "user" {
  if (isAllowlistedAdminEmail(email, env)) return "admin";
  return currentRole === "admin" ? "admin" : "user";
}
