import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { examFormatSummary } from "../shared/assessmentEngine";
const home = readFileSync("client/src/pages/Home.tsx", "utf8");
const panel = readFileSync("client/src/components/ExamGenerator.tsx", "utf8");
describe("Exam Generator dashboard", () => {
  it("auto marks/duration", () => {
    expect(examFormatSummary({level:"Junior School",grade:"Grade 9",subject:"Mathematics",docType:"KNEC Past Paper Practice"})).toMatchObject({totalMarks:100,timeLabel:"2 hours"});
    expect(examFormatSummary({level:"Primary School",grade:"Grade 6",subject:"Mathematics",docType:"CATs & Exams"}).totalMarks).toBe(30);
    expect(examFormatSummary({level:"Junior School",grade:"Grade 8",subject:"English",docType:"CATs"})).toMatchObject({totalMarks:30,timeLabel:"1 hour"});
  });
  it("card nav panel straight to preview tabs", () => {
    for (const t of ["Exam Generator","examgenerator","openExamGeneratorItem","Back to Exam Generator","Preview question paper","pay to download"]) expect(home).toContain(t);
    for (const t of ["1 · Grade","2 · Learning area","3 · Term","marking scheme bundle","Generate &amp; preview","not an official KNEC paper"]) expect(panel).toContain(t);
  });
  it("renamed KNEC Past Papers, no Real heading", () => {
    expect(home).toContain("KNEC Past Papers"); expect(home).not.toContain("Real KNEC Past Papers");
    expect(readFileSync("client/src/components/RealKnecPastPapers.tsx","utf8")).not.toContain("Real KNEC Past Papers");
  });
});
