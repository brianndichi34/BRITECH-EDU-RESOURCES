import { useMemo, useState } from "react";
import { examFormatSummary } from "@shared/assessmentEngine";

export type ExamSelection = { level: string; grade: string; area: string; term: string; docType: string; bundle: boolean };
const LEVELS: Record<string, { grades: string[]; areas: string[] }> = {
  "Primary School": { grades: ["PP1","PP2","Grade 1","Grade 2","Grade 3","Grade 4","Grade 5","Grade 6"], areas: ["English","Kiswahili","Mathematics","Integrated Science","Social Studies","Creative Arts","Christian Religious Education","Islamic Religious Education","Agriculture","Home Science"] },
  "Junior School": { grades: ["Grade 7","Grade 8","Grade 9"], areas: ["English","Kiswahili","Mathematics","Integrated Science","Social Studies","Agriculture & Nutrition","Pre-Technical Studies","Creative Arts & Sports","Christian Religious Education","Islamic Religious Education","Business Studies","Computer Science"] },
  "Senior School": { grades: ["Grade 10","Grade 11","Grade 12"], areas: ["English","Kiswahili","Mathematics","Biology","Chemistry","Physics","Computer Science","Business Studies","Geography","History","Christian Religious Education","Agriculture","Home Science"] },
};
const TYPES = [
  { value: "CATs", label: "CAT", hint: "Class test · 30 marks" },
  { value: "CATs & Exams", label: "Exam", hint: "End-term KNEC-format exam" },
  { value: "KNEC Past Paper Practice", label: "KNEC practice", hint: "KPSEA / KJSEA format practice" },
];
export default function ExamGenerator({ onGenerate, initial }: { onGenerate: (s: ExamSelection) => void; initial?: { level?: string; grade?: string; area?: string; term?: string } }) {
  const initialLevel = initial?.level && LEVELS[initial.level] ? initial.level : "Junior School";
  const [level, setLevel] = useState(initialLevel);
  const [grade, setGrade] = useState(initial?.grade && LEVELS[initialLevel].grades.includes(initial.grade) ? initial.grade : "Grade 9");
  const [area, setArea] = useState(initial?.area && LEVELS[initialLevel].areas.includes(initial.area) ? initial.area : "Mathematics");
  const [term, setTerm] = useState(initial?.term && ["Term 1","Term 2","Term 3"].includes(initial.term) ? initial.term : "Term 1");
  const [docType, setDocType] = useState("CATs & Exams");
  const [bundle, setBundle] = useState(true);
  const cfg = LEVELS[level];
  const summary = useMemo(() => examFormatSummary({ level, grade, subject: area, docType }), [level, grade, area, docType]);
  const pickLevel = (l: string) => { setLevel(l); setGrade(LEVELS[l].grades[LEVELS[l].grades.length - 1]); if (!LEVELS[l].areas.includes(area)) setArea(LEVELS[l].areas[2]); };
  return <section className="dashboard-panel exam-generator-panel" aria-label="Exam Generator">
    <div><strong>Exam Generator</strong><small>Choose level, grade, learning area, term and type — marks and duration are set automatically. Generate goes straight to PDF preview inside BRITECH, with Preview / Download tabs. Download unlocks after M-Pesa payment (admin free).</small></div>
    <div className="paper-level-tabs" role="tablist" aria-label="Level">{Object.keys(LEVELS).map(l => <button key={l} role="tab" aria-selected={level===l} className={level===l?"active":""} onClick={() => pickLevel(l)}>{l.replace(" School","")}</button>)}</div>
    <p className="paper-step-label">1 · Grade</p>
    <div className="paper-chips">{cfg.grades.map(g => <button key={g} className={grade===g?"active":""} aria-pressed={grade===g} onClick={() => setGrade(g)}>{g}</button>)}</div>
    <p className="paper-step-label">2 · Learning area</p>
    <div className="paper-chips">{cfg.areas.map(a => <button key={a} className={area===a?"active":""} aria-pressed={area===a} onClick={() => setArea(a)}>{a}</button>)}</div>
    <p className="paper-step-label">3 · Term &amp; type</p>
    <div className="paper-chips">{["Term 1","Term 2","Term 3"].map(t => <button key={t} className={term===t?"active":""} aria-pressed={term===t} onClick={() => setTerm(t)}>{t}</button>)}</div>
    <div className="paper-chips">{TYPES.map(t => <button key={t.value} className={docType===t.value?"active":""} aria-pressed={docType===t.value} onClick={() => setDocType(t.value)}>{t.label}<small> {t.hint}</small></button>)}</div>
    <label className="exam-bundle-toggle"><input type="checkbox" checked={bundle} onChange={e => setBundle(e.target.checked)} /> Include marking scheme bundle (answers + mark allocation in the same document)</label>
    <p className="paper-auto-summary" role="status">{grade} {area} · {term} · {summary.formatLabel} · {summary.sections} · <strong>{summary.totalMarks} marks · {summary.timeLabel} (auto)</strong></p>
    <button className="paper-generate-btn" onClick={() => onGenerate({ level, grade, area, term, docType, bundle })}>Generate &amp; preview {grade} {area} {TYPES.find(t=>t.value===docType)?.label}</button>
    <small>Original BRITECH KNEC-format practice — not an official KNEC paper. 75% preview free inside BRITECH; full PDF after payment.</small>
  </section>;
}
