import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generateAutomaticScheme } from "./_core/automaticSchemeEngine";
import { enforceConciseSchemeColumns } from "./_core/documentQuality";
import { sanitizeGeneratedContent, showTextbookPagesFromInstructions, stripTextbookPageCitations } from "../shared/schemeContent";
import { parseShowTextbookPagesPreference, validateTextbookPageReference } from "../shared/textbookPicker";

const planning = (showPages: boolean) => [
  "Coverage mode: teacher-edited selection.",
  "Selected strands: Numbers.",
  "Selected topics/sub-strands: Fractions; Decimals.",
  "Academic year: 2026.",
  "Lessons per week: 2.",
  "Selected textbook(s): KLB Visionary Mathematics Learner's Book Grade 5 (KLB); Mentor Mathematics Learner's Book Grade 5 (Mentor).",
  `Show reference textbook page automatically: ${showPages ? "On" : "Off"}.`,
  "Textbook page(s)/reference range: pp. 69–91.",
  "Auto-selected textbook pages by sub-strand: Fractions: pp. 69–80; Decimals: pp. 81–91. In every lesson/week row, cite the selected textbook with the auto-selected page for that row's sub-strand where listed.",
  "Additional textbooks: .",
  "Verified textbook reference data (internal only): Unit 4 | Fractions | 69–80\nUnit 5 | Decimals | 81–91. Use it only to verify printed page ranges for the first selected textbook.",
  "Additional available resources: .",
  "Core competencies: Critical thinking and problem solving; Communication and collaboration.",
  "PCIs and values: Integrity; Responsibility.",
].join(" ");

const schemeInput = (showPages: boolean) => ({
  level: "Primary School", grade: "Grade 5", subject: "Mathematics", docType: "Schemes of Work",
  term: "Term 1", weeks: 2, teacher: "Teacher A", school: "Sample Primary",
  additionalInstructions: planning(showPages),
} as never);

describe("show reference textbook page automatically toggle", () => {
  it("ON: exact auto-selected pages appear per scheme row and in the planning summary", () => {
    const result = generateAutomaticScheme(schemeInput(true));
    expect(result.content).toContain("KLB Visionary Mathematics Learner's Book Grade 5 (KLB), pp. 69–80");
    expect(result.content).toContain("KLB Visionary Mathematics Learner's Book Grade 5 (KLB), pp. 81–91");
    expect(result.content).toContain("with exact pages where available");
  });

  it("OFF: no page numbers anywhere, book titles and materials only", () => {
    const result = generateAutomaticScheme(schemeInput(false));
    expect(result.content).not.toMatch(/\bpp?\.\s*\d|\bpages?\s+\d/i);
    expect(result.content).not.toContain("69–80");
    expect(result.content).not.toContain("with exact pages");
    expect(result.content).toContain("KLB Visionary Mathematics Learner's Book Grade 5 (KLB)");
    expect(result.content).toContain("Mentor Mathematics Learner's Book Grade 5 (Mentor)");
    const rows = result.content.split("\n").filter(line => /^\| \d+ \| \d+ \|/.test(line));
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const resources = row.split("|")[8].trim();
      expect(resources).toContain("KLB Visionary Mathematics Learner's Book Grade 5 (KLB)");
      expect(resources).not.toMatch(/\bpp?\.\s*\d/);
    }
    expect(result.quality.checks.find(check => check.label === "Textbook page preference respected")?.passed).toBe(true);
  });

  it("OFF strips page citations from already-generated/AI content; ON keeps them", () => {
    const dirty = [
      "# SCHEME OF WORK",
      "- Required page(s): pp. 69–91",
      "- Learning resources: selected textbook(s) with exact pages where available, plus lesson aids.",
      "| WK | LSN | STRAND | SUB-STRAND | OBJECTIVES | ACTIVITIES | KEY INQUIRY Q. | Learning Resources | ASSESSMENT | REMARKS |",
      "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
      "| 1 | 1 | Numbers | Fractions | Identify fractions | Pair work | How do fractions help us? | KLB Visionary Mathematics Learner's Book Grade 5 (KLB), pp. 69–80; number line; counters (p. 70) | Oral questions | |",
      "Read pages 69–80 for homework.",
    ].join("\n");
    for (const cleaned of [
      sanitizeGeneratedContent(dirty, { showTextbookPages: false }),
      enforceConciseSchemeColumns(dirty, { showTextbookPages: false }),
      stripTextbookPageCitations(dirty),
    ]) {
      expect(cleaned).not.toMatch(/\bpp?\.\s*\d|\bpages?\s+\d/i);
      expect(cleaned).toContain("KLB Visionary Mathematics Learner's Book Grade 5 (KLB)");
      expect(cleaned).toContain("number line");
    }
    expect(sanitizeGeneratedContent(dirty)).toContain("pp. 69–80");
    expect(sanitizeGeneratedContent(dirty, { showTextbookPages: true })).toContain("pp. 69–80");
  });

  it("OFF: generation is not blocked by a selected book with no page; ON keeps the required-page rule", () => {
    const base = { selectedTextbooks: ["KLB Visionary Mathematics Learner's Book Grade 5"], textbookPages: "", textbookTocText: "", pageDataAvailable: true };
    expect(validateTextbookPageReference({ ...base, showTextbookPages: false })).toMatchObject({ ok: true, pageRequired: false });
    expect(validateTextbookPageReference({ ...base, showTextbookPages: true }).ok).toBe(false);
    expect(validateTextbookPageReference(base).ok).toBe(false);
    // A stale/invalid hidden value cannot block generation while off.
    expect(validateTextbookPageReference({ ...base, textbookPages: "pp. 91–69", showTextbookPages: false }).ok).toBe(true);
  });

  it("preference parsing defaults on and restores off from storage/draft values", () => {
    expect(parseShowTextbookPagesPreference(undefined)).toBe(true);
    expect(parseShowTextbookPagesPreference(null)).toBe(true);
    expect(parseShowTextbookPagesPreference(true)).toBe(true);
    expect(parseShowTextbookPagesPreference("on")).toBe(true);
    expect(parseShowTextbookPagesPreference(false)).toBe(false);
    expect(parseShowTextbookPagesPreference("off")).toBe(false);
    expect(showTextbookPagesFromInstructions(planning(true))).toBe(true);
    expect(showTextbookPagesFromInstructions(planning(false))).toBe(false);
    expect(showTextbookPagesFromInstructions("")).toBe(true);
  });
});

describe("textbook page toggle discoverability", () => {
  const home = readFileSync(new URL("../client/src/pages/Home.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../client/src/index.css", import.meta.url), "utf8");

  it("is prominent on the Schemes start screen, Step 1, top of Step 3 and the workspace generator", () => {
    // Schemes start screen, exact-flow Step 1, top of Step 3, workspace generator.
    expect(home.match(/renderTextbookPageToggle\("prominent"\)/g)).toHaveLength(4);
    expect(home).toContain('className="workspace-textbook-page-toggle"');
    // Top of Step 3: toggle is the first item in the form, before School Name
    // and well before the Reference Books picker (no scrolling to find it).
    const step3 = home.indexOf("Details</h2>");
    const toggleAt = home.indexOf('renderTextbookPageToggle("prominent")', step3);
    expect(toggleAt).toBeGreaterThan(step3);
    expect(toggleAt).toBeLessThan(home.indexOf("School Name", step3));
    expect(toggleAt).toBeLessThan(home.indexOf("Reference Books", step3));
    // Step 4 keeps its standard toggle beside the auto-selected page panel.
    expect(home).toContain("{renderTextbookPageToggle()}{showTextbookPages && (selectedTextbooks.length > 0");
    // All instances share one state/persistence key, so they stay in sync.
    expect(home).toContain('localStorage.setItem("britech-show-textbook-pages"');
    // On and Off buttons in the single shared renderer used by every instance.
    expect(home.match(/onClick=\{\(\) => changeShowTextbookPages\(/g)).toHaveLength(2);
  });

  it("prominent variant is a labelled card with 48px touch targets, full-width on mobile", () => {
    expect(css).toContain(".textbook-page-toggle-prominent{border:2px solid #0d7377");
    expect(css).toContain("min-height:48px");
    expect(css).toMatch(/@media \(max-width:640px\)\{\.textbook-page-toggle-prominent/);
    expect(home).toContain("REFERENCE TEXTBOOK PAGE");
    expect(home).toContain('aria-label="Show reference textbook page automatically"');
  });
});
