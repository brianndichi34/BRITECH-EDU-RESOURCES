import { describe, expect, it } from "vitest";
import { generateOfflineDocumentResource, generateOfflineLessonResource } from "../client/src/lib/offlineLessonGenerator";
import { generateAutomaticScheme } from "./_core/automaticSchemeEngine";

const input = {
  level: "Junior School",
  grade: "Grade 7",
  subject: "Integrated Science",
  term: "Term 1",
  weeks: 12,
  teacher: "Teacher",
  school: "Sample JSS",
  docType: "Lesson Notes",
  additionalInstructions: "Selected strands: Scientific Investigation. Selected topics/sub-strands: Laboratory safety; Scientific tools. Core competencies: Communication; Collaboration. PCIs and values: Safety; Responsibility.",
  lessonDuration: 40,
  lessonsPerWeek: 3,
};

describe("BRITECH Offline Teaching Engine", () => {
  it("creates detailed lesson notes without an API", () => {
    const content = generateOfflineLessonResource(input);
    expect(content).toContain("# COMPLETE NOTES — BY BRITECH");
    expect(content).toContain("COMPLETE RATIONALISED NOTES");
    expect(content).toContain("Laboratory safety");
    expect(content).toContain("#### Worked example.");
    expect(content).toContain("Check yourself");
    expect(content).not.toMatch(/answer guide for the teacher|learning outcomes/i);
    expect(content.length).toBeGreaterThan(1500);
  });

  it("includes a colourful subject-relevant laboratory safety diagram", () => {
    const content = generateOfflineLessonResource(input);
    // Coloured labelled SVG diagram (replaces the old ASCII pathway)
    expect(content).toContain("data:image/svg+xml");
    // Subject-gated: Integrated Science laboratory safety gets the
    // laboratory safety diagram, not the workshop tools diagram.
    expect(content).toContain("Laboratory Safety and Apparatus");
    expect(content).not.toContain("Tools and Safety First");
    expect(content).toContain("Remember:");
  });

  it("creates a timed lesson plan and allocates the full lesson duration", () => {
    const content = generateOfflineLessonResource({ ...input, docType: "Lesson Plans", lessonDuration: 60 });
    expect(content).toContain("# Lesson Plans");
    expect(content).toContain("60 minutes");
    expect(content).toContain("Lesson organisation");
    expect(content).toContain("Teacher reflection");
    expect(content.match(/## Lesson \d+ of 36/g)?.length).toBe(36);
  });

  it("uses a mathematics process diagram for mathematics topics", () => {
    const content = generateOfflineLessonResource({
      ...input,
      subject: "Mathematics",
      additionalInstructions: "Selected topics/sub-strands: Integers; Number lines.",
    });
    expect(content).toContain("data:image/svg+xml");
    expect(content).toContain("Number Line: Numbers in Order");
    expect(content).toContain("Remember:");
  });

  it("keeps the timed activity segments within a short lesson period", () => {
    const content = generateOfflineLessonResource({ ...input, docType: "Lesson Plans", lessonDuration: 10 });
    const firstLesson = content.split("\n---\n")[0];
    const rows = [...firstLesson.matchAll(/\| (\d+) min · (?:Introduction|Lesson development — explain and explore|Lesson development — guided practice|Application|Conclusion and reflection) \|/g)];
    expect(rows.length).toBe(5);
    expect(rows.reduce((sum, row) => sum + Number(row[1]), 0)).toBe(10);
  });

  it("provides a usable generic learning diagram when no topics are selected", () => {
    const content = generateOfflineLessonResource({ ...input, additionalInstructions: "" });
    expect(content).toContain("data:image/svg+xml");
    expect(content).toContain("Figure 1:");
    expect(content).toContain("Remember:");
  });

  it("generates representative non-scheme resources locally without an API", () => {
    const types = ["Records of Work", "Assessment Rubrics", "CATs & Exams", "Marking Schemes", "CBE Assessment Records", "Individual Support Plans", "Practical Activity Guides", "Timetables", "Homework & Revision", "Resource Lists", "Attendance Registers", "Reflection Journals", "Observation Forms", "Teacher Professional Portfolio"];
    for (const docType of types) {
      const content = generateOfflineDocumentResource({ ...input, docType });
      expect(content, docType).toContain(docType === "CATs & Exams" || docType === "Marking Schemes" ? "INSTRUCTIONS TO CANDIDATES" : `# ${docType}`);
      expect(content.length, docType).toBeGreaterThan(500);
      expect(content, docType).toContain("Laboratory safety");
    }
  });

  it("applies selected breaks and only emits verified first-book pages", () => {
    const result = generateAutomaticScheme({
      level: "Junior School",
      grade: "Grade 7",
      subject: "Integrated Science",
      term: "Term 1",
      weeks: 6,
      teacher: "Teacher",
      school: "Sample JSS",
      docType: "Schemes of Work",
      additionalInstructions: "Lessons per week: 2. Selected strands: Scientific Investigation. Selected topics/sub-strands: Laboratory safety. Selected textbook(s): Verified Science Learner's Book Grade 7. Additional textbooks: Another Science Book. Non-teaching weeks / breaks: Midterm Break (Week 3, Exactly 1 week). Reference scheme/template ID: none. Verified textbook reference data (internal only): Chapter 1 | Laboratory safety | 34-38. Use it only to verify printed pages for the first selected textbook. Additional available resources: safety goggles; first-aid kit.",
    });
    expect(result.content).toContain("MIDTERM BREAK");
    expect(result.content).toContain("pp. 34-38");
    expect(result.content).not.toMatch(/never guess|page-matching|internal only|Use it only to verify/i);
    expect(result.content).toContain("Another Science Book");
  });
});
