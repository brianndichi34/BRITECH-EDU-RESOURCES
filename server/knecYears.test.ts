import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { YEARS_BY_LEVEL, searchYears, paperCoversYear, matchingPapers, VERIFIED_KNEC_PAST_PAPERS } from "../shared/knecPastPapers";

describe("KNEC selectable years", () => {
  it("honest spans per level", () => {
    expect(YEARS_BY_LEVEL.KJSEA).toEqual(["2026", "2025"]);
    expect(YEARS_BY_LEVEL.KPSEA[0]).toBe("2026"); expect(YEARS_BY_LEVEL.KPSEA.at(-1)).toBe("2022"); expect(YEARS_BY_LEVEL.KPSEA).toHaveLength(5);
    expect(YEARS_BY_LEVEL.KCPE[0]).toBe("2023"); expect(YEARS_BY_LEVEL.KCPE.at(-1)).toBe("2004"); expect(YEARS_BY_LEVEL.KCPE).toHaveLength(20);
    expect(YEARS_BY_LEVEL.KCSE[0]).toBe("2026"); expect(YEARS_BY_LEVEL.KCSE.at(-1)).toBe("1995"); expect(YEARS_BY_LEVEL.KCSE).toHaveLength(32);
  });
  it("year search filters", () => {
    expect(searchYears("KCSE", "201")).toContain("2015");
    expect(searchYears("KCSE", "199")).toEqual(["1999","1998","1997","1996","1995"]);
    expect(searchYears("KJSEA", "201")).toEqual([]);
  });
  it("range catalogue entries cover middle years", () => {
    expect(paperCoversYear("1995–2025", "2010")).toBe(true);
    expect(paperCoversYear("2004–2022", "2007")).toBe(true);
    expect(paperCoversYear("2022–2024", "2026")).toBe(false);
    expect(matchingPapers(VERIFIED_KNEC_PAST_PAPERS, "KCSE", "Mathematics", "2010").length).toBeGreaterThan(2);
    expect(matchingPapers(VERIFIED_KNEC_PAST_PAPERS, "KCPE", "Mathematics", "2007").length).toBeGreaterThan(0);
    expect(matchingPapers(VERIFIED_KNEC_PAST_PAPERS, "KPSEA", "Mathematics", "2023").length).toBeGreaterThan(0);
  });
  it("UI has scrollable chips, search and dropdown", () => {
    const ui = readFileSync("client/src/components/RealKnecPastPapers.tsx", "utf8");
    const css = readFileSync("client/src/index.css", "utf8");
    expect(ui).toContain("paper-year-chips"); expect(ui).toContain('aria-label="Search year"'); expect(ui).toContain('aria-label="Select year"');
    expect(css).toContain("overflow-x:auto");
  });
});

import { knecSharedPreviewKey, knecDeterministicSeed } from "../shared/knecPastPapers";
describe("shared KNEC preview", () => {
  it("same key/seed for same level+area+year, different year differs", () => {
    const a = knecSharedPreviewKey("KJSEA", "Mathematics", "2025", "KNEC Past Paper Practice");
    expect(a).toBe(knecSharedPreviewKey("KJSEA", "Mathematics", "2025", "KNEC Past Paper Practice"));
    expect(a).not.toBe(knecSharedPreviewKey("KJSEA", "Mathematics", "2026", "KNEC Past Paper Practice"));
    expect(knecDeterministicSeed(a)).toBe(knecDeterministicSeed(a));
  });
  it("server cache + admin-only force wired", () => {
    const r = readFileSync("server/routers.ts", "utf8"); const db = readFileSync("server/db.ts", "utf8");
    expect(r).toContain("getKnecSharedPreview"); expect(r).toContain('forceRegenerate && ctx.user?.role === "admin"');
    expect(db).toContain("knec_shared_previews");
  });
});

import { KNEC_FEATURES_23, gradeBand } from "../shared/knecPastPapers";
describe("23 KNEC features", () => {
  it("lists 23 and grade bands", () => {
    expect(KNEC_FEATURES_23).toHaveLength(23);
    expect(gradeBand(85)).toContain("Exceeding"); expect(gradeBand(30)).toContain("Below");
    const ui = readFileSync("client/src/components/RealKnecPastPapers.tsx", "utf8");
    for (const t of ["Paper 1", "Search papers", "Free only", "Revision checklist", "KNEC past papers FAQ", "Older year"]) expect(ui).toContain(t);
  });
});
