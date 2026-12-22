import { useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { KNEC_PAPER_LEVELS, KNEC_KIND_LABEL, VERIFIED_KNEC_PAST_PAPERS, filterKnecPapers, knecPaperYears, practiceSelectionFor, type KnecPastPaper } from "@shared/knecPastPapers";

export interface PreparedPaper { content: string; preview: unknown; documentToken: string | null; title: string; level: string; subject: string; year: string; mode: string }

export default function RealKnecPastPapers({ onGeneratePractice, onPrepareUploaded }: {
  onGeneratePractice: (level: string, grade: string, subject: string) => void;
  onPrepareUploaded: (paper: PreparedPaper) => void;
}) {
  const [level, setLevel] = useState("All");
  const [year, setYear] = useState("All");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const listQuery = trpc.knecPapers.list.useQuery(undefined, { staleTime: 60000 });
  const prepare = trpc.knecPapers.prepareDownload.useMutation({
    onSuccess: data => { setStatus(""); onPrepareUploaded(data as PreparedPaper); },
    onError: error => setStatus(error.message),
  });
  const papers: KnecPastPaper[] = (listQuery.data as KnecPastPaper[] | undefined) ?? VERIFIED_KNEC_PAST_PAPERS;
  const years = useMemo(() => knecPaperYears(papers), [papers]);
  const filtered = useMemo(() => filterKnecPapers(papers, { level, year, query }), [papers, level, year, query]);

  return (
    <div className="dashboard-panel knec-real-papers-panel">
      <div>
        <strong>Real KNEC Past Papers</strong>
        <p>Real past papers and official KNEC sample papers from free online educational resources. BRITECH does not rehost paper text — each item opens free at its source. This is different from <b>BRITECH KNEC-format practice</b> (original generated papers, not official KNEC papers), which you can generate from any item below.</p>
      </div>
      <div className="knec-paper-filters" role="search">
        <label>Level
          <select aria-label="Filter by level" value={level} onChange={e => setLevel(e.target.value)}>
            <option>All</option>
            {KNEC_PAPER_LEVELS.map(item => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label>Year
          <select aria-label="Filter by year" value={year} onChange={e => setYear(e.target.value)}>
            <option>All</option>
            {years.map(item => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label>Search subject
          <input aria-label="Search subject" value={query} onChange={e => setQuery(e.target.value)} placeholder="e.g. Mathematics" />
        </label>
        <span aria-live="polite">{filtered.length} paper{filtered.length === 1 ? "" : "s"} found</span>
      </div>
      {status && <p role="alert">{status}</p>}
      <div className="recent-list">
        {filtered.map(paper => {
          const practice = practiceSelectionFor(paper);
          return (
            <div className="recent-empty knec-paper-item" key={paper.id}>
              <span>
                <strong>{paper.title}</strong>
                <small>{paper.level} · {paper.year} · {paper.subject} · Source: {paper.sourceName} · {paper.access}</small>
                <small>{KNEC_KIND_LABEL[paper.kind]}{paper.note ? ` — ${paper.note}` : ""}</small>
              </span>
              {paper.sourceUrl && <a href={paper.sourceUrl} target="_blank" rel="noopener noreferrer">Open free source ↗</a>}
              {paper.markingSchemeUrl && <a href={paper.markingSchemeUrl} target="_blank" rel="noopener noreferrer">Marking scheme ↗</a>}
              {paper.kind === "admin-upload" && paper.adminId && (
                <button type="button" disabled={prepare.isPending} onClick={() => prepare.mutate({ id: paper.adminId! })}>
                  {prepare.isPending ? "Preparing…" : "Preview / download"}
                </button>
              )}
              <button type="button" onClick={() => onGeneratePractice(practice.level, practice.grade, practice.subject)}>
                Generate BRITECH practice version
              </button>
            </div>
          );
        })}
        {filtered.length === 0 && <p>No real past papers match that filter. Try another level, year or subject.</p>}
      </div>
    </div>
  );
}
