import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BookOpen, Check, ClipboardCheck, GraduationCap, Link2, Search, Sparkles, Table2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { academicYearOptions } from "@shared/workspaceGuards";
import {
  EXPLORE_BANDS, EXPLORE_CATEGORIES, EXPLORE_NEW_ON_BRITECH, EXPLORE_QUICK_START_YEAR,
  EXPLORE_RECOMMENDED, EXPLORE_TERMS, exploreGradeById, exploreGradeForGeneratorGrade, exploreMatchedArea, exploreShareText,
  exploreTargetFor, filterExploreGrades, serializeExploreParams, type ExploreTarget,
} from "@shared/exploreResources";

export interface ExploreRecentDocument { id: string; title: string; meta: string }

const CATEGORY_ICONS: Record<string, typeof BookOpen> = {
  notes: BookOpen, schemes: Table2, "lesson-plans": ClipboardCheck,
  records: ClipboardCheck, exams: ClipboardCheck, knec: GraduationCap,
};

/**
 * Explore-by-grade hub at the top of the home dashboard. Picking a
 * grade preselects the matching level, grade, learning area, term and
 * year in the existing generator (Form 3/4 route to KCSE papers /
 * practice with a clear label). Documents are generated and previewed
 * in the normal BRITECH flow — this hub does not claim a ready-made
 * notes library.
 */
export default function ExploreResources({
  currentGrade, currentTerm, recentDocuments, onExplore, onViewRecent,
}: {
  currentGrade: string;
  currentTerm: string;
  recentDocuments: ExploreRecentDocument[];
  onExplore: (target: ExploreTarget) => void;
  onViewRecent: () => void;
}) {
  const [query, setQuery] = useState("");
  const [selectedGradeId, setSelectedGradeId] = useState<string>(
    () => exploreGradeForGeneratorGrade(currentGrade)?.id ?? "grade-4",
  );
  const [term, setTerm] = useState<string>(
    (EXPLORE_TERMS as readonly string[]).includes(currentTerm) ? currentTerm : "Term 1",
  );
  const [year, setYear] = useState<string>(EXPLORE_QUICK_START_YEAR);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  const visibleGrades = useMemo(() => filterExploreGrades(query), [query]);
  useEffect(() => {
    if (query && visibleGrades.length && !visibleGrades.some(g => g.id === selectedGradeId))
      setSelectedGradeId(visibleGrades[0].id);
  }, [query, visibleGrades, selectedGradeId]);
  const visibleIds = useMemo(() => new Set(visibleGrades.map(item => item.id)), [visibleGrades]);
  const selectedEntry = exploreGradeById(selectedGradeId);
  const searchedArea = selectedEntry ? exploreMatchedArea(selectedEntry, query) : null;
  const selectedTarget = exploreTargetFor({
    gradeId: selectedGradeId, categoryId: "notes", term, year,
    area: searchedArea ?? undefined,
  });
  const isFormClass = selectedGradeId.startsWith("form-");
  const yearOptions = useMemo(() => {
    const options = academicYearOptions();
    return options.includes(EXPLORE_QUICK_START_YEAR) ? options : [...options, EXPLORE_QUICK_START_YEAR].sort();
  }, []);

  const shareUrl = selectedTarget
    ? `${window.location.origin}${window.location.pathname}${serializeExploreParams({
        gradeId: selectedTarget.gradeId, categoryId: "notes", term, year, area: selectedTarget.area,
      })}`
    : "";
  const copyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch { setCopied(false); setCopyFailed(true); window.setTimeout(() => setCopyFailed(false), 6000); }
  };

  const start = (gradeId: string, categoryId: string, area?: string) => {
    const target = exploreTargetFor({ gradeId, categoryId, term, year, area });
    if (target) onExplore(target);
  };

  return (
    <section id="explore-cbe-resources" className="explore-hub" aria-labelledby="explore-cbe-heading">
      <div className="explore-hub-heading">
        <div>
          <span className="eyebrow"><span className="eyebrow-line" /> EXPLORE BY GRADE</span>
          <h3 id="explore-cbe-heading">Explore CBE resources by grade</h3>
          <p>
            Start with your class, then pick a term. BRITECH preselects the level, grade and
            learning area so you can generate and preview notes, schemes, plans and assessments
            for {EXPLORE_QUICK_START_YEAR} and beyond — preview before you pay.
          </p>
        </div>
        <label className="explore-search">
          <Search size={16} aria-hidden="true" />
          <span className="explore-search-label">Search grades and learning areas</span>
          <input
            type="search" value={query} onChange={event => setQuery(event.target.value)}
            placeholder="Search grade, band or learning area — e.g. Grade 7 science"
            aria-label="Search grades, bands and learning areas"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="Clear explore search">Clear</button>
          )}
        </label>
      </div>

      <div className="explore-categories" role="group" aria-label="Browse by category">
        {EXPLORE_CATEGORIES.map(category => {
          const Icon = CATEGORY_ICONS[category.id] ?? BookOpen;
          return (
            <button
              key={category.id} type="button" className="explore-category"
              onClick={() => start(selectedGradeId, category.id)}
              aria-label={`${category.label} for the selected grade: ${category.description}`}
            >
              <Icon size={16} aria-hidden="true" />
              <span><strong>{category.label}</strong><small>{selectedEntry ? `For ${selectedEntry.label} · ` : ""}{category.description}</small></span>
            </button>
          );
        })}
      </div>

      {visibleGrades.length === 0 ? (
        <div className="explore-empty" role="status">
          <Search size={20} aria-hidden="true" />
          <span>
            <strong>No grade matches “{query}”</strong>
            <small>Try a grade (Grade 7), a band (Junior Secondary) or a learning area (Mathematics).</small>
          </span>
          <button type="button" onClick={() => setQuery("")}>Show all grades</button>
        </div>
      ) : (
        <div className="explore-bands">
          {EXPLORE_BANDS.map(band => {
            const grades = band.grades.filter(item => visibleIds.has(item.id));
            if (!grades.length) return null;
            return (
              <div key={band.id} className="explore-band">
                <h4>{band.label}</h4>
                <div className="explore-grade-grid">
                  {grades.map(item => (
                    <button
                      key={item.id} type="button"
                      className={cn("explore-grade", selectedGradeId === item.id && "selected")}
                      aria-pressed={selectedGradeId === item.id}
                      aria-label={`${item.label}, ${band.label}${item.note ? `. ${item.note}` : ""}`}
                      onClick={() => setSelectedGradeId(item.id)}
                    >
                      <strong>{item.label}</strong>
                      <small>{exploreMatchedArea(item, query) ?? item.defaultArea}</small>
                      {selectedGradeId === item.id && <Check size={14} aria-hidden="true" />}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedTarget && (
        <div className="explore-quick-start" aria-label={isFormClass
          ? `${selectedTarget.gradeLabel} KCSE past papers and exam practice`
          : `${selectedTarget.gradeLabel} term notes quick-start`}>
          <div className="explore-quick-start-text">
            <strong>{isFormClass
              ? `${selectedTarget.gradeLabel} · KCSE past papers & exam practice`
              : `${selectedTarget.gradeLabel} · ${term} · ${year} notes`}</strong>
            <small>
              {selectedTarget.notice
                ?? `Preselects Lesson Notes for ${selectedTarget.gradeLabel} ${selectedTarget.area}, ${term} ${year}. Change the learning area in the generator.`}
            </small>
          </div>
          <div className="explore-term-row" role="group" aria-label="Choose term">
            {EXPLORE_TERMS.map(item => (
              <button
                key={item} type="button" aria-pressed={term === item}
                className={cn("explore-term", term === item && "selected")}
                onClick={() => setTerm(item)}
              >
                {item}
              </button>
            ))}
            <label className="explore-year">
              <span>Year</span>
              <select value={year} onChange={event => setYear(event.target.value)} aria-label="Academic year">
                {yearOptions.map(option => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>
          </div>
          <div className="explore-quick-actions">
            <button type="button" className="explore-start-btn" onClick={() => start(selectedGradeId, "notes", searchedArea ?? undefined)}>
              {isFormClass
                ? <>Open {selectedTarget.gradeLabel} KCSE past papers <ArrowRight size={15} aria-hidden="true" /></>
                : <>Start {selectedTarget.gradeLabel} {term} notes <ArrowRight size={15} aria-hidden="true" /></>}
            </button>
            <button type="button" className="explore-share-btn" onClick={() => void copyShareLink()}>
              <Link2 size={14} aria-hidden="true" /> {copied ? "Link copied ✓" : copyFailed ? "Copy failed — use WhatsApp share" : "Copy link"}
            </button>
            <a
              className="explore-share-btn"
              href={`https://wa.me/?text=${encodeURIComponent(exploreShareText(selectedTarget, shareUrl))}`}
              target="_blank" rel="noopener noreferrer"
            >
              Share on WhatsApp
            </a>
          </div>
        </div>
      )}

      <div className="explore-discovery">
        <div className="explore-discovery-card">
          <h4><Sparkles size={14} aria-hidden="true" /> Recommended starting points</h4>
          {EXPLORE_RECOMMENDED.map(item => (
            <button
              key={item.label} type="button" className="explore-discovery-link"
              onClick={() => { setSelectedGradeId(item.gradeId); start(item.gradeId, item.categoryId, item.area); }}
            >
              <span><strong>{item.label}</strong><small>{item.hint}</small></span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          ))}
        </div>
        <div className="explore-discovery-card">
          <h4>New on BRITECH</h4>
          <ul className="explore-new-list">
            {EXPLORE_NEW_ON_BRITECH.map(item => (
              <li key={item.label}><strong>{item.label}</strong><small>{item.hint}</small></li>
            ))}
          </ul>
        </div>
        {recentDocuments.length > 0 && (
          <div className="explore-discovery-card">
            <h4>Your recent documents</h4>
            {recentDocuments.slice(0, 3).map(item => (
              <button key={item.id} type="button" className="explore-discovery-link" onClick={onViewRecent}>
                <span><strong>{item.title}</strong><small>{item.meta}</small></span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            ))}
            <button type="button" className="explore-view-all" onClick={onViewRecent}>View all recent work</button>
          </div>
        )}
      </div>
    </section>
  );
}
