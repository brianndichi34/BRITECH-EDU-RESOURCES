import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  diagramFigure, photoFigure, preferredDiagramKey, subjectFamily,
} from "../shared/visualLearning";
import { generateStudentNotes } from "../shared/lessonEngine";
import { buildAssessmentPaper, generateAssessmentDocument } from "../shared/assessmentEngine";
import { normalizeSingleLearningArea } from "../shared/workspaceGuards";

const agricultureNotes = (topics: string) => generateStudentNotes({
  level: "Junior School", grade: "Grade 9", subject: "Agriculture & Nutrition",
  term: "Term 2", weeks: 13, teacher: "Teacher", school: "School",
  docType: "Lesson Notes", lessonsPerWeek: 5, lessonDuration: 40,
  additionalInstructions:
    `Selected strands: Food Production Processes. Selected topics/sub-strands: ${topics}. Academic year: 2026.`,
});

describe("subject-gated diagrams (no cross-subject leakage)", () => {
  it("Agriculture land preparation never gets the Fractions diagram", () => {
    // "preparation" contains "ratio" and "operations" does too.
    expect(preferredDiagramKey("Agriculture & Nutrition", "Land preparation")).toBe("soil-conservation");
    expect(diagramFigure("Agriculture & Nutrition", "Land preparation").key).toBe("soil-conservation");
    expect(diagramFigure("Agriculture", "Farm operations and ratios in feed mixing").key).not.toBe("fractions");
    expect(diagramFigure("Mathematics", "Fractions and ratios").key).toBe("fractions");
    expect(diagramFigure("Mathematics", "Land preparation word problems").key).not.toBe("soil-conservation");
  });

  it("audits keyword rules across subjects", () => {
    const cases: Array<[string, string, string]> = [
      ["English", "Sentence construction", "sentence"],
      ["English", "Reading a story about a market", "story-mountain"],
      ["Kiswahili", "Hadithi na insha", "story-mountain"],
      ["Integrated Science", "The water cycle", "water-cycle"],
      ["Integrated Science", "Cell structure", "cell"],
      ["Biology", "Food chains and ecosystems", "food-chain"],
      ["Physics", "Electric circuits", "circuit"],
      ["Social Studies", "Map work and compass direction", "map-compass"],
      ["Geography", "Rivers and relief", "river-relief"],
      ["Business Studies", "Trade, markets and profit", "business-cycle"],
      ["Creative Arts", "Colour and painting", "colour-wheel"],
      ["Creative Arts and Sports", "Athletics and fitness", "pe-warmup"],
      ["Physical Education", "Athletics and fitness", "pe-warmup"],
      ["Computer Studies", "Computer hardware", "computer-parts"],
      ["Pre-Technical Studies", "Workshop tools and safety", "tools-safety"],
      ["Agriculture", "Maize crop production", "agriculture-cycle"],
      ["Agriculture", "Soil and water conservation", "soil-conservation"],
      ["Agriculture", "Dairy cattle management", "livestock-care"],
      ["Agriculture & Nutrition", "Balanced diet and nutrients", "nutrition-plate"],
      ["Christian Religious Education", "Values in daily life", "concept-map"],
      ["General Studies", "Community helpers", "concept-map"],
    ];
    for (const [subject, topic, key] of cases) {
      expect(diagramFigure(subject, topic).key, `${subject} / ${topic}`).toBe(key);
    }
    // Maths-only diagrams never appear for other subjects, even with
    // maths words in the topic.
    for (const subject of ["Agriculture", "English", "Social Studies", "Business Studies", "Integrated Science"]) {
      expect(["fractions", "number-line", "geometry"]).not.toContain(
        diagramFigure(subject, "Fractions, number line and geometry shapes").key,
      );
    }
    expect(subjectFamily("Agriculture & Nutrition")).toBe("agriculture");
    expect(subjectFamily("Mathematical Activities")).toBe("mathematics");
  });

  it("photos are subject-gated and word-boundary matched", () => {
    expect(photoFigure("Mathematics", "Buying goods at the market")?.key).toBe("coins-photo");
    expect(photoFigure("English", "When hens lay eggs")).toBeNull();
    expect(photoFigure("Agriculture", "Poultry: hens and egg production")?.key).toBe("chickens");
    expect(photoFigure("Agriculture", "Maize crop production")?.key).toBe("maize-farm");
    expect(photoFigure("Business Studies", "Trade at the market")?.key).toBe("market-stall");
  });
});

describe("figures deduplicated per document", () => {
  it("each diagram/photo appears at most once; later sections recall or differ", () => {
    const notes = agricultureNotes(
      "Land preparation; Maize crop production; Bean crop production; Vegetable crop production; Crop harvesting",
    );
    expect(notes).not.toContain("Fractions: Equal Parts");
    const titles = [...notes.matchAll(/\*Figure \d+(?: \(photo\))?: ([^—]+) —/g)].map(m => m[1].trim());
    expect(titles.length).toBeGreaterThanOrEqual(5);
    expect(new Set(titles).size).toBe(titles.length);
    // The crop cycle / maize photo are not repeated 4x/2x.
    expect(notes.match(/\*Figure \d+: Crop Growing Cycle/g)?.length ?? 0).toBe(1); // one caption; later sections only recall it
    expect(notes.match(/Special:FilePath\/Maize/g)?.length ?? 0).toBe(1);
    expect(notes).toMatch(/Recall Figure \d+/);
    // Figure captions are numbered in order.
    const numbers = [...notes.matchAll(/\*Figure (\d+)(?: \(photo\))?:/g)].map(m => Number(m[1]));
    expect(numbers).toEqual(numbers.map((_, i) => i + 1));
  });

  it("excluded diagram falls back to a concept map of the section terms", () => {
    const figure = diagramFigure("Agriculture", "Maize crop production", ["Maize", "Spacing", "Weeding"], {
      excludeKeys: ["agriculture-cycle"],
    });
    expect(figure.key).toBe("concept-map");
    expect(figure.labels).toEqual(["Maize", "Spacing", "Weeding"]);
    const photo = photoFigure("Agriculture", "Maize crop production", { excludeKeys: ["maize-farm"] });
    expect(photo?.key).not.toBe("maize-farm"); // next relevant photo, never a repeat
  });
});

describe("CAT figure captions and blueprint match", () => {
  const input = {
    level: "Junior School", grade: "Grade 9", subject: "Agriculture & Nutrition",
    term: "Term 2", weeks: 13, teacher: "Teacher", school: "School",
    docType: "CATs", lessonsPerWeek: 5, lessonDuration: 40,
    additionalInstructions:
      "Selected topics/sub-strands: Land preparation; Maize crop production. Academic year: 2026.",
  };

  it("captions say Figure 1/Figure 2 matching the questions", () => {
    const paper = buildAssessmentPaper(input, "cat");
    const figureQuestions = paper.questions.filter(q => q.figure);
    expect(figureQuestions.length).toBeGreaterThanOrEqual(1);
    for (const q of figureQuestions) {
      expect(q.prompt).toContain(`Figure ${q.figureNumber}`);
      expect(q.figure!.caption).toMatch(new RegExp(`^Figure ${q.figureNumber}( \\(photo\\))?:`));
      // Caption and blueprint topic are the figure's own topic.
      expect(q.figure!.caption).toContain(`for ${q.topic}.`);
      expect(q.figure!.key).not.toBe("fractions");
    }
    const doc = generateAssessmentDocument(input);
    expect(doc).toContain("*Figure 1");
    for (const q of figureQuestions) {
      expect(doc).toContain(`- Figure ${q.figureNumber} (Question ${q.number}): ${q.topic} — ${q.figure!.title}.`);
    }
    expect(doc).not.toContain("Fractions: Equal Parts");
  });
});

describe("student notes bullets are sub-strand specific", () => {
  it("bullets name each section's own key terms, not identical templates", () => {
    const notes = agricultureNotes("Land preparation; Dairy cattle management");
    const bulletBlocks = [...notes.matchAll(/#### Detailed notes — read and copy\.\n\n((?:- .+\n?)+)/g)]
      .map(m => m[1].trim());
    expect(bulletBlocks).toHaveLength(2);
    expect(bulletBlocks[0]).not.toBe(bulletBlocks[1]);
    expect(bulletBlocks[0].toLowerCase()).toContain("land");
    expect(bulletBlocks[1].toLowerCase()).toContain("dairy");
    const shared = bulletBlocks[0].split("\n").filter(line => bulletBlocks[1].split("\n").includes(line));
    expect(shared).toHaveLength(0);
    expect(notes).not.toContain("First, learn the meaning of");
    expect(notes).not.toContain("Next, learn the main parts, types or steps in the correct order.");
  });
});

describe("one learning area at a time", () => {
  it("restore keeps only the primary/first of several old selections", () => {
    expect(normalizeSingleLearningArea(["Kiswahili", "Mathematics", "Integrated Science"], "Mathematics"))
      .toEqual(["Mathematics"]);
    expect(normalizeSingleLearningArea(["Kiswahili", "Mathematics"], "English")).toEqual(["Kiswahili"]);
    expect(normalizeSingleLearningArea([], "Mathematics")).toEqual(["Mathematics"]);
    expect(normalizeSingleLearningArea("Mathematics", "English")).toEqual(["English"]);
    expect(normalizeSingleLearningArea(["Kiswahili", "Mathematics"], "Mathematics", ["Mathematics", "English"]))
      .toEqual(["Mathematics"]);
    expect(normalizeSingleLearningArea(["Kiswahili"], undefined, ["Mathematics"])).toEqual([]);
  });

  it("picker is single-select radio synced to the primary subject", () => {
    const home = readFileSync(new URL("../client/src/pages/Home.tsx", import.meta.url), "utf8");
    expect(home).toContain("Select one learning area for this document");
    expect(home).toContain('role="radiogroup"');
    expect(home).toContain('type="radio" name="learning-area"');
    expect(home).toContain("aria-checked={subject === item}");
    expect(home).toContain("checked={subject === item}");
    expect(home).toContain("onChange={() => resetCurriculumFocus(item)}");
    expect(home).toContain("<strong>1 learning area selected</strong>");
    expect(home).not.toContain("Select one or more related learning areas");
    expect(home).not.toContain("Additional selected section");
    // Generation / textbooks use only the single primary subject.
    expect(home).toContain("Learning areas/sections: ${subject}.");
    expect(home).toContain("learningAreas: [subject]");
    expect(home).not.toContain("selectedLearningAreas.join");
    // Draft/preference restore normalises old multi-selections.
    expect(home).toContain("normalizeSingleLearningArea(draft.selectedLearningAreas, draft.subject)");
    expect(home).toContain("normalizeSingleLearningArea(p.selectedLearningAreas");
  });
});
