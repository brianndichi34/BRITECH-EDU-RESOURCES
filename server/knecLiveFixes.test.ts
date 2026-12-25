import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { truncatePdfPages } from "./_core/officialPaperPreview";
const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),"utf8");
function pdf(pages:number){const kids=Array.from({length:pages},(_,i)=>`${i+3} 0 R`).join(" ");return Buffer.from(`%PDF-1.4\n1 0 obj<</Type/Pages/Kids[${kids}]/Count ${pages}>>endobj\n%%EOF`);}
describe("KNEC live fixes",()=>{
 it("75% of 16 pages is exactly 12, from page 1",async()=>{const l=(await truncatePdfPages(pdf(16),75))!;expect(l.shownPages).toBe(12);expect(l.totalPages).toBe(16);expect((await truncatePdfPages(pdf(10),75))!.shownPages).toBe(7);});
 it("consistent cover/75% wording, no scheme wording for official",()=>{const home=read("client/src/pages/Home.tsx"),off=read("client/src/components/OfficialKnecPreview.tsx");
   expect(home).not.toContain("like schemes");expect(home).toContain("75% of pages before payment");expect(home).toContain("not a scheme of work");
   expect(off).toContain("starting at page 1 of the official paper file");expect(off).toContain("of ${file.preview.totalPages} pages");});
 it("no Copy button in KNEC preview, stale cleared on switch, mobile payment CSS",()=>{const home=read("client/src/pages/Home.tsx"),css=read("client/src/index.css");
   expect(home).toContain("{!knecPreviewMode && <button onClick={copyDocument}");
   expect(home).toContain("clearStaleKnecPreview");expect(home).toContain('switchDashboardView("pastpapers")');
   expect(css).toContain("roomy mobile layout");expect(css).toContain(".payment-box input{height:48px");});
});
