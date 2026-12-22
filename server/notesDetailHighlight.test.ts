import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { generateStudentNotes, type LessonEngineInput } from "../shared/lessonEngine";
import { notesPackFor } from "../shared/notesDetail";
import { parseSchemeCellSegments, sanitizeGeneratedContent } from "../shared/schemeContent";
import { createPdfBuffer, parsePdfInlineSegments } from "./_core/pdf";

const base: LessonEngineInput = {
  level: "Junior School",
  grade: "Grade 9",
  subject: "Agriculture & Nutrition",
  term: "Term 1",
  weeks: 13,
  teacher: "Your name",
  school: "Kiwanja Ndege",
  docType: "Lesson Notes",
  additionalInstructions:
    "Selected strands: Conservation of Resources; Food Production Processes. " +
    "Selected topics/sub-strands: Soil and Water Conservation; Maize Crop Production. " +
    "Strand topic map: Conservation of Resources=Soil and Water Conservation;;Food Production Processes=Maize Crop Production. " +
    "Academic year: 2026.",
};

const make = (grade: string, subject: string, strand: string, topic: string) =>
  generateStudentNotes({
    ...base,
    grade,
    subject,
    additionalInstructions:
      `Selected strands: ${strand}. Selected topics/sub-strands: ${topic}. ` +
      `Strand topic map: ${strand}=${topic}. Academic year: 2026.`,
  });

describe("detailed highlighted student notes (no vocabulary/glossary tables)", () => {
  it("key words live inside the notes with meanings; no tables, no glossary", () => {
    const notes = generateStudentNotes(base);
    expect(notes).toContain("#### Key words to remember.");
    expect(notes).toMatch(/- ==\*\*soil erosion\*\*== — the wearing away/);
    expect(notes).toMatch(/- ==\*\*topsoil\*\*== — the dark, fertile upper layer/);
    expect(notes).not.toContain("#### Key vocabulary.");
    expect(notes).not.toContain("| Word / phrase | Meaning |");
    expect(notes).not.toMatch(/^## Glossary/m);
    // No markdown tables anywhere in student notes.
    expect(notes.split("\n").some(line => /^\|.*\|$/.test(line.trim()))).toBe(false);
  });

  it("key points are highlighted sparingly: definition, safety, exam tips, summary", () => {
    const notes = generateStudentNotes(base);
    const highlights = notes.match(/==[^=]+==/g) ?? [];
    expect(highlights.length).toBeGreaterThanOrEqual(12);
    expect(notes).toMatch(/\*\*Soil and Water Conservation\*\* — ==Soil conservation is/);
    expect(notes).toContain("#### Exam tips.");
    expect(notes).toMatch(/- ==In an exam, name the method/);
    expect(notes).toMatch(/> \*\*Remember:\*\* ==Soil and Water Conservation —/);
    // Sanitiser preserves highlight markers.
    expect(sanitizeGeneratedContent(notes)).toContain("==**soil erosion**==");
  });

  it("substantially detailed: causes, effects, lettered depth, exam tips per sub-strand", () => {
    const notes = generateStudentNotes(base);
    for (const text of [
      "#### Causes / factors and important ideas in Soil and Water Conservation.",
      "#### Effects / results and applications of Soil and Water Conservation.",
      "#### Detailed notes — read and copy.",
      "#### Exam tips.",
      "State two causes or factors behind soil and water conservation and two effects or results.",
    ]) expect(notes).toContain(text);
    // Two sub-strands of detailed notes.
    expect(notes.length).toBeGreaterThan(26000);
    const single = make("Grade 9", "Agriculture & Nutrition", "Conservation of Resources", "Soil and Water Conservation");
    expect(single.length).toBeGreaterThan(14000);
  });

  it("subject content packs give specific depth across learning areas", () => {
    expect(notesPackFor("Agriculture & Nutrition", "Soil and Water Conservation")?.terms[0][0]).toBe("soil erosion");
    expect(notesPackFor("Mathematics", "Fractions")?.worked?.join(" ")).toContain("7/8");
    expect(notesPackFor("Integrated Science", "Cell structure")?.definition).toContain("smallest unit");
    expect(notesPackFor("English", "Grammar")?.terms.map(([w]) => w)).toContain("noun");
    expect(notesPackFor("Social Studies", "Map work")?.worked?.join(" ")).toContain("2 km");
    expect(notesPackFor("Business Studies", "Entrepreneurship")?.worked?.join(" ")).toContain("KSh 400");
    expect(notesPackFor("Computer Studies", "Online safety")?.definition).toContain("ICT");
    // Subject gating: fractions pack does not leak into Agriculture.
    expect(notesPackFor("Agriculture & Nutrition", "Fractions")?.definition ?? "").not.toContain("part of a whole");
    const maths = make("Grade 7", "Mathematics", "Numbers", "Fractions");
    expect(maths).toMatch(/==A fraction is part of a whole/);
    expect(maths).toContain("3/4 + 1/8");
    expect(maths).not.toContain("| Word / phrase |");
    const science = make("Grade 7", "Integrated Science", "Living Things", "Cell structure");
    expect(science).toMatch(/==\*\*nucleus\*\*== — the control centre/);
  });

  it("highlight segments parse for preview, HTML export wiring and PDF", () => {
    const segments = parseSchemeCellSegments("Remember ==**soil erosion** — topsoil loss== today");
    expect(segments.some(s => s.highlight && s.bold && s.text === "soil erosion")).toBe(true);
    expect(segments.some(s => s.highlight && s.text.includes("topsoil loss"))).toBe(true);
    expect(parsePdfInlineSegments("==1/2 = 0.5 = 50%==")[0]).toMatchObject({ text: "1/2 = 0.5 = 50%", highlight: true });
    const pdfSegments = parsePdfInlineSegments("==**soil erosion** — topsoil loss==");
    expect(pdfSegments[0]).toMatchObject({ text: "soil erosion", bold: true, highlight: true });
    const home = readFileSync("client/src/pages/Home.tsx", "utf8");
    expect(home).toContain('className="britech-key-highlight"');
    expect(home).toContain('"<mark>$1</mark>"');
    const css = readFileSync("client/src/index.css", "utf8");
    expect(css).toContain(".britech-key-highlight");
    expect(css).toContain("background:#fde047");
  });

  it("PDF draws yellow highlight behind key points and keeps reference format", () => {
    const notes = generateStudentNotes(base);
    const pdf = createPdfBuffer({ title: "Lesson Notes", content: notes, variant: "notes" });
    const raw = pdf.toString("latin1");
    expect(raw.startsWith("%PDF-1.4")).toBe(true);
    // Yellow highlight fill colour used for key points.
    expect(raw).toContain("0.99 0.88 0.28 rg");
    expect(raw).toContain("Soil and Water Conservation");
    expect(raw).not.toMatch(/vyntex/i);
    expect(raw).not.toContain("==");
  });

  it("no publisher branding or contacts anywhere in detailed notes", () => {
    for (const notes of [
      generateStudentNotes(base),
      make("Grade 7", "Mathematics", "Numbers", "Fractions"),
      make("Grade 8", "Integrated Science", "Energy", "Electric circuits"),
      make("Grade 7", "CRE", "Creation", "Creation and stewardship"),
    ]) {
      expect(notes).not.toMatch(/vyntex|kusomaplex|whatsapp|07\d{8}/i);
      expect(notes).toContain("BY BRITECH");
    }
  });
});
