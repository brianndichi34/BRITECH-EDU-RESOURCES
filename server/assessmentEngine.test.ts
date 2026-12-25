import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildAssessmentPaper, generateAssessmentDocument, isAssessmentDocumentType } from "../shared/assessmentEngine";
import {
  doubleLessonOptions,
  doubleLessonsFromInstructions,
  doubleLessonsPlanningText,
  doubleLessonsSummary,
  normalizeDoubleLessons,
  toggleDoubleLesson,
} from "../shared/doubleLessons";
import { generateAutomaticScheme } from "./_core/automaticSchemeEngine";
import { generateBuiltInDocument } from "./_core/aiProviders";
import { generateOfflineDocumentResource } from "../client/src/lib/offlineLessonGenerator";
import { generateLessonDocument } from "../shared/lessonEngine";

const details = (extra = "") =>
  `Selected strands: Numbers; Measurement. Selected topics/sub-strands: Fractions; Decimals; Length. Academic year: 2026. Teaching weeks: 2. Lesson frequency: 4 per week; lesson duration: 40 minutes. ${extra} Schedule begins at week 1, lesson 1. Selected textbook(s): Test Book. Show reference textbook page automatically: Off.`;

const base = {
  level: "Primary School",
  grade: "Grade 6",
  subject: "Mathematics",
  term: "Term 1",
  weeks: 2,
  teacher: "Test Teacher",
  school: "Test School",
  additionalInstructions: details(),
};

describe("double lessons helper", () => {
  it("generates options from lessons per week", () => {
    expect(doubleLessonOptions(1)).toEqual([]);
    expect(doubleLessonOptions(4)).toEqual(["1-2", "2-3", "3-4"]);
    expect(doubleLessonOptions(6)).toEqual(["1-2", "2-3", "3-4", "4-5", "5-6"]);
  });

  it("rejects overlaps, duplicates and out-of-range pairs", () => {
    expect(normalizeDoubleLessons(["1-2", "2-3", "3-4", "4-5", "1-2", "x"], 4)).toEqual(["1-2", "3-4"]);
    expect(normalizeDoubleLessons("2-3; 1-2", 4)).toEqual(["1-2"]);
    expect(normalizeDoubleLessons(["1-3"], 5)).toEqual([]);
    expect(normalizeDoubleLessons(["1-2"], 1)).toEqual([]);
  });

  it("toggle replaces overlapping pairs and toggles off", () => {
    expect(toggleDoubleLesson(["1-2"], "2-3", 4)).toEqual(["2-3"]);
    expect(toggleDoubleLesson(["1-2", "3-4"], "1-2", 4)).toEqual(["3-4"]);
    expect(toggleDoubleLesson([], "3-4", 4)).toEqual(["3-4"]);
  });

  it("round-trips planning text and summarises with doubled duration", () => {
    const text = doubleLessonsPlanningText(["3-4", "1-2"], 4);
    expect(text).toBe("Double lessons: 1-2; 3-4.");
    expect(doubleLessonsFromInstructions(`Lesson frequency: 4 per week. ${text} Schedule begins`, 4)).toEqual(["1-2", "3-4"]);
    expect(doubleLessonsFromInstructions("Double lessons: none.", 4)).toEqual([]);
    expect(doubleLessonsSummary(["1-2", "3-4"], 4, 40)).toBe("Double lessons: 1–2 and 3–4 (80 minutes each)");
    expect(doubleLessonsSummary([], 4, 40)).toBe("No double lessons");
  });
});

describe("double lessons in schemes", () => {
  it("merges each pair into one labelled row without losing content", () => {
    const result = generateAutomaticScheme({ ...base, docType: "Schemes of Work", additionalInstructions: details("Double lessons: 1-2; 3-4.") });
    const rows = result.content.split("\n").filter(line => line.startsWith("| 1 |") || line.startsWith("| 2 |"));
    expect(rows).toHaveLength(4); // 2 weeks x 2 merged rows (was 8 slots)
    expect(result.content).toContain("1–2 (Double lesson, 80 min)");
    expect(result.content).toContain("3–4 (Double lesson, 80 min)");
    expect(result.content).toContain("Part 1 (lesson 1)");
    expect(result.content).toContain("Part 2 (lesson 2)");
    expect(result.content).toContain("Second part of double lesson");
    expect(result.content).toContain("8 lesson slots in 4 scheme rows");
    expect(result.content).toContain("Double lessons: 1–2 and 3–4 (80 minutes each)");
    expect(result.quality.checks.find(check => check.label === "Double lessons merged as selected")?.passed).toBe(true);
    expect(result.quality.score).toBe(100);
  });

  it("single double pair reduces row count by one per week; none is unchanged", () => {
    const one = generateAutomaticScheme({ ...base, docType: "Schemes of Work", additionalInstructions: details("Double lessons: 2-3.") });
    expect(one.content).toContain("2–3 (Double lesson, 80 min)");
    expect(one.content).toContain("8 lesson slots in 6 scheme rows");
    const none = generateAutomaticScheme({ ...base, docType: "Schemes of Work" });
    expect(none.content).not.toContain("Double lesson,");
    expect(none.content).toContain("8 lesson slots in 8 scheme rows");
    expect(none.content).toContain("Single lessons throughout; no double lessons selected.");
  });

  it("ignores invalid pairs from instructions", () => {
    const result = generateAutomaticScheme({ ...base, docType: "Schemes of Work", additionalInstructions: details("Double lessons: 1-2; 2-3; 9-10.") });
    expect(result.content).toContain("1–2 (Double lesson, 80 min)");
    expect(result.content).not.toContain("2–3 (Double lesson");
    expect(result.content).not.toContain("9–10");
  });

  it("Home persists, restores and sends double lessons", () => {
    const home = readFileSync(new URL("../client/src/pages/Home.tsx", import.meta.url), "utf8");
    expect(home).toContain("doubleLessonOptions(lessonsPerWeek)");
    expect(home).toContain("toggleDoubleLesson(current, item, lessonsPerWeek)");
    expect(home.match(/doubleLessonsPlanningText\(doubleLessons, lessonsPerWeek\)/g)).toHaveLength(2);
    expect(home).toContain("normalizeDoubleLessons(draft.doubleLessons");
    expect(home).toContain("normalizeDoubleLessons(p.doubleLessons");
    expect(home).toContain("normalizeDoubleLessons(metadata.doubleLessons");
    expect(home).toContain("doubleLessons, lastWeek, lastLesson, startWeek");
    expect(home).toContain('"KNEC Past Paper Practice"');
  });
});

describe("assessment engine", () => {
  it("CAT totals exactly 30 with blueprint and marking scheme", () => {
    const paper = buildAssessmentPaper({ ...base, docType: "CATs & Exams" }, "cat");
    expect(paper.totalMarks).toBe(30);
    expect(paper.questions.reduce((sum, q) => sum + q.marks, 0)).toBe(30);
    const doc = generateAssessmentDocument({ ...base, docType: "CATs" });
    expect(doc).toContain("Class Assessment Test (CAT)");
    expect(doc).toContain("Total marks: 30");
    expect(doc).toContain("Assessment blueprint");
    expect(doc).toContain("Marking scheme");
    expect(doc).toContain("not an official KNEC past paper");
  });

  it("KPSEA Grade 6 Mathematics is 30 MCQ, 1h20, no calculators", () => {
    const paper = buildAssessmentPaper({ ...base, docType: "KNEC Past Paper Practice" }, "past-paper-practice");
    expect(paper.questions).toHaveLength(30);
    expect(paper.totalMarks).toBe(30);
    expect(paper.timeLabel).toBe("1 hour 20 minutes");
    expect(paper.questions.every(q => q.options?.length === 4)).toBe(true);
    const doc = generateAssessmentDocument({ ...base, docType: "KNEC Past Paper Practice" });
    expect(doc).toContain("KPSEA-format practice paper (Grade 6)");
    expect(doc).toContain("Calculators are not allowed");
    expect(doc).toContain("four performance levels");
    expect(doc).toContain("How to use this past-paper-style practice");
  });

  it("KPSEA science/creative-social approximations use 50 questions", () => {
    for (const subject of ["Integrated Science", "Science & Technology", "Creative Arts", "Social Studies"]) {
      const paper = buildAssessmentPaper({ ...base, subject, docType: "CATs & Exams" }, "exam");
      expect(paper.questions).toHaveLength(50);
      expect(paper.timeLabel).toBe("1 hour 40 minutes");
    }
    const english = buildAssessmentPaper({ ...base, subject: "English", docType: "CATs & Exams" }, "exam");
    expect(english.questions).toHaveLength(30);
    expect(english.timeLabel).toBe("1 hour");
  });

  it("KJSEA Grade 9 Mathematics is 20 + 80 = 100 in 2 hours", () => {
    const input = { ...base, level: "Junior School", grade: "Grade 9", docType: "KNEC Past Paper Practice" };
    const paper = buildAssessmentPaper(input, "past-paper-practice");
    expect(paper.totalMarks).toBe(100);
    expect(paper.timeLabel).toBe("2 hours");
    expect(paper.questions.filter(q => q.section.includes("Section A"))).toHaveLength(20);
    expect(paper.questions.filter(q => q.section.includes("Section B")).reduce((sum, q) => sum + q.marks, 0)).toBe(80);
    expect(generateAssessmentDocument(input)).toContain("KJSEA-format practice paper (Grade 9)");
  });

  it("KJSEA other subjects are 30 + 50 = 80; Senior is KNEC-format only, 100 marks", () => {
    const junior = buildAssessmentPaper({ ...base, level: "Junior School", grade: "Grade 9", subject: "Integrated Science", docType: "CATs & Exams" }, "exam");
    expect(junior.totalMarks).toBe(80);
    expect(junior.timeLabel).toContain("2 hours 10 minutes");
    const seniorInput = { ...base, level: "Senior School", grade: "Grade 11", subject: "Biology", pathway: "STEM", docType: "CATs & Exams" };
    const senior = buildAssessmentPaper(seniorInput, "exam");
    expect(senior.totalMarks).toBe(100);
    const doc = generateAssessmentDocument(seniorInput);
    expect(doc).toContain("Senior School KNEC-format practice paper");
    expect(doc).toContain("no official Senior examination name is claimed");
  });

  it("no duplicate prompts without topics; paper codes only for Grade 9", () => {
    const paper = buildAssessmentPaper({ ...base, additionalInstructions: "" }, "exam");
    const prompts = paper.questions.map(q => q.prompt);
    expect(new Set(prompts).size).toBe(prompts.length);
    expect(paper.paperCode).toBe("—");
    const g9 = buildAssessmentPaper({ ...base, level: "Junior School", grade: "Grade 9", subject: "Agriculture & Nutrition", additionalInstructions: "" }, "exam");
    expect(g9.paperCode).toBe("906/1");
    expect(g9.timeLabel).toBe("1 hour 40 minutes");
    expect(new Set(g9.questions.map(q => q.prompt)).size).toBe(g9.questions.length);
  });

  it("marking scheme document is standalone with exact total and alternatives note", () => {
    const doc = generateAssessmentDocument({ ...base, level: "Junior School", grade: "Grade 9", docType: "Marking Schemes" });
    expect(doc).toContain("Questions covered by this marking scheme");
    expect(doc).toContain("Accept equivalent correct answers");
    expect(doc).toContain("**Total: 100 marks.**");
    expect(isAssessmentDocumentType("Marking Schemes")).toBe(true);
    expect(isAssessmentDocumentType("Schemes of Work")).toBe(false);
  });

  it("routes through offline and server built-in generation", () => {
    const offline = generateOfflineDocumentResource({ ...base, docType: "KNEC Past Paper Practice", lessonsPerWeek: 4, lessonDuration: 40 });
    expect(offline).toContain("BRITECH KNEC-format practice paper — not an official KNEC past paper");
    const server = generateBuiltInDocument({ ...base, docType: "CATs & Exams" });
    expect(server).toContain("Assessment blueprint");
    expect(server).toContain("Total marks: 30");
  });
});

describe("student notes improvements", () => {
  it("includes key words in the notes, highlights, worked example, mistakes, summary and revision — no tables", () => {
    const doc = generateLessonDocument({ ...base, docType: "Lesson Notes", lessonsPerWeek: 4, lessonDuration: 40 });
    expect(doc).toContain("#### Key words to remember.");
    expect(doc).not.toContain("| Word / phrase | Meaning |");
    expect(doc).toMatch(/==\*\*[^=]+\*\*==/);
    expect(doc).toContain("#### Worked example.");
    expect(doc).toContain("Common mistakes to avoid");
    expect(doc).toContain("#### Summary.");
    expect(doc).toContain("## Revision questions");
    expect(doc).toContain("**Revision answers**");
    expect(doc).not.toContain("## Glossary");
    expect(doc).not.toMatch(/learning outcomes|core competencies|teacher/i);
  });
});
