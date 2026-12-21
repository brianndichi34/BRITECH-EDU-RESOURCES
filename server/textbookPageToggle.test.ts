import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generateAutomaticScheme } from "./_core/automaticSchemeEngine";
import { enforceConciseSchemeColumns } from "./_core/documentQuality";
import { sanitizeGeneratedContent, showTextbookPagesFromInstructions, stripTextbookPageCitations } from "../shared/schemeContent";
import { autoTextbookPages, parseShowTextbookPagesPreference, SHOW_TEXTBOOK_PAGES_STORAGE_KEY, validateTextbookPageReference } from "../shared/textbookPicker";
import { autoSelectTermContent, automaticSelectionNeedsFill, restoredAutomaticTermCoverage, topicGroupsForStrands } from "../shared/topicSelection";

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
    expect(validateTextbookPageReference({ ...base, showTextbookPages: false }).ok).toBe(true); // UI default Off passes explicit false
    // A stale/invalid hidden value cannot block generation while off.
    expect(validateTextbookPageReference({ ...base, textbookPages: "pp. 91–69", showTextbookPages: false }).ok).toBe(true);
  });

  it("preference defaults OFF, versioned key resets old users, explicit On persists", () => {
    expect(parseShowTextbookPagesPreference(undefined)).toBe(false);
    expect(parseShowTextbookPagesPreference(null)).toBe(false);
    expect(parseShowTextbookPagesPreference(true)).toBe(true);
    expect(parseShowTextbookPagesPreference("on")).toBe(true);
    expect(parseShowTextbookPagesPreference(false)).toBe(false);
    expect(parseShowTextbookPagesPreference("off")).toBe(false);
    expect(SHOW_TEXTBOOK_PAGES_STORAGE_KEY).toBe("britech-show-textbook-pages-v2");
    expect(showTextbookPagesFromInstructions(planning(true))).toBe(true);
    expect(showTextbookPagesFromInstructions(planning(false))).toBe(false);
    expect(showTextbookPagesFromInstructions("")).toBe(true); // legacy inputs without explicit toggle; UI always sends On/Off, default Off
  });

  it("ON inserts SmartMinds Grade 7 Whole numbers page; Mentor listed without guessed page", () => {
    const book = { grade: "Grade 7", subject: "Mathematics", title: "SmartMinds Mathematics Learner’s Book Grade 7", publisher: "EAEP", source: "KICD", sourceUrl: "https://kicd.ac.ke", contents: [{ chapter: "Numbers", topic: "Whole numbers", pages: "4–27" }], contentsSourceUrl: "https://schemesofwork.co.ke/ready-schemes/1957291/preview" };
    const auto = autoTextbookPages({ book, bookTitle: book.title, topics: ["Whole numbers", "Numbers"] });
    expect(auto?.label).toContain("pp. 4–27");
    const result = generateAutomaticScheme({ level: "Junior School", grade: "Grade 7", subject: "Mathematics", docType: "Schemes of Work", term: "Term 1", weeks: 2, teacher: "T", school: "S", additionalInstructions: ["Selected strands: Numbers.", "Selected topics/sub-strands: Whole numbers.", "Lessons per week: 2.", "Selected textbook(s): SmartMinds Mathematics Learner’s Book Grade 7 (EAEP); Mentor Mathematics Learner’s Book Grade 7 (Mentor).", "Show reference textbook page automatically: On.", "Textbook page(s)/reference range: pp. 4–27.", "Auto-selected textbook pages by sub-strand: Whole numbers: pp. 4–27. In every lesson/week row, cite the selected textbook with the auto-selected page for that row's sub-strand where listed.", "Additional textbooks: .", "Additional available resources: ."].join(" ") } as never);
    expect(result.content).toContain("SmartMinds Mathematics Learner’s Book Grade 7 (EAEP), pp. 4–27");
    expect(result.content).toContain("Mentor Mathematics Learner’s Book Grade 7 (Mentor)");
    expect(result.content).not.toMatch(/Mentor Mathematics Learner’s Book Grade 7 \(Mentor\), pp\./);
  });
});

describe("textbook page toggle single placement + automatic term content", () => {
  const home = readFileSync(new URL("../client/src/pages/Home.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../client/src/index.css", import.meta.url), "utf8");

  it("button appears in Step 3 only, prominent at top; Step 4 is read-only status", () => {
    expect(home.match(/renderTextbookPageToggle\(/g)).toHaveLength(1);
    expect(home).not.toContain("workspace-textbook-page-toggle");
    const step3 = home.indexOf("Details</h2>");
    const toggleAt = home.indexOf('renderTextbookPageToggle("prominent")');
    expect(toggleAt).toBeGreaterThan(step3);
    expect(toggleAt).toBeLessThan(home.indexOf("School Name", step3));
    expect(home).toContain("Turn it on in Step 3 (Scheme Details)");
    expect(home).toContain("SHOW_TEXTBOOK_PAGES_STORAGE_KEY");
    expect(home).not.toContain('localStorage.setItem("britech-show-textbook-pages"');
    expect(css).toContain(".textbook-page-toggle-prominent{border:2px solid #0d7377");
  });

  it("automatic term selection differs by term, sequential, workload-capped", () => {
    const groups = topicGroupsForStrands(["Numbers", "Algebra", "Measurement", "Geometry"], {
      Numbers: ["Whole numbers", "Fractions", "Decimals", "Percentages"],
      Algebra: ["Expressions", "Equations", "Inequalities"],
      Measurement: ["Length", "Area", "Volume", "Time"],
      Geometry: ["Angles", "Triangles", "Circles"],
    });
    const t1 = autoSelectTermContent({ groups, term: "Term 1", weeks: 13, lessonsPerWeek: 5 });
    const t2 = autoSelectTermContent({ groups, term: "Term 2", weeks: 13, lessonsPerWeek: 5 });
    const t3 = autoSelectTermContent({ groups, term: "Term 3", weeks: 9, lessonsPerWeek: 5 });
    expect(t1.topics[0]).toBe("Whole numbers");
    expect(t1.topics).not.toEqual(t2.topics);
    expect(t2.topics).not.toEqual(t3.topics);
    expect(t1.topics.filter(topic => t2.topics.includes(topic))).toEqual([]);
    expect(t3.topics[t3.topics.length - 1]).toBe("Circles");
    const short = autoSelectTermContent({ groups, term: "Term 1", weeks: 2, lessonsPerWeek: 2 });
    expect(short.topics.length).toBeLessThanOrEqual(1);
    // Default automatic preselection wired in UI; manual edits win.
    expect(home).toContain("autoSelectTermContent({ groups: topicGroupsForStrands(strands, subStrandOptions), term");
    expect(home).toContain("Automatic {term} selection");
    expect(home).toContain("reselect according to your interest");
    expect(home).toContain("setAutomaticTermCoverage(false)");
  });

  it("first Step 4 arrival re-auto-selects when selection was cleared/restored empty", () => {
    // Live QA anomaly: Grade 4 English Term 1, first arrival showed
    // 0 selected / Continue disabled while status claimed automatic.
    const groups = topicGroupsForStrands(["Listening and Speaking", "Reading", "Writing", "Grammar"], {
      "Listening and Speaking": ["Listening", "Speaking"],
      Reading: ["Reading fluency", "Comprehension"],
      Writing: ["Handwriting", "Composition"],
      Grammar: ["Nouns", "Verbs"],
    });
    const auto = autoSelectTermContent({ groups, term: "Term 1", weeks: 13, lessonsPerWeek: 5 });
    expect(auto.topics.length).toBeGreaterThan(0);
    // Cleared selection + automatic on => must fill (status count then
    // matches selected count and Continue enables).
    expect(automaticSelectionNeedsFill({ automatic: true, selectedSubStrands: [], autoTopics: auto.topics })).toBe(true);
    // Already filled with the automatic workload => no churn/loop.
    expect(automaticSelectionNeedsFill({ automatic: true, selectedSubStrands: auto.topics, autoTopics: auto.topics })).toBe(false);
    // Stale selection from another subject/term => refill.
    expect(automaticSelectionNeedsFill({ automatic: true, selectedSubStrands: ["Whole numbers"], autoTopics: auto.topics })).toBe(true);
    // Manual reselect/clear wins: never refill in manual mode.
    expect(automaticSelectionNeedsFill({ automatic: false, selectedSubStrands: [], autoTopics: auto.topics })).toBe(false);
    expect(automaticSelectionNeedsFill({ automatic: false, selectedSubStrands: ["Nouns"], autoTopics: auto.topics })).toBe(false);
    // Draft restore: explicit flag wins; legacy empty re-auto-selects;
    // legacy non-empty is a manual selection and is respected.
    expect(restoredAutomaticTermCoverage({ savedFlag: true, selectedSubStrands: [] })).toBe(true);
    expect(restoredAutomaticTermCoverage({ savedFlag: false, selectedSubStrands: [] })).toBe(false);
    expect(restoredAutomaticTermCoverage({ savedFlag: undefined, selectedSubStrands: [] })).toBe(true);
    expect(restoredAutomaticTermCoverage({ savedFlag: undefined, selectedSubStrands: ["Nouns"] })).toBe(false);
    // Wiring: effect reacts to the selection itself; draft saves flag.
    expect(home).toContain("automaticSelectionNeedsFill({ automatic: automaticTermCoverage, selectedSubStrands");
    expect(home).toContain("selectedSubStrands, weeks, lessonsPerWeek]);");
    expect(home).toContain("restoredAutomaticTermCoverage({ savedFlag: draft.automaticTermCoverage");
    expect(home).toContain("selectedSubStrands, automaticTermCoverage, targetEndTopic, docType");
  });
});
