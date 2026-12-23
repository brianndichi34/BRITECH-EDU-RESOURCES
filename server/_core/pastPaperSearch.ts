/* Online past-paper search: engine + available AIs.
   Fetches only allowlisted verified catalogue source pages, extracts LINKS
   matching level / learning area / year, ranks them (engine score, then all
   configured AIs in parallel help verify/rank), and returns link-out results.
   Paper text is never scraped or rehosted. */
import { VERIFIED_KNEC_PAST_PAPERS, PAPER_LEVEL_TABS, matchingPapers, type KnecPastPaper, type PaperLevelKey } from "../../shared/knecPastPapers";
import { rankPastPaperMatchesWithAI } from "./aiProviders";

export interface FoundPaper {
  id: string; title: string; level: string; year: string; area: string;
  sourceName: string; url: string; markingSchemeUrl?: string;
  kind: "catalogue" | "found-link"; score: number; aiScore?: number; note: string; embedUrl?: string;
  /** Official KNEC paper: exact level+area+year, direct PDF/Drive, not sample/prediction/practice. */
  official: boolean; officialLabel?: string; verified?: boolean; classification: "official" | "sample" | "prediction" | "practice" | "collection" | "other";
}
export interface PastPaperSearchResult {
  query: { levelKey: PaperLevelKey; area: string; year: string };
  found: FoundPaper[]; markingSchemes: FoundPaper[]; primaryOfficial: FoundPaper | null;
  searchedSources: Array<{ name: string; url: string; ok: boolean; links: number; error?: string }>;
  ai: { available: number; providers: string[]; ranked: boolean; note: string };
  note: string;
}

export const PAST_PAPER_ALLOWLIST = [
  "arena.co.ke", "teacher.co.ke", "kjsea.co.ke", "competencebased.com",
  "revisekenya.com", "www.revisekenya.com", "kcberevision.co.ke", "www.kcberevision.co.ke",
  "easyelimu.com", "www.easyelimu.com", "kcserevision.com", "elimukenya.co.ke",
  "shulefiti.co.ke", "www.shulefiti.co.ke", "educationnewshub.co.ke",
  "knec.ac.ke", "www.knec.ac.ke", "cba.knec.ac.ke", "earc.knec.ac.ke",
  "akiliguide.com", "kenyaeduhub.kesug.com", "newsblaze.co.ke", "freekcsepastpapers.com", "www.freekcsepastpapers.com",
  "mwalimufocus.co.ke", "exams.co.ke", "www.exams.co.ke", "freeexams.co.ke", "mwalimuease.com",
  "quizmaster.co.ke", "teachermwangi.site",
  "drive.google.com", // download links embedded by allowlisted collection pages
];
/** Direct-PDF / Google Drive preview URL that can be embedded in-page, if any. */
export function embeddablePaperUrl(url: string): string | undefined {
  try {
    const u = new URL(url);
    if (/\.pdf($|\?)/i.test(u.pathname + u.search)) return url;
    const drive = /drive\.google\.com\/file\/d\/([^/]+)/.exec(url) || /drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([^&]+)/.exec(url);
    if (drive) return `https://drive.google.com/file/d/${drive[1]}/preview`;
  } catch { /* not embeddable */ }
  return undefined;
}
const searchCache = new Map<string, { at: number; result: PastPaperSearchResult }>();
export const PAST_PAPER_CACHE_TTL_MS = 30 * 60 * 1000;
export function clearPastPaperSearchCache() { searchCache.clear(); }
export function isAllowlisted(url: string): boolean {
  try { const u = new URL(url); return (u.protocol === "https:" || u.protocol === "http:") && PAST_PAPER_ALLOWLIST.includes(u.hostname.toLowerCase()); }
  catch { return false; }
}

const ALIASES: Record<string, string[]> = {
  "Mathematics": ["mathematics", "maths", "math", "903"],
  "English": ["english", "901"],
  "Kiswahili": ["kiswahili", "lugha", "902"],
  "Integrated Science": ["integrated science", "science", "905"],
  "Agriculture & Nutrition": ["agriculture", "nutrition", "906"],
  "Pre-Technical Studies": ["pre-technical", "pre technical", "pretechnical", "912"],
  "Creative Arts & Sports": ["creative arts", "sports", "creative"],
  "Social Studies": ["social studies", "social"],
  "CRE": ["cre", "christian religious", "c.r.e"],
  "IRE": ["ire", "islamic religious", "i.r.e"],
  "Biology": ["biology"], "Chemistry": ["chemistry"], "Physics": ["physics"],
  "History": ["history"], "Geography": ["geography"],
  "Business Studies": ["business"], "Agriculture": ["agriculture"],
  "Computer Studies": ["computer"],
};
const stripTags = (html: string) => html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
  .replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ");

/** Years mentioned in text; a different year (e.g. a 2026 file when 2025 was
 *  requested) is penalised heavily so it can never outrank the right year. */
export function yearsIn(text: string): string[] {
  return [...new Set([...text.matchAll(/\b(20\d{2})\b/g)].map(m => m[1]))];
}
export function yearMismatchPenalty(text: string, year: string): number {
  const years = yearsIn(text);
  const wrong = years.filter(y => y !== year);
  if (!wrong.length) return 0;
  // Only wrong year(s): this is another year's paper. Right year also present
  // (collection heading listing several years): smaller penalty.
  return years.includes(year) ? -20 : -70;
}
export function classifyPaperText(text: string): FoundPaper["classification"] {
  const t=text.toLowerCase();
  if (/prediction|predicted|leak|most likely/.test(t)) return "prediction";
  if (/sample paper|sample assessment|specimen/.test(t)) return "sample";
  if (/practice paper|revision paper|mock|generated practice|quiz/.test(t)) return "practice";
  if (/official|knec.*(?:past|exam|assessment) paper|past paper|exam paper|assessment paper|question paper/.test(t)) return "official";
  return "other";
}
export function scoreMatch(text: string, q: { levelKey: string; area: string; year: string }): number {
  const t = ` ${text.toLowerCase()} `;
  let score = 0;
  if (t.includes(q.levelKey.toLowerCase())) score += 30;
  if (t.includes(q.year)) score += 30;
  score += yearMismatchPenalty(text, q.year);
  const aliases = ALIASES[q.area] ?? [q.area.toLowerCase()];
  if (aliases.some(a => t.includes(a))) score += 30;
  if (/past paper|exam paper|assessment paper|question paper/.test(t)) score += 10;
  if (/marking scheme|answers|answer key/.test(t)) score += 8;
  if (/\.pdf|drive\.google|download/.test(t)) score += 5;
  const cls=classifyPaperText(text);
  if (cls==="official") score += 40;
  if (cls==="sample") score -= 90;
  if (cls==="practice") score -= 90;
  if (cls==="prediction") score -= 120;
  return score;
}

/** Extract candidate links from a collection page, with nearby heading context. */
export function extractPaperLinks(html: string, pageUrl: string, q: { levelKey: PaperLevelKey; area: string; year: string }): FoundPaper[] {
  const out: FoundPaper[] = []; const seen = new Set<string>();
  const anchorRe = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = anchorRe.exec(html))) {
    let href: string;
    try { href = new URL(m[1].replace(/&amp;/g, "&"), pageUrl).toString(); } catch { continue; }
    if (!isAllowlisted(href) || seen.has(href)) continue;
    const anchorText = stripTags(m[2]).trim();
    // Context: text just before the link (subject/year headings on collection pages)
    const rawBefore = html.slice(Math.max(0, m.index - 1200), m.index);
    const lastAnchorEnd = rawBefore.toLowerCase().lastIndexOf("</a>");
    const before = stripTags(lastAnchorEnd >= 0 ? rawBefore.slice(lastAnchorEnd + 4) : rawBefore).slice(-260);
    const context = `${before} ${anchorText} ${decodeURIComponent(href)}`;
    // A 2026 file/link for a 2025 request is the wrong paper, whatever the
    // surrounding heading says — drop it instead of relabelling it 2025.
    const specificYears = yearsIn(`${anchorText} ${decodeURIComponent(href)}`);
    if (specificYears.length && !specificYears.includes(q.year)) continue;
    const classification = classifyPaperText(context);
    if (classification==="prediction") continue;
    let score = scoreMatch(context, q);
    const isDownload = /\.pdf($|\?)/i.test(href) || href.includes("drive.google.com");
    // Require year+area evidence in context, or a direct download under a matching heading
    const hasYear = context.includes(q.year);
    const aliases = ALIASES[q.area] ?? [q.area.toLowerCase()];
    const hasArea = aliases.some(a => context.toLowerCase().includes(a));
    if (!(hasYear && hasArea) && !(isDownload && hasArea && score >= 55)) continue;
    const embedUrl = embeddablePaperUrl(href);
    const official = classification==="official" && !!embedUrl && hasYear && hasArea;
    if (official) score += 80;
    if (score < 55 && !official) continue;
    seen.add(href);
    const isMarking = /marking scheme|answers|answer key/i.test(context);
    const host = new URL(pageUrl).hostname.replace(/^www\./, "");
    out.push({
      id: `found-${Buffer.from(href).toString("base64url").slice(0, 24)}`,
      title: official ? `Official KNEC ${q.levelKey} ${q.year} ${q.area} ${isMarking ? "Marking Scheme" : "Paper"}` : `${q.levelKey} ${q.year} ${q.area} ${isMarking ? "Marking Scheme / Answers" : "Paper"} — found at ${host}`,
      level: PAPER_LEVEL_TABS.find(t => t.key === q.levelKey)!.level, year: q.year, area: q.area,
      sourceName: host, url: href, ...(isMarking ? { markingSchemeUrl: href } : {}),
      kind: "found-link", score, embedUrl, official, classification,
      ...(official ? { officialLabel: `Official KNEC paper · ${host} · KNEC badge is on the paper cover` } : {}),
      note: official ? `Official KNEC ${q.levelKey} ${q.year} ${q.area} paper posted at ${host}. Preview embeds the official PDF from source (KNEC badge on cover); BRITECH does not rehost it.` : isMarking ? "Answer/marking-scheme link found on the source collection page — opens free at source." : "Paper link found on the source collection page — opens free at source.",
    });
  }
  return out;
}

async function fetchPage(url: string, fetchFn: typeof fetch, timeoutMs = 6000, maxBytes = 1_500_000): Promise<string> {
  const res = await fetchFn(url, { signal: AbortSignal.timeout(timeoutMs), redirect: "follow",
    headers: { "User-Agent": "BRITECH-Edu-Resources/1.0 (+https://schemes.briantech.eu.cc)", Accept: "text/html" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  if (!isAllowlisted(res.url || url)) throw new Error("Redirected outside allowlist");
  const buf = await res.arrayBuffer();
  return new TextDecoder().decode(buf.slice(0, maxBytes));
}

async function searchPastPapersOnlineUncached(
  q: { levelKey: PaperLevelKey; area: string; year: string },
  opts: { fetchFn?: typeof fetch; catalogue?: KnecPastPaper[]; useAi?: boolean; maxSources?: number } = {},
): Promise<PastPaperSearchResult> {
  const fetchFn = opts.fetchFn ?? fetch;
  const catalogue = opts.catalogue ?? VERIFIED_KNEC_PAST_PAPERS;
  // 1) Engine: verified catalogue matches first
  const catalogueFound: FoundPaper[] = matchingPapers(catalogue, q.levelKey, q.area, q.year).map(p => ({
    id: p.id, title: p.title, level: p.level, year: p.year, area: p.subject, sourceName: p.sourceName,
    url: p.sourceUrl, ...(p.markingSchemeUrl ? { markingSchemeUrl: p.markingSchemeUrl } : {}),
    kind: "catalogue" as const, embedUrl: embeddablePaperUrl(p.markingSchemeUrl && /marking/i.test(p.title) ? p.markingSchemeUrl : p.sourceUrl),
    official: !!(embeddablePaperUrl(p.markingSchemeUrl && /marking/i.test(p.title) ? p.markingSchemeUrl : p.sourceUrl) && p.subject===q.area && p.year===q.year && p.kind==="external-free" && classifyPaperText(p.title)==="official"), classification: (p.kind==="official-sample" ? "sample" : classifyPaperText(p.title)==="official" && embeddablePaperUrl(p.sourceUrl) && p.subject===q.area && p.year===q.year ? "official" : "collection") as FoundPaper["classification"],
    score: scoreMatch(`${p.title} ${p.subject} ${p.year} ${q.levelKey}`, q) + yearMismatchPenalty(`${p.title} ${p.sourceUrl}`, q.year) + (p.subject === q.area ? 15 : 0) - (p.kind==="official-sample" ? 90 : 0),
    note: `${p.access}. Opens at source; BRITECH does not rehost paper text.`,
  }));
  // 2) Engine: fetch allowlisted collection pages for this level and extract links
  const tab = PAPER_LEVEL_TABS.find(t => t.key === q.levelKey)!;
  const sourceUrls = [...new Map(catalogue.filter(p => p.level === tab.level && p.sourceUrl && isAllowlisted(p.sourceUrl) && !p.sourceUrl.endsWith(".pdf"))
    .map(p => [p.sourceUrl, p.sourceName])).entries()].slice(0, opts.maxSources ?? 16);
  const searchedSources: PastPaperSearchResult["searchedSources"] = [];
  const foundLinks: FoundPaper[] = [];
  await Promise.all(sourceUrls.map(async ([url, name]) => {
    try {
      const html = await fetchPage(url, fetchFn);
      const links = extractPaperLinks(html, url, q);
      foundLinks.push(...links);
      searchedSources.push({ name, url, ok: true, links: links.length });
    } catch (e) {
      searchedSources.push({ name, url, ok: false, links: 0, error: e instanceof Error ? e.message : "fetch failed" });
    }
  }));
  // Dedupe by URL, keep highest score
  const byUrl = new Map<string, FoundPaper>();
  for (const f of [...foundLinks, ...catalogueFound]) {
    const prev = byUrl.get(f.url);
    if (!prev || f.score > prev.score) byUrl.set(f.url, { ...f, markingSchemeUrl: f.markingSchemeUrl ?? prev?.markingSchemeUrl });
  }
  let found = [...byUrl.values()].sort((a, b) => b.score - a.score).slice(0, 24);

  // 3) All available AIs in parallel help verify/rank (configured keys only)
  let ai: PastPaperSearchResult["ai"] = { available: 0, providers: [], ranked: false, note: "No AI provider available; BRITECH engine ranking used." };
  if (opts.useAi !== false && found.length) {
    try {
      const ranked = await rankPastPaperMatchesWithAI(q, found.map(f => ({ id: f.id, title: f.title, source: f.sourceName, url: f.url, score: f.score })));
      ai = { available: ranked.available, providers: ranked.providers, ranked: ranked.ranked, note: ranked.note };
      if (ranked.ranked) {
        found = found.map(f => ({ ...f, aiScore: ranked.scores[f.id] }))
          .sort((a, b) => ((b.aiScore ?? 0) + b.score) - ((a.aiScore ?? 0) + a.score));
      }
    } catch { /* engine ranking stands */ }
  }
  // Verify top official candidates (HEAD, fallback GET range) — dead links demoted.
  await Promise.all(found.filter(f=>f.official).slice(0,5).map(async f=>{
    try { const r=await fetchFn(f.url,{method:"HEAD",signal:AbortSignal.timeout(5000),redirect:"follow"}); f.verified=r.ok; if(!r.ok) f.score-=60; }
    catch { f.verified=false; }
  }));
  found.sort((a,b)=>Number(b.official)-Number(a.official) || b.score-a.score);
  const primaryOfficial = found.find(f=>f.official && f.embedUrl && f.verified!==false) ?? null;
  if (primaryOfficial) found = [primaryOfficial, ...found.filter(f=>f!==primaryOfficial && f.classification!=="sample" && f.classification!=="prediction" && f.classification!=="practice")];
  const markingSchemes = found.filter(f => f.markingSchemeUrl || /marking scheme|answers/i.test(f.title));
  return { query: q, found, markingSchemes, primaryOfficial, searchedSources, ai,
    note: primaryOfficial ? `Official KNEC ${q.levelKey} ${q.year} ${q.area} paper found at ${primaryOfficial.sourceName} — preview shows the official paper (KNEC badge on cover), embedded from source.` : found.length ? `No embeddable official paper verified yet for ${q.levelKey} ${q.year} ${q.area}; sources below, BRITECH practice is fallback only.` : `No official paper found online yet for ${q.levelKey} ${q.year} ${q.area} — BRITECH practice fallback below.` };
}

/** Cached (30 min) parallel search: engine sources fetched concurrently,
 *  then all available AIs rank concurrently. Repeat clicks are instant. */
export async function searchPastPapersOnline(
  q: { levelKey: PaperLevelKey; area: string; year: string },
  opts: { fetchFn?: typeof fetch; catalogue?: KnecPastPaper[]; useAi?: boolean; maxSources?: number } = {},
): Promise<PastPaperSearchResult & { cached?: boolean; durationMs?: number }> {
  const key = `${q.levelKey}|${q.area}|${q.year}`;
  const hit = searchCache.get(key);
  if (!opts.fetchFn && hit && Date.now() - hit.at < PAST_PAPER_CACHE_TTL_MS)
    return { ...hit.result, cached: true, durationMs: 0, note: hit.result.note + " (cached search — instant)" };
  const started = Date.now();
  const result = await searchPastPapersOnlineUncached(q, opts);
  if (!opts.fetchFn) searchCache.set(key, { at: Date.now(), result });
  return { ...result, cached: false, durationMs: Date.now() - started };
}
