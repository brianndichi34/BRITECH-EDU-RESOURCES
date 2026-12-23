/* KNEC past papers — verified external sources only.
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
  | "admin-upload";        // Admin-uploaded KNEC paper (rights confirmed)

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
  "admin-upload": "KNEC paper uploaded by admin (rights confirmed)",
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

  // ---- KJSEA collections (independent sites, not KNEC affiliated) ----
  { id: "kjsea-co-ke", title: "KJSEA Past Papers & Marking Schemes for Grade 9", level: "KJSEA Grade 9", year: "2025–2026", subject: "All subjects", sourceName: "kjsea.co.ke (independent, not KNEC affiliated)", sourceUrl: "https://kjsea.co.ke/", markingSchemeUrl: "https://kjsea.co.ke/", kind: "external-free", access: "Free at source", note: "Independent revision site — not KNEC affiliated. Any prediction papers there are revision practice, not official KNEC papers." },
  { id: "kjsea-teacher-2025", title: "2025 KJSEA Past Papers with Marking Schemes — all learning areas", level: "KJSEA Grade 9", year: "2025", subject: "All subjects", sourceName: "Teacher.co.ke", sourceUrl: "https://teacher.co.ke/2025-kjsea-past-papers-with-marking-schemes/", markingSchemeUrl: "https://teacher.co.ke/2025-kjsea-past-papers-with-marking-schemes/", kind: "external-free", access: "Free at source" },
  { id: "kjsea-arena-2026", title: "KJSEA 2026 KNEC Exam Papers with Marking Schemes — all learning areas", level: "KJSEA Grade 9", year: "2026", subject: "All subjects", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Per-learning-area downloads on the source page; some areas may still be uploading — check at source." },
  { id: "kjsea-arena-2025", title: "KJSEA 2025 KNEC Exam Papers with Marking Schemes — all learning areas", level: "KJSEA Grade 9", year: "2025", subject: "All subjects", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "2025 section on the same Arena collection page." },

  { id: "kjsea-arena-2026-mathematics", title: "KJSEA 2026 Mathematics Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2026", subject: "Mathematics", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose Mathematics 2026; availability per area at source." },
  { id: "kjsea-arena-2026-english", title: "KJSEA 2026 English Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2026", subject: "English", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose English 2026; availability per area at source." },
  { id: "kjsea-arena-2026-kiswahili", title: "KJSEA 2026 Kiswahili Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2026", subject: "Kiswahili", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose Kiswahili 2026; availability per area at source." },
  { id: "kjsea-arena-2026-integrated-science", title: "KJSEA 2026 Integrated Science Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2026", subject: "Integrated Science", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose Integrated Science 2026; availability per area at source." },
  { id: "kjsea-arena-2026-agriculture-nutrition", title: "KJSEA 2026 Agriculture & Nutrition Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2026", subject: "Agriculture & Nutrition", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose Agriculture & Nutrition 2026; availability per area at source." },
  { id: "kjsea-arena-2026-pre-technical-studies", title: "KJSEA 2026 Pre-Technical Studies Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2026", subject: "Pre-Technical Studies", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose Pre-Technical Studies 2026; availability per area at source." },
  { id: "kjsea-arena-2026-creative-arts-sports", title: "KJSEA 2026 Creative Arts & Sports Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2026", subject: "Creative Arts & Sports", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose Creative Arts & Sports 2026; availability per area at source." },
  { id: "kjsea-arena-2026-social-studies", title: "KJSEA 2026 Social Studies Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2026", subject: "Social Studies", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose Social Studies 2026; availability per area at source." },
  { id: "kjsea-arena-2026-cre", title: "KJSEA 2026 CRE Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2026", subject: "CRE", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose CRE 2026; availability per area at source." },
  { id: "kjsea-arena-2026-ire", title: "KJSEA 2026 IRE Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2026", subject: "IRE", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose IRE 2026; availability per area at source." },
  { id: "kjsea-arena-2026-hre", title: "KJSEA 2026 HRE Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2026", subject: "HRE", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose HRE 2026; availability per area at source." },
  { id: "kjsea-arena-2025-mathematics", title: "KJSEA 2025 Mathematics Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2025", subject: "Mathematics", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose Mathematics 2025; availability per area at source." },
  { id: "kjsea-arena-2025-english", title: "KJSEA 2025 English Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2025", subject: "English", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose English 2025; availability per area at source." },
  { id: "kjsea-arena-2025-kiswahili", title: "KJSEA 2025 Kiswahili Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2025", subject: "Kiswahili", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose Kiswahili 2025; availability per area at source." },
  { id: "kjsea-arena-2025-integrated-science", title: "KJSEA 2025 Integrated Science Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2025", subject: "Integrated Science", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose Integrated Science 2025; availability per area at source." },
  { id: "kjsea-arena-2025-agriculture-nutrition", title: "KJSEA 2025 Agriculture & Nutrition Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2025", subject: "Agriculture & Nutrition", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose Agriculture & Nutrition 2025; availability per area at source." },
  { id: "kjsea-arena-2025-pre-technical-studies", title: "KJSEA 2025 Pre-Technical Studies Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2025", subject: "Pre-Technical Studies", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose Pre-Technical Studies 2025; availability per area at source." },
  { id: "kjsea-arena-2025-creative-arts-sports", title: "KJSEA 2025 Creative Arts & Sports Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2025", subject: "Creative Arts & Sports", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose Creative Arts & Sports 2025; availability per area at source." },
  { id: "kjsea-arena-2025-social-studies", title: "KJSEA 2025 Social Studies Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2025", subject: "Social Studies", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose Social Studies 2025; availability per area at source." },
  { id: "kjsea-arena-2025-cre", title: "KJSEA 2025 CRE Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2025", subject: "CRE", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose CRE 2025; availability per area at source." },
  { id: "kjsea-arena-2025-ire", title: "KJSEA 2025 IRE Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2025", subject: "IRE", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose IRE 2025; availability per area at source." },
  { id: "kjsea-arena-2025-hre", title: "KJSEA 2025 HRE Paper & Marking Scheme", level: "KJSEA Grade 9", year: "2025", subject: "HRE", sourceName: "Teachers Arena (arena.co.ke)", sourceUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", markingSchemeUrl: "https://arena.co.ke/full-kjsea-2026-knec-exam-papers-with-marking-schemes/", kind: "external-free", access: "Free at source", note: "Open the collection and choose HRE 2025; availability per area at source." },

  // ---- KCPE free ----
  { id: "kcpe-teacher-2023", title: "2023 KCPE Past Papers & Marking Schemes (final KCPE)", level: "KCPE", year: "2023", subject: "All subjects", sourceName: "Teacher.co.ke", sourceUrl: "https://teacher.co.ke/amp/2023-kcpe-past-papers-and-answers/", kind: "external-free", access: "Free at source", note: "Science, Mathematics, Social Studies, Kiswahili, English." },
  { id: "kcpe-elimukenya", title: "KCPE Past Papers with Marking Schemes 2013–2022", level: "KCPE", year: "2013–2022", subject: "All subjects", sourceName: "ElimuKenya", sourceUrl: "https://elimukenya.co.ke/kcpe-past-papers-with-marking-schemes/", kind: "external-free", access: "Free at source" },
  { id: "kcpe-shulefiti", title: "KNEC KCPE Past Papers & Marking Schemes 2004–2022", level: "KCPE", year: "2004–2022", subject: "All subjects", sourceName: "ShuleFiti", sourceUrl: "https://www.shulefiti.co.ke/primary/knec", kind: "external-free", access: "Free at source" },

  // ---- KCSE free ----
  { id: "kcse-kcserevision", title: "KCSE Online Past Papers with Marking Schemes 1996–2025", level: "KCSE / Senior", year: "1996–2025", subject: "All subjects", sourceName: "KCSERevision", sourceUrl: "https://kcserevision.com/kcse-online-past-papers-with-marking-schemes/", kind: "external-free", access: "Free at source, no registration" },
  { id: "kcse-revisekenya", title: "KCSE Exams & Answers — past papers with marking schemes 1995–2025", level: "KCSE / Senior", year: "1995–2025", subject: "All subjects", sourceName: "ReviseKenya", sourceUrl: "https://www.revisekenya.com/kcse-exams-answers/", kind: "external-free", access: "Free at source" },
  { id: "kcse-educationnewshub", title: "KCSE Past Papers with Marking Schemes — all subjects & years (PDF)", level: "KCSE / Senior", year: "Various", subject: "All subjects", sourceName: "Education News Hub", sourceUrl: "https://educationnewshub.co.ke/kcse-past-papers-with-marking-schemes-free-all-subjects-and-years/", kind: "external-free", access: "Free at source" },
  // ---- 10 additional verified sources (checked live 2026-12-23, link-out only) ----
  { id: "kjsea-akiliguide-2025", title: "KJSEA 2025 Past Papers with Marking Schemes — all learning areas", level: "KJSEA Grade 9", year: "2025", subject: "All subjects", sourceName: "AkiliGuide", sourceUrl: "https://akiliguide.com/past-papers/kjsea/2025", markingSchemeUrl: "https://akiliguide.com/past-papers/kjsea/2025", kind: "external-free", access: "Subscription at source", note: "Independent site, not KNEC affiliated. Papers retyped by source; check at source." },
  { id: "kpsea-akiliguide-2025", title: "KPSEA 2025 Past Papers with Marking Schemes — all learning areas", level: "KPSEA Grade 6", year: "2025", subject: "All subjects", sourceName: "AkiliGuide", sourceUrl: "https://akiliguide.com/past-papers/kpsea/2025", markingSchemeUrl: "https://akiliguide.com/past-papers/kpsea/2025", kind: "external-free", access: "Subscription at source", note: "Independent site, not KNEC affiliated." },
  { id: "kcse-akiliguide", title: "KCSE Past Papers with Marking Schemes 1995–2025", level: "KCSE / Senior", year: "1995–2025", subject: "All subjects", sourceName: "AkiliGuide", sourceUrl: "https://akiliguide.com/past-papers", markingSchemeUrl: "https://akiliguide.com/past-papers", kind: "external-free", access: "Subscription at source", note: "Independent site, not KNEC affiliated." },
  { id: "kcse-kenyaeduhub", title: "KCSE Past Papers 2005–2024 with marking schemes", level: "KCSE / Senior", year: "2005–2024", subject: "All subjects", sourceName: "Kenya EduHub", sourceUrl: "https://kenyaeduhub.kesug.com/", markingSchemeUrl: "https://kenyaeduhub.kesug.com/", kind: "external-free", access: "Free at source", note: "Independent site; choose Resources → KCSE Past Papers at source." },
  { id: "kcpe-kenyaeduhub", title: "KCPE Past Papers & revision materials", level: "KCPE", year: "Various", subject: "All subjects", sourceName: "Kenya EduHub", sourceUrl: "https://kenyaeduhub.kesug.com/", kind: "external-free", access: "Free at source" },
  { id: "kcse-newsblaze", title: "KCSE & KCPE Past Papers and Marking Schemes collection", level: "KCSE / Senior", year: "Various", subject: "All subjects", sourceName: "NewsBlaze Kenya", sourceUrl: "https://newsblaze.co.ke/free-high-school-and-primary-notes-exams-schemes-kcpe-and-kcse-past-papers/", markingSchemeUrl: "https://newsblaze.co.ke/free-high-school-and-primary-notes-exams-schemes-kcpe-and-kcse-past-papers/", kind: "external-free", access: "Free at source" },
  { id: "kcpe-newsblaze", title: "KCPE Past Papers and Marking Schemes collection", level: "KCPE", year: "Various", subject: "All subjects", sourceName: "NewsBlaze Kenya", sourceUrl: "https://newsblaze.co.ke/free-high-school-and-primary-notes-exams-schemes-kcpe-and-kcse-past-papers/", markingSchemeUrl: "https://newsblaze.co.ke/free-high-school-and-primary-notes-exams-schemes-kcpe-and-kcse-past-papers/", kind: "external-free", access: "Free at source" },
  { id: "kcse-freekcsepastpapers", title: "KCSE Past Papers by year & subject 1995–2024", level: "KCSE / Senior", year: "1995–2024", subject: "All subjects", sourceName: "FreeKCSEPastPapers", sourceUrl: "https://www.freekcsepastpapers.com/kcse-past-papers/", kind: "external-free", access: "Papers free at source; some marking schemes paid at source" },
  { id: "kpsea-mwalimufocus", title: "KPSEA Past Papers with Answers 2022–2025 by learning area", level: "KPSEA Grade 6", year: "2022–2025", subject: "All subjects", sourceName: "MwalimuFocus", sourceUrl: "https://mwalimufocus.co.ke/kpsea-past-papers/integrated-science/", markingSchemeUrl: "https://mwalimufocus.co.ke/kpsea-past-papers/integrated-science/", kind: "external-free", access: "Cart/checkout at source — check price at source" },
  { id: "kcpe-exams-co-ke", title: "KCPE Past Papers with Marking Schemes — all subjects", level: "KCPE", year: "Various", subject: "All subjects", sourceName: "Exams.co.ke", sourceUrl: "https://www.exams.co.ke/past-papers/kcpe/", markingSchemeUrl: "https://www.exams.co.ke/past-papers/kcpe/", kind: "external-free", access: "Preview free; download paid at source (KES 50 stated)" },
  { id: "kcpe-freeexams-2023", title: "2023 KCPE Exam Papers with marking schemes", level: "KCPE", year: "2023", subject: "All subjects", sourceName: "FreeExams.co.ke", sourceUrl: "https://freeexams.co.ke/free-2023-kcpe-exam-papers/", markingSchemeUrl: "https://freeexams.co.ke/free-2023-kcpe-exam-papers/", kind: "external-free", access: "Free at source", note: "Source says papers mirror actual exams — verify paper at source." },
  { id: "kjsea-mwalimuease-guide", title: "Where to find official KJSEA sample & past papers (guide)", level: "KJSEA Grade 9", year: "2026", subject: "All subjects", sourceName: "MwalimuEase (guide, not a paper source)", sourceUrl: "https://mwalimuease.com/news/kjsea-2026-papers-where-to-find-official-sample-papers-and-past-papers-in-kenya/", kind: "external-free", access: "Free guide at source", note: "Guide to KNEC CBA samples and KNEC Bookshop — not official KNEC papers hosted there." },
  { id: "kjsea-quizmaster-practice", title: "KJSEA-format practice papers with answers (not real KNEC papers)", level: "KJSEA Grade 9", year: "2025–2026", subject: "All subjects", sourceName: "QuizMaster Kenya (practice)", sourceUrl: "https://quizmaster.co.ke/", markingSchemeUrl: "https://quizmaster.co.ke/", kind: "external-free", access: "Free online at source; downloads on paid plan", note: "Fresh generated practice in KNEC format — explicitly not real KNEC past papers." },
  { id: "kpsea-quizmaster-practice", title: "KPSEA-format practice papers with answers (not real KNEC papers)", level: "KPSEA Grade 6", year: "2025–2026", subject: "All subjects", sourceName: "QuizMaster Kenya (practice)", sourceUrl: "https://quizmaster.co.ke/", markingSchemeUrl: "https://quizmaster.co.ke/", kind: "external-free", access: "Free online at source; downloads on paid plan", note: "Fresh generated practice in KNEC format — explicitly not real KNEC past papers." },
  { id: "kjsea-teachermwangi-2025-maths-ms", title: "KJSEA 2025 Mathematics (903) Marking Scheme", level: "KJSEA Grade 9", year: "2025", subject: "Mathematics", sourceName: "TeacherMwangi", sourceUrl: "https://teachermwangi.site/materials/1793772363553-2025-mathematics-kjsea-past-paper-with-answers-and-marking-scheme-marking-scheme-1.pdf", markingSchemeUrl: "https://teachermwangi.site/materials/1793772363553-2025-mathematics-kjsea-past-paper-with-answers-and-marking-scheme-marking-scheme-1.pdf", kind: "external-free", access: "Free at source", note: "Independent teacher site, not KNEC affiliated." },
];

/** True when a catalogue year label covers the selected year: exact
 *  "2024", range "1995–2025" / "2022-2024", list "2022, 2023 & 2024".
 *  "Various" covers any year (collection page — choose year at source). */
export function paperCoversYear(yearLabel: string, year: string): boolean {
  const y = Number(year); if (!y) return false;
  if (/various/i.test(yearLabel)) return true;
  const nums = [...yearLabel.matchAll(/(20\d{2}|19\d{2})/g)].map(m => Number(m[1]));
  if (!nums.length) return false;
  if (/[–—-]/.test(yearLabel) && nums.length >= 2) return y >= Math.min(...nums) && y <= Math.max(...nums);
  return nums.includes(y);
}
export function expandYearLabel(yearLabel: string): string[] {
  const nums = [...yearLabel.matchAll(/(20\d{2}|19\d{2})/g)].map(m => Number(m[1]));
  if (/[–—-]/.test(yearLabel) && nums.length >= 2) {
    const out: string[] = []; for (let y = Math.max(...nums); y >= Math.min(...nums); y--) out.push(String(y)); return out;
  }
  return nums.map(String);
}

export function filterKnecPapers(papers: KnecPastPaper[], filters: { level?: string; year?: string; query?: string }): KnecPastPaper[] {
  const q = (filters.query ?? "").trim().toLowerCase();
  return papers.filter(p =>
    (!filters.level || filters.level === "All" || p.level === filters.level) &&
    (!filters.year || filters.year === "All" || paperCoversYear(p.year, filters.year)) &&
    (!q || `${p.title} ${p.subject} ${p.sourceName} ${p.year} ${p.level}`.toLowerCase().includes(q)));
}

export function knecPaperYears(papers: KnecPastPaper[]): string[] {
  const years = new Set<string>();
  for (const p of papers) for (const y of expandYearLabel(p.year)) years.add(y);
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

/* ---- One-screen procedure: only learning area + year ---- */
export const PAPER_LEVEL_TABS = [
  { key: "KJSEA", level: "KJSEA Grade 9" as KnecPaperLevel, grade: "Grade 9", generatorLevel: "Junior School" },
  { key: "KPSEA", level: "KPSEA Grade 6" as KnecPaperLevel, grade: "Grade 6", generatorLevel: "Primary School" },
  { key: "KCPE", level: "KCPE" as KnecPaperLevel, grade: "Grade 6", generatorLevel: "Primary School" },
  { key: "KCSE", level: "KCSE / Senior" as KnecPaperLevel, grade: "Grade 12", generatorLevel: "Senior School" },
] as const;
export type PaperLevelKey = (typeof PAPER_LEVEL_TABS)[number]["key"];

export const LEARNING_AREAS_BY_LEVEL: Record<PaperLevelKey, string[]> = {
  KJSEA: ["Mathematics","English","Kiswahili","Integrated Science","Agriculture & Nutrition","Pre-Technical Studies","Creative Arts & Sports","Social Studies","CRE","IRE"],
  KPSEA: ["Mathematics","English","Kiswahili","Integrated Science","Creative Arts & Sports","Social Studies","CRE","IRE"],
  KCPE: ["Mathematics","English","Kiswahili","Science","Social Studies","CRE","IRE"],
  KCSE: ["Mathematics","English","Kiswahili","Biology","Chemistry","Physics","History","Geography","CRE","Business Studies","Agriculture","Computer Studies"],
};
const yearRange = (newest: number, oldest: number): string[] => {
  const out: string[] = []; for (let y = newest; y >= oldest; y--) out.push(String(y)); return out;
};
/** Selectable years per level (honest spans): KJSEA first sat 2025;
 *  KPSEA first sat 2022; KCPE final sitting 2023, collections back to 2004;
 *  KCSE collections back to 1995. Newest year availability is checked
 *  online at Generate — sources may still be uploading it. */
export const YEARS_BY_LEVEL: Record<PaperLevelKey, string[]> = {
  KJSEA: yearRange(2026, 2025),
  KPSEA: yearRange(2026, 2022),
  KCPE: yearRange(2023, 2004),
  KCSE: yearRange(2026, 1995),
};
/** Switching exam preserves selected year when in new range; else clamps to nearest available year. */
export function preserveYearForLevel(key: PaperLevelKey, year: string): string {
  const years = YEARS_BY_LEVEL[key];
  if (years.includes(year)) return year;
  const y = Number(year);
  if (!Number.isFinite(y)) return years[0];
  return y > Number(years[0]) ? years[0] : years[years.length - 1];
}
export function knecPaperTitle(levelKey: string, year: string, area: string, docType: string): string {
  return `${levelKey} ${year} ${area} - ${docType}`;
}
/** Force generated header/title year to the SELECTED paper year (never current year). Only header region is rewritten. */
export function enforceKnecYear(content: string, year: string): string {
  if (!/^(19|20)\d{2}$/.test(year)) return content;
  const head = content.slice(0, 4000), rest = content.slice(4000);
  const fixed = head
    .replace(/(Academic year:\s*)(?:19|20)\d{2}/gi, `$1${year}`)
    .replace(/\b(KJSEA|KPSEA|KCPE|KCSE)\s+(?:19|20)\d{2}\b/g, `$1 ${year}`)
    .replace(/(TERM\s+\d\s+)(?:19|20)\d{2}/gi, `$1${year}`)
    .replace(/(GRADE\s+\d+[^\n]*?\b)(?:19|20)\d{2}(\s*$)/gim, `$1${year}$2`);
  return fixed + rest;
}
export function searchYears(key: PaperLevelKey, query: string): string[] {
  const q = query.trim(); if (!q) return YEARS_BY_LEVEL[key];
  return YEARS_BY_LEVEL[key].filter(y => y.includes(q));
}

/** Everything else auto: grade, format, marks, duration. */
export function autoPaperSummary(key: PaperLevelKey, area: string, year: string) {
  const tab = PAPER_LEVEL_TABS.find(t => t.key === key)!;
  const format = key === "KJSEA" ? (area === "Mathematics" ? "Section A MCQ 20 + Section B structured 80" : "Section A MCQ + Section B structured/essay")
    : key === "KPSEA" ? "Multiple choice only (OMR shading)" : key === "KCPE" ? "Multiple choice only" : "KNEC-format structured paper";
  const marks = key === "KJSEA" ? (area === "Mathematics" ? 100 : 80) : key === "KPSEA" ? 50 : key === "KCPE" ? 50 : 100;
  const durationMinutes = key === "KJSEA" ? (area === "Mathematics" ? 120 : 130) : key === "KPSEA" ? (area === "Mathematics" ? 80 : area === "Integrated Science" ? 100 : 60) : 120;
  return { key, level: tab.level, grade: tab.grade, generatorLevel: tab.generatorLevel, area, year, format, marks, durationMinutes,
    subject: practiceSelectionFor({ level: tab.level, subject: area }).subject,
    label: `${key} ${year} ${area} · ${tab.grade} · ${format} · ${marks} marks · ${durationMinutes} minutes (auto)` };
}

export function matchingPapers(papers: KnecPastPaper[], key: PaperLevelKey, area: string, year: string): KnecPastPaper[] {
  const tab = PAPER_LEVEL_TABS.find(t => t.key === key)!;
  return papers.filter(p => p.level === tab.level && paperCoversYear(p.year, year) &&
    (p.subject === "All subjects" || p.subject.toLowerCase().includes(area.toLowerCase().split(" ")[0]) || area.toLowerCase().includes(p.subject.toLowerCase().split(" ")[0])));
}
export function answersFor(papers: KnecPastPaper[], key: PaperLevelKey, area: string, year: string): KnecPastPaper[] {
  return matchingPapers(papers, key, area, year).filter(p => p.markingSchemeUrl || /marking scheme|answers/i.test(p.title));
}
export function whatsappShareUrl(text: string): string { return `https://wa.me/?text=${encodeURIComponent(text)}`; }
export function selfMarkPercent(score: number, total: number): number { return total > 0 ? Math.round(Math.max(0, Math.min(score, total)) / total * 100) : 0; }
export function toggleId(list: string[], id: string): string[] { return list.includes(id) ? list.filter(x => x !== id) : [id, ...list]; }
export function pushRecent(list: string[], id: string, cap = 8): string[] { return [id, ...list.filter(x => x !== id)].slice(0, cap); }

/** One shared preview per level+learning area+year+docType: KNEC paper is
 *  the same for everyone in a given year, so the first generated preview
 *  is cached and reused for all users. */
export function knecSharedPreviewKey(levelKey: string, area: string, year: string, docType: string): string {
  return [levelKey, area, year, docType].map(s => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")).join("|");
}
export function knecDeterministicSeed(key: string): number {
  let h = 2166136261; for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}

export const KNEC_FEATURES_23: string[] = [
  "1. Full selectable years per level: KJSEA 2025–2026, KPSEA 2022–2026, KCPE 2004–2023, KCSE 1995–2026",
  "2. Year search box (type 201 to jump to 2010s)",
  "3. Year dropdown for fast selection on mobile",
  "4. Scrollable year chips with year-range label",
  "5. One shared preview per level+learning area+year for all users (cached, deterministic seed)",
  "6. Paper 1 / Paper 2 / Paper 3 selector where applicable (KCSE sciences/languages)",
  "7. Learning areas grouped with auto grade/format/marks/duration summary",
  "8. Search/filter papers by title, subject or source text",
  "9. Sort results: newest, oldest, or source A–Z",
  "10. Free-at-source only filter with honest access labels",
  "11. With-marking-scheme only filter",
  "12. Source filter dropdown (Arena, Teacher, ReviseKenya and 20+ sources)",
  "13. Results count and availability badge per selection",
  "14. Previous / Next year buttons",
  "15. Decade jump buttons (1990s, 2000s, 2010s, 2020s)",
  "16. Copy/share selection link text for WhatsApp and class groups",
  "17. Favourites with count, saved on device",
  "18. Recent papers and continue-where-you-left restore",
  "19. Timer practice presets: 15 min, 30 min, full paper time",
  "20. Self-mark percentage with grade band and strand weakness tracker",
  "21. Printable revision checklist download for the selected paper",
  "22. How-to-use steps (choose exam → area → year → preview → mark) like top past-paper sites",
  "23. FAQ: official vs practice, marking scheme matching, newest-year availability, payment/admin-free download",
];
export function gradeBand(percent: number): string {
  return percent >= 80 ? "Exceeding expectation" : percent >= 60 ? "Meeting expectation" : percent >= 40 ? "Approaching expectation" : "Below expectation — revise weak strands";
}
export function decadeYears(key: PaperLevelKey, decade: number): string[] {
  return YEARS_BY_LEVEL[key].filter(y => Math.floor(Number(y) / 10) * 10 === decade);
}

/* Official-only KNEC flow: purchase draft stores this reference (never a
   BRITECH practice paper); server fetches the full official PDF for the
   paid download and the email copy after M-Pesa verification. */
export interface OfficialKnecSelection { levelKey: string; area: string; year: string; mode: "papers" | "answers"; bundle?: boolean }
export const OFFICIAL_KNEC_MARKER = "BRITECH_OFFICIAL_KNEC::";
export function encodeOfficialKnecSelection(sel: OfficialKnecSelection): string {
  return OFFICIAL_KNEC_MARKER + JSON.stringify({ levelKey: sel.levelKey, area: sel.area, year: sel.year, mode: sel.mode, bundle: Boolean(sel.bundle) });
}
export function parseOfficialKnecSelection(content: string): OfficialKnecSelection | null {
  if (!content?.startsWith(OFFICIAL_KNEC_MARKER)) return null;
  try {
    const v = JSON.parse(content.slice(OFFICIAL_KNEC_MARKER.length));
    if (!["KJSEA","KPSEA","KCPE","KCSE"].includes(v.levelKey) || !v.area || !/^\d{4}$/.test(String(v.year))) return null;
    return { levelKey: v.levelKey, area: String(v.area), year: String(v.year), mode: v.mode === "answers" ? "answers" : "papers", bundle: Boolean(v.bundle) };
  } catch { return null; }
}
export function officialKnecTitle(sel: OfficialKnecSelection): string {
  return `Official KNEC ${sel.levelKey} ${sel.year} ${sel.area} ${sel.mode === "answers" ? "Marking Scheme" : "Question Paper"}${sel.bundle ? " + Marking Scheme" : ""}`;
}
