import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { juniorTextbookCatalog } from "../shared/juniorTextbookCatalog";
import { filterTextbooks, normalizeBookLabel } from "../shared/textbookPicker";
import { generateStudentNotes } from "../shared/lessonEngine";

const home = readFileSync(new URL("../client/src/pages/Home.tsx", import.meta.url), "utf8");

const titlesFor = (grade: string, subject: string) =>
  filterTextbooks(juniorTextbookCatalog, { grade, learningAreas: [subject] }).map(book => book.title);

describe("expanded Junior reference-textbook catalogue", () => {
  it("Grade 7 Integrated Science lists the verified series range", () => {
    const titles = titlesFor("Grade 7", "Integrated Science").join(" | ");
    for (const series of ["Mentor", "Spotlight", "Longhorn", "Spark", "Smart Minds", "Streamline", "Companion"]) {
      expect(titles).toContain(series);
    }
    // Active / Top Scholar / Distinction / MTP / Bookmark already live in
    // the main catalogue in Home.tsx.
    for (const series of ["Oxford Active Integrated Science", "KLB Top Scholar Integrated Science", "Distinction Integrated Science", "MTP Integrated Science", "Bookmark Integrated Science"]) {
      expect(home).toContain(`${series} Learner’s Book Grade 7`);
    }
    expect(home).toContain("...juniorTextbookCatalog");
  });

  it("Grades 8 and 9 Integrated Science gain Top Scholar and other verified series", () => {
    const g8 = titlesFor("Grade 8", "Integrated Science").join(" | ");
    expect(g8).toContain("KLB Top Scholar");
    expect(g8).toContain("Longhorn");
    expect(g8).toContain("Smart Minds");
    expect(g8).toContain("Spark");
    const g9 = titlesFor("Grade 9", "Integrated Science").join(" | ");
    expect(g9).toContain("KLB Top Scholar");
  });

  it("only labels KICD-approved where the source supports it", () => {
    for (const book of juniorTextbookCatalog) {
      expect(book.source.length).toBeGreaterThan(10);
      expect(book.sourceUrl).toMatch(/^https:\/\//);
      if (book.approval === "kicd-approved") {
        expect(book.source).toMatch(/KICD approved|marked Approved/);
      } else {
        expect(book.approval).toBe("reference");
        expect(book.source).toContain("Reference textbook");
        expect(book.source).not.toMatch(/KICD approved/);
      }
    }
    // Unverified series/grade combinations are not invented.
    expect(titlesFor("Grade 8", "Integrated Science").join(" ")).not.toContain("Streamline");
    expect(titlesFor("Grade 9", "Integrated Science").join(" ")).not.toContain("Companion");
  });

  it("has no duplicate titles and grade/subject filtering is exact", () => {
    const keys = juniorTextbookCatalog.map(book => `${book.grade}|${normalizeBookLabel(book.title)}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(titlesFor("Grade 7", "Mathematics")).toEqual([]);
    expect(titlesFor("Grade 7", "Kiswahili").length).toBeGreaterThanOrEqual(2);
    expect(titlesFor("Grade 7", "Pre-Technical Studies").length).toBeGreaterThanOrEqual(3);
    expect(titlesFor("Grade 8", "English").length).toBeGreaterThanOrEqual(2);
    // Search narrows within the grade/subject.
    const found = filterTextbooks(juniorTextbookCatalog, {
      grade: "Grade 7", learningAreas: ["Integrated Science"], query: "streamline",
    });
    expect(found).toHaveLength(1);
    expect(found[0].publisher).toBe("Pezi");
  });

  it("picker shows publisher and source so approval status is visible", () => {
    expect(home).toContain("{book.publisher} · {book.source}");
  });
});

describe("Integrated Science notes organisation", () => {
  it("strand list starts with Scientific Investigations like the sample", () => {
    expect(home).toContain(
      '"Integrated Science": ["Scientific Investigations", "Mixtures, Elements and Compounds", "Living Things and their Environment", "Force and Energy"]',
    );
    expect(home).toContain('"Scientific Investigations": ["Laboratory safety", "Scientific investigations"]');
  });

  it("Grade 7 Integrated Science notes are detailed, highlighted, table-free with labelled diagrams", () => {
    const notes = generateStudentNotes({
      level: "Junior School", grade: "Grade 7", subject: "Integrated Science", term: "Term 1",
      weeks: 13, teacher: "Your name", school: "Kiwanja Ndege", docType: "Lesson Notes",
      additionalInstructions:
        "Selected strands: Scientific Investigations; Mixtures, Elements and Compounds; Living Things and their Environment. " +
        "Selected topics/sub-strands: Laboratory safety; Mixtures; The Cell. " +
        "Strand topic map: Scientific Investigations=Laboratory safety;;Mixtures, Elements and Compounds=Mixtures;;Living Things and their Environment=The Cell. " +
        "Academic year: 2026.",
    });
    expect(notes).toContain("STRAND 1-SCIENTIFIC INVESTIGATIONS");
    expect(notes).toContain("1.1-Laboratory Safety.");
    expect(notes).toContain("Key words to remember");
    expect(notes).toContain("==**hypothesis**==");
    expect(notes).toContain("Laboratory Safety");
    expect(notes).toContain("Separating Mixtures");
    expect(notes).toContain("Plant Cell");
    expect(notes.toLowerCase()).not.toContain("microscope");
    expect(notes).not.toContain("| Word / phrase |");
    expect(notes).not.toContain("## Glossary");
    expect((notes.match(/==/g) ?? []).length).toBeGreaterThanOrEqual(20);
  });
});
