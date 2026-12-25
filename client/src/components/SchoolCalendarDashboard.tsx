import { useState } from "react";
import { KENYA_PUBLIC_HOLIDAYS, KENYA_SCHOOL_CALENDAR, calendarSummary, publicHolidaysInTerm } from "@shared/schoolCalendar";

const fmt = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

/** Own dashboard: Kenya Ministry of Education school calendar + public
 *  holidays. Schemes auto-apply these dates, half-term breaks and
 *  holidays unless the teacher edits them manually. */
export default function SchoolCalendarDashboard() {
  const years = [...new Set(KENYA_SCHOOL_CALENDAR.map(c => c.year))].sort();
  const [year, setYear] = useState(years[years.length - 1] ?? 2027);
  const [band, setBand] = useState<"basic" | "senior">("basic");
  const terms = KENYA_SCHOOL_CALENDAR.filter(c => c.year === year && c.band === band);
  const holidays = KENYA_PUBLIC_HOLIDAYS[year] ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const nextHoliday = holidays.find(h => h.date >= today);
  return (
    <div className="dashboard-panel school-calendar-dashboard">
      <div>
        <strong>📅 Kenya School Calendar &amp; Public Holidays</strong>
        <p>Ministry of Education term dates, half-term breaks and national public holidays. Schemes update automatically from this calendar — including holidays in the breaks preview — unless you edit the dates yourself.</p>
      </div>
      <div className="paper-year-tools">
        <select aria-label="Calendar year" value={year} onChange={e => setYear(Number(e.target.value))}>
          {years.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
        <select aria-label="School band" value={band} onChange={e => setBand(e.target.value as "basic" | "senior")}>
          <option value="basic">Pre-primary / Primary / Junior</option>
          <option value="senior">Senior / Secondary</option>
        </select>
      </div>
      {nextHoliday && <p className="exact-info-banner" role="status">🎉 Next public holiday: <strong>{nextHoliday.name}</strong> — {fmt(nextHoliday.date)}{nextHoliday.expected ? " (expected, subject to gazette)" : ""}</p>}
      {terms.map(cal => (
        <section key={cal.term} className="calendar-term-card">
          <h3>{cal.term} {cal.year} · {cal.weeks} weeks</h3>
          <p>{calendarSummary(cal)}</p>
          <ul>
            <li>Opens: {fmt(cal.opens)}</li>
            {cal.halfTerm && <li>Half-term break: {fmt(cal.halfTerm.starts)} – {fmt(cal.halfTerm.ends)} (week {cal.halfTerm.week})</li>}
            <li>Closes: {fmt(cal.closes)}</li>
            {cal.holidayAfter && <li>{cal.holidayAfter.name}: {fmt(cal.holidayAfter.starts)} – {fmt(cal.holidayAfter.ends)}</li>}
            {publicHolidaysInTerm(cal).map(h => (
              <li key={h.name}>🎉 {h.name}: {fmt(h.date)} (week {h.week}){h.expected ? " — expected, subject to gazette" : ""}</li>
            ))}
          </ul>
        </section>
      ))}
      <section className="calendar-term-card">
        <h3>All Kenya public holidays {year}</h3>
        <ul>
          {holidays.map(h => <li key={h.name}>{h.name} — {fmt(h.date)}{h.expected ? " (expected, subject to gazette)" : ""}</li>)}
        </ul>
        <small>Eid dates depend on moon sighting and the government gazette notice; BRITECH marks them expected and updates the calendar when a new Ministry circular is published.</small>
      </section>
    </div>
  );
}
