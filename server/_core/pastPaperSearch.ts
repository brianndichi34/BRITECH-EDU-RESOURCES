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
  official: boolean; officialLabel?: string; verified?: boolean; qualityScore?: number; fileSizeBytes?: number; classification: "official" | "sample" | "prediction" | "practice" | "collection" | "other";
  /** What the linked PDF actually is — must match the link, never the mode. */
  documentKind: "question-paper" | "marking-scheme" | "collection" | "unknown"; paperNo?: string;
}
export interface PastPaperSearchResult {
  query: { levelKey: PaperLevelKey; area: string; year: string; mode: "papers" | "answers" };
  found: FoundPaper[]; markingSchemes: FoundPaper[]; primaryOfficial: FoundPaper | null; primaryOfficials: FoundPaper[];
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
    // #page=1 so the preview opens on the cover page (official circular KNEC crest/QR), not mid-paper.
    if (/\.pdf($|\?)/i.test(u.pathname + u.search)) return url.split("#")[0] + "#page=1";
    const drive = /drive\.google\.com\/file\/d\/([^/]+)/.exec(url) || /drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([^&]+)/.exec(url);
    if (drive) return `https://drive.google.com/file/d/${drive[1]}/preview#page=1`;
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
  "Creative Arts & Sports": ["creative arts", "sports", "creative", "605"],
  "Social Studies": ["social studies", "social", "605"],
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
  if (/practice paper|revision paper|mock|generated practice|quiz|lasjet|cluster exam|post mock|trial exam/.test(t)) return "practice";
  if (/official|knec.*(?:past|exam|assessment) paper|past paper|exam paper|assessment paper|question paper/.test(t)) return "official";
  return "other";
}
const MARKING_RE = /marking[\s_-]*scheme|answer[\s_-]*key|answers?\b|\bms\b|[_\-\s]ms(?=[_\-\.\s]|$)|scheme(?=[_\-\.\s]|$)/i;
const QUESTION_RE = /question[\s_-]*paper|exam(?:ination)?[\s_-]*paper|assessment[\s_-]*paper|past[\s_-]*paper|\bqp\b|[_\-\s]qp(?=[_\-\.\s]|$)|\bpaper\b/i;
/** Classify what a link IS from its own anchor text + filename first.
 *  Only when both are neutral (e.g. "Download" to a Drive id) fall back to
 *  the NEAREST preceding label, so a "Marking Scheme" heading elsewhere on
 *  the page can never relabel a question paper as a scheme (or vice versa). */
export function classifyDocumentKind(anchorText: string, href: string, beforeContext = ""): FoundPaper["documentKind"] {
  let file = href; try { file = decodeURIComponent(new URL(href).pathname); } catch { /* keep raw */ }
  const own = `${anchorText} ${file}`;
  const marking = MARKING_RE.test(own), question = QUESTION_RE.test(own);
  if (marking && question) return "collection";
  if (marking) return "marking-scheme";
  if (question) return "question-paper";
  const before = beforeContext.toLowerCase();
  const lastMarking = Math.max(before.lastIndexOf("marking scheme"), before.lastIndexOf("answer key")); // bare "answers" in a collection heading is too weak
  // Collection headings are plural ("OFFICIAL KJSEA 2026 ASSESSMENT PAPERS
  // WITH ANSWERS") and subject download links sit far below them — a
  // singular-only check labelled every subject after the first few
  // "unknown", so Agriculture 2026 was found but rejected as unverified.
  const lastQuestion = Math.max(
    before.lastIndexOf("question paper"), before.lastIndexOf("question papers"),
    before.lastIndexOf("exam paper"), before.lastIndexOf("exam papers"),
    before.lastIndexOf("assessment paper"), before.lastIndexOf("assessment papers"),
    before.lastIndexOf("past paper"), before.lastIndexOf("past papers"),
    before.lastIndexOf("papers with answers"), before.lastIndexOf("papers with marking"),
  );
  if (lastMarking < 0 && lastQuestion < 0) return "unknown";
  return lastMarking > lastQuestion ? "marking-scheme" : "question-paper";
}
/** Honest source label: Arena page linking a Drive file is "arena.co.ke via Google Drive". */
export function honestSourceName(pageUrl: string, href: string): string {
  try {
    const pageHost = new URL(pageUrl).hostname.replace(/^www\./, "");
    const hrefHost = new URL(href).hostname.replace(/^www\./, "");
    if (hrefHost === "drive.google.com" && pageHost !== hrefHost) return `${pageHost} via Google Drive`;
    if (hrefHost !== pageHost) return `${pageHost} → ${hrefHost}`;
    return pageHost;
  } catch { return "source"; }
}
/** Well-arranged, clear-PDF preference: direct PDF beats Drive scan,
 *  reputable collections beat unknown mirrors, a clear filename beats an
 *  opaque id. File size (from HEAD) is added later in verification. */
const REPUTABLE_HOSTS: Record<string, number> = {
  "knec.ac.ke": 30, "cba.knec.ac.ke": 28, "earc.knec.ac.ke": 26,
  "competencebased.com": 22, "arena.co.ke": 20, "teacher.co.ke": 20,
  "revisekenya.com": 18, "kcserevision.com": 18, "kcberevision.co.ke": 16,
  "kjsea.co.ke": 14, "easyelimu.com": 14, "elimukenya.co.ke": 12,
  "educationnewshub.co.ke": 12, "shulefiti.co.ke": 10, "akiliguide.com": 10,
};
export function paperQualityScore(url: string, sourceName = ""): number {
  let score = 0;
  try {
    const u = new URL(url); const host = u.hostname.replace(/^www\./, "");
    score += REPUTABLE_HOSTS[host] ?? 4;
    if (/\.pdf($|\?)/i.test(u.pathname + u.search)) score += 25; // direct, well-arranged PDF
    else if (host === "drive.google.com") score += 6; // Drive scans are often rotated/blurry
    const file = decodeURIComponent(u.pathname).toLowerCase();
    if (/(kjsea|kpsea|kcpe|kcse|mathematics|english|kiswahili|science|agriculture|paper|903|901|902|905|906|912)/.test(file)) score += 8; // clear filename
    if (/scan|photo|image|whatsapp|iphone|img_|dsc/.test(file)) score -= 15; // camera-photo scans
    // Clean-copy preference: the blue-yellow diamond on some copies is a
    // SOURCE watermark badge, not KNEC (official crest = circular lions /
    // MITIHANI, often with QR). Penalise watermarked/camera copies, prefer
    // clean originals without a source badge.
    if (/watermark|diamond|iphone\d|timestamp|@iphone/.test(file)) score -= 35;
    if (/clean|original|no[-_ ]?watermark/.test(file)) score += 20;
  } catch { /* neutral */ }
  if (/via Google Drive/.test(sourceName)) score -= 4;
  return score;
}
/** Clear-scan size band: tiny files are blurry/compressed, huge ones are
 *  unprocessed camera dumps. ~0.5–12 MB is the clear, well-arranged band. */
export function fileSizeQualityScore(bytes: number | undefined): number {
  if (!bytes || !Number.isFinite(bytes)) return 0;
  if (bytes < 150_000) return -20;
  if (bytes < 500_000) return -6;
  if (bytes <= 12_000_000) return 18;
  if (bytes <= 25_000_000) return 4;
  return -12;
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
  // Page-level official signal (collection heading) applies to its links,
  // whose own nearby label may only say "Marking Scheme".
  const pageOfficial = /official|knec[^<]{0,60}(?:assessment|exam|past) papers/i.test(stripTags(html.slice(0, 6000)));
  // Collection page itself is for this level+year (e.g. "KCSE 2025 past
  // papers" page): its subject download links may only say "Download".
  const pageHead = `${stripTags(html.slice(0, 6000))} ${decodeURIComponent(pageUrl)}`.toLowerCase();
  const pageYearLevel = pageHead.includes(q.year) && pageHead.includes(q.levelKey.toLowerCase());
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
    // The filename year is decisive: ".../2026/07/2025-agriculture-...pdf"
    // is a 2025 paper uploaded in 2026, never a 2026 paper.
    let fileName = ""; try { fileName = decodeURIComponent(new URL(href).pathname.split("/").pop() ?? ""); } catch { /* keep empty */ }
    const fileYears = yearsIn(fileName);
    if (fileYears.length && !fileYears.includes(q.year)) continue;
    // Timetable/instruction downloads sit next to marking-scheme headings on
    // collection pages and were mislabelled as marking schemes.
    if (/timetable|time table/i.test(`${before} ${anchorText}`)) continue;
    // Nearest label says a different year (e.g. "Mathematics 2024" above a
    // Download link): that is another year's paper, never relabel it.
    const beforeYears = yearsIn(before);
    if (beforeYears.length && !beforeYears.includes(q.year)) continue;
    const rawClassification = classifyPaperText(context);
    const classification = rawClassification === "other" && pageOfficial ? "official" : rawClassification;
    if (classification==="prediction") continue;
    let score = scoreMatch(context, q);
    const isDownload = /\.pdf($|\?)/i.test(href) || href.includes("drive.google.com");
    // Require year+area evidence in context, or a direct download under a matching heading
    const hasYear = context.includes(q.year) || pageYearLevel;
    const aliases = ALIASES[q.area] ?? [q.area.toLowerCase()];
    const hasArea = aliases.some(a => context.toLowerCase().includes(a));
    // A year's COMPREHENSIVE marking scheme covers every learning area, so
    // its label carries level+year but no single subject name — requiring an
    // area match dropped it and Answers preview failed for every subject.
    const comprehensiveMarking = isDownload && hasYear && pageOfficial &&
      /comprehensive marking scheme|marking schemes? for all|all (?:learning areas|subjects)[^<]{0,40}marking/i.test(`${before} ${anchorText}`);
    if (!comprehensiveMarking && !(hasYear && hasArea) && !(isDownload && hasArea && score >= 55)) continue;
    const embedUrl = embeddablePaperUrl(href);
    const contextYears = yearsIn(before);
    const wrongContextYear = contextYears.length > 0 && !contextYears.includes(q.year);
    const official = !/newsblaze\.co\.ke/i.test(pageUrl) && classification==="official" && !!embedUrl && (hasArea || comprehensiveMarking) &&
      (hasYear || (!wrongContextYear && score >= 80));
    const host = honestSourceName(pageUrl, href);
    const qualityScore = paperQualityScore(href, host);
    if (official) score += 80 + qualityScore;
    if (score < 55 && !official) continue;
    seen.add(href);
    // Classify with the fuller preceding text: on subject-list pages the
    // "official assessment papers" heading can be ~1,000 chars above a
    // subject's Download link (Agriculture sits below 8 other subjects).
    const fullBefore = stripTags(lastAnchorEnd >= 0 ? rawBefore : rawBefore).slice(-1400);
    let documentKind = classifyDocumentKind(anchorText, href, fullBefore);
    // An official embeddable download listed under an exact area+year label
    // with no marking-scheme signal anywhere near it is the question paper
    // (marking schemes on these pages are labelled as such). Without this,
    // neutral "Download" links were rejected as unverified.
    if (official && documentKind === "unknown" && !/marking|answer key/i.test(`${fullBefore.slice(-300)} ${anchorText}`))
      documentKind = "question-paper";
    const isMarking = documentKind === "marking-scheme";
    const paperNoMatch = `${before} ${anchorText}`.match(/paper\s*([123])\b|\b\d{3}\s*\/\s*([123])\b/i);
    out.push({
      paperNo: paperNoMatch ? (paperNoMatch[1] ?? paperNoMatch[2]) : undefined,
      id: `found-${Buffer.from(href).toString("base64url").slice(0, 24)}`,
      title: official && comprehensiveMarking ? `Official KNEC ${q.levelKey} ${q.year} Comprehensive Marking Scheme (all learning areas)` : official ? `Official KNEC ${q.levelKey} ${q.year} ${q.area} ${isMarking ? "Marking Scheme" : "Question Paper"}` : `${q.levelKey} ${q.year} ${q.area} ${isMarking ? "Marking Scheme / Answers" : documentKind === "collection" ? "Paper & Marking Scheme" : "Question Paper"} — found at ${host}`,
      level: PAPER_LEVEL_TABS.find(t => t.key === q.levelKey)!.level, year: q.year, area: q.area,
      sourceName: host, url: href, ...(isMarking ? { markingSchemeUrl: href } : {}),
      kind: "found-link", score, qualityScore, embedUrl, official, classification, documentKind,
      ...(official ? { officialLabel: `Official KNEC ${isMarking ? "marking scheme" : "question paper"} · ${host} · official circular KNEC crest (lions/MITIHANI) + QR where present; clean copy preferred, blue-yellow diamond = source watermark, not KNEC` } : {}),
      note: official ? `Official KNEC ${q.levelKey} ${q.year} ${q.area} ${isMarking ? "marking scheme" : "question paper"} posted at ${host}. Preview embeds the official PDF from source starting at page 1; clean copies without source-watermark badges are preferred (blue-yellow diamond is a source watermark, not KNEC — official crest is circular lions/MITIHANI, often with QR).` : isMarking ? "Answer/marking-scheme link found on the source collection page — opens free at source." : "Question-paper link found on the source collection page — opens free at source.",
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
  q: { levelKey: PaperLevelKey; area: string; year: string; mode?: "papers" | "answers" },
  opts: { fetchFn?: typeof fetch; catalogue?: KnecPastPaper[]; useAi?: boolean; maxSources?: number } = {},
): Promise<PastPaperSearchResult> {
  const fetchFn = opts.fetchFn ?? fetch;
  const catalogue = opts.catalogue ?? VERIFIED_KNEC_PAST_PAPERS;
  // 1) Engine: verified catalogue matches first
  const catalogueFound: FoundPaper[] = matchingPapers(catalogue, q.levelKey, q.area, q.year).map(p => ({
    id: p.id, title: p.title, level: p.level, year: p.year, area: p.subject, sourceName: p.sourceName,
    url: p.sourceUrl, ...(p.markingSchemeUrl && p.markingSchemeUrl !== p.sourceUrl ? { markingSchemeUrl: p.markingSchemeUrl } : {}),
    kind: "catalogue" as const, documentKind: classifyDocumentKind(p.title, p.sourceUrl), embedUrl: embeddablePaperUrl(p.markingSchemeUrl && /marking/i.test(p.title) ? p.markingSchemeUrl : p.sourceUrl),
    official: !!(embeddablePaperUrl(p.markingSchemeUrl && /marking/i.test(p.title) ? p.markingSchemeUrl : p.sourceUrl) && p.subject===q.area && p.year===q.year && p.kind==="external-free" && classifyPaperText(p.title)==="official"), classification: (p.kind==="official-sample" ? "sample" : classifyPaperText(p.title)==="official" && embeddablePaperUrl(p.sourceUrl) && p.subject===q.area && p.year===q.year ? "official" : "collection") as FoundPaper["classification"],
    qualityScore: paperQualityScore(p.sourceUrl, p.sourceName), score: scoreMatch(`${p.title} ${p.subject} ${p.year} ${q.levelKey}`, q) + paperQualityScore(p.sourceUrl, p.sourceName) + yearMismatchPenalty(`${p.title} ${p.sourceUrl}`, q.year) + (p.subject === q.area ? 15 : 0) - (p.kind==="official-sample" ? 90 : 0),
    note: `${p.access}. Opens at source; BRITECH does not rehost paper text.`,
  }));
  // 2) Engine: fetch allowlisted collection pages for this level and extract links
  const tab = PAPER_LEVEL_TABS.find(t => t.key === q.levelKey)!;
  // Extra verified collection pages per level/year (2025/2026 coverage for
  // KPSEA/KCSE/IRE where the catalogue has no source page yet).
  const EXTRA_SOURCES: Record<string, Array<[string, string]>> = {
    "KJSEA|2026": [["https://educationnewshub.co.ke/free-2026-kjsea-and-kpsea-knec-past-papers-downloads/", "educationnewshub.co.ke"]],
    "KJSEA|2025": [
      ["https://educationnewshub.co.ke/free-2026-kjsea-and-kpsea-knec-past-papers-downloads/", "educationnewshub.co.ke"],
      ["https://competencebased.com/kjsea-2025-questions-and-answers-free-past-papers-with-marking-schemes-all-subjects/", "competencebased.com"],
    ],
    "KPSEA|2026": [
      ["https://educationnewshub.co.ke/free-2026-kjsea-and-kpsea-knec-past-papers-downloads/", "educationnewshub.co.ke"],
      ["https://kcserevision.com/2026-kpsea-past-papers-pdf-downloads/", "kcserevision.com"],
      ["https://akiliguide.com/past-papers/kpsea/2026", "akiliguide.com"],
    ],
    "KPSEA|2025": [
      ["https://www.revisekenya.com/2025-knec-kpsea-examination-questions/", "revisekenya.com"],
      ["https://akiliguide.com/past-papers/kpsea/2025", "akiliguide.com"],
      ["https://kcserevision.com/2025-kpsea-past-papers-marking-schemes/", "kcserevision.com"],
    ],
    "KCSE|2025": [
      ["https://www.revisekenya.com/knec-kcse-past-papers-2025/", "revisekenya.com"],
      ["https://www.revisekenya.com/kcse-past-papers-2025-with-marking-schemes-all-subjects/", "revisekenya.com"],
      ["https://educationnewshub.co.ke/kcse-past-papers-with-marking-schemes-free-all-subjects-and-years/", "educationnewshub.co.ke"],
    ],
    "KCSE|2026": [
      ["https://educationnewshub.co.ke/kcse-past-papers-with-marking-schemes-free-all-subjects-and-years/", "educationnewshub.co.ke"],
      ["https://www.revisekenya.com/knec-kcse-past-papers-2025/", "revisekenya.com"],
    ],
  };
  const extra = EXTRA_SOURCES[`${q.levelKey}|${q.year}`] ?? [];
  const sourceUrls = [...new Map([...extra, ...catalogue.filter(p => p.level === tab.level && p.sourceUrl && isAllowlisted(p.sourceUrl) && !p.sourceUrl.endsWith(".pdf"))
    .map(p => [p.sourceUrl, p.sourceName] as [string, string])]).entries()].slice(0, opts.maxSources ?? 16);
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
  // Second hop: subject collection pages (e.g. akiliguide KPSEA 2025
  // Mathematics page) link to the actual PDF one level down.
  const hopTargets = [...new Map(foundLinks.filter(f => !f.embedUrl && f.score >= 85 && isAllowlisted(f.url) && !f.url.endsWith(".pdf")).map(f => [f.url, f.sourceName])).entries()].slice(0, 6);
  await Promise.all(hopTargets.map(async ([url, name]) => {
    try {
      const html = await fetchPage(url, fetchFn);
      foundLinks.push(...extractPaperLinks(html, url, q));
      searchedSources.push({ name: `${name} (subject page)`, url, ok: true, links: 0 });
    } catch { /* first-hop results stand */ }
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
  await Promise.all(found.filter(f=>f.official).slice(0,8).map(async f=>{
    try { const r=await fetchFn(f.url,{method:"HEAD",signal:AbortSignal.timeout(5000),redirect:"follow"}); f.verified=r.ok; if(!r.ok) f.score-=60;
      const len = Number(r.headers?.get?.("content-length")); if (Number.isFinite(len) && len > 0) { f.fileSizeBytes = len; const qs = fileSizeQualityScore(len); f.qualityScore = (f.qualityScore ?? 0) + qs; f.score += qs; }
      const type = r.headers?.get?.("content-type") ?? ""; if (/application\/pdf/i.test(type)) f.score += 10; else if (type && !/octet-stream/i.test(type)) f.score -= 10; }
    catch { f.verified=false; }
  }));
  const mode = q.mode ?? "papers";
  const wantedKind = mode === "answers" ? "marking-scheme" : "question-paper";
  // Answers mode primary must BE a marking scheme; papers mode primary must
  // BE a question paper. A paper is never presented as the scheme.
  found.sort((a,b)=>Number(b.official && b.documentKind===wantedKind)-Number(a.official && a.documentKind===wantedKind) || Number(b.documentKind===wantedKind)-Number(a.documentKind===wantedKind) || b.score-a.score);
  const primaryOfficial = found.find(f=>f.official && f.documentKind===wantedKind && f.embedUrl && f.verified!==false) ?? null;
  // All papers for subjects with Paper 1/2/3: every distinct official
  // embeddable document of the wanted kind is included in preview/download,
  // even when the teacher selected only one paper number.
  const officialCandidates = found.filter(f=>f.official && f.documentKind===wantedKind && f.embedUrl && f.verified!==false);
  // Only merge/download multiple when they are distinct paper numbers;
  // otherwise mirrors of the same paper would duplicate/compile mocks.
  const byPaperNo = new Map<string, FoundPaper>();
  for (const f of officialCandidates) if (f.paperNo && !byPaperNo.has(f.paperNo)) byPaperNo.set(f.paperNo, f);
  const primaryOfficials = q.levelKey === "KCSE" && byPaperNo.size > 1 ? [...byPaperNo.values()].sort((a,b)=>Number(a.paperNo)-Number(b.paperNo)) : officialCandidates.slice(0, 1);
  if (primaryOfficial) found = [primaryOfficial, ...found.filter(f=>f!==primaryOfficial && f.classification!=="sample" && f.classification!=="prediction" && f.classification!=="practice")];
  const markingSchemes = found.filter(f => f.documentKind === "marking-scheme" || f.documentKind === "collection");
  return { query: { ...q, mode }, found, markingSchemes, primaryOfficial, primaryOfficials, searchedSources, ai,
    note: primaryOfficial ? `Official KNEC ${q.levelKey} ${q.year} ${q.area} ${mode === "answers" ? "marking scheme" : "question paper"} found at ${primaryOfficial.sourceName} — preview shows the official ${mode === "answers" ? "marking scheme" : "paper"} from page 1; clean copy preferred without source-watermark badge (blue-yellow diamond is not KNEC; official crest is circular lions/MITIHANI + QR where present).` : found.length ? `No embeddable official ${mode === "answers" ? "marking scheme" : "question paper"} verified yet for ${q.levelKey} ${q.year} ${q.area}; sources below, BRITECH practice is fallback only.` : `No official ${mode === "answers" ? "marking scheme" : "paper"} found online yet for ${q.levelKey} ${q.year} ${q.area} — BRITECH practice fallback below.` };
}

/** Cached (30 min) parallel search: engine sources fetched concurrently,
 *  then all available AIs rank concurrently. Repeat clicks are instant. */
export async function searchPastPapersOnline(
  q: { levelKey: PaperLevelKey; area: string; year: string; mode?: "papers" | "answers" },
  opts: { fetchFn?: typeof fetch; catalogue?: KnecPastPaper[]; useAi?: boolean; maxSources?: number } = {},
): Promise<PastPaperSearchResult & { cached?: boolean; durationMs?: number }> {
  const key = `${q.levelKey}|${q.area}|${q.year}|${q.mode ?? "papers"}`;
  const hit = searchCache.get(key);
  if (!opts.fetchFn && hit && Date.now() - hit.at < PAST_PAPER_CACHE_TTL_MS)
    return { ...hit.result, cached: true, durationMs: 0, note: hit.result.note + " (cached search — instant)" };
  const started = Date.now();
  const result = await searchPastPapersOnlineUncached(q, opts);
  if (!opts.fetchFn) searchCache.set(key, { at: Date.now(), result });
  return { ...result, cached: false, durationMs: Date.now() - started };
}
