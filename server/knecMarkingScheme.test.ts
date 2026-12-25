import { describe, expect, it } from "vitest";
import { markingSchemePrompt } from "./_core/knecMarkingScheme";
import { createPdfBuffer } from "./_core/pdf";

describe("BRITECH marking scheme from official paper", () => {
  it("prompt demands all answers, maths working and mark allocation", () => {
    const p = markingSchemePrompt("KJSEA", "Mathematics", "2026");
    expect(p).toContain("MORE acceptable answers");
    expect(p).toContain("FULL step-by-step working");
    expect(p).toContain("Marks awarded");
    expect(p).toContain("not the official KNEC marking scheme");
  });
  it("PDF renders question/answer/marks colours", () => {
    const pdf = createPdfBuffer({ variant: "exam", title: "BRITECH Marking Scheme", content: "# BRITECH MARKING SCHEME\n\n### QUESTION 1 (2 marks)\n\n**Q:** What is 2 + 2?\n\n✅ **ANSWER:** 4\n\n**All acceptable answers:** four\n\n**Working:** 2 + 2 = 4\n\n**Marks awarded:** 1 mark method, 1 mark answer." });
    const raw = pdf.toString("latin1");
    expect(raw.startsWith("%PDF")).toBe(true);
    expect(raw).toContain("0.02 0.45 0.25 rg"); // answer green
    expect(raw).toContain("0.71 0.28 0.02 rg"); // marks orange
  });
});

import { splitQuestions } from "./_core/markingSchemeEngine";
describe("permanent marking scheme engine", () => {
  it("splits numbered questions with marks", () => {
    const qs = splitQuestions("1. State two functions of the liver in the human body. (2 marks) 2. Calculate the area of a circle radius 7 cm. (3 marks)");
    expect(qs.length).toBe(2);
    expect(qs[0].marks).toBe(2);
  });
});
import { identityMatches } from "./_core/knecMarkingScheme";
describe("paper identity gate", () => {
  it("rejects KPSEA English labelled KJSEA Mathematics", () => {
    expect(identityMatches({level:"KPSEA",area:"English",year:"2026",code:"601"}, "KJSEA", "Mathematics", "2026")).toBe(false);
    expect(identityMatches({level:"KJSEA",area:"Mathematics",year:"2026",code:"902"}, "KJSEA", "Mathematics", "2026")).toBe(true);
    expect(identityMatches({level:"KJSEA",area:"Agriculture and Nutrition",year:"2026",code:""}, "KJSEA", "Agriculture", "2026")).toBe(true);
  });
});
