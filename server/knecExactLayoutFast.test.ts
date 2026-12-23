import { describe, expect, it } from "vitest";
import { generateAssessmentDocument } from "../shared/assessmentEngine";
import { createPdfBuffer, isExamDocument, purchasedDocumentPdfOptions } from "./_core/pdf";
import { clearPastPaperSearchCache, embeddablePaperUrl, searchPastPapersOnline } from "./_core/pastPaperSearch";

const input = { level: "Junior Secondary", grade: "Grade 9", subject: "Mathematics", docType: "KNEC Past Paper Practice", term: "Term 1", weeks: 12, teacher: "", school: "", additionalInstructions: "Topics: Whole numbers; Fractions" } as any;

describe("exact KNEC layout", () => {
  const doc = generateAssessmentDocument(input);
  it("cover has candidate/index/school/date/paper code/time/instructions", () => {
    for (const t of ["KENYA JUNIOR SCHOOL EDUCATION ASSESSMENT (KJSEA)", "903/1 MATHEMATICS", "Candidate's Name:", "Index No.:", "School:", "Date:", "Paper code: 903/1", "Time: 2 hours", "INSTRUCTIONS TO CANDIDATES", "marks is given in brackets", "not an official KNEC past paper"])
      expect(doc).toContain(t);
  });
  it("sections, marks in brackets, answer lines, END OF PAPER before blueprint/marking", () => {
    expect(doc).toContain("Section A — Multiple-choice questions (20 marks)");
    expect(doc).toContain("Section B — Structured questions (80 marks)");
    expect(doc).toMatch(/\(1 mark\)/);
    expect(doc).toContain("________________________________________________________________________");
    expect(doc.indexOf("END OF PAPER")).toBeLessThan(doc.indexOf("Assessment blueprint"));
    expect(doc.indexOf("Section A")).toBeLessThan(doc.indexOf("Assessment blueprint"));
  });
  it("PDF uses exam variant with Turn over / last page footer, no duplicate title", () => {
    expect(isExamDocument("KNEC Past Paper Practice", doc)).toBe(true);
    const opts = purchasedDocumentPdfOptions({ documentType: "KNEC Past Paper Practice", title: "X", grade: "Grade 9", subject: "Mathematics", content: doc });
    expect(opts.variant).toBe("exam"); expect(opts.title).toBe("");
    const pdf = createPdfBuffer(opts).toString("latin1");
    expect(pdf).toContain("NOT AN OFFICIAL KNEC PAPER");
    expect(pdf).toContain("Turn over");
    expect(pdf).toContain("This is the last printed page.");
    expect(pdf).toContain("Candidate's Name:");
    expect(pdf).toContain("1. Answer all questions");
  });
});

describe("fast parallel search + embed", () => {
  it("embeddable direct PDF and Drive links only", () => {
    expect(embeddablePaperUrl("https://arena.co.ke/paper.pdf")).toBe("https://arena.co.ke/paper.pdf#page=1");
    expect(embeddablePaperUrl("https://drive.google.com/file/d/ABC123/view")).toBe("https://drive.google.com/file/d/ABC123/preview#page=1");
    expect(embeddablePaperUrl("https://teacher.co.ke/page")).toBeUndefined();
  });
  it("caches search results (second call instant, no refetch)", async () => {
    clearPastPaperSearchCache();
    let fetches = 0;
    const fetchFn = (async (url: any) => { fetches++; return { ok: true, url: String(url), arrayBuffer: async () => new TextEncoder().encode("<html></html>").buffer }; }) as any;
    const realFetch = globalThis.fetch;
    globalThis.fetch = fetchFn;
    try {
      const a = await searchPastPapersOnline({ levelKey: "KJSEA", area: "Mathematics", year: "2025" }, { useAi: false });
      const n = fetches;
      const b = await searchPastPapersOnline({ levelKey: "KJSEA", area: "Mathematics", year: "2025" }, { useAi: false });
      expect(a.found.length).toBeGreaterThan(0);
      expect(b.cached).toBe(true);
      expect(fetches).toBe(n); // no refetch on repeat click
    } finally { globalThis.fetch = realFetch; }

  });
});
