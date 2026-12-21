import { describe, expect, it } from "vitest";
import { primarySeniorTextbookCatalog } from "@shared/textbookCatalog";
import { filterTextbooks, validateTextbookPageReference } from "@shared/textbookPicker";
import { generateAutomaticScheme } from "./_core/automaticSchemeEngine";
import { generateBuiltInDocument } from "./_core/aiProviders";

const booksFor = (grade: string, subject: string) =>
  filterTextbooks(primarySeniorTextbookCatalog, { grade, learningAreas: [subject] });

describe("Primary and Senior reference books in schemes", () => {
  it("offers sourced reference books across Primary grades and learning areas", () => {
    const cases: Array<[string, string]> = [
      ["PP1", "Language Activities"], ["PP1", "Mathematical Activities"],
      ["PP2", "Environmental Activities"], ["PP2", "Creative Activities"],
      ["Grade 1", "English"], ["Grade 2", "Kiswahili"],
      ["Grade 3", "Mathematical Activities"], ["Grade 3", "Environmental Activities"],
      ["Grade 4", "Mathematics"], ["Grade 4", "Science & Technology"],
      ["Grade 5", "Mathematics"], ["Grade 5", "Social Studies"],
      ["Grade 6", "English"], ["Grade 6", "Agriculture"],
      ["Grade 6", "Christian Religious Education"],
    ];
    for (const [grade, subject] of cases) {
      const books = booksFor(grade, subject);
      expect(books.length, `${grade} ${subject}`).toBeGreaterThan(0);
      expect(books[0].source).toMatch(/KICD-approved/);
    }
  });

  it("offers sourced reference books for every Senior pathway in Grades 10-11", () => {
    const pathwaySubjects: Record<string, string[]> = {
      STEM: ["Physics", "Chemistry", "Biology", "Core Mathematics", "Computer Studies", "Agriculture"],
      "Social Sciences": ["English", "Lugha ya Kiswahili", "Geography", "History and Citizenship", "Business Studies"],
      "Arts and Sports Science": ["Fine Arts", "Music and Dance", "Theatre and Film", "Physical Education", "Sports and Recreation"],
    };
    for (const grade of ["Grade 10", "Grade 11"]) {
      for (const subjects of Object.values(pathwaySubjects)) {
        for (const subject of subjects) {
          expect(booksFor(grade, subject).length, `${grade} ${subject}`).toBeGreaterThan(0);
        }
      }
    }
  });

  it("never blocks generation where no catalogue title exists (Grade 12 teacher-added path)", () => {
    expect(booksFor("Grade 12", "Physics")).toHaveLength(0);
    // No book selected: generation is not blocked.
    expect(validateTextbookPageReference({ selectedTextbooks: [], textbookPages: "" }).ok).toBe(true);
    // Teacher-added book with its required page: generation proceeds.
    expect(validateTextbookPageReference({
      selectedTextbooks: [],
      additionalTextbooks: "My Grade 12 Physics Book, Publisher, 2026 edition",
      textbookPages: "pp. 34-38",
    }).ok).toBe(true);
  });
});

describe("Primary and Senior generation engines", () => {
  const schemeInput = (level: string, grade: string, subject: string, pathway?: string) => ({
    level, grade, pathway, subject, docType: "Schemes of Work", term: "Term 1", weeks: 4,
    teacher: "Teacher", school: "Sample School",
    additionalInstructions:
      `Lessons per week: 5. Selected strands: Numbers. Selected topics/sub-strands: Integers. ` +
      `Selected textbook(s): ${booksFor(grade, subject)[0]?.title ?? "Teacher Added Book"} (KLB). ` +
      `Textbook page(s)/reference range: pp. 34-38.`,
  });

  it("generates Primary schemes with the selected reference book and page", () => {
    for (const [grade, subject] of [["PP1", "Mathematical Activities"], ["Grade 3", "English"], ["Grade 5", "Mathematics"], ["Grade 6", "Science & Technology"]] as const) {
      const result = generateAutomaticScheme(schemeInput("Primary School", grade, subject) as never);
      expect(result.content).toContain("| WK | LSN | STRAND | SUB-STRAND |");
      expect(result.content).toContain(booksFor(grade, subject)[0].title);
      expect(result.content).toContain("pp. 34-38");
    }
  });

  it("generates Senior schemes for each pathway with reference book and page", () => {
    const cases = [
      ["Grade 10", "STEM", "Physics"],
      ["Grade 11", "Social Sciences", "Geography"],
      ["Grade 10", "Arts and Sports Science", "Fine Arts"],
      ["Grade 11", "STEM", "Core Mathematics"],
    ] as const;
    for (const [grade, pathway, subject] of cases) {
      const result = generateAutomaticScheme(schemeInput("Senior School", grade, subject, pathway) as never);
      expect(result.content).toContain("| WK | LSN | STRAND | SUB-STRAND |");
      expect(result.content).toContain(booksFor(grade, subject)[0].title);
      expect(result.content).toContain("pp. 34-38");
    }
  });

  it("generates lesson plans and notes for Primary and Senior options", () => {
    for (const docType of ["Lesson Plans", "Lesson Notes"]) {
      for (const [level, grade, subject, pathway] of [
        ["Primary School", "Grade 5", "Mathematics", undefined],
        ["Senior School", "Grade 10", "Physics", "STEM"],
        ["Senior School", "Grade 11", "Geography", "Social Sciences"],
      ] as const) {
        const content = generateBuiltInDocument({
          level, grade, pathway, subject, docType, term: "Term 1", weeks: 1,
          teacher: "Teacher", school: "Sample School",
          additionalInstructions: "Selected topics/sub-strands: Integers. Lessons per week: 5.",
        } as never);
        expect(content.length).toBeGreaterThan(500);
        expect(content).toContain("BRITECH Lesson Engine");
        expect(content).not.toMatch(/Definition to be completed|Insert content here/);
      }
    }
  });
});
