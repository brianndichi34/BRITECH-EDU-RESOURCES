import { describe, it, expect } from "vitest";
import { VERIFIED_KNEC_PAST_PAPERS } from "../shared/knecPastPapers";
import { PAST_PAPER_ALLOWLIST, isAllowlisted } from "./_core/pastPaperSearch";
const NEW_HOSTS=["akiliguide.com","kenyaeduhub.kesug.com","newsblaze.co.ke","www.freekcsepastpapers.com","mwalimufocus.co.ke","www.exams.co.ke","freeexams.co.ke","mwalimuease.com","quizmaster.co.ke","teachermwangi.site"];
describe("10 additional KNEC sources",()=>{
 it("catalogue + allowlist cover all 10, honest labels",()=>{
  for(const h of NEW_HOSTS){ expect(VERIFIED_KNEC_PAST_PAPERS.some(p=>new URL(p.sourceUrl).hostname===h),h).toBe(true); expect(isAllowlisted(`https://${h}/x`),h).toBe(true); }
  expect(PAST_PAPER_ALLOWLIST.length).toBeGreaterThan(25);
  const q=VERIFIED_KNEC_PAST_PAPERS.find(p=>p.id.includes("quizmaster"))!; expect(q.title).toMatch(/not real KNEC/);
  const g=VERIFIED_KNEC_PAST_PAPERS.find(p=>p.id.includes("mwalimuease"))!; expect(g.sourceName).toMatch(/guide/);
 });
});
