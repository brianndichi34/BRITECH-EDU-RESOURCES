import { describe, expect, it } from "vitest";
import { generateStudentNotes } from "../shared/lessonEngine";
import { VERIFIED_PHOTOS, photoFigures } from "../shared/visualLearning";
import { createPdfBufferWithPhotos, jpegDimensions, purchasedDocumentPdfOptions } from "./_core/pdf";

function notes(subject: string, grade: string, strands: string, topics: string, map: string) {
  return generateStudentNotes({
    docType: "Lesson Notes", level: "Junior School", grade, subject, term: "Term 1",
    weeks: 13, teacher: "T", school: "S", lessonsPerWeek: 5, lessonDuration: 40,
    additionalInstructions: `Selected strands: ${strands}. Selected topics/sub-strands: ${topics}. Strand topic map: ${map}. Academic year: 2026.`,
  } as never);
}
const words = (text: string) => text.replace(/!\[.*?\]\(data:[^)]+\)/g, "").replace(/https?:\/\/\S+/g, "").split(/\s+/).filter(Boolean).length;

describe("detailed notes + real camera photography", () => {
  it("Grade 7 Integrated Science is revision-book detailed with model Q&A", () => {
    const text = notes("Integrated Science", "Grade 7",
      "Scientific Investigations; Mixtures, Elements and Compounds; Living Things and Their Environment",
      "Laboratory safety; Separation of mixtures; Cell structure",
      "Scientific Investigations=Laboratory safety;;Mixtures, Elements and Compounds=Separation of mixtures;;Living Things and Their Environment=Cell structure");
    expect(words(text)).toBeGreaterThan(9000); // ~3,000+ words per sub-strand
    expect(text).toContain("Introduction — understanding");
    expect(text).toContain("Classification / types / parts of");
    expect(text).toContain("Step-by-step process in");
    expect(text).toContain("Comparison — similarities, differences");
    expect(text).toContain("From the diagram and photograph");
    expect(text).toContain("Model examination questions and answers");
    expect(text).toContain("Revision drill");
    expect(text).not.toContain("## Glossary");
    expect(text).not.toMatch(/\| Word \/ phrase \|/);
    expect((text.match(/commons\.wikimedia\.org/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(text).toContain("Photo: Wikimedia Commons");
  });

  it("Grade 9 Agriculture and Grade 7 Maths are detailed with photos", () => {
    const agric = notes("Agriculture & Nutrition", "Grade 9",
      "Conservation of Resources; Food Production Processes",
      "Soil and water conservation; Crop production; Livestock production",
      "Conservation of Resources=Soil and water conservation;;Food Production Processes=Crop production;Livestock production");
    expect(words(agric)).toBeGreaterThan(9000);
    expect((agric.match(/commons\.wikimedia\.org/g) ?? []).length).toBeGreaterThanOrEqual(4);
    const maths = notes("Mathematics", "Grade 7", "Numbers; Algebra",
      "Fractions; Decimals and percentages; Algebraic expressions",
      "Numbers=Fractions;Decimals and percentages;;Algebra=Algebraic expressions");
    expect(words(maths)).toBeGreaterThan(8500);
    expect((maths.match(/commons\.wikimedia\.org/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it("photo catalogue has 40+ verified openly-licensed photos, deduped per topic", () => {
    expect(VERIFIED_PHOTOS.length).toBeGreaterThanOrEqual(40);
    for (const photo of VERIFIED_PHOTOS) {
      expect(photo.url).toContain("commons.wikimedia.org/wiki/Special:FilePath/");
      expect(photo.licence).toMatch(/CC|Public domain|No restrictions|FAL|GFDL/);
    }
    const figs = photoFigures("Agriculture & Nutrition", "Soil and water conservation", 2);
    expect(figs.length).toBe(2);
    expect(new Set(figs.map(f => f.key)).size).toBe(2);
    expect(figs[0].caption).toContain("Observe:");
    expect(figs[0].caption).toContain("Photo: Wikimedia Commons");
  });

  it("PDF embeds real JPEG photo bytes (DCTDecode XObject)", async () => {
    // Minimal valid JPEG header with SOF0 2x2 for dimension parsing.
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x02, 0x00, 0x02, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01, 0xff, 0xd9]);
    expect(jpegDimensions(jpeg)).toEqual({ width: 2, height: 2 });
    const url = "https://commons.wikimedia.org/wiki/Special:FilePath/Soil%20erosion.jpg?width=900";
    const fakeFetch = async () => new Response(jpeg, { status: 200, headers: { "content-type": "image/jpeg" } });
    const content = notes("Agriculture & Nutrition", "Grade 9", "Conservation of Resources",
      "Soil and water conservation", "Conservation of Resources=Soil and water conservation");
    const pdf = await createPdfBufferWithPhotos(
      purchasedDocumentPdfOptions({ documentType: "Lesson Notes", title: "Notes", grade: "Grade 9", subject: "Agriculture & Nutrition", content }),
      fakeFetch as typeof fetch,
    );
    const raw = pdf.toString("latin1");
    expect(raw).toContain("/Subtype /Image");
    expect(raw).toContain("/Filter /DCTDecode");
    expect(raw).toContain("/XObject");
    expect(raw).toMatch(/\/Im1 Do/);
    expect(url).toContain("Soil");
  });
});
