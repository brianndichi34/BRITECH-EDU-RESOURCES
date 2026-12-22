import { useEffect, useMemo, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { KNEC_KIND_LABEL, VERIFIED_KNEC_PAST_PAPERS, PAPER_LEVEL_TABS, LEARNING_AREAS_BY_LEVEL, YEARS_BY_LEVEL, autoPaperSummary, matchingPapers, answersFor, whatsappShareUrl, selfMarkPercent, toggleId, pushRecent, type KnecPastPaper, type PaperLevelKey } from "@shared/knecPastPapers";

export interface PreparedPaper { content: string; preview: unknown; documentToken: string | null; title: string; level: string; subject: string; year: string; mode: string }
const load = (k: string, fb: any) => { try { return JSON.parse(localStorage.getItem(k) || "") ?? fb; } catch { return fb; } };
const save = (k: string, v: any) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

export default function RealKnecPastPapers({ mode = "papers", onGeneratePractice, onPrepareUploaded }: {
  mode?: "papers" | "answers";
  onGeneratePractice: (level: string, grade: string, subject: string, docType?: string, bundle?: boolean) => void;
  onPrepareUploaded: (paper: PreparedPaper) => void;
}) {
  const answersMode = mode === "answers";
  const last = load("britech-paper-last", {});
  const [key, setKey] = useState<PaperLevelKey>(last.key || "KJSEA");
  const [area, setArea] = useState<string>(last.area || "Mathematics");
  const [year, setYear] = useState<string>(last.year || "2025");
  const [status, setStatus] = useState("");
  const [recent, setRecent] = useState<string[]>(() => load("britech-paper-recent", []));
  const [favourites, setFavourites] = useState<string[]>(() => load("britech-paper-favourites", []));
  const [offline, setOffline] = useState<string[]>(() => load("britech-paper-offline", []));
  const [score, setScore] = useState(""); const [weak, setWeak] = useState<string[]>(() => load("britech-paper-weak", []));
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null); const timer = useRef<any>(null);
  const listQuery = trpc.knecPapers.list.useQuery(undefined, { staleTime: 60000 });
  const prepare = trpc.knecPapers.prepareDownload.useMutation({ onSuccess: d => { setStatus(""); onPrepareUploaded(d as PreparedPaper); }, onError: e => setStatus(e.message) });
  const papers: KnecPastPaper[] = (listQuery.data as KnecPastPaper[] | undefined) ?? VERIFIED_KNEC_PAST_PAPERS;
  const summary = autoPaperSummary(key, area, year);
  const matched = useMemo(() => answersMode ? answersFor(papers, key, area, year) : matchingPapers(papers, key, area, year), [papers, key, area, year, answersMode]);
  const byId = (ids: string[]) => ids.map(id => papers.find(p => p.id === id)).filter(Boolean) as KnecPastPaper[];

  useEffect(() => { save("britech-paper-last", { key, area, year }); }, [key, area, year]); // continue where you left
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
      <div><strong>{answersMode ? "Answers & Marking Schemes" : "Real KNEC Past Papers"}</strong>
        <p>{answersMode ? "Choose learning area and year only — marking schemes and answer keys for that paper, plus a generated BRITECH marking scheme." : "Choose learning area and year only. Grade, format, marks and duration are set automatically. Real papers open free at their source; BRITECH practice is original generated, not official KNEC papers."}</p></div>

      <div className="paper-level-tabs" role="tablist" aria-label="Paper level">
        {PAPER_LEVEL_TABS.map(t => <button key={t.key} role="tab" aria-selected={key === t.key} className={key === t.key ? "active" : ""} onClick={() => { setKey(t.key); setArea(LEARNING_AREAS_BY_LEVEL[t.key][0]); setYear(YEARS_BY_LEVEL[t.key][0]); }}>{t.key}</button>)}
      </div>
      <p className="paper-step-label">1 · Learning area</p>
      <div className="paper-chips" role="radiogroup" aria-label="Learning area">
        {LEARNING_AREAS_BY_LEVEL[key].map(a => <button key={a} role="radio" aria-checked={area === a} className={area === a ? "active" : ""} onClick={() => setArea(a)}>{a}</button>)}
      </div>
      <p className="paper-step-label">2 · Year</p>
      <div className="paper-chips" role="radiogroup" aria-label="Year">
        {YEARS_BY_LEVEL[key].map(y => <button key={y} role="radio" aria-checked={year === y} className={year === y ? "active" : ""} onClick={() => setYear(y)}>{y}</button>)}
      </div>

      <p className="paper-auto-summary" aria-live="polite">{summary.label}</p>
      <div className="paper-big-actions">
        <button type="button" className="paper-generate-btn" onClick={() => onGeneratePractice(summary.generatorLevel, summary.grade, summary.subject, answersMode ? "Marking Schemes" : "KNEC Past Paper Practice")}>
          {answersMode ? `Generate ${key} ${year} ${area} marking scheme` : `Generate ${key} ${year} ${area} paper`}</button>
        {!answersMode && <button type="button" onClick={() => onGeneratePractice(summary.generatorLevel, summary.grade, summary.subject, "KNEC Past Paper Practice", true)}>Paper + answers bundle</button>}
        <button type="button" onClick={() => window.print()}>Print-ready</button>
        <button type="button" onClick={startTimer}>{secondsLeft === null ? `Timer practice (${summary.durationMinutes} min)` : `Time left ${mmss}`}</button>
        <a href={whatsappShareUrl(`${key} ${year} ${area} past paper & marking scheme — BRITECH schemes.briantech.eu.cc`)} target="_blank" rel="noopener noreferrer">WhatsApp share</a>
      </div>

      <details className="paper-advanced"><summary>Advanced (optional)</summary>
        <p>Auto settings: {summary.grade}, {summary.format}, {summary.marks} marks, {summary.durationMinutes} minutes. Sources below are external and free at source unless labelled; independent sites are not KNEC affiliated, and revision/prediction papers are not official KNEC papers. Admin-uploaded papers preview at 75%, full after payment or admin-free.</p>
      </details>

      {status && <p role="alert">{status}</p>}
      <h3>{answersMode ? "Marking schemes" : "Real papers"} · {key} {year} {area} ({matched.length})</h3>
      <div className="recent-list">{matched.map(item)}{matched.length === 0 && <p>No verified source yet for this selection — generate the BRITECH practice version above.</p>}</div>

      <section className="paper-self-mark"><h3>Self-mark & strand weakness tracker</h3>
        <label>My score <input inputMode="numeric" value={score} onChange={e => setScore(e.target.value)} placeholder={`out of ${summary.marks}`} /></label>
        <span aria-live="polite">{score ? `${selfMarkPercent(Number(score) || 0, summary.marks)}%` : ""}</span>
        <div className="paper-chips">{["Section A", "Section B", "Calculations", "Essays", "Diagrams", "Time management"].map(s => <button key={s} aria-pressed={weak.includes(`${key}-${area}-${s}`)} className={weak.includes(`${key}-${area}-${s}`) ? "active" : ""} onClick={() => toggle(weak, setWeak, "britech-paper-weak", `${key}-${area}-${s}`)}>Weak: {s}</button>)}</div>
      </section>

      {recent.length > 0 && <><h3>Recent papers</h3><div className="recent-list">{byId(recent).map(item)}</div></>}
      {favourites.length > 0 && <><h3>Favourites</h3><div className="recent-list">{byId(favourites).map(item)}</div></>}
      {offline.length > 0 && <><h3>Offline saved papers</h3><p>Saved list on this device; open the source when online to download the file.</p><div className="recent-list">{byId(offline).map(item)}</div></>}
      <p><small>Continue where you left: your last level, learning area and year are restored automatically.</small></p>
    </div>
  );
}
