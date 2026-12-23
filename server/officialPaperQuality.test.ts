import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileSizeQualityScore, paperQualityScore, searchPastPapersOnline, clearPastPaperSearchCache } from "./_core/pastPaperSearch";

describe("official paper quality ranking", () => {
  it("direct PDF from reputable collection beats Drive camera scan", () => {
    const clear = paperQualityScore("https://competencebased.com/papers/KJSEA-2025-Mathematics-903.pdf", "competencebased.com");
    const drive = paperQualityScore("https://drive.google.com/file/d/abc123/view", "arena.co.ke via Google Drive");
    const scan = paperQualityScore("https://teachermwangi.site/IMG_20251028-whatsapp-photo.pdf", "teachermwangi.site");
    expect(clear).toBeGreaterThan(drive + 20);
    expect(scan).toBeLessThan(clear);
  });
  it("clear size band beats tiny blurry and huge dumps", () => {
    expect(fileSizeQualityScore(2_000_000)).toBeGreaterThan(fileSizeQualityScore(80_000));
    expect(fileSizeQualityScore(2_000_000)).toBeGreaterThan(fileSizeQualityScore(40_000_000));
    expect(fileSizeQualityScore(undefined)).toBe(0);
  });
  it("primary official is the clear direct PDF, not the Drive scan", async () => {
    clearPastPaperSearchCache();
    const page = `<h1>Official KNEC KJSEA 2025 past papers</h1>
      <h2>Mathematics 2025</h2>
      <a href="https://drive.google.com/file/d/driveid123/view">KJSEA 2025 Mathematics question paper download</a>
      <a href="https://competencebased.com/papers/KJSEA-2025-Mathematics-903-Question-Paper.pdf">KJSEA 2025 Mathematics question paper PDF</a>`;
    const fetchFn = (async (url: any, init: any) => {
      if (init?.method === "HEAD") return { ok: true, url: String(url), headers: new Headers({ "content-length": String(url).includes("drive") ? "90000" : "2400000", "content-type": "application/pdf" }) };
      return { ok: true, url: String(url), arrayBuffer: async () => new TextEncoder().encode(page).buffer };
    }) as any;
    const catalogue = [{ id: "c1", level: "KJSEA Grade 9", year: "2025", subject: "Mathematics", title: "KJSEA 2025 Mathematics collection", sourceName: "CompetenceBased", sourceUrl: "https://competencebased.com/kjsea-2025", kind: "external-free", access: "Free" }] as any;
    const r = await searchPastPapersOnline({ levelKey: "KJSEA", area: "Mathematics", year: "2025" }, { fetchFn, catalogue, useAi: false });
    expect(r.primaryOfficial?.url).toContain("competencebased.com");
    expect(r.primaryOfficial?.fileSizeBytes).toBe(2400000);
  });
  it("clean copy without source watermark beats watermarked camera copy", () => {
    const clean = paperQualityScore("https://competencebased.com/papers/KJSEA-2025-Mathematics-clean-original.pdf", "competencebased.com");
    const marked = paperQualityScore("https://arena.co.ke/papers/KJSEA-2025-Mathematics-watermark-iphone11pro.pdf", "arena.co.ke");
    expect(clean).toBeGreaterThan(marked + 40);
  });
  it("BRITECH badge beside heading only; blue-yellow diamond is source watermark, official crest circular lions/MITIHANI", () => {
    const home = readFileSync("client/src/pages/Home.tsx", "utf8");
    expect(home).toContain('className="official-heading-badge" src="/brand/britech-icon.png" alt="BRITECH badge"');
    expect(home).toContain("blue-yellow diamond"); expect(home).toContain("MITIHANI"); expect(home).toContain("Clean copy preferred");
    expect(home).toContain("beside this heading only");
  });
});
