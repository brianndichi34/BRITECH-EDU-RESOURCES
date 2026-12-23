import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { classifyDocumentKind, embeddablePaperUrl, extractPaperLinks, honestSourceName, searchPastPapersOnline } from "./_core/pastPaperSearch";

describe("official KNEC label classification", () => {
  it("question paper under a marking-scheme heading is NOT labelled a scheme", () => {
    expect(classifyDocumentKind("KJSEA 2025 Mathematics Question Paper", "https://arena.co.ke/kjsea-2025-maths.pdf", "marking schemes answers")).toBe("question-paper");
    expect(classifyDocumentKind("Download", "https://drive.google.com/file/d/x/view", "official assessment papers with answers mathematics 2025")).toBe("question-paper");
  });
  it("marking scheme filename/anchor is a scheme even under a paper heading", () => {
    expect(classifyDocumentKind("Download", "https://teacher.co.ke/KJSEA_2025_Mathematics_Marking_Scheme.pdf", "question paper")).toBe("marking-scheme");
    expect(classifyDocumentKind("Marking Scheme", "https://drive.google.com/file/d/y/view", "mathematics question paper")).toBe("marking-scheme");
    expect(classifyDocumentKind("Paper & Marking Scheme", "https://arena.co.ke/collection/")).toBe("collection");
  });
  it("arena via Drive honest source + embed page 1", () => {
    expect(honestSourceName("https://arena.co.ke/papers/", "https://drive.google.com/file/d/abc/view")).toBe("arena.co.ke via Google Drive");
    expect(embeddablePaperUrl("https://drive.google.com/file/d/abc/view")).toBe("https://drive.google.com/file/d/abc/preview#page=1");
    expect(embeddablePaperUrl("https://teacher.co.ke/paper.pdf")).toBe("https://teacher.co.ke/paper.pdf#page=1");
  });
  it("answers mode primary is scheme, papers mode primary is question paper", async () => {
    const html = `<h2>OFFICIAL KJSEA 2025 ASSESSMENT PAPERS</h2><p>Mathematics 2025 Question Paper</p><a href="https://drive.google.com/file/d/qp1/view">Download</a><p>Mathematics 2025 Marking Scheme</p><a href="https://drive.google.com/file/d/ms1/view">Download</a>`;
    const fetchFn = vi.fn(async (url: any) => ({ ok: true, status: 200, url: String(url), arrayBuffer: async () => new TextEncoder().encode(html).buffer })) as unknown as typeof fetch;
    const papers = await searchPastPapersOnline({ levelKey: "KJSEA", area: "Mathematics", year: "2025", mode: "papers" }, { fetchFn, useAi: false });
    expect(papers.primaryOfficial?.documentKind).toBe("question-paper");
    expect(papers.primaryOfficial?.title).toMatch(/Question Paper/);
    expect(papers.primaryOfficial?.markingSchemeUrl).toBeUndefined();
    expect(papers.primaryOfficial?.sourceName).toMatch(/via Google Drive/);
    expect(papers.primaryOfficial?.embedUrl).toContain("#page=1");
    const answers = await searchPastPapersOnline({ levelKey: "KJSEA", area: "Mathematics", year: "2025", mode: "answers" }, { fetchFn, useAi: false });
    expect(answers.primaryOfficial?.documentKind).toBe("marking-scheme");
    expect(answers.primaryOfficial?.title).toMatch(/Marking Scheme/);
    expect(answers.markingSchemes.every(f => f.documentKind !== "question-paper")).toBe(true);
  });
  it("no residual Real papers wording; practice fallback collapsed", () => {
    for (const f of ["client/src/pages/Home.tsx", "client/src/components/RealKnecPastPapers.tsx", "client/src/components/AdminKnecPapers.tsx"])
      expect(readFileSync(f, "utf8")).not.toMatch(/Real papers|Real paper|real papers|real paper/);
    expect(readFileSync("client/src/pages/Home.tsx", "utf8")).toContain("practice-fallback-collapsed");
    expect(readFileSync("client/src/index.css", "utf8")).toContain(".practice-fallback-collapsed .pdf-canvas-scroll{max-height:300px}");
    expect(readFileSync("client/src/components/RealKnecPastPapers.tsx", "utf8")).toContain('mode: answersMode ? "answers" : "papers"');
  });
});
