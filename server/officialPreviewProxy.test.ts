import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { driveFileId, officialFetchUrl, truncatePdfPages, sanitizeSearchForClient, fetchOfficialPdf } from "./_core/officialPaperPreview";

const syntheticPdf = (pages: number) => Buffer.from(
  `%PDF-1.4\n1 0 obj << /Type /Pages /Kids [${Array.from({length:pages},(_,i)=>`${i+2} 0 R`).join(" ")}] /Count ${pages} >> endobj\n%%EOF`, "latin1");

describe("official KNEC preview proxy (no Drive download leak)", () => {
  it("Drive links become server-only fetch URLs", () => {
    expect(driveFileId("https://drive.google.com/file/d/ABC123/view")).toBe("ABC123");
    expect(officialFetchUrl("https://drive.google.com/file/d/ABC123/view")).toContain("uc?export=download&id=ABC123");
  });
  it("preview is limited to 75% of pages", async () => {
    const pdf = syntheticPdf(16);
    const limited = (await truncatePdfPages(pdf, 75))!;
    expect(limited.totalPages).toBe(16); expect(limited.shownPages).toBe(12);
    expect(await truncatePdfPages(Buffer.from("%PDF-1.4 compressed"), 75)).toBeNull();
  });
  it("compressed object-stream PDFs preview too (2026 KJSEA Mathematics scan)", async () => {
    const { PDFDocument } = await import("pdf-lib");
    const doc = await PDFDocument.create();
    for (let i = 0; i < 16; i++) doc.addPage([595, 842]);
    const compressed = Buffer.from(await doc.save({ useObjectStreams: true }));
    expect(compressed.toString("latin1")).not.toContain("/Type /Pages");
    const limited = (await truncatePdfPages(compressed, 75))!;
    expect(limited.totalPages).toBe(16); expect(limited.shownPages).toBe(12);
    const reopened = await PDFDocument.load(limited.pdf);
    expect(reopened.getPageCount()).toBe(12);
  });
  it("search result sent to browser has no external URLs", () => {
    const result: any = { query:{levelKey:"KJSEA",area:"Mathematics",year:"2025",mode:"papers"},
      found:[{id:"1",title:"Official",level:"Junior",year:"2025",area:"Mathematics",sourceName:"arena.co.ke via Google Drive",
        url:"https://drive.google.com/file/d/ABC/view",embedUrl:"https://drive.google.com/file/d/ABC/preview",markingSchemeUrl:"https://drive.google.com/file/d/DEF/view",
        kind:"found-link",score:99,official:true,classification:"official",documentKind:"question-paper",note:"x"}],
      markingSchemes:[], primaryOfficial:null, searchedSources:[{name:"arena.co.ke",url:"https://arena.co.ke/x",ok:true,links:1}],
      ai:{available:0,providers:[],ranked:false,note:""}, note:"" };
    result.primaryOfficial = result.found[0];
    const clean = JSON.stringify(sanitizeSearchForClient(result));
    expect(clean).not.toContain("drive.google.com"); expect(clean).not.toContain("arena.co.ke/x");
    expect(clean).not.toContain("embedUrl"); expect(clean).toContain("inside BRITECH");
  });
  it("fetch validates PDF magic and allowlist", async () => {
    const okFetch = async () => new Response(syntheticPdf(4), { status: 200 });
    await expect(fetchOfficialPdf("https://arena.co.ke/paper.pdf", okFetch as any)).resolves.toBeInstanceOf(Buffer);
    await expect(fetchOfficialPdf("https://evil.example/paper.pdf", okFetch as any)).rejects.toThrow(/allowlisted/);
  });
  it("UI has no Drive/external official links", () => {
    for (const f of ["client/src/pages/Home.tsx","client/src/components/RealKnecPastPapers.tsx","client/src/components/OfficialKnecPreview.tsx"]) {
      const src = readFileSync(f, "utf8");
      expect(src, f).not.toContain("drive.google.com");
      expect(src, f).not.toContain("Open official question"); expect(src, f).not.toContain("Open official marking");
      expect(src, f).not.toContain("embedUrl");
    }
    const official = readFileSync("client/src/components/OfficialKnecPreview.tsx","utf8");
    expect(official).toContain("PdfCanvasPreview"); // canvas in-page, no iframe toolbar/download
    expect(official).not.toContain("<iframe"); expect(official).not.toContain("createObjectURL");
  });
});
