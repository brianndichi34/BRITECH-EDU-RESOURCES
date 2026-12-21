import { describe, expect, it } from "vitest";
import { generateAutomaticScheme } from "./_core/automaticSchemeEngine";
import { enforceConciseSchemeColumns } from "./_core/documentQuality";
import { sanitizeGeneratedContent, schemeCompleteness, schemeRowStats } from "../shared/schemeContent";

const planning = (extra: string[]) => [
  "Coverage mode: teacher-edited selection.",
  "Selected strands: Numbers.",
  "Selected topics/sub-strands: Fractions; Decimals.",
  "Academic year: 2026.",
  "Lessons per week: 2.",
  ...extra,
  "Additional textbooks: .",
  "Verified textbook reference data (internal only): . Use it only to verify printed page ranges for the first selected textbook; never guess page numbers or attribute them to another book. If no verified match exists, use the selected book title without a page number. Do not copy this instruction, textbook contents, page-matching guidance, or metadata into the generated Learning Resources cell.",
  "Additional available resources: .",
  "Core competencies: Critical thinking and problem solving; Communication and collaboration.",
  "PCIs and values: Integrity; Responsibility.",
].join(" ");

describe("clean scheme Learning Resources", () => {
  it("reproduces the Grade 7 screenshot case without leaking internal metadata", () => {
    const result = generateAutomaticScheme({
      level: "Junior School", grade: "Grade 7", subject: "Mathematics", docType: "Schemes of Work",
      term: "Term 1", weeks: 2, teacher: "Teacher A", school: "Sample JSS",
      additionalInstructions: planning([
        "Selected textbook(s): SmartMinds Mathematics Learner's Book Grade 7 (EAEP); Mentor Mathematics Learner's Book Grade 7 (Mentor).",
        "Textbook page(s)/reference range: .",
        "Auto-selected textbook pages by sub-strand: none (no verified contents match). In every lesson/week row, cite the selected textbook with the auto-selected page for that row's sub-strand where listed.",
      ]),
    } as never);
    expect(result.content).toContain("SmartMinds Mathematics Learner's Book Grade 7 (EAEP)");
    expect(result.content).toContain("Mentor Mathematics Learner's Book Grade 7 (Mentor)");
    expect(result.content).not.toMatch(/auto-selected textbook pages|teacher-supplied reference|no verified contents match|in every lesson\/week row|verified textbook reference data|page-matching guidance/i);
    const rows = result.content.split("\n").filter(line => /^\| \d+ \| \d+ \|/.test(line));
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const resources = row.split("|")[8].trim();
      expect(resources).toContain("SmartMinds Mathematics Learner's Book Grade 7 (EAEP)");
      expect(resources).not.toContain(", .");
    }
  });

  it("shows exact auto-selected pages per sub-strand when page data exists", () => {
    const result = generateAutomaticScheme({
      level: "Primary School", grade: "Grade 5", subject: "Mathematics", docType: "Schemes of Work",
      term: "Term 1", weeks: 2, teacher: "Teacher A", school: "Sample Primary",
      additionalInstructions: planning([
        "Selected textbook(s): KLB Visionary Mathematics Learner's Book Grade 5 (KLB).",
        "Textbook page(s)/reference range: pp. 69–91.",
        "Auto-selected textbook pages by sub-strand: Fractions: pp. 69–80; Decimals: pp. 81–91. In every lesson/week row, cite the selected textbook with the auto-selected page for that row's sub-strand where listed.",
      ]),
    } as never);
    expect(result.content).toContain("KLB Visionary Mathematics Learner's Book Grade 5 (KLB), pp. 69–80");
    expect(result.content).toContain("KLB Visionary Mathematics Learner's Book Grade 5 (KLB), pp. 81–91");
    expect(result.content).not.toMatch(/auto-selected textbook pages by sub-strand|in every lesson\/week row/i);
  });

  it("sanitises already-generated content for preview and downloads", () => {
    const dirty = [
      "| WK | LSN | STRAND | SUB-STRAND | OBJECTIVES | ACTIVITIES | KEY INQUIRY Q. | Learning Resources | ASSESSMENT | REMARKS |",
      "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
      "| 1 | 1 | Numbers | Fractions | Identify fractions | Pair work | How do fractions help us? | SmartMinds Mathematics Learner's Book Grade 7 (EAEP) — teacher-supplied reference, . Auto-selected textbook pages by sub-strand: none (no verified contents match). In every lesson/week row, cite the selected textbook with the auto-selected page for that row's sub-strand where listed Mentor Mathematics Learner's Book Grade 7 (Mentor) | Oral questions | |",
    ].join("\n");
    for (const cleaned of [sanitizeGeneratedContent(dirty), enforceConciseSchemeColumns(dirty)]) {
      expect(cleaned).toContain("SmartMinds Mathematics Learner's Book Grade 7 (EAEP)");
      expect(cleaned).not.toMatch(/auto-selected|teacher-supplied|no verified contents|in every lesson/i);
    }
  });

  it("completeness detector understands a properly generated scheme", () => {
    const result = generateAutomaticScheme({
      level: "Junior School", grade: "Grade 7", subject: "Mathematics", docType: "Schemes of Work",
      term: "Term 1", weeks: 2, teacher: "Teacher A", school: "Sample JSS",
      additionalInstructions: planning([
        "Selected textbook(s): SmartMinds Mathematics Learner's Book Grade 7 (EAEP).",
        "Textbook page(s)/reference range: .",
        "Auto-selected textbook pages by sub-strand: none (no verified contents match).",
      ]),
    } as never);
    const checks = schemeCompleteness(result.content);
    expect(checks.every(check => check.passed)).toBe(true);
    expect(checks.find(check => check.label.startsWith("Teacher remarks"))?.optional).toBe(true);
    expect(result.content).toContain("## Planning summary");
    expect(result.content).toContain("## Teacher reflection (end of term)");
    const stats = schemeRowStats(result.content);
    expect(stats.lessons).toBe(4);
    expect(stats.weeks).toBe(2);
    expect(stats.emptyResources).toBe(0);
  });
});
