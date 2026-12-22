import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const home = readFileSync(new URL("../client/src/pages/Home.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../client/src/index.css", import.meta.url), "utf8");
const quick = home.slice(home.indexOf('dashboardCardContainerClass(dashboardCardSettings)'), home.indexOf('className="dashboard-lower"'));

describe("dashboard quick-action cards below + Create scheme", () => {
  it("shows all cards in logical order in the same card list", () => {
    const titles = ["Create a scheme", "Create a lesson plan", "Choose documents", "Create CATs", "Create notes", "Real KNEC Past Papers", "Answers & Marking Schemes"];
    const positions = titles.map(title => quick.indexOf(`<strong>${title}</strong>`));
    expect(positions.every(position => position >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(quick).toContain("Complete notes — BY BRITECH");
  });

  it("wires each card to its flow", () => {
    expect(quick).toContain('setDashboardView("pastpapers")');
    expect(quick).toContain('setDashboardView("answers")');
    expect(quick).toContain('openGenerator("CATs")');
    expect(quick).toContain('openGenerator("Lesson Notes")');
    // Duplicate KNEC cards merged away; doc types stay in picker/panels.
    expect(quick).not.toContain("<strong>KNEC Exams 2026</strong>");
    expect(quick).not.toContain("<strong>KNEC Past Paper Practice</strong>");
    expect(quick).not.toContain("<strong>Marking schemes</strong>");
    expect(home).toContain('["KNEC Past Paper Practice",');
    expect(home).toContain('["Marking Schemes",');
    expect(quick).toContain('openGenerator(undefined, 2)');
  });

  it("reuses the exact white-card format and colour classes", () => {
    expect((quick.match(/className="quick-icon"/g) ?? []).length).toBeGreaterThanOrEqual(7);
    expect((quick.match(/<ArrowRight size=\{15\} \/>/g) ?? []).length).toBeGreaterThanOrEqual(7);
    expect(css).toContain(".quick-actions button{");
    expect(css).toContain("background:#fff");
    expect(css).toContain(".level-icon,.doc-icon,.quick-icon,.empty-illustration{background:#e8f3ff;color:#1264b2}");
    expect(css).toContain("@media (max-width:900px)");
    expect(css).toContain(".quick-actions{grid-template-columns:1fr}");
  });

  it("shows the admin free-download toggle card only to admins", () => {
    expect(quick).toContain("{isAdminUser && <button className=\"dash-card dash-card-9\" aria-pressed={adminFreeDownload}");
    expect(quick).toContain("toggleAdminFreeDownload(!adminFreeDownload)");
    expect(quick).toContain("On — download free, no payment");
    expect(quick).toContain("Off — pay like other teachers");
  });
});
