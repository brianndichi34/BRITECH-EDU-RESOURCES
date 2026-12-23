import { useEffect, useMemo, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { KNEC_KIND_LABEL, VERIFIED_KNEC_PAST_PAPERS, PAPER_LEVEL_TABS, LEARNING_AREAS_BY_LEVEL, YEARS_BY_LEVEL, searchYears, preserveYearForLevel, gradeBand, decadeYears, autoPaperSummary, matchingPapers, answersFor, whatsappShareUrl, selfMarkPercent, toggleId, pushRecent, type KnecPastPaper, type PaperLevelKey } from "@shared/knecPastPapers";

export interface PreparedPaper { content: string; preview: unknown; documentToken: string | null; title: string; level: string; subject: string; year: string; mode: string }
const load = (k: string, fb: any) => { try { return JSON.parse(localStorage.getItem(k) || "") ?? fb; } catch { return fb; } };
const save = (k: string, v: any) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

export default function RealKnecPastPapers({ mode = "papers", onGeneratePractice, onPrepareUploaded }: {
  mode?: "papers" | "answers";
  onGeneratePractice: (level: string, grade: string, subject: string, docType?: string, bundle?: boolean, forceAllAi?: boolean, onlineFound?: any, selection?: { levelKey: string; area: string; year: string }) => void;
  onPrepareUploaded: (paper: PreparedPaper) => void;
}) {
  const answersMode = mode === "answers";
  const last = load("britech-paper-last", {});
  const [key, setKey] = useState<PaperLevelKey>(last.key || "KJSEA");
  const [area, setArea] = useState<string>(last.area || "Mathematics");
  const [year, setYear] = useState<string>(last.year || "2025");
  const [yearQuery, setYearQuery] = useState("");
  const [paperNo, setPaperNo] = useState("Paper 1"); const [paperQuery, setPaperQuery] = useState("");
  const [sortBy, setSortBy] = useState("newest"); const [freeOnly, setFreeOnly] = useState(false);
  const [msOnly, setMsOnly] = useState(false); const [sourceFilter, setSourceFilter] = useState("All sources");
  const [status, setStatus] = useState("");
  const [recent, setRecent] = useState<string[]>(() => load("britech-paper-recent", []));
  const [favourites, setFavourites] = useState<string[]>(() => load("britech-paper-favourites", []));
  const [offline, setOffline] = useState<string[]>(() => load("britech-paper-offline", []));
  const [score, setScore] = useState(""); const [weak, setWeak] = useState<string[]>(() => load("britech-paper-weak", []));
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null); const timer = useRef<any>(null);
  const listQuery = trpc.knecPapers.list.useQuery(undefined, { staleTime: 60000 });
  const [online, setOnline] = useState<any>(null);
  const searchOnline = trpc.knecPapers.searchOnline.useMutation({ onSuccess: d => { setOnline(d); setStatus(""); }, onError: e => setStatus(`Online search failed: ${e.message}. You can still generate the BRITECH paper below.`) });
  // Generate = search online for the official paper first, then preview the
  // paper on the website (found-online links + BRITECH practice PDF
  // preview with download locked until payment / admin free).
  const generateWithSearch = async (bundle = false) => {
    setOnline(null); setStatus("");
    // FAST: online search (all sources + all available AIs in parallel,
    // cached server-side) and BRITECH engine/AI generation start at the
    // SAME time — neither waits for the other.
    const searchPromise = searchOnline.mutateAsync({ levelKey: key, area, year, mode: answersMode ? "answers" : "papers" })
      .then(found => { setOnline(found); return found; })
      .catch(() => null);
    onGeneratePractice(summary.generatorLevel, summary.grade, summary.subject, answersMode ? "Marking Schemes" : "KNEC Past Paper Practice", bundle, answersMode, searchPromise, { levelKey: key, area, year });
    await searchPromise;
  };
  const prepare = trpc.knecPapers.prepareDownload.useMutation({ onSuccess: d => { setStatus(""); onPrepareUploaded(d as PreparedPaper); }, onError: e => setStatus(e.message) });
  const papers: KnecPastPaper[] = (listQuery.data as KnecPastPaper[] | undefined) ?? VERIFIED_KNEC_PAST_PAPERS;
  const summary = autoPaperSummary(key, area, year);
  const matchedAll = useMemo(() => answersMode ? answersFor(papers, key, area, year) : matchingPapers(papers, key, area, year), [papers, key, area, year, answersMode]);
  const sources = useMemo(() => ["All sources", ...Array.from(new Set(matchedAll.map(p => p.sourceName)))], [matchedAll]);
  const matched = useMemo(() => matchedAll.filter(p =>
    (!paperQuery || `${p.title} ${p.subject} ${p.sourceName}`.toLowerCase().includes(paperQuery.toLowerCase())) &&
    (!freeOnly || /free/i.test(p.access)) && (!msOnly || p.markingSchemeUrl) &&
    (sourceFilter === "All sources" || p.sourceName === sourceFilter))
    .sort((a, b) => sortBy === "source" ? a.sourceName.localeCompare(b.sourceName) : sortBy === "oldest" ? a.year.localeCompare(b.year) : b.year.localeCompare(a.year)),
    [matchedAll, paperQuery, freeOnly, msOnly, sourceFilter, sortBy]);
  const yearIdx = YEARS_BY_LEVEL[key].indexOf(year);
  const stepYear = (d: number) => { const y = YEARS_BY_LEVEL[key][yearIdx + d]; if (y) setYear(y); };
  const downloadChecklist = () => { const text = `BRITECH revision checklist\n${key} ${year} ${area} ${paperNo}\n[ ] Preview paper\n[ ] Timer practice (${summary.durationMinutes} min)\n[ ] Mark with scheme\n[ ] Note weak strands\n[ ] Redo wrong questions\nShared preview: same paper for all users this year.`; const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" })); a.download = `${key}-${year}-${area}-checklist.txt`; a.click(); };
  const byId = (ids: string[]) => ids.map(id => papers.find(p => p.id === id)).filter(Boolean) as KnecPastPaper[];

  useEffect(() => { save("britech-paper-last", { key, area, year }); setOnline(null); }, [key, area, year]); // continue where you left
  useEffect(() => () => clearInterval(timer.current), []);
  const touch = (id: string) => { const n = pushRecent(recent, id); setRecent(n); save("britech-paper-recent", n); };
  const toggle = (list: string[], set: any, k: string, id: string) => { const n = toggleId(list, id); set(n); save(k, n); };
  const startTimer = () => { clearInterval(timer.current); let s = summary.durationMinutes * 60; setSecondsLeft(s); timer.current = setInterval(() => { s -= 1; setSecondsLeft(s); if (s <= 0) clearInterval(timer.current); }, 1000); };
  const mmss = secondsLeft === null ? "" : `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`;

  const item = (paper: KnecPastPaper) => (
    <div className="recent-empty knec-paper-item" key={paper.id}>
      <span><strong>{paper.title}</strong>
        <small>{paper.level} · {paper.year} · {paper.subject} · Source: {paper.sourceName} · {paper.access}</small>
        <small>{KNEC_KIND_LABEL[paper.kind]}{paper.note ? ` — ${paper.note}` : ""}</small></span>
      <button type="button" aria-pressed={favourites.includes(paper.id)} onClick={() => toggle(favourites, setFavourites, "britech-paper-favourites", paper.id)}>{favourites.includes(paper.id) ? "★ Favourite" : "☆ Favourite"}</button>
      <button type="button" aria-pressed={offline.includes(paper.id)} onClick={() => toggle(offline, setOffline, "britech-paper-offline", paper.id)}>{offline.includes(paper.id) ? "Saved offline ✓" : "Save for offline list"}</button>
      {paper.sourceUrl && <a href={paper.sourceUrl} target="_blank" rel="noopener noreferrer" onClick={() => touch(paper.id)}>{answersMode ? "Open answers at source ↗" : "Open free source ↗"}</a>}
      {paper.markingSchemeUrl && <a href={paper.markingSchemeUrl} target="_blank" rel="noopener noreferrer" onClick={() => touch(paper.id)}>Marking scheme ↗</a>}
      {paper.kind === "admin-upload" && paper.adminId && <button type="button" disabled={prepare.isPending} onClick={() => prepare.mutate({ id: paper.adminId! })}>{prepare.isPending ? "Preparing…" : "Preview / download"}</button>}
      <a href={whatsappShareUrl(`${paper.title} — ${paper.sourceUrl} (via BRITECH schemes.briantech.eu.cc)`)} target="_blank" rel="noopener noreferrer">WhatsApp share</a>
    </div>);

  return (
    <div className={`dashboard-panel knec-real-papers-panel ${answersMode ? "knec-answers-panel" : ""}`}>
      <div><strong>{answersMode ? "Answers & Marking Schemes" : "KNEC Past Papers"}</strong>
        <p>{answersMode ? "Choose learning area and year only — marking schemes and answer keys for that paper, plus a generated BRITECH marking scheme." : "Choose learning area and year only. Grade, format, marks and duration are set automatically. Generate finds the OFFICIAL KNEC paper first (exact area + year, KNEC badge on cover) and previews it inside BRITECH; BRITECH practice is fallback only if no official paper is found."}</p></div>

      <div className="paper-level-tabs" role="tablist" aria-label="Paper level">
        {PAPER_LEVEL_TABS.map(t => <button key={t.key} role="tab" aria-selected={key === t.key} className={key === t.key ? "active" : ""} onClick={() => { setKey(t.key); setArea(LEARNING_AREAS_BY_LEVEL[t.key].includes(area) ? area : LEARNING_AREAS_BY_LEVEL[t.key][0]); setYear(preserveYearForLevel(t.key, year)); setYearQuery(""); setPaperQuery(""); setSourceFilter("All sources"); setOnline(null); setStatus(""); }}>{t.key}</button>)}
      </div>
      <p className="paper-step-label">1 · Learning area</p>
      <div className="paper-chips" role="radiogroup" aria-label="Learning area">
        {LEARNING_AREAS_BY_LEVEL[key].map(a => <button key={a} role="radio" aria-checked={area === a} className={area === a ? "active" : ""} onClick={() => setArea(a)}>{a}</button>)}
      </div>
      <p className="paper-step-label">2 · Year <small>({YEARS_BY_LEVEL[key][YEARS_BY_LEVEL[key].length - 1]}–{YEARS_BY_LEVEL[key][0]} · {YEARS_BY_LEVEL[key].length} years — scroll, search or use dropdown)</small></p>
      <div className="paper-year-tools">
        <input aria-label="Search year" inputMode="numeric" placeholder="Search year e.g. 201" value={yearQuery} onChange={e => setYearQuery(e.target.value.replace(/[^0-9]/g, "").slice(0, 4))} />
        <select aria-label="Select year" value={year} onChange={e => setYear(e.target.value)}>
          {YEARS_BY_LEVEL[key].map(y => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>
      <div className="paper-chips paper-year-chips" role="radiogroup" aria-label="Year">
        {searchYears(key, yearQuery).map(y => <button key={y} role="radio" aria-checked={year === y} className={year === y ? "active" : ""} onClick={() => setYear(y)}>{y}</button>)}
        {searchYears(key, yearQuery).length === 0 && <small>No year matches “{yearQuery}” for {key} ({YEARS_BY_LEVEL[key][YEARS_BY_LEVEL[key].length - 1]}–{YEARS_BY_LEVEL[key][0]}).</small>}
      </div>

      <div className="paper-year-tools">
        <button type="button" onClick={() => stepYear(1)} disabled={yearIdx >= YEARS_BY_LEVEL[key].length - 1}>← Older year</button>
        <button type="button" onClick={() => stepYear(-1)} disabled={yearIdx <= 0}>Newer year →</button>
        {[1990, 2000, 2010, 2020].filter(d => decadeYears(key, d).length).map(d => <button key={d} type="button" onClick={() => setYear(decadeYears(key, d)[0])}>{d}s</button>)}
        <select aria-label="Paper number" value={paperNo} onChange={e => setPaperNo(e.target.value)}>{["Paper 1", "Paper 2", "Paper 3"].map(x => <option key={x}>{x}</option>)}</select>
      </div>
      <p><small>How to use: 1 Choose exam · 2 Learning area · 3 Year · 4 Generate &amp; preview (same shared preview for everyone) · 5 Mark yourself with the scheme. {matchedAll.length} source(s) available for this selection.</small></p>
      <p className="paper-auto-summary" aria-live="polite">{summary.label} · {paperNo}</p>
      <div className="paper-big-actions">
        <button type="button" className="paper-generate-btn" disabled={searchOnline.isPending} onClick={() => void generateWithSearch()}>
          {searchOnline.isPending ? `Searching online + generating ${key} ${year} ${area} in parallel…` : answersMode ? `Generate & preview ${key} ${year} ${area} marking scheme` : `Generate & preview ${key} ${year} ${area} paper`}</button>
        {!answersMode && <button type="button" disabled={searchOnline.isPending} onClick={() => void generateWithSearch(true)}>Paper + answers bundle</button>}
        <button type="button" onClick={() => window.print()}>Print-ready</button>
        <button type="button" onClick={startTimer}>{secondsLeft === null ? `Timer practice (${summary.durationMinutes} min)` : `Time left ${mmss}`}</button>
        {[15, 30].map(m => <button key={m} type="button" onClick={() => { clearInterval(timer.current); let sec = m * 60; setSecondsLeft(sec); timer.current = setInterval(() => { sec -= 1; setSecondsLeft(sec); if (sec <= 0) clearInterval(timer.current); }, 1000); }}>{m} min timer</button>)}
        <a href={whatsappShareUrl(`${key} ${year} ${area} past paper & marking scheme — BRITECH schemes.briantech.eu.cc`)} target="_blank" rel="noopener noreferrer">WhatsApp share</a>
      </div>

      <details className="paper-advanced"><summary>Advanced (optional)</summary>
        <p>Auto settings: {summary.grade}, {summary.format}, {summary.marks} marks, {summary.durationMinutes} minutes. Sources below are external and free at source unless labelled; independent sites are not KNEC affiliated, and revision/prediction papers are not official KNEC papers. Admin-uploaded papers preview at 75%, full after payment or admin-free.</p>
      </details>

      {status && <p role="alert">{status}</p>}
      {searchOnline.isPending && <p className="paper-searching" role="status" aria-live="polite">🔎 BRITECH engine + available AIs are searching online resources (Arena, Teacher.co.ke, KJSEA.co.ke, CompetenceBased, ReviseKenya…) for the official {key} {year} {area} {answersMode ? "marking scheme" : "paper"}…</p>}
      {online && <section className="paper-found-online"><h3>{online.primaryOfficial ? `🏛️ Official KNEC ${answersMode ? "marking scheme" : "question paper"} found · ${key} ${year} ${area}` : `Found online · ${key} ${year} ${area} (${online.found.length})`}</h3>
        <p>{online.note}</p><p><small>{online.ai.note} Searched: {online.searchedSources.map((x: any) => `${x.name}${x.ok ? ` ✓ ${x.links}` : " ✗"}`).join(" · ")}</small></p>
        <div className="recent-list">{online.found.map((f: any) => <div className="recent-empty knec-paper-item" key={f.id}><span><strong>{f.title}</strong>
          <small>{f.level} · {f.year} · {f.area} · Source: {f.sourceName} · Match score {f.score}{typeof f.aiScore === "number" ? ` · AI score ${f.aiScore}` : ""}</small><small>{f.note}</small></span>
          {f.embedUrl && <span className="paper-embed"><iframe title={`Official KNEC ${f.documentKind === "marking-scheme" ? "marking scheme" : "question paper"} preview: ${f.title}`} src={f.embedUrl} loading="lazy" style={{ width: "100%", height: 520, border: "1px solid #cbd5e1", borderRadius: 8 }} /><small>Official KNEC {f.documentKind === "marking-scheme" ? "marking scheme" : "question paper"} preview from source, page 1 — KNEC badge on cover — if blank, the source blocks embedding; use the link below.</small></span>}
          <a href={f.url} target="_blank" rel="noopener noreferrer">{f.documentKind === "marking-scheme" ? "Open marking scheme at source ↗" : "Open official question paper at source ↗"}</a>
          {f.markingSchemeUrl && f.markingSchemeUrl !== f.url && <a href={f.markingSchemeUrl} target="_blank" rel="noopener noreferrer">Marking scheme ↗</a>}</div>)}
          {online.found.length === 0 && <p>No official paper found online yet for this selection.</p>}</div>
        <div className="paper-big-actions"><button type="button" className="paper-generate-btn" onClick={() => onGeneratePractice(summary.generatorLevel, summary.grade, summary.subject, answersMode ? "Marking Schemes" : "KNEC Past Paper Practice", false, answersMode, online, { levelKey: key, area, year })}>
          {answersMode ? `Generate BRITECH marking scheme with all available AIs` : `Generate BRITECH ${key} ${year} ${area} practice paper`}</button></div>
        {answersMode && <p><small>Marking scheme generation uses BRITECH engine + all available AIs in parallel (best valid wins, engine fallback).</small></p>}
      </section>}
      <div className="paper-year-tools">
        <input aria-label="Search papers" placeholder="Search papers / source…" value={paperQuery} onChange={e => setPaperQuery(e.target.value)} />
        <select aria-label="Sort papers" value={sortBy} onChange={e => setSortBy(e.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="source">Source A–Z</option></select>
        <select aria-label="Filter by source" value={sourceFilter} onChange={e => setSourceFilter(e.target.value)}>{sources.map(x => <option key={x}>{x}</option>)}</select>
        <label><input type="checkbox" checked={freeOnly} onChange={e => setFreeOnly(e.target.checked)} /> Free only</label>
        <label><input type="checkbox" checked={msOnly} onChange={e => setMsOnly(e.target.checked)} /> With marking scheme</label>
        <button type="button" onClick={downloadChecklist}>Revision checklist</button>
        <button type="button" onClick={() => navigator.clipboard?.writeText(`${key} ${year} ${area} ${paperNo} past paper & marking scheme — schemes.briantech.eu.cc`)}>Copy share text</button>
      </div>
      <h3>{answersMode ? "Marking schemes" : "KNEC papers"} · {key} {year} {area} ({matched.length} of {matchedAll.length})</h3>
      <div className="recent-list">{matched.map(item)}{matched.length === 0 && <p>No verified source yet for this selection — generate the BRITECH practice version above.</p>}</div>

      <section className="paper-self-mark"><h3>Self-mark & strand weakness tracker</h3>
        <label>My score <input inputMode="numeric" value={score} onChange={e => setScore(e.target.value)} placeholder={`out of ${summary.marks}`} /></label>
        <span aria-live="polite">{score ? `${selfMarkPercent(Number(score) || 0, summary.marks)}% · ${gradeBand(selfMarkPercent(Number(score) || 0, summary.marks))}` : ""}</span>
        <div className="paper-chips">{["Section A", "Section B", "Calculations", "Essays", "Diagrams", "Time management"].map(s => <button key={s} aria-pressed={weak.includes(`${key}-${area}-${s}`)} className={weak.includes(`${key}-${area}-${s}`) ? "active" : ""} onClick={() => toggle(weak, setWeak, "britech-paper-weak", `${key}-${area}-${s}`)}>Weak: {s}</button>)}</div>
      </section>

      {recent.length > 0 && <><h3>Recent papers</h3><div className="recent-list">{byId(recent).map(item)}</div></>}
      {favourites.length > 0 && <><h3>Favourites</h3><div className="recent-list">{byId(favourites).map(item)}</div></>}
      {offline.length > 0 && <><h3>Offline saved papers</h3><p>Saved list on this device; open the source when online to download the file.</p><div className="recent-list">{byId(offline).map(item)}</div></>}
      <details className="paper-advanced"><summary>KNEC past papers FAQ</summary>
        <p><strong>Real or practice?</strong> Found-online papers are official KNEC papers and open free at source; BRITECH preview is original KNEC-format practice, same shared preview for all users per year. <strong>Marking scheme?</strong> Match level, area, year and paper number. <strong>Newest year missing?</strong> Sources may still be uploading — search again later. <strong>Download?</strong> BRITECH PDF unlocks after M-Pesa payment; admin free when switched on. Favourites: {favourites.length} · Recent: {recent.length}.</p></details>
      <p><small>Continue where you left: your last level, learning area and year are restored automatically.</small></p>
    </div>
  );
}
