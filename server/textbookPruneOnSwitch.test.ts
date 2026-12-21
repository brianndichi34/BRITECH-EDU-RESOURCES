import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { filterTextbooks, pruneTextbookSelection, type TextbookCatalogEntry } from "../shared/textbookPicker";

const book = (grade: string, subject: string, title: string): TextbookCatalogEntry => ({
  grade, subject, title, publisher: "Publisher", source: "Source", sourceUrl: "https://example.com",
});

const catalog = [
  book("Grade 4", "Mathematics", "Maths Book Grade 4"),
  // Same title listed from a second source: must be offered only once.
  book("Grade 4", "Mathematics", "Maths Book Grade 4"),
  book("Grade 4", "English", "English Book Grade 4"),
  book("Grade 5", "Mathematics", "Maths Book Grade 5"),
  book("Grade 5", "English", "English Book Grade 5"),
];

describe("reference books prune to current grade + single learning area", () => {
  it("options contain only current grade/subject titles, deduplicated", () => {
    expect(filterTextbooks(catalog, { grade: "Grade 4", learningAreas: ["Mathematics"] }).map(b => b.title))
      .toEqual(["Maths Book Grade 4"]);
    // After switching subject, previous subject's unchecked titles are gone.
    expect(filterTextbooks(catalog, { grade: "Grade 4", learningAreas: ["English"] }).map(b => b.title))
      .toEqual(["English Book Grade 4"]);
    // After switching grade, previous grade's titles are gone.
    expect(filterTextbooks(catalog, { grade: "Grade 5", learningAreas: ["English"] }).map(b => b.title))
      .toEqual(["English Book Grade 5"]);
  });

  it("selection is pruned on subject/grade switch", () => {
    const selected = ["Maths Book Grade 4", "English Book Grade 4", "Maths Book Grade 5"];
    expect(pruneTextbookSelection(catalog, "Grade 4", ["English"], selected)).toEqual(["English Book Grade 4"]);
    expect(pruneTextbookSelection(catalog, "Grade 5", ["Mathematics"], selected)).toEqual(["Maths Book Grade 5"]);
    expect(pruneTextbookSelection(catalog, "Grade 5", ["English"], selected)).toEqual([]);
  });

  it("Home wires pruning on level/grade/pathway/subject change and keeps teacher-added text", () => {
    const home = readFileSync(new URL("../client/src/pages/Home.tsx", import.meta.url), "utf8");
    expect(home).toContain("pruneTextbookSelection(approvedBookCatalog, grade, [subject], selectedTextbooks)");
    expect(home).toContain("[level, grade, pathway, subject, selectedLearningAreas, selectedTextbooks, schemeReferenceBook]");
    expect(home).toContain("filterTextbooks(approvedBookCatalog, { grade, learningAreas: [subject] })");
    // Options list remounts per grade/subject so stale unchecked rows cannot linger.
    expect(home).toContain('key={`${level}|${grade}|${subject}`}');
    // Clearing stale catalogue selection must not erase teacher-added titles.
    const clearStale = home.match(/const clearStaleTextbookSelection = \(\) => \{[^}]*\}/)?.[0] ?? "";
    expect(clearStale).toContain("setSelectedTextbooks([])");
    expect(clearStale).not.toContain("setAdditionalTextbooks");
  });
});
