import { describe, expect, it } from "vitest";
import { resolvePlanTopics, subtopicsForStrand, toggleStrandSelection, toggleSubStrandSelection, topicGroupsForStrands } from "../shared/topicSelection";
import { normalizeTermDates } from "../shared/workspaceGuards";

// Mirrors Home.tsx data: Senior strands have no specific sub-strand list.
const subStrandOptions: Record<string, string[]> = {
  Numbers: ["Integers", "Fractions, decimals and percentages"],
  default: ["Concept development", "Guided practice", "Independent application", "Assessment evidence", "Reflection"],
};
const seniorGroups = topicGroupsForStrands(["Mechanics", "Waves and Optics", "Electricity and Magnetism", "Modern Physics"], subStrandOptions);

describe("Senior strand/sub-strand selection", () => {
  it("default sub-topics are strand-specific, not shared across strands", () => {
    const all = seniorGroups.flatMap(g => g.subtopics);
    expect(new Set(all).size).toBe(all.length);
    expect(subtopicsForStrand("Mechanics", subStrandOptions)[0]).toBe("Mechanics: Concept development");
  });

  it("selecting one Senior sub-strand selects only it and its strand", () => {
    const next = toggleSubStrandSelection(seniorGroups, [], "Mechanics: Guided practice", true);
    expect(next.selectedSubStrands).toEqual(["Mechanics: Guided practice"]);
    expect(next.selectedStrands).toEqual(["Mechanics"]);
    const plan = resolvePlanTopics({ groups: seniorGroups, ...next });
    expect(plan).toEqual({ strands: ["Mechanics"], topics: ["Mechanics: Guided practice"], automatic: false });
  });

  it("selecting a strand selects only that strand's sub-strands; deselecting removes only those", () => {
    const on = toggleStrandSelection(seniorGroups, [], "Waves and Optics", true);
    expect(on.selectedStrands).toEqual(["Waves and Optics"]);
    expect(on.selectedSubStrands).toHaveLength(5);
    expect(on.selectedSubStrands.every(t => t.startsWith("Waves and Optics:"))).toBe(true);
    const off = toggleStrandSelection(seniorGroups, on.selectedSubStrands, "Waves and Optics", false);
    expect(off).toEqual({ selectedStrands: [], selectedSubStrands: [] });
  });

  it("manual selection wins over automatic coverage; nothing selected is automatic", () => {
    expect(resolvePlanTopics({ groups: seniorGroups, selectedStrands: [], selectedSubStrands: [] }).automatic).toBe(true);
    const manual = resolvePlanTopics({ groups: seniorGroups, selectedStrands: ["Mechanics", "Modern Physics"], selectedSubStrands: ["Mechanics: Guided practice"] });
    expect(manual.strands).toEqual(["Mechanics"]);
    expect(manual.topics).toEqual(["Mechanics: Guided practice"]);
  });

  it("Primary specific sub-strands still resolve to their strand only", () => {
    const groups = topicGroupsForStrands(["Numbers", "Algebra"], subStrandOptions);
    const next = toggleSubStrandSelection(groups, [], "Integers", true);
    expect(next.selectedStrands).toEqual(["Numbers"]);
  });
});

describe("term dates never dead-end generation", () => {
  it("both blank generates", () => {
    expect(normalizeTermDates("", "", 12)).toMatchObject({ start: "", end: "", error: null });
  });
  it("both set in valid order generates unchanged", () => {
    expect(normalizeTermDates("2026-01-05", "2026-03-27", 12)).toMatchObject({ start: "2026-01-05", end: "2026-03-27", error: null, derived: false });
  });
  it("start only derives the end date from teaching weeks", () => {
    const r = normalizeTermDates("2026-01-05", "", 12);
    expect(r.error).toBeNull();
    expect(r.derived).toBe(true);
    expect(r.end).toBe("2026-03-29");
  });
  it("end only derives the start date", () => {
    const r = normalizeTermDates("", "2026-03-29", 12);
    expect(r).toMatchObject({ start: "2026-01-05", end: "2026-03-29", error: null, derived: true });
  });
  it("restored half-set or invalid state is normalized, not resurrected as a blocker", () => {
    expect(normalizeTermDates("2026-01-05", "", 10).error).toBeNull();
    expect(normalizeTermDates("not-a-date", "", 12).error).toMatch(/valid date/);
    expect(normalizeTermDates("2026-03-27", "2026-01-05", 12).error).toMatch(/earlier/);
  });
});
