import { describe, expect, it } from "vitest";
import { calendarBreaksText, calendarSummary, publicHolidaysInTerm, schoolCalendarFor } from "../shared/schoolCalendar";

describe("Kenya Ministry of Education school calendar", () => {
  it("2027 Term 1 differs for junior (14 weeks) and senior (13 weeks)", () => {
    const junior = schoolCalendarFor("Junior School", "Grade 7", "Term 1", "2027");
    const senior = schoolCalendarFor("Senior School", "Grade 10", "Term 1", "2027");
    expect(junior).toMatchObject({ opens: "2027-01-04", closes: "2027-04-09", weeks: 14 });
    expect(senior).toMatchObject({ opens: "2027-01-04", closes: "2027-04-02", weeks: 13 });
    expect(junior?.halfTerm).toMatchObject({ starts: "2027-02-19", ends: "2027-02-28" });
    expect(calendarBreaksText(junior!)).toContain("Half-term break");
    expect(calendarSummary(junior!)).toContain("MOE.HQS/3/13/3/VOL III");
  });
  it("2026 terms and unpublished years", () => {
    expect(schoolCalendarFor("Primary School", "Grade 4", "Term 2", 2026)).toMatchObject({ opens: "2026-04-27", closes: "2026-07-31", weeks: 14 });
    expect(schoolCalendarFor("Primary School", "Grade 4", "Term 3", 2026)?.halfTerm).toBeUndefined();
    expect(schoolCalendarFor("Primary School", "Grade 4", "Term 1", 2028)).toBeNull();
    const t2 = schoolCalendarFor("Junior School", "Grade 7", "Term 2", 2027)!;
    expect(publicHolidaysInTerm(t2).map(h => h.name)).toContain("Madaraka Day");
    expect(calendarSummary(t2)).toContain("Public holidays in term");
    expect(calendarBreaksText(t2)).not.toContain("Madaraka");
  });
});
