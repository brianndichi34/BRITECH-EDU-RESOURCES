/**
 * Explore-by-grade catalogue for the BRITECH dashboard.
 *
 * Original BRITECH navigation data only: it maps a class a teacher
 * picks (Playgroup to Grade 12, plus Form 3/4) to the existing
 * generator / Exam Generator / KNEC Past Papers flows. It contains no
 * sourced notes content and makes no claim that ready-made notes for a
 * grade already exist — documents are generated and previewed in the
 * normal BRITECH flow. Form 3/4 are legacy secondary classes, so they
 * route honestly to KCSE past papers and exam practice instead of the
 * CBE Grade 10-12 generator.
 */

export type ExploreLevel = "Primary School" | "Junior School" | "Senior School";
export type ExploreView = "home" | "examgenerator" | "pastpapers";

export interface ExploreGrade {
  /** Stable slug used in shareable links, e.g. "grade-7". */
  id: string;
  label: string;
  band: string;
  /** Generator level, or null when the class routes elsewhere (Form 3/4). */
  level: ExploreLevel | null;
  /** Grade value the generator uses, or null for Form 3/4. */
  grade: string | null;
  defaultArea: string;
  /** Learning areas used for search keywords and area preselection. */
  areas: string[];
  note?: string;
}

export interface ExploreBand {
  id: string;
  label: string;
  grades: ExploreGrade[];
}

const earlyAreas = ["Language Activities", "Mathematical Activities", "Environmental Activities", "Creative Activities"];
const lowerAreas = ["English", "Kiswahili", "Mathematical Activities", "Environmental Activities", "Creative Activities", "Christian Religious Education", "Islamic Religious Education"];
const upperAreas = ["English", "Kiswahili", "Mathematics", "Agriculture", "Science & Technology", "Social Studies", "Creative Arts", "Christian Religious Education", "Islamic Religious Education"];
const juniorAreas = ["English", "Kiswahili", "Mathematics", "Integrated Science", "Social Studies", "Agriculture", "Pre-Technical Studies", "Creative Arts and Sports", "Christian Religious Education", "Islamic Religious Education"];
const seniorAreas = ["Core Mathematics", "English", "Kiswahili", "Biology", "Chemistry", "Physics", "Agriculture", "Computer Studies", "Business Studies", "Geography", "History and Citizenship", "Literature in English"];
const formAreas = ["Mathematics", "English", "Kiswahili", "Biology", "Chemistry", "Physics", "History", "Geography", "Christian Religious Education", "Business Studies", "Agriculture", "Computer Studies"];

const grade = (
  id: string, label: string, band: string, level: ExploreLevel | null,
  generatorGrade: string | null, defaultArea: string, areas: string[], note?: string,
): ExploreGrade => ({ id, label, band, level, grade: generatorGrade, defaultArea, areas, note });

export const EXPLORE_BANDS: ExploreBand[] = [
  {
    id: "early-years", label: "Early Years",
    grades: [
      grade("playgroup", "Playgroup", "Early Years", "Primary School", "Playgroup", "Language Activities", earlyAreas,
        "Play-based activity areas, guided by the teacher — check your centre's programme."),
      grade("pp1", "PP1", "Early Years", "Primary School", "PP1", "Language Activities", earlyAreas),
      grade("pp2", "PP2", "Early Years", "Primary School", "PP2", "Language Activities", earlyAreas),
    ],
  },
  {
    id: "lower-primary", label: "Lower Primary",
    grades: [1, 2, 3].map(n => grade(`grade-${n}`, `Grade ${n}`, "Lower Primary", "Primary School", `Grade ${n}`, "English", lowerAreas)),
  },
  {
    id: "upper-primary", label: "Upper Primary",
    grades: [4, 5, 6].map(n => grade(`grade-${n}`, `Grade ${n}`, "Upper Primary", "Primary School", `Grade ${n}`, "Mathematics", upperAreas)),
  },
  {
    id: "junior-secondary", label: "Junior Secondary",
    grades: [7, 8, 9].map(n => grade(`grade-${n}`, `Grade ${n}`, "Junior Secondary", "Junior School", `Grade ${n}`, "Mathematics", juniorAreas)),
  },
  {
    id: "senior-secondary", label: "Senior Secondary",
    grades: [10, 11, 12].map(n => grade(`grade-${n}`, `Grade ${n}`, "Senior Secondary", "Senior School", `Grade ${n}`, "Core Mathematics", seniorAreas,
      "Choose your Senior pathway in the generator — the learning area follows it.")),
  },
  {
    id: "secondary", label: "Secondary",
    grades: [3, 4].map(n => grade(`form-${n}`, `Form ${n}`, "Secondary", null, null, "Mathematics", formAreas,
      "Legacy secondary class: opens KCSE past papers and exam practice. The CBE generator covers Grades 10-12.")),
  },
];

export const EXPLORE_GRADES: ExploreGrade[] = EXPLORE_BANDS.flatMap(band => band.grades);

export const exploreGradeById = (id: string | null | undefined): ExploreGrade | null =>
  EXPLORE_GRADES.find(item => item.id === (id ?? "").trim().toLowerCase()) ?? null;

/** Find the explore entry matching the generator's current grade value. */
export const exploreGradeForGeneratorGrade = (generatorGrade: string): ExploreGrade | null =>
  EXPLORE_GRADES.find(item => item.grade === generatorGrade) ?? null;

export interface ExploreCategory {
  id: string;
  label: string;
  description: string;
  /** Generator document type, when the category opens the generator. */
  docType: string | null;
  view: ExploreView;
  keywords: string;
}

export const EXPLORE_CATEGORIES: ExploreCategory[] = [
  { id: "notes", label: "CBE Notes", description: "Detailed student notes to copy into exercise books", docType: "Lesson Notes", view: "home", keywords: "notes lesson notes student exercise book revision" },
  { id: "schemes", label: "Schemes of Work", description: "Term schemes with lessons and assessment", docType: "Schemes of Work", view: "home", keywords: "scheme schemes of work term plan coverage" },
  { id: "lesson-plans", label: "Lesson Plans", description: "Timed classroom lesson flow", docType: "Lesson Plans", view: "home", keywords: "lesson plan plans teaching flow" },
  { id: "records", label: "Records of Work", description: "Term-long record of work covered", docType: "Records of Work", view: "home", keywords: "records of work coverage record" },
  { id: "exams", label: "Exams & CATs", description: "CATs, exams and KNEC-format practice, marks set automatically", docType: "CATs & Exams", view: "examgenerator", keywords: "exam exams cat cats test assessment practice marking" },
  { id: "knec", label: "KNEC Past Papers", description: "Official papers previewed inside BRITECH", docType: null, view: "pastpapers", keywords: "knec past papers kpsea kjsea kcpe kcse official" },
];

export const exploreCategoryById = (id: string | null | undefined): ExploreCategory | null =>
  EXPLORE_CATEGORIES.find(item => item.id === (id ?? "").trim().toLowerCase()) ?? null;

export const EXPLORE_TERMS = ["Term 1", "Term 2", "Term 3"] as const;
/** Year the term-notes quick-start preselects. */
export const EXPLORE_QUICK_START_YEAR = "2027";

export interface ExploreTarget {
  gradeId: string;
  gradeLabel: string;
  band: string;
  categoryId: string;
  categoryLabel: string;
  view: ExploreView;
  docType: string | null;
  level: ExploreLevel | null;
  grade: string | null;
  area: string;
  term: string;
  year: string;
  /** Honest routing note shown to the teacher, when one applies. */
  notice: string | null;
}

/**
 * Resolve a grade + category + term/year pick to the real flow that
 * handles it. Form 3/4 always land on KCSE past papers or exam
 * practice; everything else preselects the generator (or the Exam
 * Generator / KNEC dashboard for those categories).
 */
export function exploreTargetFor(input: {
  gradeId: string;
  categoryId?: string;
  term?: string;
  year?: string;
  area?: string;
}): ExploreTarget | null {
  const entry = exploreGradeById(input.gradeId);
  if (!entry) return null;
  const category = exploreCategoryById(input.categoryId) ?? EXPLORE_CATEGORIES[0];
  const term = (EXPLORE_TERMS as readonly string[]).includes(input.term ?? "") ? input.term! : "Term 1";
  const year = /^\d{4}$/.test(input.year ?? "") ? input.year! : EXPLORE_QUICK_START_YEAR;
  const area = input.area && entry.areas.includes(input.area) ? input.area : entry.defaultArea;

  if (!entry.level || !entry.grade) {
    // Form 3/4: KCSE route only, labelled as such.
    const view: ExploreView = category.id === "exams" ? "examgenerator" : "pastpapers";
    return {
      gradeId: entry.id, gradeLabel: entry.label, band: entry.band,
      categoryId: category.id, categoryLabel: category.label,
      view, docType: view === "examgenerator" ? "CATs & Exams" : null,
      level: "Senior School", grade: "Grade 12", area, term, year,
      notice: view === "examgenerator"
        ? `${entry.label} opens KCSE exam practice on BRITECH, shown as Senior School Grade 12 in the Exam Generator. The CBE document generator covers Grades 10-12.`
        : `${entry.label} opens KCSE past papers on BRITECH. The CBE document generator covers Grades 10-12.`,
    };
  }

  return {
    gradeId: entry.id, gradeLabel: entry.label, band: entry.band,
    categoryId: category.id, categoryLabel: category.label,
    view: category.view, docType: category.docType,
    level: entry.level, grade: entry.grade, area, term, year,
    notice: entry.note ?? null,
  };
}

/** Search the hub by grade, band, learning area or category words. */
export function filterExploreGrades(query: string): ExploreGrade[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return EXPLORE_GRADES;
  const categoryText = EXPLORE_CATEGORIES.map(c => `${c.label} ${c.keywords}`).join(" ").toLowerCase();
  return EXPLORE_GRADES.filter(entry => {
    const haystack = `${entry.label} ${entry.id.replace(/-/g, " ")} ${entry.band} ${entry.areas.join(" ")} ${categoryText}`.toLowerCase();
    return tokens.every(token => haystack.includes(token));
  });
}

export interface ExploreDeepLink {
  gradeId: string | null;
  categoryId: string | null;
  term: string | null;
  year: string | null;
  area: string | null;
}

/**
 * Parse a shareable explore link. Only validated values survive:
 * unknown grades/categories, bad terms and out-of-range years are
 * ignored rather than breaking the dashboard.
 */
export function parseExploreParams(search: string, now = new Date()): ExploreDeepLink {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const gradeId = exploreGradeById(params.get("grade"))?.id ?? null;
  const categoryId = exploreCategoryById(params.get("doc") ?? params.get("category"))?.id ?? null;
  const termRaw = (params.get("term") ?? "").trim().toLowerCase().replace(/^term\s*/, "");
  const term = ["1", "2", "3"].includes(termRaw) ? `Term ${termRaw}` : null;
  const yearRaw = (params.get("year") ?? "").trim();
  const currentYear = now.getFullYear();
  const year = /^\d{4}$/.test(yearRaw) && Number(yearRaw) >= currentYear - 1 && Number(yearRaw) <= currentYear + 2
    ? yearRaw : null;
  const entry = gradeId ? exploreGradeById(gradeId) : null;
  const areaRaw = (params.get("area") ?? "").trim();
  const area = entry && entry.areas.some(item => item.toLowerCase() === areaRaw.toLowerCase())
    ? entry.areas.find(item => item.toLowerCase() === areaRaw.toLowerCase())! : null;
  return { gradeId, categoryId, term, year, area };
}

export function serializeExploreParams(input: {
  gradeId: string; categoryId?: string; term?: string; year?: string; area?: string;
}): string {
  const params = new URLSearchParams();
  if (exploreGradeById(input.gradeId)) params.set("grade", input.gradeId);
  if (input.categoryId && exploreCategoryById(input.categoryId)) params.set("doc", input.categoryId);
  if (input.term && (EXPLORE_TERMS as readonly string[]).includes(input.term)) params.set("term", input.term.replace("Term ", ""));
  if (input.year && /^\d{4}$/.test(input.year)) params.set("year", input.year);
  if (input.area) params.set("area", input.area);
  const query = params.toString();
  return query ? `?${query}` : "";
}

/**
 * Learning area a search query points at for a grade, e.g. searching
 * "Grade 7 science" matches Integrated Science, so the card and the
 * preselected area can show science instead of the default area.
 */
export function exploreMatchedArea(entry: ExploreGrade, query: string): string | null {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return null;
  const phrase = tokens.join(" ");
  return entry.areas.find(area => area.toLowerCase().includes(phrase))
    ?? entry.areas.find(area => tokens.some(token => token.length > 2 && area.toLowerCase().includes(token)))
    ?? null;
}

/** WhatsApp-ready share text for a selected grade/term resource link. */
export function exploreShareText(target: ExploreTarget, url: string): string {
  const what = target.gradeId.startsWith("form-")
    ? `${target.gradeLabel} KCSE past papers and exam practice`
    : target.categoryId === "notes"
      ? `${target.gradeLabel} ${target.term} ${target.year} CBE notes`
      : `${target.gradeLabel} ${target.categoryLabel}`;
  return `BRITECH EDU RESOURCES: start ${what} here — ${url}`;
}

/** Honest starting points: real BRITECH flows, no popularity claims. */
export const EXPLORE_RECOMMENDED = [
  { gradeId: "grade-7", categoryId: "notes", area: "Integrated Science", label: "Grade 7 Integrated Science notes", hint: "Detailed student notes for the first Junior Secondary science year" },
  { gradeId: "grade-4", categoryId: "schemes", area: "Mathematics", label: "Grade 4 Mathematics scheme", hint: "A full-term scheme to adapt for your class" },
  { gradeId: "grade-9", categoryId: "exams", area: "Mathematics", label: "Grade 9 exam practice", hint: "KNEC-format practice with marks set automatically" },
] as const;

/** Real, already-shipped BRITECH features. */
export const EXPLORE_NEW_ON_BRITECH = [
  { label: "Explore by grade", hint: "Playgroup to Grade 12, plus Form 3/4 KCSE routes, in one place" },
  { label: "2027 term quick-start", hint: "Pick a grade and term to preselect Lesson Notes for 2027" },
  { label: "Exam Generator", hint: "CATs, exams and KNEC-format practice straight to preview" },
  { label: "KNEC Past Papers", hint: "Official papers previewed inside BRITECH, download after payment" },
] as const;
