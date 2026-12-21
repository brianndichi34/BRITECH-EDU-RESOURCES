import { describe, expect, it } from "vitest";
import { generateAutomaticScheme } from "./_core/automaticSchemeEngine";

const baseInput = {
  level: "Junior School",
  grade: "Grade 7",
  subject: "Integrated Science",
  docType: "Schemes of Work",
  term: "Term 1",
  weeks: 4,
  teacher: "Teacher A",
  school: "Sample JSS",
  additionalInstructions: [
    "Selected strands: Scientific Investigation; Living Things.",
    "Selected topics/sub-strands: Laboratory safety; Scientific tools; Classification of living things; Habitats.",
    "Academic year: 2027.",
    "Lessons per week: 3.",
    "Starting week: 2.",
    "Calendar dates: Teacher to confirm.",
    "Selected learning resources: Charts; Learner's books.",
    "Preferred methodologies: Group work; Demonstration.",
    "Assessment approaches: Observation; Oral questions.",
    "Core competencies: Communication; Collaboration.",
    "PCIs and values: Safety; Environmental awareness.",
  ].join(" "),
};

describe("BRITECH Automatic Curriculum Engine", () => {
  it("allocates every selected week and lesson without an AI provider", () => {
    const result = generateAutomaticScheme(baseInput);
    expect(result.provider).toBe("BRITECH Automatic Curriculum Engine");
    expect(result.content).toContain("| WK | LSN | STRAND | SUB-STRAND | OBJECTIVES | ACTIVITIES | KEY INQUIRY Q. | Learning Resources | ASSESSMENT | REMARKS |");
    expect(result.content.match(/\| 2 \|/g)?.length).toBeGreaterThan(0);
    expect(result.content).toContain("| 5 | 3 |");
    expect(result.quality.checks.every(check => check.passed)).toBe(true);
  });

  it("distributes all selected topics through the teaching sequence", () => {
    const result = generateAutomaticScheme(baseInput);
    for (const topic of ["Laboratory safety", "Scientific tools", "Classification of living things", "Habitats"]) {
      expect(result.content).toContain(topic);
    }
  });

  it("does not invent calendar dates or post-lesson remarks", () => {
    const result = generateAutomaticScheme(baseInput);
    expect(result.content).toContain("Teacher to confirm");
    expect(result.content).toContain("By the end of the lesson, the learner should be able to:");
    expect(result.content).not.toContain("To be completed after teaching");
    expect(result.content).toContain("| ASSESSMENT | REMARKS |");
    expect(result.quality.checks.find(check => check.label === "Teacher remarks left blank")?.passed).toBe(true);
  });

  it("uses a controlled progression for Grade 8 Mathematics integers", () => {
    const result = generateAutomaticScheme({
      ...baseInput,
      grade: "Grade 8",
      subject: "Mathematics",
      weeks: 2,
      additionalInstructions: "Selected strands: Numbers. Selected topics/sub-strands: Integers. Academic year: 2027. Lessons per week: 3.",
    });
    expect(result.content).toContain("identify integers in different situations");
    expect(result.content).toContain("represent integers on a number line");
    expect(result.content).toContain("carry out addition and subtraction of integers");
    expect(result.content).not.toContain("multiplication and division of integers");
  });
  it("reserves calendar interruption weeks and does not schedule lessons during breaks", () => {
    const result = generateAutomaticScheme({
      ...baseInput,
      weeks: 4,
      additionalInstructions: "Selected strands: Scientific Investigation. Selected topics/sub-strands: Laboratory safety; Scientific tools. Academic year: 2027. Lessons per week: 2. Starting week: 1. Calendar dates: Week 2: Midterm break; Week 4: End term exams.",
    });
    expect(result.content).toContain("| 2 |  |  | MIDTERM BREAK |");
    expect(result.content).toContain("| 4 |  |  | END TERM EXAMS |");
    expect(result.quality.checks.every(check => check.passed)).toBe(true);
  });
  it("always returns a populated lesson table when optional planning settings are omitted", () => {
    const result = generateAutomaticScheme({
      ...baseInput,
      additionalInstructions: "Selected strands: Scientific Investigation. Selected topics/sub-strands: Laboratory safety; Scientific tools. Lessons per week: 2.",
    });
    expect(result.content.trim().length).toBeGreaterThan(500);
    expect(result.content).toContain("Laboratory safety");
    expect(result.content).toContain("Scientific tools");
    expect(result.content).toContain("| WK | LSN | STRAND | SUB-STRAND | OBJECTIVES | ACTIVITIES | KEY INQUIRY Q. | Learning Resources | ASSESSMENT | REMARKS |");
    expect(result.quality.checks.find(check => check.label === "Non-empty scheme content")?.passed).toBe(true);
  });

  it("matches verified textbook contents pages to the relevant sub-strand in Learning Resources", () => {
    const result = generateAutomaticScheme({
      ...baseInput,
      additionalInstructions: [
        "Selected strands: Scientific Investigation.",
        "Selected topics/sub-strands: Laboratory safety; Scientific tools.",
        "Lessons per week: 2.",
        "Selected textbook(s): Longhorn Integrated Science Learner's Book Grade 7 (Longhorn).",
        "Extracted textbook table of contents:",
        "Unit 1 | Laboratory safety | 12-14",
        "Unit 2 | Scientific tools | 15-18",
      ].join("\n"),
    });
    expect(result.content).toContain("Longhorn Integrated Science Learner's Book Grade 7 (Longhorn) — Unit 1: Laboratory safety, pp. 12-14");
    expect(result.content).toContain("Longhorn Integrated Science Learner's Book Grade 7 (Longhorn) — Unit 2: Scientific tools, pp. 15-18");
    expect(result.content).not.toContain("Current curriculum design; learner materials");
    expect(result.content).not.toContain("Teacher-supplied page reference");
  });

  it("lists only lesson-specific equipment alongside the selected textbook", () => {
    const result = generateAutomaticScheme({
      ...baseInput,
      grade: "Grade 8",
      subject: "Mathematics",
      additionalInstructions: [
        "Selected strands: Numbers.",
        "Selected topics/sub-strands: Integers.",
        "Lessons per week: 2.",
        "Selected textbook(s): KLB Mathematics Learner's Book Grade 8.",
        "Selected learning resources: Number line; Counters; Microscope; Charts; Learner's books.",
        "Additional available resources: Number cards; Projector; General teaching materials.",
      ].join("\n"),
    });
    const aidCells = result.content.split("\n").filter(line => line.startsWith("| 1 |") || line.startsWith("| 2 |")).map(line => line.split("|")[8].trim());
    expect(aidCells.length).toBeGreaterThan(0);
    for (const cell of aidCells) {
      expect(cell).toContain("KLB Mathematics Learner's Book Grade 8");
      expect(cell).toContain("Number line");
      expect(cell).toContain("Counters");
      expect(cell).not.toMatch(/Microscope|Charts|Projector|General teaching materials|Learner's books/);
      expect(cell.length).toBeLessThan(180);
    }
  });

  it("does not invent textbook page numbers when the supplied contents do not match", () => {
    const result = generateAutomaticScheme({
      ...baseInput,
      additionalInstructions: [
        "Selected strands: Scientific Investigation.",
        "Selected topics/sub-strands: Laboratory safety.",
        "Lessons per week: 2.",
        "Selected textbook(s): Longhorn Integrated Science Learner's Book Grade 7.",
        "Extracted textbook table of contents:",
        "Unit 1 | Cells and tissues | 12-14",
      ].join("\n"),
    });
    expect(result.content).toContain("Longhorn Integrated Science Learner's Book Grade 7");
    expect(result.content).not.toContain("pp. 12-14");
  });

  it("leaves Learning Resources empty instead of adding generic resources when none were selected", () => {
    const result = generateAutomaticScheme({
      ...baseInput,
      additionalInstructions: "Selected strands: Scientific Investigation. Selected topics/sub-strands: Laboratory safety. Lessons per week: 2.",
    });
    expect(result.content).not.toContain("Current curriculum design; learner materials; locally available safe materials");
  });

  it("rejects a term with only interruption weeks instead of returning an empty scheme", () => {
    expect(() => generateAutomaticScheme({
      ...baseInput,
      weeks: 1,
      additionalInstructions: "Selected strands: Scientific Investigation. Selected topics/sub-strands: Laboratory safety. Lessons per week: 2. Starting week: 1. Calendar dates: Week 1: Midterm break.",
    })).toThrow(/no teaching lessons were allocated/i);
  });

  it("allocates more lesson time to broad and demanding curriculum topics", () => {
    const result = generateAutomaticScheme({
      ...baseInput,
      weeks: 4,
      subject: "Integrated Science",
      additionalInstructions: [
        "Selected strands: Scientific Investigation; Environment.",
        "Selected topics/sub-strands: Safety; Investigating and evaluating environmental conservation through fieldwork.",
        "Lessons per week: 2.",
      ].join(" "),
    });
    const lessonRows = result.content.split("\n").filter(line => /^\| \d+ \| \d+ \|/.test(line));
    const simpleCount = lessonRows.filter(line => line.includes("| Safety |")).length;
    const demandingCount = lessonRows.filter(line => line.includes("Investigating and evaluating environmental conservation through fieldwork")).length;
    expect(demandingCount).toBeGreaterThan(simpleCount);
    expect(result.quality.checks.find(check => check.label === "Selected topics distributed by workload")?.passed).toBe(true);
  });

  it("keeps all selected sub-strands in scope when there are fewer lessons than topics", () => {
    const result = generateAutomaticScheme({
      ...baseInput,
      weeks: 1,
      subject: "Integrated Science",
      additionalInstructions: "Selected strands: Scientific Investigation; Living Things. Selected topics/sub-strands: Laboratory safety; Scientific tools; Classification of living things; Habitats. Lessons per week: 2.",
    });
    for (const topic of ["Laboratory safety", "Scientific tools", "Classification of living things", "Habitats"]) {
      expect(result.content).toContain(topic);
    }
    expect(result.quality.checks.find(check => check.label === "Selected topics distributed by workload")?.passed).toBe(true);
  });

});
