import { describe, expect, it, vi, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { extractPaperLinks, isAllowlisted, scoreMatch, searchPastPapersOnline } from "./_core/pastPaperSearch";
import { AI_PROVIDER_CATALOG } from "../shared/aiPolish";

const arenaHtml = `<html><body>
<h2>KNEC GRADE 9 OFFICIAL KJSEA 2025 ASSESSMENT PAPERS WITH ANSWERS</h2>
<p><strong>Mathematics</strong> <strong>2025</strong></p>
<a href="https://drive.google.com/file/d/abc123/view">Download</a>
<p><strong>Agriculture</strong> <strong>2025</strong></p>
<a href="https://drive.google.com/file/d/def456/view">Download</a>
<p><strong>Mathematics</strong> <strong>2024</strong></p>
<a href="https://drive.google.com/file/d/old999/view">Download</a>
<a href="https://evil.example.com/kjsea-2025-mathematics.pdf">KJSEA 2025 Mathematics</a>
<p>2026 KJSEA Mathematics Prediction Most Likely (Leak)</p>
<a href="https://kjsea.co.ke/prediction">Download</a>
</body></html>`;

const mockFetch = (html: string) => vi.fn(async (url: any) => ({
  ok: true, status: 200, url: String(url),
  arrayBuffer: async () => new TextEncoder().encode(html).buffer,
})) as unknown as typeof fetch;

describe("past paper online search", () => {
  afterEach(() => { for (const p of AI_PROVIDER_CATALOG) delete process.env[p.keyEnv]; vi.restoreAllMocks(); });

  it("allowlist blocks unknown domains", () => {
    expect(isAllowlisted("https://arena.co.ke/x")).toBe(true);
    expect(isAllowlisted("https://drive.google.com/file/d/x")).toBe(true);
    expect(isAllowlisted("https://evil.example.com/x.pdf")).toBe(false);
  });

  it("extracts only matching year+area links, drops predictions and off-allowlist", () => {
    const links = extractPaperLinks(arenaHtml, "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", { levelKey: "KJSEA", area: "Mathematics", year: "2025" });
    expect(links.map(l => l.url)).toContain("https://drive.google.com/file/d/abc123/view");
    expect(links.map(l => l.url)).not.toContain("https://drive.google.com/file/d/def456/view");
    expect(links.map(l => l.url)).not.toContain("https://drive.google.com/file/d/old999/view");
    expect(links.some(l => l.url.includes("evil"))).toBe(false);
    expect(scoreMatch("KJSEA 2026 Mathematics Prediction Leak", { levelKey: "KJSEA", area: "Mathematics", year: "2026" })).toBeLessThan(scoreMatch("KJSEA 2026 Mathematics past paper", { levelKey: "KJSEA", area: "Mathematics", year: "2026" }));
  });

  it("search merges catalogue + found links, engine ranking when no AI available", async () => {
    const result = await searchPastPapersOnline({ levelKey: "KJSEA", area: "Mathematics", year: "2025" }, { fetchFn: mockFetch(arenaHtml) });
    expect(result.found.length).toBeGreaterThan(3);
    expect(result.found.some(f => f.url.includes("drive.google.com/file/d/abc123"))).toBe(true);
    expect(result.found.some(f => f.kind === "catalogue")).toBe(true);
    expect(result.markingSchemes.length).toBeGreaterThan(0);
    expect(result.ai.available).toBe(0);
    expect(result.ai.note).toMatch(/engine ranking/);
    expect(result.searchedSources.length).toBeGreaterThan(0);
  });

  it("all available AIs rank in parallel and scores merge", async () => {
    process.env.GEMINI_API_KEY = "test-gemini"; process.env.COHERE_API_KEY = "test-cohere";
    const fetchFn = vi.fn(async (url: any, init?: any) => {
      const u = String(url);
      if (u.includes("generativelanguage") || u.includes("cohere")) {
        const body = JSON.parse(init.body);
        const prompt = JSON.stringify(body);
        const ids = [...prompt.matchAll(/id=([A-Za-z0-9\-_]+)/g)].map(m => m[1]);
        const scores = Object.fromEntries(ids.map((id, i) => [id, 95 - i]));
        const text = JSON.stringify({ scores });
        return { ok: true, status: 200, url: u, json: async () => u.includes("generativelanguage") ? { candidates: [{ content: { parts: [{ text }] } }] } : { choices: [{ message: { content: text } }] }, text: async () => text };
      }
      return { ok: true, status: 200, url: u, arrayBuffer: async () => new TextEncoder().encode(arenaHtml).buffer };
    }) as unknown as typeof fetch;
    vi.stubGlobal("fetch", fetchFn);
    const result = await searchPastPapersOnline({ levelKey: "KJSEA", area: "Mathematics", year: "2025" }, { fetchFn });
    vi.unstubAllGlobals();
    expect(result.ai.available).toBe(2);
    expect(result.ai.ranked).toBe(true);
    expect(result.found[0].aiScore).toBeTypeOf("number");
  });

  it("UI: Generate searches online, official only", () => {
    const ui = readFileSync("client/src/components/RealKnecPastPapers.tsx", "utf8");
    const home = readFileSync("client/src/pages/Home.tsx", "utf8");
    const routers = readFileSync("server/routers.ts", "utf8");
    expect(ui).toContain("Searching online for official");
    expect(ui).toContain("Found online");
    expect(ui).not.toContain("Generate BRITECH");
    expect(ui.indexOf("Found online")).toBeLessThan(ui.indexOf("Self-mark"));
    expect(home).toContain("OFFICIAL ONLY");
    expect(routers).toContain("searchOnline");
  });
});

describe("Arena subject-list classification (Agriculture 2026 regression)", () => {
  it("subject far below the official-papers heading is a question paper, not unknown", () => {
    const subjects = ["Mathematics", "English Language", "English (Composition & Literature)", "Kiswahili Lugha",
      "Kiswahili (Insha na Fasihi)", "Integrated Science"];
    const list = subjects.map((s, i) =>
      `<p>${s} 2026 <a href="https://drive.google.com/uc?export=download&id=subj${i}">Download</a></p>`).join("");
    const html = `<html><body><h2>KNEC GRADE 9 OFFICIAL KJSEA 2026 ASSESSMENT PAPERS WITH ANSWERS</h2>${list}
      <p>Agriculture 2026 <a href="https://drive.google.com/uc?export=download&id=agric2026">Download</a></p>
      <p>Pre-Technical Studies 2026 <a href="https://drive.google.com/uc?export=download&id=pretech2026">Download</a></p>
      <p>KJSEA 2026 COMPREHENSIVE MARKING SCHEME <a href="https://drive.google.com/uc?export=download&id=scheme2026">Download</a></p>
      <p>KJSEA 2026 KNEC REVISED EXAM TIMETABLE <a href="https://drive.google.com/uc?export=download&id=timetable2026">Download</a></p>
      </body></html>`;
    const links = extractPaperLinks(html, "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/",
      { levelKey: "KJSEA", area: "Agriculture & Nutrition", year: "2026" });
    const agric = links.find(l => l.url.includes("agric2026"));
    expect(agric).toBeTruthy();
    expect(agric!.official).toBe(true);
    expect(agric!.documentKind).toBe("question-paper");
    expect(links.some(l => l.url.includes("scheme2026") && l.documentKind === "question-paper")).toBe(false);
    const scheme = links.find(l => l.url.includes("scheme2026"));
    expect(scheme?.documentKind).toBe("marking-scheme");
    expect(scheme?.official).toBe(true);
    expect(scheme?.title).toContain("Comprehensive Marking Scheme");
    expect(links.some(l => l.url.includes("timetable2026"))).toBe(false);
  });
  it("a 2025 filename uploaded in 2026 is never a 2026 paper", () => {
    const html = `<h2>KJSEA 2026 Agriculture</h2>
      <a href="https://competencebased.com/wp-content/uploads/2026/07/2025-agriculture-and-nutrition-kjsea-past-paper-marking-scheme.pdf">Agriculture 2026 Download</a>
      <a href="https://competencebased.com/wp-content/uploads/2026/07/2026-agriculture-kjsea-past-paper.pdf">Agriculture 2026 Download</a>`;
    const links = extractPaperLinks(html, "https://competencebased.com/kjsea/", { levelKey: "KJSEA", area: "Agriculture & Nutrition", year: "2026" });
    expect(links.map(l => l.url)).toEqual(["https://competencebased.com/wp-content/uploads/2026/07/2026-agriculture-kjsea-past-paper.pdf"]);
  });
});

describe("year mismatch penalty", () => {
  it("2026 file ranks far below 2025 for a 2025 request and is dropped from links", async () => {
    const { yearMismatchPenalty } = await import("./_core/pastPaperSearch");
    expect(yearMismatchPenalty("KJSEA 2026 Mathematics paper", "2025")).toBe(-70);
    expect(yearMismatchPenalty("KJSEA 2025 Mathematics paper", "2025")).toBe(0);
    expect(scoreMatch("KJSEA 2026 Mathematics past paper download pdf", { levelKey: "KJSEA", area: "Mathematics", year: "2025" }))
      .toBeLessThan(scoreMatch("KJSEA 2025 Mathematics past paper", { levelKey: "KJSEA", area: "Mathematics", year: "2025" }) - 50);
    const html = `<h2>KJSEA 2025 Mathematics</h2><a href="https://arena.co.ke/kjsea-2026-mathematics.pdf">KJSEA 2026 Mathematics Download</a><a href="https://arena.co.ke/kjsea-2025-mathematics.pdf">KJSEA 2025 Mathematics Download</a>`;
    const links = extractPaperLinks(html, "https://arena.co.ke/papers/", { levelKey: "KJSEA", area: "Mathematics", year: "2025" });
    expect(links.map(l => l.url)).toEqual(["https://arena.co.ke/kjsea-2025-mathematics.pdf"]);
  });
  it("KNEC Generate goes straight to preview, final Generate not disabled by weeks", () => {
    const home = readFileSync("client/src/pages/Home.tsx", "utf8");
    expect(home).toContain("setKnecPreviewMode(true)");
    expect(home).toContain("Preview only — no wizard steps");
    expect(home).toContain("showGeneratedPreview()");
    expect(home).toContain("Generating your preview…");
    expect(home).not.toContain("|| !Number(weeks)}");
  });
});
