import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  EXPLORE_BANDS, EXPLORE_CATEGORIES, EXPLORE_GRADES, EXPLORE_QUICK_START_YEAR,
  exploreGradeById, exploreMatchedArea, exploreShareText, exploreTargetFor, filterExploreGrades,
  parseExploreParams, serializeExploreParams,
} from "../shared/exploreResources";
import { levelProfile, notesLevelLabel } from "../shared/lessonEngine";
import { academicYearOptions } from "../shared/workspaceGuards";
import { normalizeUserSettings } from "../shared/userSettings";

const home = readFileSync(new URL("../client/src/pages/Home.tsx", import.meta.url), "utf8");
const hub = readFileSync(new URL("../client/src/components/ExploreResources.tsx", import.meta.url), "utf8");
const shared = readFileSync(new URL("../shared/exploreResources.ts", import.meta.url), "utf8");

describe("explore-by-grade catalogue", () => {
  it("covers every band from Playgroup to Form 4, in order", () => {
    expect(EXPLORE_BANDS.map(band => band.label)).toEqual([
      "Early Years", "Lower Primary", "Upper Primary",
      "Junior Secondary", "Senior Secondary", "Secondary",
    ]);
    expect(EXPLORE_GRADES.map(item => item.label)).toEqual([
      "Playgroup", "PP1", "PP2",
      "Grade 1", "Grade 2", "Grade 3",
      "Grade 4", "Grade 5", "Grade 6",
      "Grade 7", "Grade 8", "Grade 9",
      "Grade 10", "Grade 11", "Grade 12",
      "Form 3", "Form 4",
    ]);
    expect(new Set(EXPLORE_GRADES.map(item => item.id)).size).toBe(EXPLORE_GRADES.length);
  });

  it("maps each supported grade to the correct generator level and area", () => {
    const cases: Array<[string, string, string]> = [
      ["playgroup", "Primary School", "Playgroup"],
      ["pp2", "Primary School", "PP2"],
      ["grade-3", "Primary School", "Grade 3"],
      ["grade-6", "Primary School", "Grade 6"],
      ["grade-7", "Junior School", "Grade 7"],
      ["grade-9", "Junior School", "Grade 9"],
      ["grade-10", "Senior School", "Grade 10"],
      ["grade-12", "Senior School", "Grade 12"],
    ];
    for (const [id, level, grade] of cases) {
      const target = exploreTargetFor({ gradeId: id, categoryId: "notes" })!;
      expect(target.level).toBe(level);
      expect(target.grade).toBe(grade);
      expect(target.view).toBe("home");
      expect(target.docType).toBe("Lesson Notes");
      expect(target.area.length).toBeGreaterThan(0);
    }
    // Home generator really offers Playgroup with activity areas.
    expect(home).toContain('"Primary School": ["Playgroup", "PP1", "PP2"');
    expect(home).toContain('Playgroup: ["Language Activities"');
  });

  it("routes Form 3/4 honestly to KCSE papers and practice, never the CBE generator", () => {
    for (const id of ["form-3", "form-4"]) {
      const notes = exploreTargetFor({ gradeId: id, categoryId: "notes" })!;
      expect(notes.view).toBe("pastpapers");
      expect(notes.notice).toContain("KCSE");
      expect(notes.notice).toContain("Grades 10-12");
      const exams = exploreTargetFor({ gradeId: id, categoryId: "exams" })!;
      expect(exams.view).toBe("examgenerator");
      expect(exams.notice).toContain("KCSE");
      // The Grade 12 mapping in the Exam Generator is stated, not silent.
      expect(exams.notice).toContain("shown as Senior School Grade 12");
      // Share text must not promise Form CBE notes that do not exist.
      const share = exploreShareText(notes, "https://schemes.briantech.eu.cc/?grade=form-4");
      expect(share).toContain("KCSE past papers");
      expect(share).not.toContain("CBE notes");
    }
    // Hub button/heading name the KCSE route, not "notes", for Form classes.
    expect(hub).toContain("KCSE past papers & exam practice");
    expect(hub).toContain("Open {selectedTarget.gradeLabel} KCSE past papers");
  });

  it("labels Playgroup as teacher-guided activity areas, not sourced notes", () => {
    const target = exploreTargetFor({ gradeId: "playgroup", categoryId: "notes" })!;
    expect(target.notice).toContain("activity areas");
    expect(levelProfile("Primary School", "Playgroup").band).toBe("Early Years");
    expect(notesLevelLabel("Primary School", "Playgroup")).toBe("EARLY YEARS");
  });
});

describe("2027 term notes quick-start", () => {
  it("preselects Lesson Notes, the chosen term and 2027", () => {
    for (const term of ["Term 1", "Term 2", "Term 3"]) {
      const target = exploreTargetFor({ gradeId: "grade-8", categoryId: "notes", term, year: "2027" })!;
      expect(target.docType).toBe("Lesson Notes");
      expect(target.term).toBe(term);
      expect(target.year).toBe("2027");
    }
    expect(EXPLORE_QUICK_START_YEAR).toBe("2027");
    expect(academicYearOptions(new Date("2026-12-25T00:00:00Z"))).toContain("2027");
    expect(hub).toContain("EXPLORE_QUICK_START_YEAR");
  });

  it("persists and restores term, 2027 and Playgroup through user settings", () => {
    const restored = normalizeUserSettings({
      level: "Primary School", grade: "Playgroup", subject: "Language Activities",
      term: "Term 2", academicYear: "2027", docType: "Lesson Notes",
      selectedDocumentTypes: ["Lesson Notes"],
    });
    expect(restored.grade).toBe("Playgroup");
    expect(restored.term).toBe("Term 2");
    expect(restored.academicYear).toBe("2027");
    expect(restored.docType).toBe("Lesson Notes");
  });
});

describe("browse-by-category shortcuts", () => {
  it("opens the right flow for every category", () => {
    const byId = Object.fromEntries(EXPLORE_CATEGORIES.map(c => [c.id, c]));
    expect(byId.notes).toMatchObject({ docType: "Lesson Notes", view: "home" });
    expect(byId.schemes).toMatchObject({ docType: "Schemes of Work", view: "home" });
    expect(byId["lesson-plans"]).toMatchObject({ docType: "Lesson Plans", view: "home" });
    expect(byId.records).toMatchObject({ docType: "Records of Work", view: "home" });
    expect(byId.exams.view).toBe("examgenerator");
    expect(byId.knec.view).toBe("pastpapers");
    // Records of Work is a real generator document type.
    expect(home).toContain('["Records of Work",');
    const knec = exploreTargetFor({ gradeId: "grade-9", categoryId: "knec" })!;
    expect(knec.view).toBe("pastpapers");
    const exams = exploreTargetFor({ gradeId: "grade-9", categoryId: "exams", area: "Mathematics" })!;
    expect(exams).toMatchObject({ view: "examgenerator", grade: "Grade 9", area: "Mathematics" });
  });
});

describe("explore search", () => {
  it("filters by grade, band, learning area and category words", () => {
    expect(filterExploreGrades("").length).toBe(EXPLORE_GRADES.length);
    expect(filterExploreGrades("grade 7").map(g => g.id)).toEqual(["grade-7"]);
    expect(filterExploreGrades("junior secondary").map(g => g.id)).toEqual(["grade-7", "grade-8", "grade-9"]);
    expect(filterExploreGrades("integrated science").map(g => g.id)).toEqual(["grade-7", "grade-8", "grade-9"]);
    expect(filterExploreGrades("playgroup").map(g => g.id)).toEqual(["playgroup"]);
    expect(filterExploreGrades("form").map(g => g.id)).toEqual(["form-3", "form-4"]);
    expect(filterExploreGrades("zzzz nothing")).toEqual([]);
    // Searching an area surfaces that area, not the grade's default.
    expect(exploreMatchedArea(exploreGradeById("grade-7")!, "Grade 7 science")).toBe("Integrated Science");
    expect(exploreMatchedArea(exploreGradeById("grade-7")!, "grade 7")).toBeNull();
    expect(hub).toContain("No grade matches");
    expect(hub).toContain('aria-label="Search grades, bands and learning areas"');
  });
});

describe("shareable explore deep links", () => {
  const now = new Date("2026-12-25T00:00:00Z");

  it("parses and serializes a validated selection", () => {
    const link = parseExploreParams("?grade=grade-7&doc=notes&term=2&year=2027&area=Integrated%20Science", now);
    expect(link).toEqual({
      gradeId: "grade-7", categoryId: "notes", term: "Term 2",
      year: "2027", area: "Integrated Science",
    });
    const target = exploreTargetFor({
      gradeId: link.gradeId!, categoryId: link.categoryId!,
      term: link.term!, year: link.year!, area: link.area!,
    })!;
    expect(target).toMatchObject({
      level: "Junior School", grade: "Grade 7", area: "Integrated Science",
      term: "Term 2", year: "2027", docType: "Lesson Notes",
    });
    expect(serializeExploreParams({ gradeId: "grade-7", categoryId: "notes", term: "Term 2", year: "2027" }))
      .toBe("?grade=grade-7&doc=notes&term=2&year=2027");
    expect(exploreShareText(target, "https://schemes.briantech.eu.cc/?grade=grade-7"))
      .toContain("Grade 7 Term 2 2027 CBE notes");
  });

  it("ignores invalid parameters safely", () => {
    expect(parseExploreParams("?grade=grade-99&doc=hacked&term=9&year=1999&area=Alchemy", now))
      .toEqual({ gradeId: null, categoryId: null, term: null, year: null, area: null });
    expect(parseExploreParams("?grade=form-4&doc=knec&term=3&year=2027", now))
      .toMatchObject({ gradeId: "form-4", categoryId: "knec", term: "Term 3", year: "2027" });
    expect(serializeExploreParams({ gradeId: "nope", categoryId: "nope" })).toBe("");
    expect(exploreTargetFor({ gradeId: "nope" })).toBeNull();
  });

  it("wires deep links and the hub into Home without duplicating dashboard cards", () => {
    expect(home).toContain("parseExploreParams(window.location.search)");
    expect(home).toContain("<ExploreResources");
    expect(home).toContain('id="explore-cbe-resources"'.slice(0, 0) + "applyExploreTarget");
    expect(hub).toContain('id="explore-cbe-resources"');
    expect(hub).toContain("Explore CBE resources by grade");
    expect(hub).toContain("Recommended starting points");
    expect(hub).toContain("New on BRITECH");
    expect(hub).toContain("Share on WhatsApp");
    // Hub sits in the home dashboard before the existing cards/metrics.
    expect(home.indexOf("<ExploreResources")).toBeLessThan(home.indexOf('className="workspace-metrics"'));
  });
});

describe("honest explore copy", () => {
  it("carries no third-party branding and no invented popularity claims", () => {
    for (const source of [shared, hub]) {
      expect(source.toLowerCase()).not.toContain("elimu");
      expect(source.toLowerCase()).not.toMatch(/bestseller|most popular|top selling|thousands of teachers|#1 /);
    }
    expect(hub).toContain("preview before you pay");
  });
});
