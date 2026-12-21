/**
 * Textbook picker logic shared by the teacher workspace UI and tests.
 *
 * The embedded catalogue only contains titles already recorded in the app
 * with a KICD source (see `approvedBookCatalog` in Home.tsx). Grades and
 * learning areas without an embedded verified title — much of Primary
 * (Grades 3, 5, 6) and Senior Secondary (Grades 11, 12) — are served by
 * the teacher-added exact-title flow instead of invented catalogue entries.
 * Teacher-added titles are never labelled KICD-approved.
 */

export type TextbookCatalogEntry = {
  grade: string;
  subject: string;
  title: string;
  publisher: string;
  source: string;
  sourceUrl: string;
};

export type CurriculumLevel = "Pre-Primary" | "Primary School" | "Junior School" | "Senior School";

export function levelForGrade(grade: string): CurriculumLevel {
  const value = grade.trim().toUpperCase();
  if (value === "PP1" || value === "PP2") return "Pre-Primary";
  const match = value.match(/GRADE\s*(\d{1,2})/);
  const number = match ? Number(match[1]) : NaN;
  if (number >= 1 && number <= 6) return "Primary School";
  if (number >= 7 && number <= 9) return "Junior School";
  if (number >= 10 && number <= 12) return "Senior School";
  return "Primary School";
}

export const normalizeBookLabel = (value: string) =>
  value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");

/**
 * Learning-area names differ between levels for the same subject family
 * (e.g. Primary "Mathematical Activities" vs the catalogue's
 * "Mathematics", Senior "Lugha ya Kiswahili" vs "Kiswahili"). Aliases are
 * deliberately conservative: distinct Senior subjects such as Biology,
 * Chemistry and Physics are never aliased to one another.
 */
export const bookSubjectAliases: Record<string, string[]> = {
  "core mathematics": ["mathematics", "maths", "mathematical activities"],
  "essential mathematics": ["mathematics", "maths", "mathematical activities"],
  mathematics: ["mathematical activities"],
  "mathematical activities": ["mathematics"],
  "computer studies": ["ict", "information communication technology"],
  ict: ["computer studies", "information communication technology"],
  english: ["literature in english", "language activities"],
  "literature in english": ["english"],
  kiswahili: ["lugha ya kiswahili", "kiswahili activities"],
  "lugha ya kiswahili": ["kiswahili"],
  "fasihi ya kiswahili": ["kiswahili literature"],
  "history and citizenship": ["history citizenship", "history"],
  "creative arts and sports": ["creative arts", "creative activities"],
  "creative arts": ["creative arts and sports", "creative activities"],
  "creative activities": ["creative arts"],
  "science and technology": ["science & technology"],
  "indigenous language": ["indigenous languages"],
  "indigenous languages": ["indigenous language"],
  "mandarin chinese": ["mandarin"],
  mandarin: ["mandarin chinese"],
};

export function sameBookSubject(a: string, b: string): boolean {
  const left = normalizeBookLabel(a);
  const right = normalizeBookLabel(b);
  if (!left || !right) return false;
  return (
    left === right ||
    (bookSubjectAliases[left] ?? []).some(alias => normalizeBookLabel(alias) === right) ||
    (bookSubjectAliases[right] ?? []).some(alias => normalizeBookLabel(alias) === left)
  );
}

export type TextbookFilter = {
  grade: string;
  /** Selected learning areas; the primary subject is included by callers. */
  learningAreas: string[];
  /** Free-text search over title, publisher and subject. */
  query?: string;
};

/**
 * Books for the exact grade whose subject matches any selected learning
 * area, optionally narrowed by a search query. Grade matching stays exact:
 * a Grade 10 title is never offered for Grade 11/12, where the teacher
 * adds the exact edition used instead.
 */
export function filterTextbooks<T extends TextbookCatalogEntry>(
  catalog: readonly T[],
  { grade, learningAreas, query = "" }: TextbookFilter,
): T[] {
  const areas = learningAreas.map(area => area.trim()).filter(Boolean);
  const needle = normalizeBookLabel(query);
  return catalog.filter(book => {
    if (book.grade !== grade) return false;
    if (areas.length && !areas.some(area => sameBookSubject(area, book.subject))) return false;
    if (!needle) return true;
    const haystack = normalizeBookLabel(`${book.title} ${book.publisher} ${book.subject} ${book.grade}`);
    return needle.split(" ").every(word => haystack.includes(word));
  });
}

/** Split the teacher-added titles field into individual exact titles. */
export function parseTeacherAddedTextbooks(value: string): string[] {
  return [...new Set(value.split(/[;\n]+/).map(item => item.replace(/\s+/g, " ").trim()).filter(Boolean))];
}

export type TextbookPageValidation = {
  ok: boolean;
  /** True when a page reference (or contents for auto-matching) is required. */
  pageRequired: boolean;
  error?: string;
};

/**
 * "Required page" rule: once a teacher selects or adds a textbook, the
 * required page reference for that book must be supplied — either a valid
 * printed page/range (e.g. "pp. 34–38", "p. 12", "Unit 2, pp. 45–47") or
 * the book's table of contents, from which pages are auto-matched to
 * sub-strands. Without a textbook the page field stays optional, but a
 * value that is entered must still be a plausible page reference.
 * Page numbers are never invented by the generators.
 */
export function validateTextbookPageReference(input: {
  selectedTextbooks: string[];
  additionalTextbooks?: string;
  textbookPages: string;
  textbookTocText?: string;
}): TextbookPageValidation {
  const hasBook =
    input.selectedTextbooks.some(title => title.trim()) ||
    parseTeacherAddedTextbooks(input.additionalTextbooks ?? "").length > 0;
  const pages = input.textbookPages.trim();
  const hasContents = Boolean(input.textbookTocText?.trim());

  if (pages) {
    const numbers = [...pages.matchAll(/\d{1,4}/g)].map(match => Number(match[0]));
    // A bare unit/chapter number is not a page reference.
    const withoutUnit = pages.replace(/\b(?:unit|chapter|topic|strand)\s*\d+/gi, "");
    const pageNumbers = [...withoutUnit.matchAll(/\d{1,4}/g)].map(match => Number(match[0]));
    if (!pageNumbers.length || pageNumbers.some(page => page < 1)) {
      return {
        ok: false,
        pageRequired: hasBook,
        error: "Enter the required textbook page(s), for example pp. 34–38 or p. 12.",
      };
    }
    const range = withoutUnit.match(/(\d{1,4})\s*(?:[-–—]|to)\s*(\d{1,4})/i);
    if (range && Number(range[2]) < Number(range[1])) {
      return {
        ok: false,
        pageRequired: hasBook,
        error: `The required page range ${range[1]}–${range[2]} ends before it starts. Check the printed pages in your textbook.`,
      };
    }
    void numbers;
    return { ok: true, pageRequired: hasBook };
  }

  if (hasBook && !hasContents) {
    return {
      ok: false,
      pageRequired: true,
      error:
        "Required page: you selected a textbook, so enter its printed page(s) for this topic (e.g. pp. 34–38), or paste/upload the book's table of contents so pages can be auto-matched. BRITECH never guesses page numbers.",
    };
  }
  return { ok: true, pageRequired: hasBook };
}

/**
 * Pathway / grade flow resolution.
 *
 * Switching Senior Secondary pathway or grade must not silently reset a
 * subject that is still available (e.g. Grade 10 Physics → Grade 11, or
 * English in both Social Sciences and Arts & Sports Science), and must
 * not keep a subject the new pathway/grade does not offer.
 */
export function resolveSubjectForList(subjectList: readonly string[], currentSubject: string): string {
  return subjectList.includes(currentSubject) ? currentSubject : subjectList[0] ?? currentSubject;
}

export function resolvePathwaySubject(
  pathwaySubjects: Record<string, readonly string[]>,
  pathway: string,
  currentSubject: string,
): string {
  return resolveSubjectForList(pathwaySubjects[pathway] ?? [], currentSubject);
}

/** Drop selected catalogue titles that no longer match grade/areas. */
export function pruneTextbookSelection<T extends TextbookCatalogEntry>(
  catalog: readonly T[],
  grade: string,
  learningAreas: string[],
  selectedTitles: string[],
): string[] {
  const valid = new Set(filterTextbooks(catalog, { grade, learningAreas }).map(book => book.title));
  return selectedTitles.filter(title => valid.has(title));
}
