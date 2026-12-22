import { describe, expect, it } from "vitest";
import {
  DIAGRAM_KEYS, diagramFigure, diagramFigureByKey, photoFigure, preferredDiagramKey, VERIFIED_PHOTOS,
} from "../shared/visualLearning";
import { generateStudentNotes } from "../shared/lessonEngine";

describe("CBE sub-strand diagram relevance and labelling", () => {
  it("Grade 7 Integrated Science sub-strands get syllabus-relevant labelled diagrams", () => {
    // Sub-strand names from the repo curriculum data (Home.tsx):
    // Mixtures/Elements/Compounds, The Cell, Reproduction, Ecological
    // relationships, Pressure, Transformation of Energy, Forces and motion.
    const cases: Array<[string, string]> = [
      ["Scientific investigations", "lab-safety"],
      ["Laboratory safety", "lab-safety"],
      ["Mixtures", "separation-mixtures"],
      ["Separation of mixtures", "separation-mixtures"],
      ["Elements", "elements-compounds"],
      ["Compounds", "elements-compounds"],
      ["States of matter", "states-of-matter"],
      ["The Cell", "cell"],
      ["Cell structure", "cell"],
      ["Animal cells", "animal-cell"],
      ["Reproduction", "reproduction-plants"],
      ["Ecological relationships", "ecological-relationships"],
      ["Pressure", "pressure"],
      ["Transformation of Energy", "energy-transformation"],
      ["Forces and motion", "forces-motion"],
      ["Simple machines", "simple-machines"],
      ["Digestive system", "digestive-system"],
      ["Respiratory system", "respiratory-system"],
      ["Electric circuit symbols", "circuit-symbols"],
      ["Weather instruments", "weather-instruments"],
    ];
    for (const [topic, key] of cases) {
      const figure = diagramFigure("Integrated Science", topic);
      expect(figure.key, topic).toBe(key);
      expect(figure.labels.length, topic).toBeGreaterThanOrEqual(3);
      expect(figure.caption, topic).toContain("Labels:");
    }
  });

  it("microscope only for microscopy, fully labelled, never as an unlabelled photo", () => {
    expect(preferredDiagramKey("Integrated Science", "Using a microscope")).toBe("microscope");
    const microscope = diagramFigure("Integrated Science", "Using a microscope");
    for (const label of ["Eyepiece lens", "Body tube", "Objective lens", "Stage with slide", "Mirror / light source", "Base"]) {
      expect(microscope.labels).toContain(label);
      expect(microscope.svg).toContain(label.split(" / ")[0]);
    }
    // No microscope photo in the curated set, and cell topics get the
    // labelled cell diagram with no microscope figure at all.
    expect(VERIFIED_PHOTOS.map(photo => photo.key)).not.toContain("microscope");
    expect(photoFigure("Integrated Science", "The Cell")?.key).toBe("plant-cell-photo");
    expect(photoFigure("Integrated Science", "Using a microscope")).toBeNull();
    const notes = generateStudentNotes({
      level: "Junior School", grade: "Grade 7", subject: "Integrated Science",
      term: "Term 1", weeks: 13, teacher: "", school: "", docType: "Lesson Notes",
      additionalInstructions:
        "Selected strands: Mixtures, Elements and Compounds; Living Things and their Environment; Force and Energy. " +
        "Selected topics/sub-strands: Mixtures; The Cell; Pressure. " +
        "Strand topic map: Mixtures, Elements and Compounds=Mixtures;;Living Things and their Environment=The Cell;;Force and Energy=Pressure. Academic year: 2026.",
    });
    expect(notes).toContain("Separating Mixtures");
    expect(notes).toContain("A Plant Cell and Its Parts");
    expect(notes).toContain("Pressure: Force over Area");
    expect(notes).not.toMatch(/\*Figure \d+(?: \(photo\))?: [^—]*[Mm]icroscope/);
    expect(notes).not.toContain("Special:FilePath/Microscope");
  });

  it("every diagram has at least three labels, shown in the drawing and caption", () => {
    expect(DIAGRAM_KEYS.length).toBeGreaterThanOrEqual(40);
    for (const key of DIAGRAM_KEYS) {
      const figure = diagramFigureByKey(key, "Sample topic", ["Alpha", "Beta", "Gamma", "Delta"]);
      expect(figure.labels.length, key).toBeGreaterThanOrEqual(3);
      expect(figure.caption, key).toContain("Labels:");
      for (const label of figure.labels) expect(figure.caption, `${key}: ${label}`).toContain(label);
      // The main word of each label is drawn in the SVG itself.
      const drawn = (figure.svg ?? "").toLowerCase();
      const shown = figure.labels.filter(label => drawn.includes(label.split(/[:/]/)[0].trim().toLowerCase().split(" ")[0]));
      expect(shown.length, `${key} labels drawn`).toBeGreaterThanOrEqual(3);
    }
  });

  it("modern CBE diagrams are gated by sub-strand across subjects", () => {
    const cases: Array<[string, string, string]> = [
      ["Agriculture", "Soil profile", "soil-profile"],
      ["Agriculture", "Crop spacing", "crop-spacing"],
      ["Agriculture", "Livestock housing", "livestock-housing"],
      ["Social Studies", "Map symbols and scale", "map-symbols"],
      ["Social Studies", "Weather instruments", "weather-instruments"],
      ["Pre-Technical Studies", "Simple machines", "simple-machines"],
      ["Physics", "Pressure", "pressure"],
      ["Biology", "Digestive system", "digestive-system"],
      // Unmatched sub-strand: labelled concept map of the exact topic,
      // never a generic subject picture.
      ["Integrated Science", "Classification of materials around us", "concept-map"],
      ["Christian Religious Education", "Values in daily life", "concept-map"],
      ["Business Studies", "Accounting records", "concept-map"],
    ];
    for (const [subject, topic, key] of cases) {
      expect(diagramFigure(subject, topic, ["One", "Two", "Three"]).key, `${subject} / ${topic}`).toBe(key);
    }
    // Photos only where they show the exact topic.
    expect(photoFigure("Social Studies", "Map work")?.key).toBe("world-map");
    expect(photoFigure("Integrated Science", "Soil erosion")?.key).toBe("soil-erosion");
  });
});
