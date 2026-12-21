/**
 * Small correctness guards for the teacher workspace: schedule/date
 * validation, pathway recheck, duplicate prevention and stale-restore
 * checks. Pure functions so they can be unit-tested without the UI.
 */

export function validateScheduleWeeks(startWeek: number, weeks: number): string | null {
  if (!Number.isInteger(startWeek) || startWeek < 1 || startWeek > 52)
    return "Starting week must be between 1 and 52.";
  if (!Number.isInteger(weeks) || weeks < 1 || weeks > 52)
    return "Teaching weeks must be a whole number between 1 and 52.";
  if (startWeek + weeks - 1 > 52)
    return `This schedule runs to week ${startWeek + weeks - 1}, beyond teaching week 52. Reduce the teaching weeks or start earlier.`;
  return null;
}

/** Strict YYYY-MM-DD check: rejects rollovers such as 2026-02-31. */
export function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec((value ?? "").trim());
  if (!match) return false;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.getUTCFullYear() === Number(match[1]) && date.getUTCMonth() === Number(match[2]) - 1 && date.getUTCDate() === Number(match[3]);
}

export function validateTermDates(termStartDate: string, termEndDate: string): string | null {
  if (Boolean(termStartDate) !== Boolean(termEndDate))
    return "Enter both the term start and end dates, or leave both blank.";
  if (!termStartDate) return null;
  if (!isValidIsoDate(termStartDate) || !isValidIsoDate(termEndDate))
    return "Check the term dates — one of them is not a valid date.";
  if (termEndDate < termStartDate) return "Term end date cannot be earlier than the start date.";
  return null;
}

/** Normalise a Kenyan mobile number to 2547…/2541… for M-Pesa, or null. */
export function normalizeKenyanPhone(value: string): string | null {
  const digits = (value ?? "").replace(/[^\d+]/g, "").replace(/^\+/, "");
  const local = digits.startsWith("254") ? digits.slice(3) : digits.startsWith("0") ? digits.slice(1) : digits;
  return /^[17]\d{8}$/.test(local) ? `254${local}` : null;
}

/** Academic-year choices around the current year (never hard-coded). */
export function academicYearOptions(now = new Date()): string[] {
  const year = now.getFullYear();
  return [year - 1, year, year + 1, year + 2].map(String);
}

export type SchoolEventLike = { id: string; title: string; date: string; endDate: string; category: string; repeat: boolean; notes: string };

/** Drop malformed restored calendar events instead of rendering them. */
export function sanitizeSchoolEvents(value: unknown): SchoolEventLike[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((item): SchoolEventLike[] => {
    if (!item || typeof item !== "object") return [];
    const event = item as Record<string, unknown>;
    const title = typeof event.title === "string" ? event.title.trim().slice(0, 160) : "";
    const date = typeof event.date === "string" ? event.date.trim() : "";
    const endDate = typeof event.endDate === "string" ? event.endDate.trim() : "";
    if (!title || !isValidIsoDate(date) || (endDate && (!isValidIsoDate(endDate) || endDate < date))) return [];
    const clean = {
      id: typeof event.id === "string" && event.id ? event.id : `event-${date}-${title}`,
      title, date, endDate,
      category: typeof event.category === "string" && event.category.trim() ? event.category.trim().slice(0, 80) : "School event",
      repeat: event.repeat === true,
      notes: typeof event.notes === "string" ? event.notes.trim().slice(0, 300) : "",
    };
    const key = `${clean.title.toLowerCase()}|${clean.date}|${clean.endDate}|${clean.category.toLowerCase()}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [clean];
  }).sort((a, b) => a.date.localeCompare(b.date));
}

export function validatePathwaySelection(level: string, pathwayConfirmed: boolean): string | null {
  if (level === "Senior School" && !pathwayConfirmed)
    return "Choose a Senior School pathway (STEM, Social Sciences, or Arts and Sports Science) before generating.";
  return null;
}

export type CalendarEventLike = { title: string; date: string; endDate?: string; category: string };

export function isDuplicateCalendarEvent(existing: CalendarEventLike[], candidate: CalendarEventLike): boolean {
  const norm = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
  return existing.some(
    event =>
      norm(event.title) === norm(candidate.title) &&
      event.date === candidate.date &&
      (event.endDate || "") === (candidate.endDate || "") &&
      norm(event.category) === norm(candidate.category),
  );
}

export type RecentDocumentLike = { title: string; meta: string; content: string };

/** Keep the newest copy of each document; drop exact duplicates. */
export function dedupeRecentDocuments<T extends RecentDocumentLike>(documents: T[]): T[] {
  const seen = new Set<string>();
  return documents.filter(document => {
    const key = `${document.title}\n${document.meta}\n${document.content}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * A saved draft/preference can outlive curriculum lists. Only restore a
 * grade/subject combination the current level/pathway actually offers.
 */
export function isRestorableSelection(input: {
  level: string;
  grade: string;
  subject: string;
  gradeOptions: Record<string, readonly string[]>;
  subjectList: readonly string[];
}): boolean {
  const grades = input.gradeOptions[input.level];
  if (!grades || !grades.includes(input.grade)) return false;
  return input.subjectList.includes(input.subject);
}

export type NormalizedTermDates = {
  start: string;
  end: string;
  error: string | null;
  /** True when the missing date was derived from the teaching weeks. */
  derived: boolean;
  message: string;
};

const isoDate = (date: Date) => date.toISOString().slice(0, 10);

/**
 * Term dates must never dead-end generation. Both blank is fine; both set
 * (valid order) is fine; only one set is completed from the teaching-week
 * count instead of blocking. Invalid/reversed pairs still error, inline
 * where the fields are. Restored drafts/preferences go through this too,
 * so a half-set pair cannot be resurrected.
 */
export function normalizeTermDates(termStartDate: string, termEndDate: string, weeks: number): NormalizedTermDates {
  const start = (termStartDate ?? "").trim();
  const end = (termEndDate ?? "").trim();
  const spanDays = Math.max(1, Math.min(52, Number.isInteger(weeks) && weeks > 0 ? weeks : 12)) * 7 - 1;
  if (!start && !end) return { start: "", end: "", error: null, derived: false, message: "Term dates are optional — leave both blank, or set the start date and BRITECH will work out the end date." };
  const startDate = start && isValidIsoDate(start) ? new Date(`${start}T00:00:00Z`) : null;
  const endDate = end && isValidIsoDate(end) ? new Date(`${end}T00:00:00Z`) : null;
  if ((start && !startDate) || (end && !endDate))
    return { start: "", end: "", error: "Check the term dates — one of them is not a valid date. Clear both dates or pick valid dates to continue.", derived: false, message: "" };
  if (startDate && endDate) {
    if (endDate < startDate)
      return { start, end, error: "Term end date cannot be earlier than the start date. Fix the dates here, or clear both to generate without term dates.", derived: false, message: "" };
    return { start, end, error: null, derived: false, message: "" };
  }
  if (startDate) {
    const derivedEnd = isoDate(new Date(startDate.getTime() + spanDays * 86400000));
    return { start, end: derivedEnd, error: null, derived: true, message: `Term end date set automatically to ${derivedEnd} from your ${spanDays + 1}-day teaching period. You can change or clear both dates.` };
  }
  const derivedStart = isoDate(new Date(endDate!.getTime() - spanDays * 86400000));
  return { start: derivedStart, end, error: null, derived: true, message: `Term start date set automatically to ${derivedStart} from your ${spanDays + 1}-day teaching period. You can change or clear both dates.` };
}

/**
 * Sensible subject to open with after a level (or pathway/grade) change.
 * The first list entry is not always sensible — Senior STEM lists
 * Agriculture first, so Senior opened on Agriculture as if carried over.
 * Prefer a core subject the new level actually offers; never carry a
 * subject across levels.
 */
export function defaultSubjectForLevel(
  level: string,
  subjectList: readonly string[],
  pathway?: string,
): string {
  const preferred =
    level === "Senior School" && pathway === "STEM"
      ? ["Core Mathematics", "Biology", "English"]
      : ["English", "Language Activities", "Mathematics", "Mathematical Activities", "Core Mathematics"];
  return preferred.find(item => subjectList.includes(item)) ?? subjectList[0] ?? "";
}

/**
 * One learning area per document. Older drafts/preferences may hold
 * several selected areas: keep only the primary subject when it is in
 * the list, otherwise the first saved area, otherwise the primary.
 */
export function normalizeSingleLearningArea(
  selected: unknown,
  primary?: string,
  validAreas?: readonly string[],
): string[] {
  const candidates = Array.isArray(selected)
    ? [...new Set(selected.filter((item): item is string => typeof item === "string" && Boolean(item.trim())).map(item => item.trim()))]
        .filter(item => !validAreas?.length || validAreas.includes(item))
    : [];
  const primaryArea = typeof primary === "string" ? primary.trim() : "";
  if (primaryArea && candidates.includes(primaryArea)) return [primaryArea];
  if (candidates.length) return [candidates[0]];
  return primaryArea ? [primaryArea] : [];
}
