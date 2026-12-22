/* Real KNEC past papers — verified external sources only.
   BRITECH does not scrape or rehost paper text. Every entry links out to the
   free source where the paper is posted; admin-uploaded papers (rights
   confirmed) are stored separately in the knec_past_papers table.
   Links verified 2026-12-22: HEAD 200 for the free collections/PDFs below;
   KNEC CBA portal confirmed live (school login required for sample papers). */

export const KNEC_PAPER_LEVELS = ["KPSEA Grade 6", "KJSEA Grade 9", "KCPE", "KCSE / Senior"] as const;
export type KnecPaperLevel = (typeof KNEC_PAPER_LEVELS)[number];

export type KnecPaperKind =
  | "official-sample"      // Official KNEC sample paper (external source link, free at source)
  | "official-source"      // Official KNEC source (bookshop/EARC — priced at source)
  | "external-free"        // Real past paper posted free by a Kenyan educational site
  | "admin-upload";        // Admin-uploaded real paper (rights confirmed)

export interface KnecPastPaper {
  id: string;
  title: string;
  level: KnecPaperLevel;
  year: string;            // e.g. "2024" or "2022–2025"
  subject: string;         // "All subjects" for collections
  sourceName: string;
  sourceUrl: string;
  markingSchemeUrl?: string;
  kind: KnecPaperKind;
  access: string;          // human label: free / school login / priced
  note?: string;
  enabled?: boolean;
  mode?: "original" | "modified";
  adminId?: number;
}

export const KNEC_KIND_LABEL: Record<KnecPaperKind, string> = {
  "official-sample": "Official KNEC sample paper (external source link, free at source)",
  "official-source": "Official KNEC source",
  "external-free": "Real KNEC past paper — free at source (external link)",
  "admin-upload": "Real paper uploaded by admin (rights confirmed)",
};

export const VERIFIED_KNEC_PAST_PAPERS: KnecPastPaper[] = [
  // ---- Official KNEC ----
  { id: "knec-cba-kjsea-samples", title: "KJSEA Sample Papers — all learning areas (KNEC CBA Portal)", level: "KJSEA Grade 9", year: "2025", subject: "All subjects", sourceName: "KNEC CBA Portal (cba.knec.ac.ke)", sourceUrl: "https://cba.knec.ac.ke", kind: "official-sample", access: "Free — school assessment-centre login", note: "Grade 9 Portal → Instructions & Sample Papers → Download. Posted by KNEC Jan 2025 to familiarise learners with KJSEA format." },
  { id: "knec-cba-kpsea-omr", title: "KPSEA Sample Cover Pages & OMR Sheets (KNEC CBA Portal)", level: "KPSEA Grade 6", year: "2025", subject: "All subjects", sourceName: "KNEC CBA Portal (cba.knec.ac.ke)", sourceUrl: "https://cba.knec.ac.ke", kind: "official-sample", access: "Free — school assessment-centre login", note: "Grade 6 Portal → Download Sample Cover Page and OMR (601 English, 602 Kiswahili, 606 KSL)." },
  { id: "knec-bookshop", title: "KNEC Bookshop — KCSE/KCPE past papers, questions & marking schemes", level: "KCSE / Senior", year: "Various", subject: "All subjects", sourceName: "KNEC (knec.ac.ke)", sourceUrl: "https://www.knec.ac.ke/our-bookshop/index.html", kind: "official-source", access: "Priced publications at source", note: "Official printed past papers, marking schemes and feedback reports." },
  { id: "knec-earc", title: "KNEC EARC — Past Papers & Marking Schemes (KPSEA, KJSEA, KCSE)", level: "KJSEA Grade 9", year: "Various", subject: "All subjects", sourceName: "KNEC EARC (earc.knec.ac.ke)", sourceUrl: "https://earc.knec.ac.ke/services", kind: "official-source", access: "Library membership at source", note: "Assessment resource centre: past papers, feedback reports, marking schemes." },

  // ---- KPSEA free ----
  { id: "kpsea-revisekenya", title: "KPSEA Past Papers 2022, 2023 & 2024 with marking schemes", level: "KPSEA Grade 6", year: "2022–2024", subject: "All subjects", sourceName: "ReviseKenya", sourceUrl: "https://www.revisekenya.com/2022-2023-2024-kpsea-past-papers/", kind: "external-free", access: "Free at source" },
  { id: "kpsea-kcberevision", title: "KPSEA Past Paper Questions with Marking Schemes 2022–2025", level: "KPSEA Grade 6", year: "2022–2025", subject: "All subjects", sourceName: "KCBERevision", sourceUrl: "https://www.kcberevision.co.ke/kpsea-past-paper-questions-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Mathematics, English, Kiswahili, Integrated Science, Creative Arts & Social Studies." },
  { id: "kpsea-easyelimu-2024", title: "KPSEA 2024 Past Papers — Mathematics & English with marking schemes", level: "KPSEA Grade 6", year: "2024", subject: "Mathematics, English", sourceName: "EasyElimu", sourceUrl: "https://www.easyelimu.com/term-exams/year/kpsea-grade-6-past-papers/kpsea-cbc-grade-6-2024-exams", kind: "external-free", access: "Free at source" },
  { id: "kpsea-kcserevision-2022", title: "2022 KPSEA Past Papers (English, Kiswahili, Mathematics, Creative Arts & Social Studies)", level: "KPSEA Grade 6", year: "2022", subject: "All subjects", sourceName: "KCSERevision", sourceUrl: "https://kcserevision.com/2022-kenya-primary-school-education-assessment-past-papers/", kind: "external-free", access: "Free at source" },

  // ---- KJSEA free ----
  { id: "kjsea-competencebased-2025", title: "KJSEA 2025 Questions & Answers — all subjects with marking schemes", level: "KJSEA Grade 9", year: "2025", subject: "All subjects", sourceName: "CompetenceBased", sourceUrl: "https://competencebased.com/kjsea-2025-questions-and-answers-free-past-papers-with-marking-schemes-all-subjects/", kind: "external-free", access: "Free at source" },
  { id: "kjsea-2025-maths-ms", title: "KJSEA 2025 Mathematics (903) Marking Scheme", level: "KJSEA Grade 9", year: "2025", subject: "Mathematics", sourceName: "CompetenceBased", sourceUrl: "https://competencebased.com/kjsea-2025-questions-and-answers-free-past-papers-with-marking-schemes-all-subjects/", markingSchemeUrl: "https://competencebased.com/wp-content/uploads/2026/07/2025-mathematics-kjsea-past-paper-with-answers-and-marking-scheme-marking-scheme.pdf", kind: "external-free", access: "Free at source" },
  { id: "kjsea-2025-agric-ms", title: "KJSEA 2025 Agriculture & Nutrition (906/1) Marking Scheme", level: "KJSEA Grade 9", year: "2025", subject: "Agriculture & Nutrition", sourceName: "CompetenceBased", sourceUrl: "https://competencebased.com/kjsea-2025-questions-and-answers-free-past-papers-with-marking-schemes-all-subjects/", markingSchemeUrl: "https://competencebased.com/wp-content/uploads/2026/07/2025-agriculture-and-nutrition-kjsea-past-paper-with-answers-and-marking-scheme-marking-scheme.pdf", kind: "external-free", access: "Free at source" },
  { id: "kjsea-2025-pretech-ms", title: "KJSEA 2025 Pre-Technical Studies (912/1) Marking Scheme", level: "KJSEA Grade 9", year: "2025", subject: "Pre-Technical Studies", sourceName: "CompetenceBased", sourceUrl: "https://competencebased.com/kjsea-2025-questions-and-answers-free-past-papers-with-marking-schemes-all-subjects/", markingSchemeUrl: "https://competencebased.com/wp-content/uploads/2026/07/2025-pre-technical-studies-kjsea-past-paper-with-answers-and-marking-scheme-marking-scheme.pdf", kind: "external-free", access: "Free at source" },

  // ---- KCPE free ----
  { id: "kcpe-teacher-2023", title: "2023 KCPE Past Papers & Marking Schemes (final KCPE)", level: "KCPE", year: "2023", subject: "All subjects", sourceName: "Teacher.co.ke", sourceUrl: "https://teacher.co.ke/amp/2023-kcpe-past-papers-and-answers/", kind: "external-free", access: "Free at source", note: "Science, Mathematics, Social Studies, Kiswahili, English." },
  { id: "kcpe-elimukenya", title: "KCPE Past Papers with Marking Schemes 2013–2022", level: "KCPE", year: "2013–2022", subject: "All subjects", sourceName: "ElimuKenya", sourceUrl: "https://elimukenya.co.ke/kcpe-past-papers-with-marking-schemes/", kind: "external-free", access: "Free at source" },
  { id: "kcpe-shulefiti", title: "KNEC KCPE Past Papers & Marking Schemes 2004–2022", level: "KCPE", year: "2004–2022", subject: "All subjects", sourceName: "ShuleFiti", sourceUrl: "https://www.shulefiti.co.ke/primary/knec", kind: "external-free", access: "Free at source" },

  // ---- KCSE free ----
  { id: "kcse-kcserevision", title: "KCSE Online Past Papers with Marking Schemes 1996–2025", level: "KCSE / Senior", year: "1996–2025", subject: "All subjects", sourceName: "KCSERevision", sourceUrl: "https://kcserevision.com/kcse-online-past-papers-with-marking-schemes/", kind: "external-free", access: "Free at source, no registration" },
  { id: "kcse-revisekenya", title: "KCSE Exams & Answers — past papers with marking schemes 1995–2025", level: "KCSE / Senior", year: "1995–2025", subject: "All subjects", sourceName: "ReviseKenya", sourceUrl: "https://www.revisekenya.com/kcse-exams-answers/", kind: "external-free", access: "Free at source" },
  { id: "kcse-educationnewshub", title: "KCSE Past Papers with Marking Schemes — all subjects & years (PDF)", level: "KCSE / Senior", year: "Various", subject: "All subjects", sourceName: "Education News Hub", sourceUrl: "https://educationnewshub.co.ke/kcse-past-papers-with-marking-schemes-free-all-subjects-and-years/", kind: "external-free", access: "Free at source" },
];

export function filterKnecPapers(papers: KnecPastPaper[], filters: { level?: string; year?: string; query?: string }): KnecPastPaper[] {
  const q = (filters.query ?? "").trim().toLowerCase();
  return papers.filter(p =>
    (!filters.level || filters.level === "All" || p.level === filters.level) &&
    (!filters.year || filters.year === "All" || p.year.includes(filters.year)) &&
    (!q || `${p.title} ${p.subject} ${p.sourceName} ${p.year} ${p.level}`.toLowerCase().includes(q)));
}

export function knecPaperYears(papers: KnecPastPaper[]): string[] {
  const years = new Set<string>();
  for (const p of papers) for (const m of p.year.matchAll(/(20\d{2}|19\d{2})/g)) years.add(m[1]);
  return [...years].sort().reverse();
}

/** Map a past-paper level to the BRITECH generator selection for a practice version. */
export function practiceSelectionFor(paper: Pick<KnecPastPaper, "level" | "subject">): { level: string; grade: string; subject: string } {
  const subject = paper.subject === "All subjects" ? "Mathematics" : paper.subject.split(",")[0].trim();
  switch (paper.level) {
    case "KPSEA Grade 6": return { level: "Primary School", grade: "Grade 6", subject: subject === "Integrated Science" ? "Science & Technology" : subject };
    case "KJSEA Grade 9": return { level: "Junior School", grade: "Grade 9", subject: subject === "Agriculture & Nutrition" ? "Agriculture" : subject };
    case "KCPE": return { level: "Primary School", grade: "Grade 6", subject };
    default: return { level: "Senior School", grade: "Grade 12", subject: subject === "Mathematics" ? "Core Mathematics" : subject };
  }
}

export function isValidPaperUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try { const u = new URL(value); return u.protocol === "https:" || u.protocol === "http:"; } catch { return false; }
}
