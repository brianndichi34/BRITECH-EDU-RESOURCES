import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  dashboardCardAnimationDuration,
  dashboardCardContainerClass,
  normalizeDashboardCardSettings,
} from "../shared/dashboardCards";

const home = readFileSync(new URL("../client/src/pages/Home.tsx", import.meta.url), "utf8");
const admin = readFileSync(new URL("../client/src/pages/Admin.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../client/src/index.css", import.meta.url), "utf8");
const routers = readFileSync(new URL("./routers.ts", import.meta.url), "utf8");
const db = readFileSync(new URL("./db.ts", import.meta.url), "utf8");

describe("dashboard card colours & animation settings", () => {
  it("defaults to rainbow interchange, normal speed, animation on", () => {
    expect(normalizeDashboardCardSettings(null)).toEqual({ animation: true, speed: "normal", theme: "rainbow" });
    expect(normalizeDashboardCardSettings({ theme: "bogus", speed: "warp" })).toEqual({
      animation: true, speed: "normal", theme: "rainbow",
    });
  });

  it("static theme and animation-off both stop the animation", () => {
    expect(normalizeDashboardCardSettings({ theme: "static", animation: true }).animation).toBe(false);
    expect(dashboardCardContainerClass({ animation: false, speed: "fast", theme: "warm" }))
      .toContain("cards-static");
    expect(dashboardCardContainerClass({ animation: true, speed: "slow", theme: "pastel" }))
      .toBe("quick-actions cards-theme-pastel cards-animated cards-speed-slow");
    expect(dashboardCardAnimationDuration("slow")).toBe("14s");
    expect(dashboardCardAnimationDuration("normal")).toBe("8s");
    expect(dashboardCardAnimationDuration("fast")).toBe("4s");
  });

  it("settings are server-persisted and admin-only to change", () => {
    expect(db).toContain('"dashboard_cards"');
    expect(db).toContain("getDashboardCardSettings");
    expect(db).toContain("saveDashboardCardSettings");
    expect(routers).toContain("dashboardCards: publicProcedure");
    expect(routers).toContain("updateDashboardCards: adminProcedure");
    expect(routers).toContain('theme: z.enum(["rainbow", "blue-teal", "warm", "pastel", "static"])');
  });

  it("Home reads the admin setting and classes every dashboard card", () => {
    expect(home).toContain("trpc.appearance.dashboardCards.useQuery");
    expect(home).toContain("dashboardCardContainerClass(dashboardCardSettings)");
    for (let n = 1; n <= 9; n += 1) expect(home).toContain(`dash-card dash-card-${n}`);
    for (const label of ["Create a scheme", "Create a lesson plan", "Choose documents", "KNEC Exams 2026", "Create CATs", "Create notes", "KNEC Past Paper Practice", "Marking schemes"]) {
      expect(home).toContain(label);
    }
  });

  it("Admin page controls animation, speed and theme with a live preview", () => {
    expect(admin).toContain("Dashboard card colours &amp; animation");
    expect(admin).toContain("trpc.appearance.updateDashboardCards.useMutation");
    expect(admin).toContain("Colour animation");
    expect(admin).toContain("Animation speed");
    expect(admin).toContain("Colour theme");
    expect(admin).toContain("admin-card-preview");
    // Existing admin functions remain wired.
    expect(admin).toContain("Admin free download");
    expect(admin).toContain("Document categories and pricing");
  });

  it("CSS: bold distinct colours, interchange keyframes, reduced motion respected", () => {
    expect(css).toContain(".quick-actions .dash-card strong{font-size:13px;font-weight:900");
    for (const theme of ["rainbow", "blue-teal", "warm", "pastel", "static"]) {
      expect(css).toContain(`.cards-theme-${theme}`);
    }
    expect(css).toContain("@keyframes britech-card-interchange");
    expect(css).toContain("@keyframes britech-icon-interchange");
    expect(css).toContain(".cards-animated .dash-card{animation:britech-card-interchange var(--card-anim-duration,8s)");
    expect(css).toContain("@media (prefers-reduced-motion:reduce){.quick-actions .dash-card");
    expect(css).toContain("animation:none!important");
    // Admin dashboard appearance improvements.
    expect(css).toContain(".admin-stats>div:nth-child(1){background:linear-gradient");
    expect(css).toContain(".admin-card-heading strong{font-size:14px;font-weight:900");
  });
});
