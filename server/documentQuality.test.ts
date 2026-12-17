import { describe, expect, it } from "vitest";
import { enforceConciseSchemeColumns } from "./_core/documentQuality";

describe("scheme column cleanup", () => {
  it("keeps only concise named aids and clears teacher remarks", () => {
    const source = [
      "| WK | LSN | STRAND | SUB-STRAND | OBJECTIVES | ACTIVITIES | KEY INQUIRY Q. | Learning Resources | ASSESSMENT | REMARKS |",
      "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
      "| 1 | 1 | Numbers | Integers | Identify integers | Place integers on a number line | What is an integer? | Teacher should prepare suitable charts and explain using them; Number line; Counters; use locally available materials where appropriate | Oral questions | To be completed after teaching |",
    ].join("\n");

    const result = enforceConciseSchemeColumns(source);
    const row = result.split("\n")[2];
    const cells = row.slice(1, -1).split("|").map(cell => cell.trim());

    expect(cells[7]).toBe("Number line; Counters");
    expect(cells[9]).toBe("");
  });

  it("leaves the aids cell blank when it contains only generic suggestions", () => {
    const source = [
      "| WK | LSN | STRAND | SUB-STRAND | OBJECTIVES | ACTIVITIES | KEY INQUIRY Q. | Learning Resources | ASSESSMENT | REMARKS |",
      "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
      "| 1 | 1 | Numbers | Integers | Identify integers | Pair work | What is an integer? | Locally available materials; use charts where appropriate; teacher to prepare resources | Oral questions | |",
    ].join("\n");

    const result = enforceConciseSchemeColumns(source);
    const cells = result.split("\n")[2].slice(1, -1).split("|").map(cell => cell.trim());
    expect(cells[7]).toBe("");
    expect(cells[9]).toBe("");
  });

  it("supports alternate learning-resources and teacher-remarks headings", () => {
    const source = [
      "| Week | Lesson | Learning Resources | Teacher Remarks |",
      "| --- | --- | --- | --- |",
      "| 1 | 1 | Microscope; learners will use it to observe specimens | Record learner progress |",
    ].join("\n");

    const result = enforceConciseSchemeColumns(source);
    expect(result).toContain("| 1 | 1 | Microscope |  |");
  });
});
