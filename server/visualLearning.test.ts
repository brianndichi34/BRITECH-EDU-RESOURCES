import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { diagramFigure, photoFigure, visualFigures, VERIFIED_PHOTOS } from "../shared/visualLearning";
import { generateLessonDocument } from "../shared/lessonEngine";
import { buildAssessmentPaper, generateAssessmentDocument } from "../shared/assessmentEngine";
import { sanitizeGeneratedContent } from "../shared/schemeContent";
import { createPdfBuffer, svgFigureCommands } from "./_core/pdf";

const details = "Selected strands: Food Production Processes. Selected topics/sub-strands: Maize crop production; Dairy cattle management. Academic year: 2026.";
const base = { level: "Junior School", grade: "Grade 8", subject: "Agriculture & Nutrition", term: "Term 1", weeks: 2, teacher: "Teacher", school: "School", additionalInstructions: details, lessonsPerWeek: 2, lessonDuration: 40 };

const FIGURE_RE = /^!\[([^\]]+)\]\((data:image\/svg\+xml;charset=utf-8,[^)\s]+|https:\/\/commons\.wikimedia\.org\/[^)\s]+|\/brand\/britech-logo\.(?:png|svg))\)$/m;

describe("visual learning diagrams", () => {
  it("chooses subject/topic diagrams with colour, labels, caption and memory hook", () => {
    const cases: Array<[string, string, string]> = [
      ["Mathematics", "Integers and the number line", "number-line"],
      ["Mathematics", "Fractions and decimals", "fractions"],
      ["Mathematics", "Geometry: shapes and angles", "geometry"],
      ["Mathematics", "Algebraic graphs", "graph-axes"],
      ["Integrated Science", "The water cycle", "water-cycle"],
      ["Biology", "Cell structure", "cell"],
      ["Integrated Science", "Human body systems", "human-body"],
      ["Integrated Science", "Food chains and ecosystems", "food-chain"],
      ["Physics", "Electric circuits", "circuit"],
      ["Social Studies", "Map work and compass direction", "map-compass"],
      ["Geography", "Rivers and relief", "river-relief"],
      ["English", "Sentence construction", "sentence"],
      ["English", "Story writing and composition", "story-mountain"],
      ["Business Studies", "Trade and profit", "business-cycle"],
      ["Creative Arts", "Colour and painting", "colour-wheel"],
      ["Physical Education", "Athletics and fitness", "pe-warmup"],
      ["Computer Studies", "Computer hardware", "computer-parts"],
      ["Pre-Technical Studies", "Workshop tools and safety", "tools-safety"],
      ["Agriculture", "Crop production", "agriculture-cycle"],
    ];
    for (const [subject, topic, key] of cases) {
      const figure = diagramFigure(subject, topic);
      expect(figure.key, `${subject} / ${topic}`).toBe(key);
      expect(figure.svg).toContain("<svg");
      expect(figure.svg).toMatch(/fill="#[0-9a-f]{6}"/i); // coloured
      expect(figure.labels.length).toBeGreaterThanOrEqual(3);
      for (const label of figure.labels.slice(0, 2)) expect(figure.alt).toContain(label.split(":")[0].trim().slice(0, 12));
      expect(figure.caption).toContain("Figure:");
      expect(figure.caption).toContain("Remember:");
      expect(figure.markdown).toMatch(FIGURE_RE);
      // Data URI decodes back to the SVG and contains no raw parentheses
      // that would break the markdown image destination.
      const uri = figure.markdown.match(/\((data:[^)]+)\)/)![1];
      expect(decodeURIComponent(uri.split(",").slice(1).join(","))).toContain("<svg");
    }
  });

  it("falls back to a concept map with the topic and key terms", () => {
    const figure = diagramFigure("Christian Religious Education", "Values in daily life", ["Love", "Respect", "Honesty"]);
    expect(["concept-map", "timeline"]).toContain(figure.key);
    const generic = diagramFigure("General Studies", "Community helpers", ["Doctor", "Teacher", "Farmer"]);
    expect(generic.key).toBe("concept-map");
    expect(generic.labels).toEqual(["Doctor", "Teacher", "Farmer"]);
  });
});

describe("real photographs (Wikimedia Commons, verified)", () => {
  it("every curated photo URL is a stable Commons Special:FilePath with a licence", () => {
    expect(VERIFIED_PHOTOS.length).toBeGreaterThanOrEqual(10);
    for (const photo of VERIFIED_PHOTOS) {
      expect(photo.url).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/[^)\s]+\?width=900$/);
      expect(photo.licence).toMatch(/CC0|CC BY|No restrictions|Public domain|FAL|GFDL/);
    }
  });

  it("photo only where relevant, with credit and offline-safe caption", () => {
    const maize = photoFigure("Agriculture", "Maize crop production");
    expect(maize?.key).toBe("maize-farm");
    expect(maize?.markdown).toContain("Photo: Wikimedia Commons");
    expect(maize?.caption).toContain("Remember:");
    expect(maize?.caption).toContain("offline");
    expect(photoFigure("Mathematics", "Fractions")?.key).toBe("pizza-fractions");
    expect(visualFigures("Mathematics", "Fractions")).toHaveLength(2);
    expect(visualFigures("Agriculture", "Dairy cattle").map(f => f.kind)).toEqual(["diagram", "photo"]);
  });
});

describe("notes, CATs and exams carry figures", () => {
  it("notes contain a coloured SVG figure, caption, memory hook and photo", () => {
    const notes = generateLessonDocument({ ...base, docType: "Lesson Notes" });
    expect(notes).toMatch(FIGURE_RE);
    expect(notes).toContain("data:image/svg+xml");
    expect(notes).toContain("Remember:");
    expect(notes).toContain("Photo: Wikimedia Commons");
    expect(notes).toContain("Look at the picture");
    // Sanitiser (preview/download path) must not break figure lines.
    const clean = sanitizeGeneratedContent(notes, { showTextbookPages: false });
    expect(clean).toMatch(FIGURE_RE);
    expect(clean).toContain("data:image/svg+xml");
  });

  it("CAT and exam contain figure-based questions; marking scheme references labels", () => {
    for (const docType of ["CATs", "CATs & Exams", "KNEC Past Paper Practice"]) {
      const kind = docType === "CATs" ? "cat" : docType.includes("Past") ? "past-paper-practice" : "exam";
      const paper = buildAssessmentPaper({ ...base, docType }, kind as never);
      const figureQuestions = paper.questions.filter(q => q.figure);
      expect(figureQuestions.length, docType).toBeGreaterThanOrEqual(1);
      expect(figureQuestions[0].prompt).toMatch(/Study Figure 1/);
      expect(figureQuestions[0].expected).toContain("Figure 1 labels:");
      expect(paper.questions.reduce((sum, q) => sum + q.marks, 0)).toBe(paper.totalMarks);
      const doc = generateAssessmentDocument({ ...base, docType });
      expect(doc).toMatch(FIGURE_RE);
      expect(doc).toContain("Study Figure 1");
      expect(doc).toContain("MARKING SCHEME — BY BRITECH");
    }
  });

  it("all-objective KPSEA paper has a figure MCQ with a correct key letter", () => {
    const input = { ...base, level: "Primary School", grade: "Grade 6", subject: "Integrated Science", docType: "KNEC Past Paper Practice",
      additionalInstructions: "Selected topics/sub-strands: Water cycle and weather. Academic year: 2026." };
    const paper = buildAssessmentPaper(input, "past-paper-practice");
    const figureQ = paper.questions.find(q => q.figure)!;
    expect(figureQ.options).toHaveLength(4);
    const letter = figureQ.expected.match(/^[A-D]/)![0];
    expect(figureQ.options!["ABCD".indexOf(letter)]).toContain("The figure is labelled:");
    expect(generateAssessmentDocument(input)).toContain("Study Figure 1");
  });

  it("marking-scheme document references figure labels without embedding figures", () => {
    const scheme = generateAssessmentDocument({ ...base, docType: "Marking Schemes" });
    expect(scheme).toContain("Figure 1 labels:");
    expect(scheme).not.toContain("data:image/svg+xml");
  });

  it("no broken markdown images anywhere in generated documents", () => {
    for (const docType of ["Lesson Notes", "CATs", "CATs & Exams", "KNEC Past Paper Practice", "Marking Schemes"]) {
      const doc = docType === "Lesson Notes"
        ? generateLessonDocument({ ...base, docType })
        : generateAssessmentDocument({ ...base, docType });
      for (const line of doc.split("\n")) {
        if (line.trim().startsWith("![")) expect(line.trim(), `${docType}: ${line.slice(0, 80)}`).toMatch(FIGURE_RE);
      }
    }
  });
});

describe("preview and PDF figure rendering", () => {
  it("Home preview renders figures as images (sanitiser would strip data URIs)", () => {
    const home = readFileSync(new URL("../client/src/pages/Home.tsx", import.meta.url), "utf8");
    expect(home).toContain("function DocumentPreview");
    expect(home).toContain('className="britech-figure"');
    expect(home).toContain("<DocumentPreview content={generatedContent} />");
    const css = readFileSync(new URL("../client/src/index.css", import.meta.url), "utf8");
    expect(css).toContain(".britech-figure img");
  });

  it("PDF draws the SVG diagram as coloured vector shapes with labels", () => {
    const figure = diagramFigure("Integrated Science", "The water cycle");
    const src = figure.markdown.match(/\((data:[^)]+)\)/)![1];
    const commands = svgFigureCommands(src, 42, 700, 500, 281);
    expect(commands).not.toBeNull();
    expect(commands!.join("\n")).toMatch(/rg/); // colour fills
    expect(commands!.join("\n")).toContain("(The Water Cycle)");
    const pdf = createPdfBuffer({ title: "Lesson Notes", content: `# Notes\n\n${figure.markdown}\n\nBody text.`, variant: "standard" }).toString("latin1");
    expect(pdf).toContain("(The Water Cycle)");
    expect(pdf).toContain("Remember:");
    expect(pdf).not.toContain("data:image");
  });

  it("PDF photo figure becomes a coloured box with caption and credit", () => {
    const photo = photoFigure("Agriculture", "Maize crop production")!;
    const pdf = createPdfBuffer({ title: "CAT", content: `# CAT\n\n${photo.markdown}`, variant: "standard" }).toString("latin1");
    expect(pdf).toContain("PHOTO FIGURE");
    expect(pdf).toContain("Photo: Wikimedia Commons");
    expect(pdf).not.toContain("Special:FilePath");
  });

  it("unsafe SVG data URIs are refused by the PDF renderer", () => {
    const evil = `data:image/svg+xml;charset=utf-8,${encodeURIComponent('<svg viewBox="0 0 10 10"><script>alert(1)</script><rect width="10" height="10" fill="#ff0000"/></svg>')}`;
    expect(svgFigureCommands(evil, 0, 100, 100, 100)).toBeNull();
  });
});
