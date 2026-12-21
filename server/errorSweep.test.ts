import { describe, expect, it } from "vitest";
import { academicYearOptions, isValidIsoDate, normalizeKenyanPhone, normalizeTermDates, sanitizeSchoolEvents, validateTermDates } from "../shared/workspaceGuards";
import { parseTeacherAddedTextbooks, parseTextbookToc, validateTextbookPageReference } from "../shared/textbookPicker";
import { sanitizeGeneratedContent, schemeCompleteness, schemeRowStats } from "../shared/schemeContent";
import { generateAutomaticScheme } from "./_core/automaticSchemeEngine";
import { generateLessonDocument, lessonSchedule, parseLessonContext } from "../shared/lessonEngine";
import { generateOfflineDocumentResource } from "../client/src/lib/offlineLessonGenerator";
import { createPdfBuffer, safePdfFileName, verifiedReceiptMarkdown } from "./_core/pdf";

const schemeInput = (additionalInstructions: string) => ({
  level: "Primary School", grade: "Grade 5", pathway: "", subject: "Mathematics",
  docType: "Schemes of Work", term: "Term 1", weeks: 2, teacher: "Your name", school: "Your school",
  additionalInstructions,
});

describe("error sweep regressions", () => {
  it("rejects impossible calendar dates instead of rolling them over", () => {
    expect(isValidIsoDate("2026-02-31")).toBe(false);
    expect(isValidIsoDate("2024-02-29")).toBe(true);
    expect(validateTermDates("2026-02-31", "2026-03-27")).toMatch(/valid date/);
    expect(normalizeTermDates("2026-02-31", "", 13).error).toMatch(/valid date/);
  });

  it("normalises Kenyan M-Pesa numbers and rejects invalid ones", () => {
    expect(normalizeKenyanPhone("0712 345 678")).toBe("254712345678");
    expect(normalizeKenyanPhone("+254 112 345 678")).toBe("254112345678");
    expect(normalizeKenyanPhone("254712345678")).toBe("254712345678");
    expect(normalizeKenyanPhone("0712345")).toBeNull();
    expect(normalizeKenyanPhone("0212345678")).toBeNull();
  });

  it("academic year options follow the current year", () => {
    expect(academicYearOptions(new Date("2027-01-05"))).toEqual(["2026", "2027", "2028", "2029"]);
  });

  it("drops malformed restored school events and dedupes", () => {
    const events = sanitizeSchoolEvents([
      { id: "1", title: "Midterm", date: "2026-02-16", endDate: "2026-02-20", category: "Break", repeat: false, notes: "" },
      { id: "2", title: "Midterm", date: "2026-02-16", endDate: "2026-02-20", category: "Break", repeat: false, notes: "" },
      { id: "3", title: "Bad", date: "2026-02-31", endDate: "", category: "Break" },
      { title: 42, date: "2026-01-01" },
      "junk",
    ]);
    expect(events).toHaveLength(1);
    expect(sanitizeSchoolEvents("nope")).toEqual([]);
  });

  it("validates every page range, caps page numbers, dedupes teacher books", () => {
    const base = { selectedTextbooks: ["Book"], textbookTocText: "" };
    expect(validateTextbookPageReference({ ...base, textbookPages: "pp. 10–20, 30–25" }).ok).toBe(false);
    expect(validateTextbookPageReference({ ...base, textbookPages: "pp. 2026" }).ok).toBe(false);
    expect(validateTextbookPageReference({ ...base, textbookPages: "pp. 10–20, 25–30" }).ok).toBe(true);
    expect(parseTeacherAddedTextbooks("Book A; book a\nBook B")).toEqual(["Book A", "Book B"]);
    expect(parseTextbookToc("Unit 1 | Fractions | 80-69")).toEqual([]);
    expect(parseTextbookToc("Fractions .... 80-69")).toEqual([]);
  });

  it("completeness and row stats understand OBJECTIVES / T/L AIDS headers", () => {
    const content = [
      "| WK | LSN | STRAND | SUB-STRAND | OBJECTIVES | ACTIVITIES | KEY INQUIRY Q. | T/L AIDS | ASSESSMENT | REMARKS |",
      "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
      "| 1 | 1 | Numbers | Fractions | Identify fractions | Pair work | Why? |  | Oral questions |  |",
      "| 1 | 2 | Numbers | Fractions | Identify fractions | Pair work | Why? | Counters | Oral questions |  |",
    ].join("\n");
    const checks = schemeCompleteness(content);
    expect(checks.find(item => item.label === "Specific learning outcomes")?.passed).toBe(true);
    expect(checks.find(item => item.label === "Learning resources")?.passed).toBe(true);
    expect(schemeRowStats(content)).toEqual({ lessons: 2, rows: 2, weeks: 1, duplicates: 0, emptyResources: 1 });
  });

  it("sanitiser strips signatory/profile instructions from documents", () => {
    const cleaned = sanitizeGeneratedContent("Teacher: Achieng · Signatories: Off — change these in Profile → Scheme Preferences");
    expect(cleaned).not.toMatch(/Signatories|Profile/);
  });

  it("scheme engine honours lesson frequency and starting week from the workspace", () => {
    const result = generateAutomaticScheme(schemeInput(
      "Selected strands: Numbers. Selected topics/sub-strands: Fractions, decimals and percentages. Academic year: 2027. Lesson frequency: 2 per week; lesson duration: 40 minutes. Schedule begins at week 3, lesson 1, and ends at week 4, lesson 2.",
    ));
    expect(result.content).toContain("| 3 | 1 | Numbers | Fractions, decimals and percentages |");
    expect(result.content).toContain("| 4 | 2 |");
    expect(result.content).not.toContain("| 1 | 1 |");
    expect(result.content).not.toContain("Your name");
    expect(result.content).not.toContain("Your school");
    expect(result.content).not.toMatch(/Signatories/);
  });

  it("scheme engine uses manual unit pages and exact strand-topic mapping", () => {
    const result = generateAutomaticScheme(schemeInput(
      "Selected strands: Numbers; Measurement. Selected topics/sub-strands: Fractions; Length. Strand topic map: Numbers=Fractions;;Measurement=Length. Selected textbook(s): KLB Visionary Mathematics Grade 5 (KLB). Textbook page(s)/reference range: Unit 2, pp. 45–47. Lesson frequency: 1 per week; lesson duration: 40 minutes. Schedule begins at week 1, lesson 1.",
    ));
    expect(result.content).toContain("KLB Visionary Mathematics Grade 5 (KLB), pp. 45–47");
    expect(result.content).toMatch(/\| Measurement \| Length \|/);
  });

  it("annual teaching plans get their own title", () => {
    const result = generateAutomaticScheme({ ...schemeInput("Selected strands: Numbers. Selected topics/sub-strands: Fractions."), docType: "Annual Teaching Plans" });
    expect(result.content).toContain("# ANNUAL TEACHING PLAN");
  });

  it("lesson schedule starts at the chosen week with contiguous topic blocks", () => {
    const context = parseLessonContext(
      "Selected strands: Numbers. Selected topics/sub-strands: Fractions; Decimals. Academic year: 2027. Schedule begins at week 5, lesson 1.",
      "Mathematics",
    );
    expect(context.startWeek).toBe(5);
    expect(context.academicYear).toBe("2027");
    const slots = lessonSchedule(
      { level: "Primary School", grade: "Grade 5", subject: "Mathematics", term: "Term 1", weeks: 2, teacher: "", school: "", docType: "Lesson Plans", additionalInstructions: "", lessonsPerWeek: 2 },
      context,
    );
    expect(slots.map(slot => [slot.week, slot.topic])).toEqual([[5, "Fractions"], [5, "Fractions"], [6, "Decimals"], [6, "Decimals"]]);
  });

  it("lesson documents use the selected academic year, not placeholders", () => {
    const content = generateLessonDocument({
      level: "Primary School", grade: "Grade 5", subject: "Mathematics", term: "Term 1", weeks: 1,
      teacher: "Your name", school: "Your school", docType: "Lesson Plans", lessonsPerWeek: 1,
      additionalInstructions: "Selected strands: Numbers. Selected topics/sub-strands: Fractions. Academic year: 2028.",
    });
    expect(content).toContain("2028");
    expect(content).not.toContain("Your name");
    expect(content).not.toContain("Your school");
  });

  it("offline documents cover all teaching weeks and the selected year", () => {
    const content = generateOfflineDocumentResource({
      level: "Junior School", grade: "Grade 7", subject: "Mathematics", term: "Term 1", weeks: 20,
      teacher: "Your name", school: "Your school", docType: "Records of Work",
      additionalInstructions: "Selected topics/sub-strands: Integers. Academic year: 2028.",
    });
    expect(content).toContain("| 20 |");
    expect(content).toContain("2028");
    expect(content).not.toContain("Your school");
  });

  it("PDF keeps maths symbols readable, caps filenames, masks receipt phone", () => {
    const pdf = createPdfBuffer({ title: "Maths", content: "# Fractions\n3 × 4 ≤ 12 → check ÷ 2" }).toString("latin1");
    expect(pdf).toContain("3 x 4 <= 12 -> check / 2");
    expect(safePdfFileName("a".repeat(200))).toHaveLength(94);
    const receipt = verifiedReceiptMarkdown({ purchaseId: 7, amountKes: 100, phoneNumber: "254712345678" });
    expect(receipt).not.toContain("254712345678");
    expect(receipt).toContain("254••••678");
  });
});
