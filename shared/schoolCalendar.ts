/**
 * Kenya Ministry of Education school calendar (basic education).
 *
 * 2026: MoE circular 9 October 2025 (PS Julius Bitok) — one calendar for
 * pre-primary, primary, junior, senior and secondary schools.
 * 2027: MoE circular 19 October 2026, Ref MOE.HQS/3/13/3/VOL III
 * (PS John L. Ololtuaa) — pre-primary/primary/junior differ from
 * senior/secondary in Term 1 length.
 *
 * Schemes auto-apply these dates/weeks/half-term breaks unless the
 * teacher edits them (manual override wins). Years without a published
 * circular return null — never invent official dates.
 */
export type CalendarBand = "basic" | "senior";
export type TermCalendar = {
  year: number;
  term: "Term 1" | "Term 2" | "Term 3";
  band: CalendarBand;
  opens: string; // ISO date
  closes: string;
  weeks: number;
  halfTerm?: { starts: string; ends: string; week: number };
  holidayAfter?: { name: string; starts: string; ends: string };
  source: string;
};

const SRC_2026 = "Ministry of Education circular, 9 October 2025";
const SRC_2027 = "Ministry of Education circular MOE.HQS/3/13/3/VOL III, 19 October 2026";

function weekOf(opens: string, date: string): number {
  const ms = Date.parse(date) - Date.parse(opens);
  return Math.floor(ms / (7 * 24 * 3600 * 1000)) + 1;
}
function term(year: number, t: TermCalendar["term"], band: CalendarBand, opens: string, closes: string, weeks: number,
  half?: [string, string], holiday?: [string, string, string], source = ""): TermCalendar {
  return {
    year, term: t, band, opens, closes, weeks, source,
    halfTerm: half ? { starts: half[0], ends: half[1], week: weekOf(opens, half[0]) } : undefined,
    holidayAfter: holiday ? { name: holiday[0], starts: holiday[1], ends: holiday[2] } : undefined,
  };
}

export const KENYA_SCHOOL_CALENDAR: TermCalendar[] = [
  // 2026 — same for all basic education (both bands)
  ...(["basic", "senior"] as CalendarBand[]).flatMap(band => [
    term(2026, "Term 1", band, "2026-01-05", "2026-04-02", 13, ["2026-02-25", "2026-03-01"], ["April holiday", "2026-04-07", "2026-04-24"], SRC_2026),
    term(2026, "Term 2", band, "2026-04-27", "2026-07-31", 14, ["2026-06-24", "2026-06-28"], ["August holiday", "2026-08-03", "2026-08-21"], SRC_2026),
    term(2026, "Term 3", band, "2026-08-24", "2026-10-23", 9, undefined, ["December holiday", "2026-10-26", "2027-01-01"], SRC_2026),
  ]),
  // 2027 — pre-primary / primary / junior
  term(2027, "Term 1", "basic", "2027-01-04", "2027-04-09", 14, ["2027-02-19", "2027-02-28"], ["April holiday", "2027-04-10", "2027-05-02"], SRC_2027),
  term(2027, "Term 2", "basic", "2027-05-03", "2027-07-30", 13, ["2027-06-09", "2027-06-20"], ["August holiday", "2027-07-31", "2027-08-29"], SRC_2027),
  term(2027, "Term 3", "basic", "2027-08-30", "2027-11-05", 10, undefined, undefined, SRC_2027),
  // 2027 — senior / secondary
  term(2027, "Term 1", "senior", "2027-01-04", "2027-04-02", 13, ["2027-02-19", "2027-02-28"], ["April holiday", "2027-04-03", "2027-05-02"], SRC_2027),
  term(2027, "Term 2", "senior", "2027-05-03", "2027-07-30", 13, ["2027-06-09", "2027-06-20"], ["August holiday", "2027-07-31", "2027-08-29"], SRC_2027),
  term(2027, "Term 3", "senior", "2027-08-30", "2027-11-05", 10, undefined, undefined, SRC_2027),
];

export function calendarBandFor(level: string, grade: string): CalendarBand {
  if (/senior/i.test(level)) return "senior";
  const n = Number(grade.match(/(\d{1,2})/)?.[1] ?? 0);
  return n >= 10 ? "senior" : "basic";
}

export function schoolCalendarFor(level: string, grade: string, termName: string, year: string | number): TermCalendar | null {
  const y = Number(year);
  const t = /3/.test(termName) ? "Term 3" : /2/.test(termName) ? "Term 2" : "Term 1";
  return KENYA_SCHOOL_CALENDAR.find(c => c.year === y && c.term === t && c.band === calendarBandFor(level, grade)) ?? null;
}

/** Kenya public (national) holidays. Fixed dates + Easter; Eid dates are
 *  expected and subject to moon sighting / government gazette notice. */
export type PublicHoliday = { name: string; date: string; expected?: boolean };
export const KENYA_PUBLIC_HOLIDAYS: Record<number, PublicHoliday[]> = {
  2026: [
    { name: "New Year's Day", date: "2026-01-01" },
    { name: "Eid al-Fitr", date: "2026-03-20", expected: true },
    { name: "Good Friday", date: "2026-04-03" },
    { name: "Easter Monday", date: "2026-04-06" },
    { name: "Labour Day", date: "2026-05-01" },
    { name: "Eid al-Adha", date: "2026-05-27", expected: true },
    { name: "Madaraka Day", date: "2026-06-01" },
    { name: "Mazingira Day", date: "2026-10-10" },
    { name: "Mashujaa Day", date: "2026-10-20" },
    { name: "Jamhuri Day", date: "2026-12-12" },
    { name: "Christmas Day", date: "2026-12-25" },
    { name: "Boxing Day", date: "2026-12-26" },
  ],
  2027: [
    { name: "New Year's Day", date: "2027-01-01" },
    { name: "Eid al-Fitr", date: "2027-03-10", expected: true },
    { name: "Good Friday", date: "2027-03-26" },
    { name: "Easter Monday", date: "2027-03-29" },
    { name: "Labour Day", date: "2027-05-01" },
    { name: "Eid al-Adha", date: "2027-05-17", expected: true },
    { name: "Madaraka Day", date: "2027-06-01" },
    { name: "Mazingira Day", date: "2027-10-10" },
    { name: "Mashujaa Day", date: "2027-10-20" },
    { name: "Jamhuri Day", date: "2027-12-12" },
    { name: "Christmas Day", date: "2027-12-25" },
    { name: "Boxing Day", date: "2027-12-26" },
  ],
};
export function publicHolidaysInTerm(cal: TermCalendar): Array<PublicHoliday & { week: number }> {
  return (KENYA_PUBLIC_HOLIDAYS[cal.year] ?? [])
    .filter(h => h.date >= cal.opens && h.date <= cal.closes)
    .map(h => ({ ...h, week: weekOf(cal.opens, h.date) }));
}

const fmt = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });

export function calendarSummary(cal: TermCalendar): string {
  const half = cal.halfTerm ? ` Half-term ${fmt(cal.halfTerm.starts)} – ${fmt(cal.halfTerm.ends)} (week ${cal.halfTerm.week}).` : " No half-term break.";
  const hol = cal.holidayAfter ? ` ${cal.holidayAfter.name} ${fmt(cal.holidayAfter.starts)} – ${fmt(cal.holidayAfter.ends)}.` : "";
  const holidays = publicHolidaysInTerm(cal);
  const holText = holidays.length ? ` Public holidays in term: ${holidays.map(h => `${h.name} ${fmt(h.date)}${h.expected ? " (expected, subject to gazette)" : ""} (week ${h.week})`).join("; ")}.` : "";
  return `Kenya Ministry of Education calendar: ${cal.term} ${cal.year} opens ${fmt(cal.opens)}, closes ${fmt(cal.closes)} (${cal.weeks} weeks).${half}${hol}${holText} Source: ${cal.source}.`;
}

/** Breaks text in the scheme engine's "Week N: label" format. */
export function calendarBreaksText(cal: TermCalendar): string {
  const parts: string[] = [];
  if (cal.halfTerm) parts.push(`Week ${cal.halfTerm.week}: Half-term break (${fmt(cal.halfTerm.starts)} – ${fmt(cal.halfTerm.ends)})`);
  // Public holidays are single days: they are listed in the calendar
  // summary/dates, not as whole non-teaching weeks in the scheme.
  return parts.join("; ");
}

export function calendarDatesText(cal: TermCalendar): string {
  const holidays = publicHolidaysInTerm(cal);
  const holText = holidays.length ? ` Public holidays: ${holidays.map(h => `${h.name} ${fmt(h.date)}${h.expected ? " (expected)" : ""}`).join("; ")}.` : "";
  return `${cal.term} ${cal.year}: ${fmt(cal.opens)} – ${fmt(cal.closes)} (${cal.weeks} weeks, Ministry of Education calendar).${holText}`;
}
