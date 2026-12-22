import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isAllowlistedAdminEmail, parseAdminEmails, roleAfterVerifiedSignIn } from "./_core/adminAllowlist";

const emailAuth = readFileSync(new URL("./_core/emailAuth.ts", import.meta.url), "utf8");
const googleAuth = readFileSync(new URL("./_core/googleAuth.ts", import.meta.url), "utf8");
const db = readFileSync(new URL("./db.ts", import.meta.url), "utf8");
const routers = readFileSync(new URL("./routers.ts", import.meta.url), "utf8");
const home = readFileSync(new URL("../client/src/pages/Home.tsx", import.meta.url), "utf8");
const admin = readFileSync(new URL("../client/src/pages/Admin.tsx", import.meta.url), "utf8");

const env = { BRITECH_ADMIN_EMAILS: "Owner@Example.com, second@example.co.ke", BRITECH_ADMIN_EMAIL: "legacy@example.com" } as NodeJS.ProcessEnv;

describe("admin allowlist (BRITECH_ADMIN_EMAILS / BRITECH_ADMIN_EMAIL)", () => {
  it("parses comma-separated emails from both env vars, case-insensitively", () => {
    expect(parseAdminEmails(env)).toEqual(["owner@example.com", "second@example.co.ke", "legacy@example.com"]);
    expect(isAllowlistedAdminEmail(" OWNER@example.com ", env)).toBe(true);
    expect(isAllowlistedAdminEmail("teacher@example.com", env)).toBe(false);
    expect(parseAdminEmails({} as NodeJS.ProcessEnv)).toEqual([]);
    expect(isAllowlistedAdminEmail("owner@example.com", {} as NodeJS.ProcessEnv)).toBe(false);
  });

  it("promotes only allowlisted verified emails; never demotes or promotes others", () => {
    expect(roleAfterVerifiedSignIn("owner@example.com", "user", env)).toBe("admin");
    expect(roleAfterVerifiedSignIn("teacher@example.com", "user", env)).toBe("user");
    expect(roleAfterVerifiedSignIn("teacher@example.com", null, env)).toBe("user");
    expect(roleAfterVerifiedSignIn("teacher@example.com", "admin", env)).toBe("admin");
  });

  it("no personal email is hardcoded in the auth code", () => {
    for (const source of [emailAuth, db]) {
      expect(source).not.toMatch(/@gmail\.com|@yahoo\.|@hotmail\./);
    }
  });
});

describe("promotion wiring on email and Google sign-in", () => {
  it("email sign-in promotes allowlisted owners whichever tab they used", () => {
    expect(emailAuth).toContain("isAllowlistedAdminEmail(email)");
    expect(emailAuth).toContain("promoteUserToAdmin(user.id)");
    // Admins are no longer rejected for using the teacher tab.
    expect(emailAuth).not.toContain('user?.role === "admin")) {\n    return res.status(401)');
    expect(emailAuth).toContain('if (role === "admin" && user.role !== "admin")');
    // Non-allowlisted admin-tab requests still refused.
    expect(emailAuth).toContain("This email is not authorized for administrator access.");
  });

  it("Google sign-in promotes allowlisted owners (email_verified checked first)", () => {
    expect(googleAuth).toContain("email_verified");
    expect(db).toContain("roleAfterVerifiedSignIn(email, existing.role)");
    expect(db).toContain('role: allowlisted ? "admin" : "user"');
  });
});

describe("admin free download authorisation and UI", () => {
  it("server requires adminProcedure, explicit flag and role re-check; large notes fit", () => {
    expect(routers).toContain("downloadAdminFreePdf: adminProcedure");
    expect(routers).toContain("adminFree: z.literal(true)");
    expect(routers).toContain('if (ctx.user.role !== "admin")');
    expect(routers).toContain("content: z.string().min(1).max(400000)");
  });

  it("toggle visible to admins on dashboard, preview and Admin page; ON enables free download", () => {
    expect(home).toContain("const isAdminUser = user?.role === \"admin\"");
    expect(home).toContain("dash-card dash-card-9");
    expect(home).toContain("Admin free download");
    expect(home).toContain("Download PDF free (admin)");
    expect(home).toContain("const useAdminFree = isAdminUser && adminFreeDownload");
    expect(admin).toContain("Admin free download");
    expect(admin).toContain("britech-admin-free-download");
  });

  it("server rejection surfaces a clear status instead of failing silently", () => {
    expect(home).toContain("Admin free download failed:");
    expect(home).toContain("Sign in again with your administrator account");
  });
});
