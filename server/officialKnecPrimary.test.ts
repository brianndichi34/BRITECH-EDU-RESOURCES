import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { classifyPaperText, extractPaperLinks, scoreMatch, searchPastPapersOnline } from "./_core/pastPaperSearch";
const html=`<h2>OFFICIAL KJSEA 2025 ASSESSMENT PAPERS</h2><p>Mathematics 2025</p><a href="https://drive.google.com/file/d/official1/view">Download</a><p>Mathematics 2025 Sample Paper</p><a href="https://arena.co.ke/sample.pdf">KJSEA 2025 Mathematics Sample Paper</a>`;
describe("official KNEC primary",()=>{
 it("classifies and ranks official above sample/prediction",()=>{
  expect(classifyPaperText("Official KJSEA 2025 paper")).toBe("official");
  expect(classifyPaperText("KJSEA sample paper")).toBe("sample");
  expect(scoreMatch("KJSEA 2025 Mathematics official paper",{levelKey:"KJSEA",area:"Mathematics",year:"2025"})).toBeGreaterThan(scoreMatch("KJSEA 2025 Mathematics sample paper",{levelKey:"KJSEA",area:"Mathematics",year:"2025"})+80);
  const links=extractPaperLinks(html,"https://arena.co.ke/x/",{levelKey:"KJSEA",area:"Mathematics",year:"2025"});
  expect(links[0].official).toBe(true); expect(links[0].embedUrl).toContain("/preview");
 });
 it("search primaryOfficial first, samples rejected when official exists",async()=>{
  const fetchFn=vi.fn(async(url:any)=>({ok:true,status:200,url:String(url),arrayBuffer:async()=>new TextEncoder().encode(html).buffer})) as unknown as typeof fetch;
  const r=await searchPastPapersOnline({levelKey:"KJSEA",area:"Mathematics",year:"2025"},{fetchFn,useAi:false});
  expect(r.primaryOfficial?.official).toBe(true);
  expect(r.found[0]).toBe(r.primaryOfficial);
  expect(r.found.some(f=>f.classification==="sample")).toBe(false);
  expect(r.note).toMatch(/Official KNEC/);
 });
 it("UI official primary inside BRITECH, practice fallback",()=>{
  const home=readFileSync("client/src/pages/Home.tsx","utf8");
  expect(home).toContain("Official KNEC paper");
  expect(home).toContain("blue-yellow diamond"); expect(home).toContain("circular with lions and MITIHANI"); expect(home).toContain("no external download");
  expect(home.indexOf("official-knec-primary")).toBeLessThan(home.indexOf("knec-found-below-preview"));
  expect(readFileSync("client/src/components/RealKnecPastPapers.tsx","utf8")).toContain("OFFICIAL KNEC paper first");
 });
});
