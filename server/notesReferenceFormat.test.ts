import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { generateStudentNotes, notesLevelLabel } from "../shared/lessonEngine";
import { createPdfBuffer, parseNotesCover, purchasedDocumentPdfOptions } from "./_core/pdf";

const make = (grade: string, subject: string, strands: string, topics: string, map: string) =>
  generateStudentNotes({
    level: grade === "Grade 9" || grade === "Grade 7" ? "Junior School" : "Primary School",
    grade, subject, term: "Term 1", weeks: 13, teacher: "", school: "",
    docType: "Lesson Notes", lessonsPerWeek: 5, lessonDuration: 40,
    additionalInstructions: `Selected strands: ${strands}. Selected topics/sub-strands: ${topics}. Strand topic map: ${map}. Academic year: 2026.`,
  });

const agriculture = () => make(
  "Grade 9", "Agriculture & Nutrition",
  "Conservation of Resources; Food Production Processes",
  "Soil and water conservation; Maize crop production",
  "Conservation of Resources=Soil and water conservation;;Food Production Processes=Maize crop production",
);

describe("reference-format student notes (BRITECH branding)", () => {
  it("cover: CBC, level/grade, subject, rationalised notes, badge, yellow strands, split box", () => {
    const notes = agriculture();
    for (const text of [
      "# COMPLETE NOTES — BY BRITECH",
      "## COMPETENCE BASED CURRICULUM",
      "### JUNIOR SECONDARY GRADE 9",
      "### AGRICULTURE & NUTRITION",
      "### COMPLETE RATIONALISED NOTES",
      "![BRITECH badge](/brand/britech-logo.png)",
      "**BRITECH EDU RESOURCES**",
      "**BY BRITECH**",
      "Conservation of Resources.\nFood Production Processes.",
      "schemes.briantech.eu.cc",
      "✓ Notes", "✓ Schemes of work", "✓ Lesson plans",
      "✓ CATs & Exams", "✓ Marking schemes", "✓ KNEC-format practice",
      "## STRANDS COVERED",
    ]) expect(notes).toContain(text);
    expect(notesLevelLabel("Primary School", "Grade 4")).toBe("PRIMARY");
    expect(notesLevelLabel("Senior School", "Grade 11")).toBe("SENIOR SECONDARY");
    expect(notesLevelLabel("Primary School", "PP2")).toBe("PRE-PRIMARY");
  });

  it("inner organisation: strand/sub-strand bars, definition, reasons, methods, lettered a-d, materials/procedure/advantages", () => {
    const notes = agriculture();
    for (const text of [
      "## STRAND 1-CONSERVATION OF RESOURCES.",
      "### 1.1-Soil and Water Conservation.",
      "**Soil and Water Conservation** — ==Soil conservation is",
      "#### Reasons/Importance for Soil and Water Conservation.",
      "#### Methods of Soil and Water Conservation.",
      "• Strip cropping.",
      "#### a. Strip cropping.",
      "#### b. Grassed waterways.",
      "#### c. Stone lines and soil bunds.",
      "#### d. Mulching, cover crops and tree planting.",
      "- The covered bands slow run-off, so the water drops the soil it was carrying.",
      "#### Look at the picture.",
      "#### Materials required.",
      "#### Procedure followed when carrying out Soil and Water Conservation.",
      "#### Advantages of Soil and Water Conservation.",
      "#### Disadvantages / challenges, Common mistakes to avoid and safety.",
      "#### Detailed notes — read and copy.",
      "#### Key words to remember.",
      "#### Worked example.",
      "**Check yourself**",
      "**Assignment — Strand 1**",
      "## Revision questions",
      "#### Exam tips.",
    ]) expect(notes).toContain(text);
    // Deeper than the old generic bullets.
    expect(notes.length).toBeGreaterThan(20000);
  });

  it("subject-adapted sections for Maths, Science, Languages, CRE and Creative Arts", () => {
    const maths = make("Grade 7", "Mathematics", "Numbers", "Fractions", "Numbers=Fractions");
    expect(maths).toContain("#### Methods / steps used in Fractions.");
    expect(maths).toContain("#### a. Meaning of a fraction.");
    expect(maths).toContain("#### Procedure followed when solving questions on Fractions.");
    const science = make("Grade 7", "Integrated Science", "Living Things", "Cell structure", "Living Things=Cell structure");
    expect(science).toContain("#### Parts / types / observations in Cell Structure.");
    expect(science).toContain("#### a. Cell membrane and cytoplasm.");
    expect(science).toContain("#### Procedure followed when investigating Cell Structure.");
    const english = make("Grade 7", "English", "Reading", "Reading comprehension", "Reading=Reading comprehension");
    expect(english).toContain("#### Rules and examples in Reading Comprehension.");
    const cre = make("Grade 7", "Christian Religious Education", "Creation", "God's creation", "Creation=God's creation");
    expect(cre).toContain("#### Teachings and lessons in");
    const arts = make("Grade 7", "Creative Arts and Sports", "Foundations", "Colour and painting", "Foundations=Colour and painting");
    expect(arts).toContain("#### Elements and steps in Colour and Painting.");
    for (const doc of [maths, science, english, cre, arts]) {
      expect(doc).toContain("COMPLETE RATIONALISED NOTES");
      expect(doc).toMatch(/#### a\. /);
      expect(doc).not.toMatch(/vyntex/i);
    }
  });

  it("no publisher branding, contacts or external publisher links anywhere", () => {
    const notes = agriculture();
    expect(notes).not.toMatch(/vyntex|kusomaplex|whatsapp|07\d{8}|cbccentre|strikingly/i);
    const pdf = createPdfBuffer(purchasedDocumentPdfOptions({
      title: "Lesson Notes - Grade 9 - Agriculture & Nutrition", documentType: "Lesson Notes",
      grade: "Grade 9", subject: "Agriculture & Nutrition", content: notes,
    })).toString("latin1");
    expect(pdf).not.toMatch(/vyntex|whatsapp|cbccentre/i);
  });

  it("PDF: notes variant, cover parsed, wave/bars/footer page numbers", () => {
    const notes = agriculture();
    const parsed = parseNotesCover(notes);
    expect(parsed?.cover.levelGrade).toBe("JUNIOR SECONDARY GRADE 9");
    expect(parsed?.cover.subject).toBe("AGRICULTURE & NUTRITION");
    expect(parsed?.cover.strands).toEqual(["Conservation of Resources", "Food Production Processes"]);
    expect(parsed?.cover.footerLabel).toBe("G9 Agriculture & Nutrition Notes By BRITECH");
    expect(parsed?.cover.figures.length).toBeGreaterThanOrEqual(2);
    expect(parsed?.inner.startsWith("**Name:**")).toBe(true);
    const options = purchasedDocumentPdfOptions({
      title: "Lesson Notes", documentType: "Lesson Notes", grade: "Grade 9",
      subject: "Agriculture & Nutrition", content: notes,
    });
    expect(options.variant).toBe("notes");
    expect(options.orientation).toBe("portrait");
    const pdf = createPdfBuffer(options).toString("latin1");
    for (const text of [
      "JUNIOR SECONDARY GRADE 9",
      "COMPLETE RATIONALISED NOTES", "BRITECH EDU RESOURCES", "BY BRITECH",
      "Conservation of Resources.", "schemes.briantech.eu.cc",
      "STRAND 1-CONSERVATION OF RESOURCES.", "1.1-Soil and Water Conservation.",
      "Reasons/Importance for Soil and Water Conservation.",
      "a. Strip cropping.", "G9 Agriculture & Nutrition Notes By BRITECH",
      "Page | 1", "Page | 2",
    ]) expect(pdf).toContain(text);
    // Cream cover + peach sub-strand bar + grey lettered bar colours.
    expect(pdf).toContain("1.00 0.97 0.91 rg");
    expect(pdf).toContain("1.00 0.93 0.85 rg");
    expect(pdf).toContain("0.90 0.91 0.92 rg");
    expect(pdf).not.toContain("data:image");
    // Arched CBC title is drawn letter by letter.
    expect(pdf.match(/\([A-Z]\) Tj/g)?.length).toBeGreaterThanOrEqual(25);
  });

  it("preview renders cover/inner styling; other documents unchanged", () => {
    const home = readFileSync(new URL("../client/src/pages/Home.tsx", import.meta.url), "utf8");
    const css = readFileSync(new URL("../client/src/index.css", import.meta.url), "utf8");
    for (const text of [
      "function StudentNotesPreview", "britech-notes-cover", "britech-notes-cbc",
      "/brand/britech-logo.png", "BRITECH badge", "britech-notes-cover-strands",
      "britech-notes-cover-left", "britech-notes-cover-right", "NotesInner",
      "britech-notes-strand", "britech-notes-substrand", "britech-notes-lettered",
      "britech-notes-footer", "Page | {page}",
    ]) expect(home).toContain(text);
    for (const text of [
      ".britech-notes-cover{background:#fff8e7",
      ".britech-notes-cbc .cbc-1{color:#c81e1e}",
      ".britech-notes-cover-strands mark{background:#fde047",
      ".britech-notes-cover-left{background:#ffe4c7",
      ".britech-notes-cover-right{background:#dcfce7",
      ".britech-notes-inner::before",
      ".britech-notes-inner::after",
      "background:url('/brand/britech-logo.png')",
      ".britech-notes-substrand{",
      "background:#ffedd5",
      ".britech-notes-lettered{",
      "background:#e5e7eb",
    ]) expect(css).toContain(text);
    expect(home).not.toMatch(/vyntex/i);
    expect(css).not.toMatch(/vyntex/i);
  });
});
