import { describe, expect, it } from "vitest";
import {
  dedupeRecentDocuments,
  isDuplicateCalendarEvent,
  isRestorableSelection,
  validatePathwaySelection,
  validateScheduleWeeks,
  validateTermDates,
} from "../shared/workspaceGuards";

describe("workspace guards (15 additional updates)", () => {
  it("prevents schedules running beyond teaching week 52", () => {
    expect(validateScheduleWeeks(1, 13)).toBeNull();
    expect(validateScheduleWeeks(45, 8)).toBeNull();
    expect(validateScheduleWeeks(45, 9)).toMatch(/beyond teaching week 52/);
    expect(validateScheduleWeeks(0, 13)).toMatch(/Starting week/);
  });

  it("validates term date pairs, order and invalid dates", () => {
    expect(validateTermDates("", "")).toBeNull();
    expect(validateTermDates("2026-01-05", "")).toMatch(/both/);
    expect(validateTermDates("2026-03-27", "2026-01-05")).toMatch(/earlier/);
    expect(validateTermDates("not-a-date", "2026-01-05")).toMatch(/valid date/);
    expect(validateTermDates("2026-01-05", "2026-03-27")).toBeNull();
  });

  it("rechecks Senior pathway selection before generation", () => {
    expect(validatePathwaySelection("Senior School", false)).toMatch(/pathway/);
    expect(validatePathwaySelection("Senior School", true)).toBeNull();
    expect(validatePathwaySelection("Primary School", false)).toBeNull();
  });

  it("prevents duplicate school calendar events", () => {
    const existing = [{ title: "Mid-term break", date: "2026-02-16", endDate: "2026-02-20", category: "Half-term break" }];
    expect(isDuplicateCalendarEvent(existing, { title: " mid-term  break ", date: "2026-02-16", endDate: "2026-02-20", category: "Half-term break" })).toBe(true);
    expect(isDuplicateCalendarEvent(existing, { title: "Mid-term break", date: "2026-06-15", category: "Half-term break" })).toBe(false);
  });

  it("dedupes recent work, keeping the newest copy", () => {
    const docs = [
      { title: "Lesson Plans", meta: "Grade 10 · Physics", content: "new" },
      { title: "Lesson Plans", meta: "Grade 10 · Physics", content: "new" },
      { title: "Lesson Plans", meta: "Grade 10 · Physics", content: "older edit" },
    ];
    expect(dedupeRecentDocuments(docs)).toHaveLength(2);
  });

  it("rejects stale saved grade/subject combinations on restore", () => {
    const gradeOptions = { "Senior School": ["Grade 10", "Grade 11", "Grade 12"], "Primary School": ["PP1", "Grade 1"] };
    expect(isRestorableSelection({ level: "Senior School", grade: "Grade 10", subject: "Physics", gradeOptions, subjectList: ["Physics", "Chemistry"] })).toBe(true);
    expect(isRestorableSelection({ level: "Senior School", grade: "Grade 10", subject: "Geography", gradeOptions, subjectList: ["Physics", "Chemistry"] })).toBe(false);
    expect(isRestorableSelection({ level: "Senior School", grade: "Grade 9", subject: "Physics", gradeOptions, subjectList: ["Physics"] })).toBe(false);
  });
});
