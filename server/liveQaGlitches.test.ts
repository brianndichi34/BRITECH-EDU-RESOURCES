import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  normalizeTextbookPageReference,
  parseTextbookToc,
  resolveAutoInsertedPage,
  validateTextbookPageReference,
} from "../shared/textbookPicker";
import { usesGenericCoverageSteps } from "../shared/topicSelection";
import { defaultSubjectForLevel } from "../shared/workspaceGuards";

describe("required page entry accepts teacher-typed separators (B)", () => {
  it.each([
    ["pp. 34-38", "pp. 34–38"],
    ["pp. 34–38", "pp. 34–38"],
    ["pp. 34—38", "pp. 34–38"],
    ["pp. 34 - 38", "pp. 34–38"],
    ["pp. 34 to 38", "pp. 34–38"],
    ["34-38", "34–38"],
    ["pages 34-38", "pp. 34–38"],
    ["pp 34", "pp. 34"],
    ["p. 12", "p. 12"],
    ["Unit 2, pp. 45-47", "Unit 2, pp. 45–47"],
  ])("normalizes %s to %s and validates", (input, expected) => {
    expect(normalizeTextbookPageReference(input)).toBe(expected);
    const result = validateTextbookPageReference({ selectedTextbooks: ["Book"], textbookPages: input });
    expect(result.ok).toBe(true);
    expect(result.normalizedValue).toBe(expected);
  });

  it("still rejects reversed and incomplete ranges", () => {
    for (const input of ["pp. 38-34", "pp. 38 to 34", "pp. 34-", "pp. 34 to", "soon", "Unit 2"]) {
      expect(validateTextbookPageReference({ selectedTextbooks: ["Book"], textbookPages: input }).ok).toBe(false);
    }
  });

  it("manual page survives topic selection change, clears on book change", () => {
    const topicChange = resolveAutoInsertedPage({
      currentValue: "pp. 34-38", autoLabel: null, autoInsertedValue: "",
      manualOverride: true, selectionChanged: true, bookSelectionChanged: false,
    });
    expect(topicChange).toEqual({ value: "pp. 34–38", autoInsertedValue: "", manualOverride: true });
    const bookChange = resolveAutoInsertedPage({
      currentValue: "pp. 34-38", autoLabel: null, autoInsertedValue: "",
      manualOverride: true, selectionChanged: true, bookSelectionChanged: true,
    });
    expect(bookChange.value).toBe("");
  });

  it("contents parsing accepts hyphen/to and normalizes pages", () => {
    expect(parseTextbookToc("Fractions .... 59-64")).toEqual([{ chapter: "", topic: "Fractions", pages: "59–64" }]);
    expect(parseTextbookToc("Unit 1 | Safety | 12 to 14")[0].pages).toBe("12–14");
  });
});

describe("level change opens on a sensible default subject (E)", () => {
  it("Senior STEM does not open on Agriculture (first list entry)", () => {
    const stem = ["Agriculture", "Biology", "Chemistry", "Physics", "Core Mathematics"];
    expect(defaultSubjectForLevel("Senior School", stem, "STEM")).toBe("Core Mathematics");
  });
  it("Primary/Junior open on English where offered, else first valid", () => {
    expect(defaultSubjectForLevel("Primary School", ["English", "Kiswahili", "Mathematics"])).toBe("English");
    expect(defaultSubjectForLevel("Primary School", ["Language Activities", "Mathematical Activities"])).toBe("Language Activities");
    expect(defaultSubjectForLevel("Junior School", ["English", "Mathematics"])).toBe("English");
  });
});

describe("generic Senior coverage steps are detected for honest labelling (F)", () => {
  const options = { Numbers: ["Integers"], default: ["Concept development", "Guided practice"] };
  it("Senior strands without specific lists use generic steps", () => {
    expect(usesGenericCoverageSteps(["Cell Biology", "Ecology"], options)).toBe(true);
  });
  it("strands with specific sub-strands do not", () => {
    expect(usesGenericCoverageSteps(["Numbers"], options)).toBe(false);
  });
});

describe("no dead footer/showcase links; level cards advance (A, D)", () => {
  const home = readFileSync(new URL("../client/src/pages/Home.tsx", import.meta.url), "utf8");
  const showcase = readFileSync(new URL("../client/src/pages/ComponentShowcase.tsx", import.meta.url), "utf8");
  it("no href=\"#\" dead links remain", () => {
    expect(home).not.toContain('href="#"');
    expect(showcase).not.toContain('href="#"');
  });
  it("footer links point at real in-app destinations that exist", () => {
    expect(home).toContain('href="#curriculum-library"');
    expect(home).toContain('id="curriculum-library"');
    expect(home).toContain('setDashboardView("resources")');
    expect(home).toContain('href="#help-centre"');
    expect(home).toContain('id="help-centre"');
    expect(home).toContain("setHelpPanelOpen(true)");
  });
  it("home level cards select the level and advance to grade selection", () => {
    for (const level of ["Primary School", "Junior School", "Senior School"]) {
      expect(home).toContain(`changeLevel("${level}"); openGenerator("Schemes of Work", 2);`);
    }
  });
  it("generic coverage steps are labelled as lesson phases, not sub-strands", () => {
    expect(home).toContain("generic coverage steps (lesson phases), not official KICD sub-strands");
  });
});
