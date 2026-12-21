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

export function validateTermDates(termStartDate: string, termEndDate: string): string | null {
  if (Boolean(termStartDate) !== Boolean(termEndDate))
    return "Enter both the term start and end dates, or leave both blank.";
  if (!termStartDate) return null;
  const start = new Date(termStartDate);
  const end = new Date(termEndDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()))
    return "Check the term dates — one of them is not a valid date.";
  if (end < start) return "Term end date cannot be earlier than the start date.";
  return null;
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
