import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { normalizeUserSettings, mergeUserSettings, settingsFromLocalStorage, DEFAULT_USER_SETTINGS } from "../shared/userSettings";
describe("user settings persistence", () => {
  it("normalizes covered settings and rejects junk", () => {
    const s = normalizeUserSettings({ generationMode: "both", showTextbookPages: true, adminFreeDownload: true, grade: "Grade 9", subject: "Agriculture", selectedLearningAreas: ["Agriculture", "Mathematics"], term: "Term 2", lessonsPerWeek: "4", doubleLessons: ["1-2"], selectedTextbooks: ["Mentor"], textbookPages: "pp. 4-9", teacher: "Brian", school: "Kiwanja", hacker: "x" });
    expect(s.generationMode).toBe("both"); expect(s.showTextbookPages).toBe(true); expect(s.adminFreeDownload).toBe(true);
    expect(s.selectedLearningAreas).toEqual(["Agriculture"]); expect((s as any).hacker).toBeUndefined();
    expect(normalizeUserSettings({ term: "Term 9" }).term).toBe("Term 1");
    expect(DEFAULT_USER_SETTINGS.showTextbookPages).toBe(false);
    // Legacy KNEC Exams 2026 view migrates to KNEC Past Papers.
    expect(normalizeUserSettings({ dashboardView: "exams" }).dashboardView).toBe("pastpapers");
    expect(normalizeUserSettings({ dashboardView: "answers" }).dashboardView).toBe("answers");
  });
  it("server wins, local fills first-login gaps", () => {
    expect(mergeUserSettings(null, { grade: "Grade 7" }).grade).toBe("Grade 7");
    expect(mergeUserSettings({ grade: "Grade 9", teacher: "" }, { grade: "Grade 7", teacher: "Brian" })).toMatchObject({ grade: "Grade 9", teacher: "Brian" });
  });
  it("reads legacy local settings for first-login merge", () => {
    const store: Record<string,string> = { "britech-teacher-preferences": JSON.stringify({ grade: "Grade 8", subject: "English" }), "britech-show-textbook-pages-v2": "on", "britech-admin-free-download": "on", "britech-favorite-types": '["CATs"]' };
    const s = settingsFromLocalStorage({ getItem: k => store[k] ?? null });
    expect(s).toMatchObject({ grade: "Grade 8", showTextbookPages: true, adminFreeDownload: true, favoriteTypes: ["CATs"] });
  });
  it("server table + protected routes + client sync + PWA wired", () => {
    const db = readFileSync("server/db.ts", "utf8"), routers = readFileSync("server/routers.ts", "utf8"),
      home = readFileSync("client/src/pages/Home.tsx", "utf8"), main = readFileSync("client/src/main.tsx", "utf8"),
      sw = readFileSync("client/public/sw.js", "utf8"), manifest = readFileSync("client/public/manifest.webmanifest", "utf8");
    expect(db).toContain('CREATE TABLE IF NOT EXISTS "user_settings"');
    expect(routers).toContain("userSettings: router"); expect(routers).toContain("protectedProcedure.query(({ ctx }) => getUserSettings(ctx.user.id))");
    expect(home).toContain("Settings saved"); expect(home).toContain("Restore defaults"); expect(home).toContain("mergeLocal");
    expect(home).toContain('user?.role === "admin"'); // admin-free only applied for admins; server still enforces
    expect(main).toContain('serviceWorker.register("/sw.js", { updateViaCache: "none" })');
    expect(sw).toContain('url.pathname.startsWith("/api/")'); // never cache API/settings
    expect(manifest).toContain("192x192"); expect(manifest).toContain("512x512"); expect(manifest).toContain('"display": "standalone"');
  });
});
