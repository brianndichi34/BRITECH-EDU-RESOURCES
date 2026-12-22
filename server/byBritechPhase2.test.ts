import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { generateLessonDocument } from "../shared/lessonEngine";
import { buildAssessmentPaper, generateAssessmentDocument } from "../shared/assessmentEngine";
import { DEFAULT_PRICED_DOCUMENT_TYPES } from "./db";

const details = "Selected strands: Conservation of Resources; Food Production Processes. Selected topics/sub-strands: Soil and water conservation; Organic gardening. Academic year: 2026. Core competencies: Communication and collaboration; Critical thinking. PCIs and values: Responsibility; Unity.";
const base = { level: "Junior School", grade: "Grade 9", subject: "Agriculture & Nutrition", term: "Term 2", weeks: 2, teacher: "Teacher", school: "School", additionalInstructions: details, lessonsPerWeek: 2, lessonDuration: 40 };

describe("BY BRITECH document format", () => {
  it("notes have cover, strands covered, numbered strand headings and footer", () => {
    const notes = generateLessonDocument({ ...base, docType: "Lesson Notes" });
    expect(notes).toContain("COMPLETE NOTES — BY BRITECH");
    expect(notes).toContain("GRADE 9 AGRICULTURE & NUTRITION · TERM 2 2026");
    expect(notes).toContain("STRANDS COVERED");
    expect(notes).toMatch(/## STRAND 1-CONSERVATION OF RESOURCES\./);
    expect(notes).toMatch(/### 1\.1-/);
    expect(notes).toContain("Check yourself");
    expect(notes).toContain("Assignment — Strand 1");
    expect(notes).not.toMatch(/learning outcomes|core competencies|organisation of learning/i);
    expect(notes.trim().endsWith("_BY BRITECH · BRITECH EDU RESOURCES_")).toBe(true);
    expect(notes).not.toMatch(/vyntex/i);
  });
  it("lesson plans have NO/DATE/TIME/SCHOOL/ROLL/TEACHER and CBE sections", () => {
    const plans = generateLessonDocument({ ...base, docType: "Lesson Plans" });
    for (const label of ["LESSON PLANS — BY BRITECH", "NO: 1", "DATE:", "TIME:", "ROLL:", "SCHOOL:", "TEACHER:", "STRAND:", "SUB-STRAND:", "LESSON LEARNING OUTCOMES", "CORE COMPETENCIES", "VALUES", "PERTINENT & CONTEMPORARY ISSUES (PCIs)", "LINK TO OTHER LEARNING AREAS", "LEARNING RESOURCE(S)", "ORGANISATION OF LEARNING", "LESSON DEVELOPMENT", "BY BRITECH · BRITECH EDU RESOURCES"]) {
      expect(plans).toContain(label);
    }
  });
  it("marking scheme has two-column Section A key and Section B points", () => {
    const scheme = generateAssessmentDocument({ ...base, docType: "Marking Schemes" });
    expect(scheme).toContain("MARKING SCHEME — BY BRITECH");
    expect(scheme).toContain("| No. | Answer | No. | Answer |");
    expect(scheme).toContain("Section B — Marking points");
    expect(scheme).toContain("BY BRITECH · BRITECH EDU RESOURCES");
  });
});

describe("all grades and learning areas matrix", () => {
  const grades: Array<[string, string, string?]> = [
    ["Primary School", "PP1"], ["Primary School", "PP2"], ["Primary School", "Grade 1"], ["Primary School", "Grade 3"],
    ["Primary School", "Grade 6"], ["Junior School", "Grade 7"], ["Junior School", "Grade 9"],
    ["Senior School", "Grade 10", "STEM"], ["Senior School", "Grade 12", "Social Sciences"], ["Senior School", "Grade 11", "Arts and Sports Science"],
  ];
  const subjects = ["Mathematics", "English", "Agriculture & Nutrition", "Integrated Science", "Creative Arts and Sports", "Business Studies", "Geography", "Computer Studies", "Christian Religious Education", "Physical Education"];
  it("notes, plans, CAT and exam generate without crash, branded, marks sum", () => {
    for (const [level, grade, pathway] of grades) {
      for (const subject of subjects) {
        const input = { ...base, level, grade, pathway, subject, weeks: 1, lessonsPerWeek: 1 };
        expect(generateLessonDocument({ ...input, docType: "Lesson Notes" })).toContain("BY BRITECH");
        expect(generateLessonDocument({ ...input, docType: "Lesson Plans" })).toContain("BY BRITECH");
        for (const docType of ["CATs", "CATs & Exams", "KNEC Past Paper Practice", "Marking Schemes"]) {
          const paper = buildAssessmentPaper({ ...input, docType }, docType === "CATs" ? "cat" : docType === "Marking Schemes" ? "marking-scheme" : docType.includes("Past") ? "past-paper-practice" : "exam");
          expect(paper.questions.reduce((sum, q) => sum + q.marks, 0)).toBe(paper.totalMarks);
          expect(generateAssessmentDocument({ ...input, docType })).toContain("BY BRITECH");
        }
      }
    }
  });
});

describe("admin pricing and free download", () => {
  it("new doc types are in default pricing seed and Admin resources", () => {
    for (const type of ["CATs", "CATs & Exams", "Marking Schemes", "KNEC Past Paper Practice"]) {
      expect(DEFAULT_PRICED_DOCUMENT_TYPES).toContain(type);
    }
    const admin = readFileSync(new URL("../client/src/pages/Admin.tsx", import.meta.url), "utf8");
    expect(admin).toContain('"KNEC Past Paper Practice"');
    expect(admin).toContain("Admin free dashboard");
  });
  it("free download is adminProcedure + explicit flag; paid path unchanged", () => {
    const routers = readFileSync(new URL("./routers.ts", import.meta.url), "utf8");
    expect(routers).toContain("downloadAdminFreePdf: adminProcedure");
    expect(routers).toContain("adminFree: z.literal(true)");
    expect(routers).toContain('ctx.user.role !== "admin"');
    expect(routers).toContain("downloadPdf: publicProcedure");
    expect(routers).toContain('payment.status !== "success"');
    const home = readFileSync(new URL("../client/src/pages/Home.tsx", import.meta.url), "utf8");
    expect(home).toContain("Real KNEC Past Papers"); expect(home).not.toContain("KNEC Exams 2026");
    expect(home).toContain("not official KNEC papers");
    expect(home).toContain("Admin free download");
    expect(home).toContain("isAdminUser && adminFreeDownload");
  });
});
