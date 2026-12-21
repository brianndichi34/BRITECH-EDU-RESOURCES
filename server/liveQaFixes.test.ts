import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generateAutomaticScheme } from "./_core/automaticSchemeEngine";
import { lessonSlotsInCell, parseSchemePreview, schemeRowStats } from "../shared/schemeContent";

const home = readFileSync(new URL("../client/src/pages/Home.tsx", import.meta.url), "utf8");

const scheme = (weeks = 13, doubles = "1-2") => generateAutomaticScheme({
  level: "Primary School", grade: "Grade 5", subject: "Mathematics", docType: "Schemes of Work",
  term: "Term 1", weeks, teacher: "T", school: "S",
  additionalInstructions: [
    "Selected strands: Numbers; Measurement.",
    "Selected topics/sub-strands: Fractions; Decimals; Length; Mass.",
    "Academic year: 2026.", "Lessons per week: 5.", "Lesson duration: 40 minutes.",
    `Double lessons: ${doubles}.`, "Selected textbook(s): Book A.",
    "Show reference textbook page automatically: Off.",
    "Core competencies: Critical thinking.", "PCIs and values: Integrity.",
  ].join(" "),
} as never);

describe("live QA fixes", () => {
  it("Choose documents opens the document-type picker, not Select Grade", () => {
    expect(home).toContain("const exactSchemeFlow = selectedDocumentTypes.length === 1 && !choosingDocuments;");
    expect(home).toContain("setChoosingDocuments(startStep === 2)");
    expect(home).toContain('openGenerator(undefined, 2)');
    for (const type of ["CATs", "CATs & Exams", "KNEC Past Paper Practice", "Marking Schemes", "Lesson Notes", "Lesson Plans"]) {
      expect(home).toContain(`["${type}",`);
    }
    expect(home).toContain('placeholder="Search resource types"');
    // Selecting a type sets it, leaves picker mode and proceeds.
    expect(home).toContain("setSelectedDocumentTypes([title]); setChoosingDocuments(false); setActiveStep(1);");
  });

  it("merged double rows parse in document order with correct stats", () => {
    const result = scheme();
    expect(result.quality.score).toBe(100);
    const table = parseSchemePreview(result.content)!;
    expect(table.rows).toHaveLength(52);
    expect(table.rows[0][0]).toBe("1");
    expect(table.rows[0][1]).toContain("1–2 (Double lesson, 80 min)");
    // Weeks are non-decreasing and every week 1..13 appears in order.
    const weeks = table.rows.map(row => Number(row[0]));
    expect(weeks).toEqual([...weeks].sort((a, b) => a - b));
    expect([...new Set(weeks)]).toEqual(Array.from({ length: 13 }, (_, i) => i + 1));
    expect(schemeRowStats(result.content)).toEqual({ lessons: 65, rows: 52, weeks: 13, duplicates: 0, emptyResources: 0 });
    expect(lessonSlotsInCell("1–2 (Double lesson, 80 min)")).toBe(2);
    expect(lessonSlotsInCell("3")).toBe(1);
    expect(lessonSlotsInCell("")).toBe(0);
    // Preview renders parsed rows itself, in order, index-keyed.
    expect(home).toContain("<SchemePreview content={generatedContent} />");
    expect(home).toContain("table.rows.map((row, rowIndex)");
  });

  it("resources with <br> are not counted empty and never blanked", () => {
    const content = [
      "| WK | LSN | STRAND | SUB-STRAND | OBJECTIVES | ACTIVITIES | KEY INQUIRY Q. | Learning Resources | ASSESSMENT | REMARKS |",
      "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
      "| 1 | 1–2 (Double lesson, 80 min) | Numbers | Fractions | Identify | Pair work | Why? | Book A<br>counters | Oral |  |",
      "| 1 | 3 | Numbers | Fractions | Identify | Pair work | Why? | Counters; number cards | Oral |  |",
    ].join("\n");
    expect(schemeRowStats(content)).toEqual({ lessons: 3, rows: 2, weeks: 1, duplicates: 0, emptyResources: 0 });
  });

  it("Clear preview clears everything and curriculum changes reset preview", () => {
    expect(home).toContain("const clearGeneratedPreview = () => {");
    expect(home).toContain('setOriginalGeneratedContent("");');
    expect(home).toContain("setPreviewCleared(true);");
    expect(home).toContain("clearGeneratedPreview(); }} disabled={!generated}");
    expect(home).toContain("isScheme && !previewCleared");
    expect(home).toContain("Preview cleared. Generate a document");
    expect(home).toContain("if (next !== grade) clearGeneratedPreview();");
    expect(home).toContain("if (nextSubject !== subject) { clearStaleTextbookSelection(); clearGeneratedPreview(); }");
    expect(home).toContain("if (title !== docType) clearGeneratedPreview();");
  });

  it("last lesson syncs with weeks/lessons/start and stale topics are pruned", () => {
    expect(home).toContain('const [lastWeek, setLastWeek] = useState("13");');
    expect(home).toContain('const [lastLesson, setLastLesson] = useState("5");');
    expect(home).toContain("setLastWeek(String(Math.min(52, firstWeek + weekCount - 1)));");
    expect(home).toContain("setLastLesson(String(Math.max(1, Math.min(20, Number(lessonsPerWeek) || 5))));");
    expect(home).toContain("const validTopics = new Set(strands.flatMap(item => subtopicsForStrand(item, subStrandOptions)));");
    expect(home).toContain("current.filter(item => strands.includes(item))");
    expect(home).toContain("current.filter(item => validTopics.has(item))");
  });
});
