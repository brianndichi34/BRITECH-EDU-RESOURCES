/* Official KNEC preview proxy: PDF is fetched server-side from an
   allowlisted source and returned as a page-limited preview inside
   BRITECH. Source/Drive URLs never reach the browser, so there is no
   external download pointer before payment. */
import { PDFDocument } from "pdf-lib";
import { isAllowlisted, searchPastPapersOnline, type FoundPaper, type PastPaperSearchResult } from "./pastPaperSearch";
import { officialKnecTitle, type OfficialKnecSelection } from "../../shared/knecPastPapers";

const EXTRA_REDIRECT_HOSTS = ["drive.usercontent.google.com", "docs.google.com"];
const MAX_PDF_BYTES = 25 * 1024 * 1024;

export function driveFileId(url: string): string | null {
  const m = /drive\.google\.com\/file\/d\/([^/]+)/.exec(url) || /drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([^&]+)/.exec(url);
  return m ? decodeURIComponent(m[1]) : null;
}
/** Server-only fetch URL for a found paper (Drive -> direct download). */
export function officialFetchUrl(url: string): string {
  const id = driveFileId(url);
  if (id) return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(id)}`;
  return url.split("#")[0];
}
function fetchAllowed(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && (isAllowlisted(url) || EXTRA_REDIRECT_HOSTS.includes(u.hostname.toLowerCase()));
  } catch { return false; }
}
export async function fetchOfficialPdf(url: string, fetchFn: typeof fetch = fetch): Promise<Buffer> {
  let current = officialFetchUrl(url);
  for (let hop = 0; hop <= 5; hop++) {
    if (!fetchAllowed(current)) throw new Error("Official paper source is not allowlisted.");
    const res = await fetchFn(current, { redirect: "manual", signal: AbortSignal.timeout(20000),
      headers: { "User-Agent": "BRITECH-Edu-Resources/1.0 (+https://schemes.briantech.eu.cc)", Accept: "application/pdf" } });
    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const loc = res.headers.get("location");
      if (!loc) throw new Error("Official paper redirect failed.");
      current = new URL(loc, current).toString();
      continue;
    }
    if (!res.ok) throw new Error(`Official paper fetch failed (HTTP ${res.status}).`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_PDF_BYTES) throw new Error("Official paper PDF is too large to preview.");
    if (!buf.subarray(0, 5).equals(Buffer.from("%PDF-"))) throw new Error("Official source did not return a PDF.");
    return buf;
  }
  throw new Error("Official paper redirected too many times.");
}

/** Limit a PDF to the first `percent` of pages. Primary route copies the
 *  kept pages into a fresh document with pdf-lib, which handles compressed
 *  object streams and nested page trees (the 2026 KJSEA Mathematics scan
 *  has no plain /Pages tree, so the old in-place rewrite returned null and
 *  the preview failed). Falls back to the in-place /Kids rewrite for
 *  simple PDFs pdf-lib cannot parse. Returns null only when neither route
 *  can limit safely — caller must then NOT send the full PDF. */
export async function truncatePdfPages(pdf: Buffer, percent = 75): Promise<{ pdf: Buffer; totalPages: number; shownPages: number } | null> {
  try {
    const src = await PDFDocument.load(pdf, { ignoreEncryption: false });
    const total = src.getPageCount();
    if (total < 1) return null;
    let shown = Math.max(1, Math.min(total, Math.floor(total * percent / 100)));
    if (percent < 100 && total > 1) shown = Math.min(shown, total - 1); // never preview the final page unpaid
    if (shown >= total && percent >= 100) return { pdf, totalPages: total, shownPages: total };
    const out = await PDFDocument.create();
    const pages = await out.copyPages(src, Array.from({ length: shown }, (_, i) => i));
    for (const page of pages) out.addPage(page);
    return { pdf: Buffer.from(await out.save()), totalPages: total, shownPages: shown };
  } catch { /* fall through to in-place rewrite */ }
  return truncatePdfPagesInPlace(pdf, percent);
}

function truncatePdfPagesInPlace(pdf: Buffer, percent = 75): { pdf: Buffer; totalPages: number; shownPages: number } | null {
  const text = pdf.toString("latin1");
  const pagesRe = /\/Type\s*\/Pages\b/g;
  let best: { kidsStart: number; kidsEnd: number; kids: string[]; countAt: number; countLen: number; total: number } | null = null;
  let m: RegExpExecArray | null;
  while ((m = pagesRe.exec(text))) {
    const window = text.slice(m.index, m.index + 4000);
    const kids = /\/Kids\s*\[([^\]]*)\]/.exec(window);
    const count = /\/Count\s+(\d+)/.exec(window);
    if (!kids || !count) continue;
    const refs = kids[1].match(/\d+\s+\d+\s+R/g) ?? [];
    const total = Number(count[1]);
    if (!refs.length || total < 1) continue;
    if (!best || total > best.total) best = {
      kidsStart: m.index + kids.index, kidsEnd: m.index + kids.index + kids[0].length,
      kids: refs, countAt: m.index + count.index, countLen: count[0].length, total,
    };
  }
  if (!best) return null;
  const shown = Math.max(1, Math.min(best.total, Math.floor(best.total * percent / 100))); // 75% of 16 = 12, never round up past the gate
  if (shown >= best.total && percent >= 100) return { pdf, totalPages: best.total, shownPages: best.total };
  const kept = best.kids.slice(0, Math.min(shown, best.kids.length));
  if (!kept.length) return null;
  const out = Buffer.from(pdf);
  const newKids = `/Kids [${kept.join(" ")}]`;
  const oldLen = best.kidsEnd - best.kidsStart;
  if (newKids.length > oldLen) return null;
  out.write(newKids + " ".repeat(oldLen - newKids.length), best.kidsStart, "latin1");
  const newCount = `/Count ${kept.length}`;
  if (newCount.length > best.countLen) return null;
  out.write(newCount + " ".repeat(best.countLen - newCount.length), best.countAt, "latin1");
  return { pdf: out, totalPages: best.total, shownPages: kept.length };
}

const cleanSource = (s: string) => s.replace(/\s+via Google Drive$/i, "").replace(/\s*→.*$/, "");
/** Strip every external URL from a search result before it reaches the
 *  browser: no Drive links, no open-at-source, no download pointer. */
export function sanitizeSearchForClient<T extends PastPaperSearchResult>(result: T): T {
  const clean = (f: FoundPaper | null) => f ? {
    id: f.id, title: f.title, level: f.level, year: f.year, area: f.area,
    sourceName: cleanSource(f.sourceName), kind: f.kind, score: f.score, aiScore: f.aiScore,
    official: f.official, officialLabel: f.officialLabel?.replace(/\s+via Google Drive/i, ""),
    verified: f.verified, classification: f.classification, documentKind: f.documentKind,
    note: f.official ? "Official KNEC paper preview opens inside BRITECH. Full download unlocks in the Download tab after payment (admin free)."
      : "Found online — preview inside BRITECH; full download unlocks in the Download tab after payment (admin free).",
  } : null;
  return {
    ...result,
    found: result.found.map(f => clean(f)),
    markingSchemes: result.markingSchemes.map(f => clean(f)),
    primaryOfficial: clean(result.primaryOfficial),
    primaryOfficials: (result.primaryOfficials ?? []).map(f => clean(f)),
    searchedSources: result.searchedSources.map(s => ({ name: cleanSource(s.name), ok: s.ok, links: s.links })),
    note: result.primaryOfficial
      ? `Official KNEC ${result.query.levelKey} ${result.query.year} ${result.query.area} found — preview opens inside BRITECH from page 1; clean copy preferred without source-watermark badge (blue-yellow diamond is not KNEC; official crest is circular lions/MITIHANI + QR where present). No external download before payment.`
      : result.note.replace(/https?:\/\/\S+/g, "").replace(/embedded from source|opens? (?:free )?at source|link-out/gi, "inside BRITECH"),
  } as unknown as T;
}

/** Full official PDF(s) for paid download / email copy. Bundle adds the
 *  matching official marking scheme. Throws if no official paper verified. */
export async function fetchOfficialKnecPdfs(sel: OfficialKnecSelection): Promise<Array<{ fileName: string; pdf: Buffer }>> {
  const all = async (mode: "papers" | "answers") => {
    const result = await searchPastPapersOnline({ levelKey: sel.levelKey as any, area: sel.area, year: sel.year, mode });
    const officials = result.primaryOfficials?.length ? result.primaryOfficials : result.primaryOfficial ? [result.primaryOfficial] : [];
    if (!officials.length) throw new Error(`No official KNEC ${mode === "answers" ? "marking scheme" : "paper"} verified yet for ${sel.levelKey} ${sel.year} ${sel.area}.`);
    // Paper 1/2/3 all included, even when only one was selected.
    const files: Array<{ fileName: string; pdf: Buffer }> = [];
    for (const [i, official] of officials.entries()) {
      try {
        const pdf = await fetchOfficialPdf(official.url);
        if (files.some(f => Math.abs(f.pdf.length - pdf.length) < 2048)) continue;
        const suffix = officials.length > 1 ? `-Paper-${i + 1}` : "";
        files.push({ fileName: officialKnecTitle({ ...sel, mode, bundle: false }).replace(/[^a-zA-Z0-9]+/g, "-") + suffix + ".pdf", pdf });
      } catch { if (!files.length && i === officials.length - 1) throw new Error("Official paper download could not be prepared. Retry shortly."); }
    }
    return files;
  };
  const files = await all(sel.mode);
  if (sel.bundle && sel.mode === "papers") { try { files.push(...await all("answers")); } catch { /* paper still delivered */ } }
  return files;
}
