import { describe, expect, it } from "vitest";
import {
  generateLessonDocument,
  lessonPhases,
  parseLessonContext,
  textbookReference,
} from "../shared/lessonEngine";
import {
  filterTextbooks,
  levelForGrade,
  parseTeacherAddedTextbooks,
  sameBookSubject,
  validateTextbookPageReference,
  type TextbookCatalogEntry,
} from "../shared/textbookPicker";
import { generateBuiltInDocument } from "./_core/aiProviders";

const catalog: TextbookCatalogEntry[] = [
  { grade: "Grade 1", subject: "English", title: "Oxford New Progressive Primary English Learner's Book Grade 1", publisher: "Oxford", source: "KICD list", sourceUrl: "https://kicd.ac.ke/" },
  { grade: "Grade 4", subject: "Mathematics", title: "Enjoy Mathematics Learner's Book Grade 4", publisher: "Moran", source: "KICD list", sourceUrl: "https://kicd.ac.ke/" },
  { grade: "Grade 10", subject: "Core Mathematics", title: "Moran Core Mathematics Learner's Book Grade 10", publisher: "Moran", source: "KICD Grade 10 list", sourceUrl: "https://kicd.ac.ke/" },
  { grade: "Grade 10", subject: "Physics", title: "Spotlight Physics Learner's Book Grade 10", publisher: "Spotlight", source: "KICD Grade 10 list", sourceUrl: "https://kicd.ac.ke/" },
  { grade: "Grade 10", subject: "Lugha ya Kiswahili", title: "Moran Kiswahili Chanana Gredi ya 10", publisher: "Moran", source: "KICD Grade 10 list", sourceUrl: "https://kicd.ac.ke/" },
];

describe("textbook picker", () => {
  it("maps grades to CBE levels", () => {
    expect(levelForGrade("PP2")).toBe("Pre-Primary");
    expect(levelForGrade("Grade 3")).toBe("Primary School");
    expect(levelForGrade("Grade 8")).toBe("Junior School");
    expect(levelForGrade("Grade 11")).toBe("Senior School");
  });

  it("filters Primary books by grade and learning area, including activity-area aliases", () => {
    expect(filterTextbooks(catalog, { grade: "Grade 1", learningAreas: ["English"] })).toHaveLength(1);
    // Primary "Mathematical Activities" must match catalogue "Mathematics".
    expect(filterTextbooks(catalog, { grade: "Grade 4", learningAreas: ["Mathematical Activities"] })).toHaveLength(1);
    expect(filterTextbooks(catalog, { grade: "Grade 4", learningAreas: ["English"] })).toHaveLength(0);
  });

  it("filters Senior Secondary books by pathway subject and search, without leaking other subjects", () => {
    const stem = filterTextbooks(catalog, { grade: "Grade 10", learningAreas: ["Core Mathematics", "Physics"] });
    expect(stem.map(book => book.subject)).toEqual(["Core Mathematics", "Physics"]);
    expect(filterTextbooks(catalog, { grade: "Grade 10", learningAreas: ["Physics"], query: "spotlight" })).toHaveLength(1);
    expect(filterTextbooks(catalog, { grade: "Grade 10", learningAreas: ["Physics"], query: "moran" })).toHaveLength(0);
    // Exact grade only: Grade 10 titles are not offered for Grade 11.
    expect(filterTextbooks(catalog, { grade: "Grade 11", learningAreas: ["Physics"] })).toHaveLength(0);
    expect(sameBookSubject("Kiswahili", "Lugha ya Kiswahili")).toBe(true);
    expect(sameBookSubject("Biology", "Chemistry")).toBe(false);
  });

  it("parses teacher-added exact titles", () => {
    expect(parseTeacherAddedTextbooks("My Grade 6 Science Book (Longhorn); Another Title\nThird Title")).toEqual([
      "My Grade 6 Science Book (Longhorn)",
      "Another Title",
      "Third Title",
    ]);
  });

  it("requires the textbook page once a book is selected or added", () => {
    expect(validateTextbookPageReference({ selectedTextbooks: [], textbookPages: "" }).ok).toBe(true);
    const missing = validateTextbookPageReference({ selectedTextbooks: ["Some Book"], textbookPages: "" });
    expect(missing.ok).toBe(false);
    expect(missing.pageRequired).toBe(true);
    expect(missing.error).toMatch(/Required page/);
    expect(
      validateTextbookPageReference({ selectedTextbooks: [], additionalTextbooks: "Teacher Book", textbookPages: "" }).ok,
    ).toBe(false);
    // Contents supplied for auto-matching satisfies the requirement.
    expect(
      validateTextbookPageReference({ selectedTextbooks: ["Some Book"], textbookPages: "", textbookTocText: "Unit 1 | Topic | 12" }).ok,
    ).toBe(true);
  });

  it("validates page reference format and range order", () => {
    expect(validateTextbookPageReference({ selectedTextbooks: ["B"], textbookPages: "pp. 34–38" }).ok).toBe(true);
    expect(validateTextbookPageReference({ selectedTextbooks: ["B"], textbookPages: "Unit 2, pp. 45-47" }).ok).toBe(true);
    expect(validateTextbookPageReference({ selectedTextbooks: ["B"], textbookPages: "p. 12" }).ok).toBe(true);
    expect(validateTextbookPageReference({ selectedTextbooks: ["B"], textbookPages: "pp. 38–34" }).ok).toBe(false);
    expect(validateTextbookPageReference({ selectedTextbooks: ["B"], textbookPages: "Unit 2" }).ok).toBe(false);
    expect(validateTextbookPageReference({ selectedTextbooks: [], textbookPages: "soon" }).ok).toBe(false);
  });
});

const seniorInput = {
  level: "Senior School",
  grade: "Grade 10",
  pathway: "STEM",
  subject: "Physics",
  term: "Term 1",
  weeks: 2,
  teacher: "Teacher",
  school: "Sample Senior School",
  docType: "Lesson Plans",
  additionalInstructions:
    "Selected strands: Mechanics. Selected topics/sub-strands: Forces and motion; Pressure. Selected textbook(s): Spotlight Physics Learner's Book Grade 10 (Spotlight). Textbook page(s)/reference range: pp. 34–38. Additional textbooks: . Core competencies: Critical thinking and problem solving; Digital literacy. PCIs and values: Safety; Integrity. Preferred methodologies: Inquiry; practical investigation. Assessment approaches: Formative assessment; practical assessment. Selected learning resources: Laboratory apparatus; Charts and diagrams.",
  lessonDuration: 40,
  lessonsPerWeek: 3,
};

describe("BRITECH Lesson Engine", () => {
  it("builds CBE lesson plans for Senior Secondary with pathway, textbook and required page", () => {
    const content = generateLessonDocument(seniorInput);
    expect(content).toContain("BRITECH Lesson Engine");
    expect(content).toContain("STEM pathway");
    expect(content).toContain("Senior School");
    expect(content).toContain("Spotlight Physics Learner's Book Grade 10");
    expect(content).toContain("required page(s): pp. 34–38");
    expect(content).toContain("Specific learning outcomes");
    expect(content).toContain("Key inquiry question");
    expect(content).toContain("Core competencies");
    expect(content).toContain("Introduction");
    expect(content).toContain("Lesson development — guided practice");
    expect(content).toContain("Conclusion and reflection");
    expect(content).toContain("Teacher reflection");
    expect(content.match(/## Lesson \d+ of 6/g)).toHaveLength(6);
    expect(content).not.toMatch(/Term 1:.*Definition to be completed/);
  });

  it("builds student Primary notes learners can copy, distinct from the plan format", () => {
    const content = generateLessonDocument({
      ...seniorInput,
      level: "Primary School",
      grade: "Grade 3",
      pathway: undefined,
      subject: "Mathematical Activities",
      docType: "Lesson Notes",
      additionalInstructions:
        "Selected strands: Numbers. Selected topics/sub-strands: Fractions; Addition. Selected textbook(s): . Textbook page(s)/reference range: . Additional textbooks: My Grade 3 Maths Book (Teacher-added).",
    });
    expect(content).toContain("COMPLETE NOTES — BY BRITECH");
    expect(content).toContain("STRANDS COVERED");
    expect(content).toMatch(/## STRAND 1-NUMBERS\./);
    expect(content).toMatch(/### 1\.1-Fractions\./);
    expect(content).toContain("Key words to remember");
    expect(content).toContain("Worked example");
    expect(content).toContain("Common mistakes to avoid");
    expect(content).toContain("Check yourself");
    expect(content).toContain("Assignment — Strand 1");
    expect(content).toContain("My Grade 3 Maths Book");
    expect(content).not.toMatch(/learning outcomes|core competencies|answer guide for the teacher|scheme-linked/i);
  });

  it("keeps phase minutes summing to the lesson duration", () => {
    for (const duration of [10, 30, 35, 40, 60, 80]) {
      expect(lessonPhases(duration).reduce((sum, phase) => sum + phase.minutes, 0)).toBe(duration);
    }
  });

  it("parses textbook and required page from planning details without inventing pages", () => {
    const context = parseLessonContext(seniorInput.additionalInstructions, "Physics");
    expect(context.textbooks).toEqual(["Spotlight Physics Learner's Book Grade 10 (Spotlight)"]);
    expect(context.textbookPages).toBe("pp. 34–38");
    expect(textbookReference(context)).toContain("pp. 34–38");
    const noBook = parseLessonContext("Selected topics/sub-strands: Forces.", "Physics");
    expect(textbookReference(noBook)).not.toMatch(/pp\./);
  });

  it("server built-in fallback uses the lesson engine, not placeholder notes", () => {
    const notes = generateBuiltInDocument({ ...seniorInput, docType: "Lesson Notes", additionalInstructions: seniorInput.additionalInstructions + " Lesson frequency: 3 per week; lesson duration: 40 minutes." });
    expect(notes).toContain("COMPLETE RATIONALISED NOTES");
    expect(notes).toContain("COMPLETE NOTES — BY BRITECH");
    expect(notes).toContain("Key words to remember");
    expect(notes).not.toContain("Definition to be completed");
    const plan = generateBuiltInDocument({ ...seniorInput, additionalInstructions: seniorInput.additionalInstructions + " Lesson frequency: 3 per week; lesson duration: 40 minutes." });
    expect(plan).toContain("Lesson organisation");
    expect(plan).not.toContain("To be selected from the approved curriculum design");
  });
});

describe("pathway → grade/learning area → textbook picker flow", () => {
  const pathwaySubjects: Record<string, string[]> = {
    STEM: ["Agriculture", "Biology", "Chemistry", "Physics", "Core Mathematics"],
    "Social Sciences": ["English", "Geography", "History and Citizenship"],
    "Arts and Sports Science": ["Physical Education", "Music and Dance", "English"],
  };

  it("preserves a Senior subject across grade change and prunes its Grade 10 book at Grade 11", async () => {
    const { resolveSubjectForList, pruneTextbookSelection: prune } = await import("../shared/textbookPicker");
    // Grade 10 STEM Physics with a selected book + required page.
    let subject = resolveSubjectForList(pathwaySubjects.STEM, "Physics");
    expect(subject).toBe("Physics");
    let selected = filterTextbooks(catalog, { grade: "Grade 10", learningAreas: [subject] }).map(b => b.title);
    expect(selected).toEqual(["Spotlight Physics Learner's Book Grade 10"]);
    expect(validateTextbookPageReference({ selectedTextbooks: selected, textbookPages: "pp. 34–38" }).ok).toBe(true);
    // Grade 10 → 11: subject preserved (not reset to Agriculture), book pruned (exact grade).
    subject = resolveSubjectForList(pathwaySubjects.STEM, subject);
    expect(subject).toBe("Physics");
    selected = prune(catalog, "Grade 11", [subject], selected);
    expect(selected).toEqual([]);
    // Teacher then adds the exact Grade 11 book; required page applies again.
    expect(validateTextbookPageReference({ selectedTextbooks: selected, additionalTextbooks: "Grade 11 Physics Book", textbookPages: "" }).ok).toBe(false);
  });

  it("switching pathway drops unavailable subjects/books but preserves shared subjects", async () => {
    const { resolvePathwaySubject, pruneTextbookSelection: prune } = await import("../shared/textbookPicker");
    // STEM Physics → Social Sciences: Physics unavailable, reset to first offered subject.
    let subject = resolvePathwaySubject(pathwaySubjects, "Social Sciences", "Physics");
    expect(subject).toBe("English");
    expect(prune(catalog, "Grade 10", [subject], ["Spotlight Physics Learner's Book Grade 10"])).toEqual([]);
    // Social Sciences English → Arts & Sports Science: English preserved.
    subject = resolvePathwaySubject(pathwaySubjects, "Arts and Sports Science", subject);
    expect(subject).toBe("English");
    // Arts → STEM: English unavailable in this STEM list, reset.
    expect(resolvePathwaySubject(pathwaySubjects, "STEM", subject)).toBe("Agriculture");
  });

  it("Primary picker flow: Grade 1 English and Grade 4 Mathematical Activities", () => {
    expect(filterTextbooks(catalog, { grade: "Grade 1", learningAreas: ["English"] }).map(b => b.title)).toEqual([
      "Oxford New Progressive Primary English Learner's Book Grade 1",
    ]);
    expect(filterTextbooks(catalog, { grade: "Grade 4", learningAreas: ["Mathematical Activities"] })).toHaveLength(1);
    // No embedded verified title (e.g. Grade 6): empty picker, teacher-added flow + required page.
    expect(filterTextbooks(catalog, { grade: "Grade 6", learningAreas: ["Science & Technology"] })).toEqual([]);
    expect(
      validateTextbookPageReference({ selectedTextbooks: [], additionalTextbooks: "Grade 6 Science Book (Longhorn)", textbookPages: "pp. 10–14" }).ok,
    ).toBe(true);
  });
});
