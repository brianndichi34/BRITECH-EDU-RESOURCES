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
    expect(home).toContain("onClick={() => clearGeneratedPreview()} disabled={!generated && !generatedContent}");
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

describe("re-QA: resources extraction, inline HTML, clear, count", () => {
  it("extracts Learning Resources across header variants with <br> lists", async () => {
    const { schemeResourceColumnIndex, schemeCellPlainText } = await import("../shared/schemeContent");
    for (const header of ["Learning Resources", "LEARNING RESOURCES", "Learning resources / T/L aids", "Teaching/Learning Resources", "T/L Aids", "Teaching and Learning Aids", "**Learning Resources**"]) {
      const content = [
        `| WK | LSN | STRAND | SUB-STRAND | OBJECTIVES | ACTIVITIES | KEY INQUIRY Q. | ${header} | ASSESSMENT | REMARKS |`,
        "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
        "| 1 | 1–2 (Double lesson, 80 min) | Numbers | Fractions | <strong>Part 1:</strong><br>Identify fractions | <strong>Part 1 (lesson 1):</strong><br>Pair work | Why fractions? | Book A<br>counters<br>number cards | <strong>Part 1:</strong><br>Oral questions |  |",
        "| 1 | 3 | Numbers | Decimals | Compare decimals | Group task | How? | Book A; place value cards | Written task |  |",
      ].join("\n");
      const table = parseSchemePreview(content)!;
      expect(schemeResourceColumnIndex(table.headers)).toBe(7);
      expect(schemeCellPlainText(table.rows[0][7])).toBe("Book A counters number cards");
      expect(schemeRowStats(content)).toEqual({ lessons: 3, rows: 2, weeks: 1, duplicates: 0, emptyResources: 0 });
    }
  });

  it("stray pipe in activities does not shift resources/assessment/remarks", () => {
    const content = [
      "| WK | LSN | STRAND | SUB-STRAND | OBJECTIVES | ACTIVITIES | KEY INQUIRY Q. | Learning Resources | ASSESSMENT | REMARKS |",
      "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
      "| 2 | 1 | Numbers | Fractions | Identify | Sort cards | halves | quarters | Why? | Book A<br>fraction strips | Oral | Done |",
    ].join("\n");
    const table = parseSchemePreview(content)!;
    expect(table.rows[0]).toHaveLength(10);
    expect(table.rows[0][7]).toBe("Book A<br>fraction strips");
    expect(table.rows[0][8]).toBe("Oral");
    expect(table.rows[0][9]).toBe("Done");
    expect(schemeRowStats(content).emptyResources).toBe(0);
  });

  it("inline HTML segments render strong/br safely without literal tags", async () => {
    const { parseSchemeCellSegments, schemeCellPlainText } = await import("../shared/schemeContent");
    const cell = "<strong>Part 1 (lesson 1):</strong><br>1. Introduce **fractions** and <em>halves</em><script>alert(1)</script> &amp; quarters";
    const segments = parseSchemeCellSegments(cell);
    expect(segments[0]).toEqual({ text: "Part 1 (lesson 1):", bold: true, italic: undefined });
    expect(segments.some(segment => segment.break)).toBe(true);
    expect(segments.some(segment => segment.text === "fractions" && segment.bold)).toBe(true);
    expect(schemeCellPlainText(cell)).not.toMatch(/<[^>]*>|\*\*/);
    expect(schemeCellPlainText(cell)).toContain("Part 1 (lesson 1): 1. Introduce fractions and halves");
    // Renderer wiring uses segments, never raw HTML injection.
    expect(home).toContain("parseSchemeCellSegments(cell).map");
    expect(home).not.toContain("dangerouslySetInnerHTML");
  });

  it("generated scheme resources survive sanitize and stats agree with preview", async () => {
    const { sanitizeGeneratedContent } = await import("../shared/schemeContent");
    const clean = sanitizeGeneratedContent(scheme().content, { showTextbookPages: false });
    const table = parseSchemePreview(clean)!;
    expect(table.rows.every(row => row[7].trim().length > 0)).toBe(true);
    expect(schemeRowStats(clean)).toEqual({ lessons: 65, rows: 52, weeks: 13, duplicates: 0, emptyResources: 0 });
  });

  it("Clear preview handler clears immediately without confirm gate", () => {
    expect(home).toContain('title="Clear preview" aria-label="Clear preview" onClick={() => clearGeneratedPreview()} disabled={!generated && !generatedContent}');
    expect(home).not.toContain('confirm("Clear the current generated preview?');
    const clearBody = home.slice(home.indexOf("const clearGeneratedPreview"), home.indexOf("const generateDocument"));
    for (const setter of ['setGenerated(false)', 'setGeneratedContent("")', 'setOriginalGeneratedContent("")', 'setEditing(false)', 'setGenerationQuality(null)', 'setPreviewCleared(true)', 'setGenerationError("")', 'resetPaymentForPreview()']) {
      expect(clearBody).toContain(setter);
    }
  });

  it("dashboard document-type count is dynamic and matches grid", () => {
    expect(home).toContain("Choose from {documentTypes.length} CBE document types");
    expect(home).not.toContain("Choose from 30 CBE document types");
    const list = home.slice(home.indexOf("const documentTypes = ["), home.indexOf("];", home.indexOf("const documentTypes = [")));
    expect((list.match(/^\s*\["/gm) || []).length).toBeGreaterThan(30);
  });
});
