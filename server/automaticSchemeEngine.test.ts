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
    expect(result.content).toContain("| WK | LSN | STRAND |");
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
    expect(result.content).toContain("no dates have been invented");
    expect(result.content).toContain("To be completed after teaching");
    expect(result.content).toContain("Teacher reflection and follow-up");
  });

  it("uses a controlled progression for Grade 8 Mathematics integers", () => {
    const result = generateAutomaticScheme({
      ...baseInput,
      grade: "Grade 8",
      subject: "Mathematics",
      weeks: 2,
      additionalInstructions: "Selected strands: Numbers. Selected topics/sub-strands: Integers. Academic year: 2027. Lessons per week: 3.",
    });
    expect(result.content).toContain("Identify integers in different situations.");
    expect(result.content).toContain("Represent integers on a number line");
    expect(result.content).toContain("Add integers on a number line");
    expect(result.content).not.toContain("multiplication and division of integers");
  });
});
