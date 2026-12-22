import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { generateLessonDocument, generateStudentNotes, studentNotesGroups, parseLessonContext } from "../shared/lessonEngine";
import { generateOfflineDocumentResource } from "../client/src/lib/offlineLessonGenerator";
import { generateBuiltInDocument, generateTeachingDocument } from "./_core/aiProviders";
import { generateQualityTeachingDocument } from "./_core/documentQuality";
import { createPdfBuffer } from "./_core/pdf";
import { AI_PROVIDER_CATALOG } from "../shared/aiPolish";

// Hermetic in build environments with real provider keys (e.g. Vercel):
// clear every provider key so generation uses BRITECH engines only.
const providerKeys = [...AI_PROVIDER_CATALOG.map(p => p.keyEnv), "MUSE_BASE_URL", "MUSE_MODEL", ...Object.keys(process.env).filter(k => /_API_KEY$/.test(k))];
const savedEnv = new Map<string, string | undefined>();
function clearProviderKeys() { for (const k of providerKeys) { if (!savedEnv.has(k)) savedEnv.set(k, process.env[k]); delete process.env[k]; } }
afterEach(() => { for (const [k, v] of savedEnv) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } savedEnv.clear(); vi.restoreAllMocks(); });

const details =
  "Selected strands: Conservation of Resources; Food Production Processes. " +
  "Selected topics/sub-strands: Soil and water conservation; Organic gardening; Maize crop production; Organic gardening. " +
  "Strand topic map: Conservation of Resources=Soil and water conservation;;Food Production Processes=Organic gardening;Maize crop production. " +
  "Academic year: 2026. Core competencies: Communication and collaboration. PCIs and values: Responsibility; Unity. " +
  "Preferred methodologies: Inquiry. Assessment approaches: Observation. Selected textbook(s): Agriculture Learner's Book Grade 9 (KLB). Textbook page(s)/reference range: pp. 20–24.";
const base = {
  level: "Junior School", grade: "Grade 9", subject: "Agriculture & Nutrition", term: "Term 2",
  weeks: 13, teacher: "Teacher", school: "School", additionalInstructions: details,
  lessonsPerWeek: 5, lessonDuration: 40,
};

const TEACHER_ONLY = [
  /specific learning outcomes/i, /learning outcomes/i, /core competencies/i,
  /pertinent & contemporary issues/i, /\bPCIs\b/, /organisation of learning/i,
  /teacher activity/i, /teacher activities/i, /assessment approaches/i,
  /scheme-linked lesson coverage/i, /answer guide for the teacher/i,
  /lesson \d+ of \d+/i, /\bROLL:/, /\bTIME:/, /teacher reflection/i,
  /success criteria/i, /key inquiry question/i, /differentiation and inclusion/i,
];

describe("student notes (Lesson Notes)", () => {
  it("is copyable learner notes: cover, checklist, numbered strands, bullets, Q&A, assignment", () => {
    const notes = generateLessonDocument({ ...base, docType: "Lesson Notes" });
    expect(notes).toContain("# COMPLETE NOTES — BY BRITECH");
    expect(notes).toContain("GRADE 9 AGRICULTURE & NUTRITION · TERM 2 2026");
    expect(notes).toContain("Copy the highlighted key points first");
    expect(notes).toContain("## STRANDS COVERED");
    expect(notes).toContain("- ☐ **Strand 1: Conservation of Resources**");
    expect(notes).toContain("- ☐ **Strand 2: Food Production Processes**");
    expect(notes).toMatch(/## STRAND 1-CONSERVATION OF RESOURCES\./);
    expect(notes).toMatch(/### 1\.1-Soil and Water Conservation\./);
    expect(notes).toMatch(/## STRAND 2-FOOD PRODUCTION PROCESSES\./);
    expect(notes).toMatch(/### 2\.1-Organic Gardening\./);
    expect(notes).toMatch(/### 2\.2-Maize Crop Production\./);
    expect(notes).toContain("**Soil and Water Conservation** — ==Soil conservation is");
    expect(notes).toContain("#### Reasons/Importance for Soil and Water Conservation.");
    expect(notes).toContain("#### Methods of Soil and Water Conservation.");
    expect(notes).toContain("#### a. Strip cropping.");
    expect(notes).toContain("#### Detailed notes — read and copy.");
    expect(notes.match(/^- /gm)?.length).toBeGreaterThan(30);
    expect(notes).toContain("#### Key words to remember.");
    expect(notes).not.toContain("| Word / phrase | Meaning |");
    expect(notes).toContain("#### Worked example.");
    expect(notes).toContain("**Check yourself**");
    expect(notes).toContain("*Answers — check after you have tried:*");
    expect(notes).toContain("**Assignment — Strand 1**");
    expect(notes).toContain("**Assignment — Strand 2**");
    expect(notes).toContain("## Revision questions");
    expect(notes).toContain("**Revision answers**");
    expect(notes).not.toContain("## Glossary");
    expect(notes.trim().endsWith("_BY BRITECH · BRITECH EDU RESOURCES_")).toBe(true);
    expect(notes).not.toMatch(/vyntex/i);
  });

  it("has no teacher-only language or sections", () => {
    const notes = generateStudentNotes({ ...base, docType: "Lesson Notes" });
    for (const phrase of TEACHER_ONLY) expect(notes, String(phrase)).not.toMatch(phrase);
    expect(notes).not.toMatch(/\bteacher\b/i);
  });

  it("one section per sub-strand, deduplicated — not 65 repeated lessons", () => {
    const notes = generateLessonDocument({ ...base, docType: "Lesson Notes" });
    // 13 weeks × 5 lessons/week would previously repeat 65 blocks.
    expect(notes.match(/### \d+\.\d+-/g)).toHaveLength(3);
    expect(notes.match(/Organic Gardening/g)?.length).toBeLessThan(10);
    expect(notes).not.toContain("Week 13");
    const groups = studentNotesGroups(parseLessonContext(details, base.subject), base.subject);
    expect(groups.map(g => [g.strand, g.topics])).toEqual([
      ["Conservation of Resources", ["Soil and water conservation"]],
      ["Food Production Processes", ["Organic gardening", "Maize crop production"]],
    ]);
  });

  it("keeps coloured figures with caption and Remember hook", () => {
    const notes = generateLessonDocument({ ...base, docType: "Lesson Notes" });
    expect(notes).toContain("data:image/svg+xml");
    expect(notes).toContain("Look at the picture");
    expect(notes).toContain("Remember:");
    expect(notes).toContain("Photo: Wikimedia Commons"); // maize photo
  });

  it("age-appropriate: young learners get shorter, simpler notes; Senior deeper", () => {
    const young = generateLessonDocument({
      ...base, level: "Primary School", grade: "Grade 2", subject: "Environmental Activities",
      docType: "Lesson Notes",
      additionalInstructions: "Selected strands: Our Environment. Selected topics/sub-strands: Plants around us. Academic year: 2026.",
    });
    expect(young).toContain("Draw or write one thing you remember");
    expect(young).toContain("Draw and label one picture");
    const senior = generateLessonDocument({
      ...base, level: "Senior School", grade: "Grade 11", pathway: "STEM", subject: "Biology",
      docType: "Lesson Notes",
      additionalInstructions: "Selected strands: Cell Biology. Selected topics/sub-strands: Cell structure. Academic year: 2026.",
    });
    expect(senior).toContain("Evaluate how cell structure is used");
    expect(senior).toContain("examination-style question");
    for (const doc of [young, senior]) for (const phrase of TEACHER_ONLY) expect(doc).not.toMatch(phrase);
  });

  it("lesson plans keep the full teacher format", () => {
    const plans = generateLessonDocument({ ...base, docType: "Lesson Plans" });
    for (const label of [
      "LESSON PLANS — BY BRITECH", "NO: 1", "DATE:", "TIME:", "ROLL:", "TEACHER:",
      "LESSON LEARNING OUTCOMES", "CORE COMPETENCIES", "ORGANISATION OF LEARNING",
      "Scheme-linked lesson coverage",
    ]) expect(plans).toContain(label);
    expect(plans.match(/## Lesson \d+ of 65/g)).toHaveLength(65);
  });

  it("offline, server built-in, teaching and quality paths all use student notes", async () => {
    const offline = generateOfflineDocumentResource({ ...base, docType: "Lesson Notes" });
    expect(offline).toContain("COMPLETE NOTES — BY BRITECH");
    expect(offline).toContain("Check yourself");
    const builtIn = generateBuiltInDocument({ ...base, docType: "Lesson Notes" });
    expect(builtIn).toContain("STRANDS COVERED");
    clearProviderKeys();
    const fetchSpy = vi.fn(async () => { throw new Error("network call in hermetic test"); });
    vi.stubGlobal("fetch", fetchSpy);
    const taught = await generateTeachingDocument({ ...base, docType: "Lesson Notes", generationMode: "engines-only" });
    expect(taught.provider).toBe("BRITECH Student Notes Engine");
    expect(taught.content).toContain("**Assignment — Strand 1**");
    for (const phrase of TEACHER_ONLY) expect(taught.content).not.toMatch(phrase);
    const quality = await generateQualityTeachingDocument({ ...base, docType: "Lesson Notes", generationMode: "engines-only" });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(quality.content).toContain("COMPLETE NOTES — BY BRITECH");
    expect(quality.quality.checks.find(c => c.label === "No teacher-only sections")?.passed).toBe(true);
    expect(quality.quality.checks.find(c => c.label === "Student notes cover and strands")?.passed).toBe(true);
  });

  it("PDF renders student notes with figures and BY BRITECH footer", () => {
    const notes = generateLessonDocument({ ...base, docType: "Lesson Notes" });
    const pdf = createPdfBuffer({ title: "Lesson Notes", content: notes, variant: "standard" }).toString("latin1");
    expect(pdf).toContain("COMPLETE RATIONALISED NOTES");
    expect(pdf).toContain("Page | 1");
    expect(pdf).toContain("G9 Agriculture & Nutrition Notes By BRITECH");
    expect(pdf).toContain("STRANDS COVERED");
    expect(pdf).toContain("Remember:");
    expect(pdf).toContain("BY BRITECH");
    expect(pdf).not.toContain("data:image");
  });

  it("UI describes Lesson Notes as student notes", () => {
    const home = readFileSync(new URL("../client/src/pages/Home.tsx", import.meta.url), "utf8");
    expect(home).toContain("Complete student notes to read and copy into exercise books");
    expect(home).not.toContain("Clear teacher notes");
  });
});
