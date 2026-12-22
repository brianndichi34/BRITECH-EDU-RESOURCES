import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { VERIFIED_KNEC_PAST_PAPERS, KNEC_PAPER_LEVELS, filterKnecPapers, knecPaperYears, practiceSelectionFor, isValidPaperUrl, KNEC_KIND_LABEL } from "../shared/knecPastPapers";

const home = readFileSync("client/src/pages/Home.tsx", "utf8");
const admin = readFileSync("client/src/pages/Admin.tsx", "utf8");
const panel = readFileSync("client/src/components/RealKnecPastPapers.tsx", "utf8");
const adminPanel = readFileSync("client/src/components/AdminKnecPapers.tsx", "utf8");
const routers = readFileSync("server/routers.ts", "utf8");
const db = readFileSync("server/db.ts", "utf8");

describe("real KNEC past papers catalogue", () => {
  it("has verified sources for every level, all https, labelled source/year/subject", () => {
    expect(VERIFIED_KNEC_PAST_PAPERS.length).toBeGreaterThanOrEqual(15);
    for (const level of KNEC_PAPER_LEVELS) {
      expect(VERIFIED_KNEC_PAST_PAPERS.some(p => p.level === level), level).toBe(true);
    }
    for (const paper of VERIFIED_KNEC_PAST_PAPERS) {
      expect(isValidPaperUrl(paper.sourceUrl), paper.id).toBe(true);
      expect(paper.sourceName.length).toBeGreaterThan(2);
      expect(paper.year.length).toBeGreaterThan(3);
      expect(paper.subject.length).toBeGreaterThan(2);
      if (paper.markingSchemeUrl) expect(isValidPaperUrl(paper.markingSchemeUrl)).toBe(true);
    }
    // Official KNEC sample route present and clearly labelled free at source
    const official = VERIFIED_KNEC_PAST_PAPERS.filter(p => p.kind === "official-sample");
    expect(official.length).toBeGreaterThanOrEqual(2);
    expect(official.every(p => p.sourceUrl.includes("cba.knec.ac.ke"))).toBe(true);
    expect(KNEC_KIND_LABEL["official-sample"]).toContain("free at source");
  });

  it("filters by level, year and subject search", () => {
    expect(filterKnecPapers(VERIFIED_KNEC_PAST_PAPERS, { level: "KPSEA Grade 6" }).every(p => p.level === "KPSEA Grade 6")).toBe(true);
    expect(filterKnecPapers(VERIFIED_KNEC_PAST_PAPERS, { year: "2025" }).length).toBeGreaterThan(0);
    expect(filterKnecPapers(VERIFIED_KNEC_PAST_PAPERS, { query: "mathematics" }).length).toBeGreaterThan(0);
    expect(filterKnecPapers(VERIFIED_KNEC_PAST_PAPERS, { level: "KCPE", query: "zzzz" })).toHaveLength(0);
    expect(knecPaperYears(VERIFIED_KNEC_PAST_PAPERS)).toContain("2025");
  });

  it("maps to BRITECH practice generation selection", () => {
    expect(practiceSelectionFor({ level: "KPSEA Grade 6", subject: "All subjects" })).toEqual({ level: "Primary School", grade: "Grade 6", subject: "Mathematics" });
    expect(practiceSelectionFor({ level: "KJSEA Grade 9", subject: "Agriculture & Nutrition" }).subject).toBe("Agriculture");
    expect(practiceSelectionFor({ level: "KCSE / Senior", subject: "Mathematics" }).subject).toBe("Core Mathematics");
  });
});

describe("real KNEC past papers wiring", () => {
  it("dashboard card, nav and panel distinguish real papers from BRITECH practice", () => {
    expect(home).toContain("Real KNEC Past Papers");
    expect(home).toContain("dash-card dash-card-10");
    expect(home).toContain("RealKnecPastPapers");
    expect(panel).toContain("Open free source");
    expect(panel).toContain("Generate BRITECH practice version");
    expect(panel).toContain("not official KNEC papers");
    expect(panel).toContain("Filter by level");
    expect(panel).toContain("Marking scheme");
  });

  it("admin can add link/upload with rights, preview/modify/original, enable/disable/delete", () => {
    expect(admin).toContain("AdminKnecPapers");
    expect(adminPanel).toContain("I own / have rights to use this material");
    expect(adminPanel).toContain("Add paper link");
    expect(adminPanel).toContain("Unmodified-Original");
    expect(adminPanel).toContain("Modify");
    expect(adminPanel).toContain("Preview");
    expect(routers).toContain("knecPapers: router({");
    expect(routers).toContain("rightsConfirmed: z.literal(true)");
    expect(routers).toContain("prepareDownload");
    expect(routers).toContain("gatePreview");
    expect(db).toContain('CREATE TABLE IF NOT EXISTS "knec_past_papers"');
    expect(db).toContain("listKnecPastPapers");
  });
});
