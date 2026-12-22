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
  /** Sourced table-of-contents page data, when a verifiable source exists. */
  contents?: Array<{ chapter: string; topic: string; pages: string }>;
  /** URL of the published source the contents page data was verified from. */
  contentsSourceUrl?: string;
  grade: string;
  subject: string;
  title: string;
  publisher: string;
  /** Only "kicd-approved" where a source supports the claim. */
  approval?: "kicd-approved" | "reference";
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
  const seenTitles = new Set<string>();
  return catalog.filter(book => {
    if (book.grade !== grade) return false;
    if (areas.length && !areas.some(area => sameBookSubject(area, book.subject))) return false;
    if (needle) {
      const haystack = normalizeBookLabel(`${book.title} ${book.publisher} ${book.subject} ${book.grade}`);
      if (!needle.split(" ").every(word => haystack.includes(word))) return false;
    }
    // The catalogue can list the same title from more than one source.
    // Selection is by title, so offer each title once for this grade/subject.
    const titleKey = normalizeBookLabel(book.title);
    if (seenTitles.has(titleKey)) return false;
    seenTitles.add(titleKey);
    return true;
  });
}

/** Split the teacher-added titles field into individual exact titles. */
export function parseTeacherAddedTextbooks(value: string): string[] {
  const seen = new Set<string>();
  return value.split(/[;\n]+/).map(item => item.replace(/\s+/g, " ").trim()).filter(item => {
    const key = item.toLowerCase();
    if (!item || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export type TextbookPageValidation = {
  ok: boolean;
  /** True when a page reference (or contents for auto-matching) is required. */
  pageRequired: boolean;
  error?: string;
  /** Canonical form to persist, e.g. "pp. 34–38" for "pp. 34-38"/"34 to 38". */
  normalizedValue: string;
};

/**
 * Canonicalise a teacher-typed page reference. Plain hyphen, en dash, em
 * dash, tilde and "to" range separators (with any spacing) all become an
 * en dash, and "pp 34" / "pages 34" become "pp. 34". Teachers type the
 * plain hyphen on phone keyboards, so it must persist exactly like the
 * en-dash form instead of being dropped.
 */
export function normalizeTextbookPageReference(value: string): string {
  return (value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\bpages?\s+(?=\d)/gi, "pp. ")
    .replace(/\bpp\.?\s*(?=\d)/gi, "pp. ")
    .replace(/\bp\.?\s*(?=\d)/gi, "p. ")
    .replace(/(\d{1,4})\s*(?:[-\u2013\u2014~]|\bto\b)\s*(\d{1,4})/gi, "$1\u2013$2")
    .replace(/\s*([,;])\s*/g, "$1 ")
    .trim();
}

/**
 * "Required page" rule: once a teacher selects or adds a textbook, the
 * required page reference for that book must be supplied — either a valid
 * printed page/range (e.g. "pp. 34–38", "p. 12", "Unit 2, pp. 45–47") or
 * the book's table of contents, from which pages are auto-matched to
 * sub-strands. Without a textbook the page field stays optional, but a
 * value that is entered must still be a plausible page reference.
 * Page numbers are never invented by the generators.
 */
/** Parse the persisted show-textbook-pages preference (default: OFF). */
export function parseShowTextbookPagesPreference(value: unknown): boolean {
  if (value === true) return true;
  if (typeof value === "string" && /^(?:on|yes|true)$/i.test(value.trim())) return true;
  return false;
}

/**
 * Versioned storage key. The old unversioned key defaulted On and was
 * written automatically on every load, so it cannot tell an explicit
 * teacher choice from the old default; it is ignored (one-time reset
 * to the new default Off). Only an explicit On/Off tap in Step 3
 * writes this key.
 */
export const SHOW_TEXTBOOK_PAGES_STORAGE_KEY = "britech-show-textbook-pages-v2";

export function validateTextbookPageReference(input: {
  selectedTextbooks: string[];
  additionalTextbooks?: string;
  textbookPages: string;
  textbookTocText?: string;
  /**
   * False when the selected book has no verified contents page data and
   * no teacher contents were supplied: generation must not dead-end, so
   * the page is recommended but not required. Defaults to true (the
   * historic required-page rule) for callers that do not know.
   */
  pageDataAvailable?: boolean;
  /**
   * False when the teacher turned automatic reference-page display off:
   * the page is hidden, never required and never blocks generation.
   */
  showTextbookPages?: boolean;
}): TextbookPageValidation {
  if (input.showTextbookPages === false) {
    return { ok: true, pageRequired: false, normalizedValue: normalizeTextbookPageReference(input.textbookPages) };
  }
  const hasBook =
    input.selectedTextbooks.some(title => title.trim()) ||
    parseTeacherAddedTextbooks(input.additionalTextbooks ?? "").length > 0;
  const pages = normalizeTextbookPageReference(input.textbookPages);
  const hasContents = Boolean(input.textbookTocText?.trim());

  if (pages) {
    const numbers = [...pages.matchAll(/\d{1,4}/g)].map(match => Number(match[0]));
    // A bare unit/chapter number is not a page reference.
    const withoutUnit = pages.replace(/\b(?:unit|chapter|topic|strand)\s*\d+/gi, "");
    const pageNumbers = [...withoutUnit.matchAll(/\d{1,4}/g)].map(match => Number(match[0]));
    if (!pageNumbers.length || pageNumbers.some(page => page < 1 || page > 2000) || /(?:[-\u2013\u2014~]|\bto)\s*$/i.test(pages)) {
      return {
        ok: false,
        pageRequired: hasBook,
        normalizedValue: pages,
        error: "Enter the required textbook page(s), for example pp. 34–38 or p. 12.",
      };
    }
    for (const range of withoutUnit.matchAll(/(\d{1,4})\s*(?:[-–—]|to)\s*(\d{1,4})/gi)) {
      if (Number(range[2]) < Number(range[1])) {
        return {
          ok: false,
          pageRequired: hasBook,
          normalizedValue: pages,
          error: `The required page range ${range[1]}–${range[2]} ends before it starts. Check the printed pages in your textbook.`,
        };
      }
    }
    void numbers;
    return { ok: true, pageRequired: hasBook, normalizedValue: pages };
  }

  if (hasBook && !hasContents && input.pageDataAvailable !== false) {
    return {
      ok: false,
      pageRequired: true,
      normalizedValue: "",
      error:
        "Required page: you selected a textbook, so enter its printed page(s) for this topic (e.g. pp. 34–38), or paste/upload the book's table of contents so pages can be auto-matched. BRITECH never guesses page numbers.",
    };
  }
  return { ok: true, pageRequired: hasBook && input.pageDataAvailable !== false, normalizedValue: "" };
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

/**
 * Automatic page insertion.
 *
 * When a reference book is selected, the required-page field is filled
 * automatically from that book's table of contents: either contents data
 * embedded in the catalogue entry (`contents`, only ever added from a
 * verifiable published source) or the contents the teacher pasted/uploaded
 * for the first selected book. Pages are matched to the selected
 * strand/sub-strand/topic. If neither source has a page for the topic, no
 * page is invented: the field stays manual and the UI says so.
 */
export type TextbookTocEntry = { chapter: string; topic: string; pages: string };

/** Parse contents lines: "Unit 1 | Laboratory safety | 12-14" or "Fractions .... 59-64". */
export function parseTextbookToc(text: string): TextbookTocEntry[] {
  return text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)
    .map((line): TextbookTocEntry | null => {
      const parts = line.split("|").map(part => part.trim());
      if (parts.length >= 3) {
        const pages = normalizeTextbookPageReference(parts[parts.length - 1].replace(/^(?:pp?\.?|pages?)\s*/i, "").trim());
        if (!/^\d+(?:\s*[-–—]\s*\d+)?(?:\s*,\s*\d+(?:\s*[-–—]\s*\d+)?)*$/.test(pages)) return null;
        if ([...pages.matchAll(/(\d+)\s*[-–—]\s*(\d+)/g)].some(range => Number(range[2]) < Number(range[1]) || Number(range[1]) < 1)) return null;
        return { chapter: parts[0], topic: parts.slice(1, -1).join(" — "), pages };
      }
      const dotted = line.match(/^(.*?)[\s.·…]{2,}(?:pp?\.?\s*)?(\d+(?:\s*(?:[-–—]|to)\s*\d+)?)$/i);
      if (dotted && dotted[1].trim()) {
        const range = dotted[2].match(/(\d+)\s*(?:[-–—]|to)\s*(\d+)/i);
        if (range && Number(range[2]) < Number(range[1])) return null;
        return { chapter: "", topic: dotted[1].replace(/[\s.]+$/, "").trim(), pages: normalizeTextbookPageReference(dotted[2]) };
      }
      return null;
    })
    .filter((entry): entry is TextbookTocEntry => Boolean(entry));
}

export function matchTextbookTocEntry(topic: string, entries: readonly TextbookTocEntry[]): TextbookTocEntry | undefined {
  const ignored = new Set(["and", "the", "of", "in", "to", "for", "with", "an", "a", "introduction"]);
  const target = normalizeBookLabel(topic);
  const targetWords = target.split(" ").filter(word => word.length > 2 && !ignored.has(word));
  if (!targetWords.length) return undefined;
  const ranked = entries
    .map(entry => {
      const label = normalizeBookLabel(entry.topic);
      const words = new Set(normalizeBookLabel(`${entry.chapter} ${entry.topic}`).split(" ").filter(word => word.length > 2 && !ignored.has(word)));
      const overlap = targetWords.filter(word => words.has(word)).length;
      const labelWords = label.split(" ").filter(word => word.length > 2 && !ignored.has(word));
      const labelCovered = labelWords.length > 0 && labelWords.every(word => targetWords.includes(word));
      const score = label && (label.includes(target) || target.includes(label) || labelCovered) ? 1 : overlap / targetWords.length;
      return { entry, score, overlap };
    })
    .filter(item => item.score >= (targetWords.length === 1 ? 1 : 0.6))
    .sort((a, b) => b.score - a.score || a.overlap - b.overlap);
  if (!ranked.length) return undefined;
  if (ranked.length > 1 && ranked[0].score === ranked[1].score && ranked[0].overlap === ranked[1].overlap && ranked[0].entry.pages !== ranked[1].entry.pages) return undefined;
  return ranked[0].entry;
}

export type AutoTextbookPage = {
  /** Value inserted into the required-page field, e.g. "pp. 12-14". */
  label: string;
  pages: string;
  chapter: string;
  topic: string;
  bookTitle: string;
  source: "catalogue" | "teacher-contents";
};

/**
 * Find the page for the first selected topic that the selected book's
 * contents covers. Returns null when there is no sourced page data —
 * callers must not fabricate one.
 */
export function autoTextbookPage(input: {
  book?: (TextbookCatalogEntry & { contents?: TextbookTocEntry[] }) | null;
  bookTitle?: string;
  teacherTocText?: string;
  topics: string[];
}): AutoTextbookPage | null {
  const topics = input.topics.map(topic => topic.trim()).filter(Boolean);
  if (!topics.length) return null;
  const sources: Array<{ entries: TextbookTocEntry[]; source: AutoTextbookPage["source"] }> = [];
  if (input.book?.contents?.length) sources.push({ entries: input.book.contents, source: "catalogue" });
  const teacherEntries = parseTextbookToc(input.teacherTocText ?? "");
  if (teacherEntries.length) sources.push({ entries: teacherEntries, source: "teacher-contents" });
  for (const { entries, source } of sources) {
    for (const topic of topics) {
      const entry = matchTextbookTocEntry(topic, entries);
      if (entry) {
        const pages = normalizeTextbookPageReference(entry.pages);
        return {
          label: entry.chapter ? `${entry.chapter}: ${entry.topic}, pp. ${pages}` : `pp. ${pages}`,
          pages,
          chapter: entry.chapter,
          topic: entry.topic,
          bookTitle: input.book?.title ?? input.bookTitle ?? "",
          source,
        };
      }
    }
  }
  return null;
}

/**
 * Required-page field state machine. A manual edit is respected until the
 * selection (book/grade/pathway/area/strand/topic) changes; then the page
 * is re-inserted from the new selection's contents, or cleared if the new
 * selection has no sourced page (a stale page from another book/topic
 * must never carry over).
 */
export function resolveAutoInsertedPage(input: {
  currentValue: string;
  autoLabel: string | null;
  /** Last value BRITECH auto-inserted, "" if none. */
  autoInsertedValue: string;
  manualOverride: boolean;
  selectionChanged: boolean;
  /**
   * True only when the book/grade/subject changed. A topic-only change
   * (teacher picks strands after typing the page in Details) must not
   * wipe a manually entered page. Defaults to `selectionChanged` for
   * callers that do not distinguish the two.
   */
  bookSelectionChanged?: boolean;
}): { value: string; autoInsertedValue: string; manualOverride: boolean } {
  const bookSelectionChanged = input.bookSelectionChanged ?? input.selectionChanged;
  if (input.manualOverride && input.currentValue.trim() && !bookSelectionChanged) {
    // Manual edit is respected until the selection changes. A strand/
    // sub-strand change re-runs auto-selection when the book's contents
    // cover the new selection; with no sourced page for it, the manual
    // page is kept rather than wiped (no dead-end).
    if (input.selectionChanged && input.autoLabel && input.autoLabel !== input.currentValue) {
      return { value: input.autoLabel, autoInsertedValue: input.autoLabel, manualOverride: false };
    }
    return { value: normalizeTextbookPageReference(input.currentValue), autoInsertedValue: input.autoInsertedValue, manualOverride: true };
  }
  if (bookSelectionChanged) {
    return { value: input.autoLabel ?? "", autoInsertedValue: input.autoLabel ?? "", manualOverride: false };
  }
  if (input.manualOverride) {
    return { value: input.currentValue, autoInsertedValue: input.autoInsertedValue, manualOverride: true };
  }
  if (input.autoLabel) {
    return { value: input.autoLabel, autoInsertedValue: input.autoLabel, manualOverride: false };
  }
  if (input.autoInsertedValue && input.currentValue === input.autoInsertedValue) {
    return { value: "", autoInsertedValue: "", manualOverride: false };
  }
  return { value: input.currentValue, autoInsertedValue: input.autoInsertedValue, manualOverride: false };
}

export type AutoTextbookPages = {
  /** Combined value for the required-page field, per selected sub-strand. */
  label: string;
  /** Overall covering range, e.g. "45–59". */
  pages: string;
  bookTitle: string;
  matches: AutoTextbookPage[];
  /** Selected topics with no sourced page in this book. */
  unmatchedTopics: string[];
};

/**
 * Auto-select pages for every selected strand/sub-strand from the
 * selected book's contents (embedded verified contents first, then
 * teacher-supplied contents). Each selected topic is matched
 * independently; topics without a sourced page are reported, never
 * guessed. Returns null when nothing matched.
 */
export function autoTextbookPages(input: {
  book?: (TextbookCatalogEntry & { contents?: TextbookTocEntry[] }) | null;
  bookTitle?: string;
  teacherTocText?: string;
  topics: string[];
}): AutoTextbookPages | null {
  // App sub-strands often bundle topics ("Fractions, decimals and
  // percentages"): match each part against the book contents.
  const topics = [...new Set(input.topics.flatMap(topic => topic.split(/[,;]/)).map(topic => topic.trim()).filter(Boolean))];
  if (!topics.length) return null;
  const matches: AutoTextbookPage[] = [];
  const unmatchedTopics: string[] = [];
  for (const topic of topics) {
    const match = autoTextbookPage({ ...input, topics: [topic] });
    if (match) {
      if (!matches.some(item => item.topic === match.topic && item.pages === match.pages)) matches.push(match);
    } else {
      unmatchedTopics.push(topic);
    }
  }
  if (!matches.length) return null;
  const numbers = matches.flatMap(match => match.pages.split(/[^0-9]+/).filter(Boolean).map(Number));
  const pages = numbers.length ? `${Math.min(...numbers)}\u2013${Math.max(...numbers)}` : matches[0].pages;
  const label = matches.length === 1
    ? matches[0].label
    : matches.map(match => `${match.topic}: pp. ${match.pages}`).join("; ");
  return { label, pages, bookTitle: matches[0].bookTitle, matches, unmatchedTopics };
}
