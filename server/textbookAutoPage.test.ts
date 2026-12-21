import { describe, expect, it } from "vitest";
import { autoTextbookPage, parseTextbookToc, resolveAutoInsertedPage } from "../shared/textbookPicker";
import { primarySeniorTextbookCatalog } from "../shared/textbookCatalog";
import { generateLessonDocument } from "../shared/lessonEngine";

const primaryBook = primarySeniorTextbookCatalog.find(b => b.grade === "Grade 4" && b.subject === "Mathematics")!;
const seniorBook = primarySeniorTextbookCatalog.find(b => b.grade === "Grade 10" && b.subject === "Physics")!;
const primaryToc = "Unit 3 | Fractions | 59-64\nUnit 4 | Decimals | 65-70";
const seniorToc = "1.2 | Pressure | 8-33\n1.3 | Mechanical properties of materials | 34-50";

describe("automatic textbook page insertion", () => {
  it("auto-inserts the correct page for a Primary book/topic from its contents", () => {
    const auto = autoTextbookPage({ book: primaryBook, teacherTocText: primaryToc, topics: ["Fractions"] });
    expect(auto?.label).toContain("pp. 59-64");
    expect(auto?.bookTitle).toBe(primaryBook.title);
  });

  it("auto-inserts the correct page for a Senior book/topic and updates when topic changes", () => {
    expect(autoTextbookPage({ book: seniorBook, teacherTocText: seniorToc, topics: ["Pressure"] })?.pages).toBe("8-33");
    expect(autoTextbookPage({ book: seniorBook, teacherTocText: seniorToc, topics: ["Mechanical properties of materials"] })?.pages).toBe("34-50");
  });

  it("parses dotted contents lines too", () => {
    expect(parseTextbookToc("Fractions .... 59-64")).toEqual([{ chapter: "", topic: "Fractions", pages: "59-64" }]);
  });

  it("does not fabricate a page when the book has no sourced page data", () => {
    expect(autoTextbookPage({ book: primaryBook, teacherTocText: "", topics: ["Fractions"] })).toBeNull();
    expect(autoTextbookPage({ book: seniorBook, teacherTocText: seniorToc, topics: ["Astrophysics"] })).toBeNull();
  });

  it("respects a manual override until the selection changes, then re-inserts", () => {
    const manual = resolveAutoInsertedPage({ currentValue: "pp. 60", autoLabel: "pp. 59-64", autoInsertedValue: "pp. 59-64", manualOverride: true, selectionChanged: false });
    expect(manual.value).toBe("pp. 60");
    const changed = resolveAutoInsertedPage({ currentValue: "pp. 60", autoLabel: "pp. 65-70", autoInsertedValue: "pp. 59-64", manualOverride: true, selectionChanged: true });
    expect(changed).toEqual({ value: "pp. 65-70", autoInsertedValue: "pp. 65-70", manualOverride: false });
    const noData = resolveAutoInsertedPage({ currentValue: "pp. 60", autoLabel: null, autoInsertedValue: "pp. 59-64", manualOverride: true, selectionChanged: true });
    expect(noData.value).toBe("");
  });

  it("generated lesson plan shows the auto-inserted page reference", () => {
    const auto = autoTextbookPage({ book: seniorBook, teacherTocText: seniorToc, topics: ["Pressure"] })!;
    const content = generateLessonDocument({
      level: "Senior School", grade: "Grade 10", pathway: "STEM", subject: "Physics",
      term: "Term 1", weeks: 1, teacher: "Teacher", school: "Sample Senior School",
      docType: "Lesson Plans", lessonDuration: 40, lessonsPerWeek: 3,
      additionalInstructions: `Selected strands: Mechanics and Thermal Physics. Selected topics/sub-strands: Pressure. Selected textbook(s): ${seniorBook.title} (KLB). Textbook page(s)/reference range: ${auto.label}.`,
    });
    expect(content).toContain("pp. 8-33");
  });
});
