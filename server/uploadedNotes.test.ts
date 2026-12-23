import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  UPLOAD_FEATURES_50,
  applyNotesMode,
  contentQuality,
  detectNotesMetadata,
  gradesMatch,
  modifyUploadedNotes,
  normalizeGrade,
  normalizePreviewSettings,
  normalizeSubject,
  rebrandUploadedNotes,
  stripPublisherBranding,
  subjectsMatch,
  truncatePreview,
} from "../shared/uploadedNotes";
import { extractUploadedNotesText } from "./_core/uploadedNotesExtract";

/* Build a stored (uncompressed) ZIP in memory for extraction tests. */
function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZip(
  files: Array<{ name: string; data: Buffer | string }>
): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;
  for (const file of files) {
    const name = Buffer.from(file.name, "utf8");
    const data = Buffer.isBuffer(file.data)
      ? file.data
      : Buffer.from(file.data, "utf8");
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 8); // stored
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    localParts.push(local, name, data);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 10); // stored
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, name);
    offset += 30 + name.length + data.length;
  }
  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

function buildDocx(paragraphs: string[]): Buffer {
  const body = paragraphs
    .map(text =>
      text.startsWith("# ")
        ? `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>${text.slice(2)}</w:t></w:r></w:p>`
        : `<w:p><w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`
    )
    .join("");
  const xml = `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`;
  return buildZip([
    { name: "[Content_Types].xml", data: "<Types/>" },
    { name: "word/document.xml", data: xml },
  ]);
}

function buildPdf(contentStream: string, compress = false): Buffer {
  const stream = compress
    ? deflateSync(Buffer.from(contentStream, "latin1"))
    : Buffer.from(contentStream, "latin1");
  const header = Buffer.from(
    `%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n2 0 obj\n<< /Length ${stream.length}${compress ? " /Filter /FlateDecode" : ""} >>\nstream\n`,
    "latin1"
  );
  const footer = Buffer.from(
    "\nendstream\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n",
    "latin1"
  );
  return Buffer.concat([header, stream, footer]);
}

const SAMPLE = [
  "STRAND 1: CROP PRODUCTION",
  "",
  "Photosynthesis is the process by which green plants make food using sunlight, water and carbon dioxide.",
  "",
  "SUB-STRAND 1.1: Maize planting",
  "",
  "Maize is planted at the start of the rains. Farmers space maize rows 75 cm apart.",
  "Mulching is covering the soil surface with dry grass to conserve moisture.",
  "",
  "STRAND 2: SOIL CONSERVATION",
  "",
  "Soil erosion is the washing away of topsoil by running water or wind.",
  "Terraces slow down running water on sloping land.",
].join("\n");

describe("uploaded notes metadata detection", () => {
  it("detects grade, subject, term and level from a filename", () => {
    const meta = detectNotesMetadata(
      "Grade 7 Agriculture Notes Term 1.pdf",
      SAMPLE
    );
    expect(meta.grade).toBe("Grade 7");
    expect(meta.subject).toBe("Agriculture");
    expect(meta.term).toBe("Term 1");
    expect(meta.level).toBe("Junior Secondary");
    expect(meta.confidence).toBeGreaterThan(0.8);
  });

  it("detects G7, PP2, CRE and Agriculture & Nutrition aliases", () => {
    expect(
      detectNotesMetadata("G8_Creative_Arts_and_Sports_T2.docx", "").grade
    ).toBe("Grade 8");
    expect(
      detectNotesMetadata("PP2 Environmental Activities notes.txt", "").grade
    ).toBe("PP2");
    expect(
      detectNotesMetadata("Grade 9 CRE Term 3 notes.pdf", "").subject
    ).toBe("Christian Religious Education");
    expect(
      detectNotesMetadata("Grade 7 Agriculture & Nutrition Term 2.pdf", "")
        .subject
    ).toBe("Agriculture & Nutrition");
    expect(detectNotesMetadata("Form 2 Biology notes.pdf", "").grade).toBe(
      "Grade 11"
    );
  });

  it("detects metadata from content when the filename is vague", () => {
    const meta = detectNotesMetadata(
      "notes.pdf",
      "GRADE 10\nCHEMISTRY\nTERM 2\n\nSTRAND 1: STRUCTURE OF THE ATOM\nAn atom is the smallest particle of an element."
    );
    expect(meta.grade).toBe("Grade 10");
    expect(meta.subject).toBe("Chemistry");
    expect(meta.term).toBe("Term 2");
    expect(meta.level).toBe("Senior Secondary");
  });

  it("normalises and matches grades and subjects", () => {
    expect(normalizeGrade("g7")).toBe("Grade 7");
    expect(normalizeGrade("grade seven")).toBe("Grade 7");
    expect(normalizeGrade("Pre-Primary 1")).toBe("PP1");
    expect(normalizeGrade("banana")).toBeNull();
    expect(normalizeSubject("maths")).toBe("Mathematics");
    expect(normalizeSubject("ICT")).toBe("Computer Studies");
    expect(subjectsMatch("Agriculture", "Agriculture & Nutrition")).toBe(true);
    expect(subjectsMatch("CRE", "Christian Religious Education")).toBe(true);
    expect(subjectsMatch("Biology", "Chemistry")).toBe(false);
    expect(gradesMatch("G7", "Grade 7")).toBe(true);
    expect(gradesMatch("Grade 7", "Grade 8")).toBe(false);
  });

  it("normalises preview settings with 75 percent default", () => {
    expect(normalizePreviewSettings().previewPercent).toBe(75);
    expect(
      normalizePreviewSettings({ previewPercent: 250 }).previewPercent
    ).toBe(100);
    expect(
      normalizePreviewSettings({
        previewPercent: 40,
        defaultNotesMode: "original",
      })
    ).toMatchObject({
      previewPercent: 40,
      defaultNotesMode: "original",
      adminFullPreview: true,
    });
  });
});

describe("publisher branding removal and rebranding", () => {
  const branded = [
    "# Longhorn Grade 7 Agriculture Notes",
    "Published by Longhorn Publishers. All rights reserved.",
    "WhatsApp 0712 345 678 for softcopy. Visit our website www.example.co.ke",
    "Order materials today: call 0722-000-111 or email sales@example.com",
    "",
    SAMPLE,
    "",
    "For more notes contact us on +254 733 123 456 | BRITECH schemes.briantech.eu.cc",
  ].join("\n");

  it("strips contacts and publisher promotion but keeps content and BRITECH", () => {
    const cleaned = stripPublisherBranding(branded);
    expect(cleaned).not.toContain("0712");
    expect(cleaned).not.toContain("WhatsApp");
    expect(cleaned).not.toContain("example.co.ke");
    expect(cleaned).not.toContain("sales@example.com");
    expect(cleaned).not.toContain("Longhorn");
    expect(cleaned).not.toContain("softcopy");
    expect(cleaned).toContain("Photosynthesis is the process");
    expect(cleaned).toContain("BRITECH");
    expect(cleaned).toContain("schemes.briantech.eu.cc");
  });

  it("original mode wraps content in the BY BRITECH cover and footer unchanged otherwise", () => {
    const out = rebrandUploadedNotes({
      content: branded,
      grade: "Grade 7",
      subject: "Agriculture",
      term: "Term 1",
    });
    expect(out).toContain("# COMPLETE NOTES — BY BRITECH");
    expect(out).toContain("## COMPETENCE BASED CURRICULUM");
    expect(out).toContain("JUNIOR SECONDARY GRADE 7");
    expect(out).toContain("### AGRICULTURE");
    expect(out).toContain("### COMPLETE RATIONALISED NOTES");
    expect(out).toContain("![BRITECH badge](/brand/britech-logo.png)");
    expect(out).toContain("**BY BRITECH**");
    expect(out).toContain("Photosynthesis is the process");
    expect(out).not.toContain("==");
    expect(out).not.toContain("data:image/svg+xml");
    expect(out.trim().endsWith("_BY BRITECH · schemes.briantech.eu.cc_")).toBe(
      true
    );
    // Idempotent: rebranding again does not duplicate the cover.
    const again = rebrandUploadedNotes({
      content: out,
      grade: "Grade 7",
      subject: "Agriculture",
      term: "Term 1",
    });
    expect(again.match(/COMPLETE NOTES — BY BRITECH/g)).toHaveLength(1);
  });

  it("modified mode adds headings, highlights, figures, key words and exam tips", () => {
    const out = modifyUploadedNotes({
      content: branded,
      grade: "Grade 7",
      subject: "Agriculture",
      term: "Term 1",
    });
    expect(out).toContain("## STRAND 1: CROP PRODUCTION");
    expect(out).toContain("### SUB-STRAND 1.1: Maize Planting");
    expect(out).toContain("==Photosynthesis is the process");
    expect(out).toContain("data:image/svg+xml");
    expect(out).toMatch(/commons\.wikimedia\.org/); // real photo
    expect(out).toContain("## Key words to remember");
    expect(out).toContain("**Photosynthesis**");
    expect(out).toContain("## Exam tips");
    expect(out).toContain("Soil erosion is the washing away");
    expect(out).not.toContain("0712");
    expect(
      applyNotesMode({ content: SAMPLE, subject: "Agriculture" }, "original")
    ).not.toContain("## Exam tips");
    expect(
      applyNotesMode({ content: SAMPLE, subject: "Agriculture" }, "modified")
    ).toContain("## Exam tips");
  });
});

describe("preview truncation and quality", () => {
  const longDoc = Array.from(
    { length: 20 },
    (_, i) =>
      `Paragraph ${i + 1} explains an important idea with enough words to count towards the document total here.`
  ).join("\n\n");

  it("truncates to about 75 percent at a paragraph boundary with a lock notice", () => {
    const preview = truncatePreview(
      longDoc,
      75,
      "Unlock the full notes to continue."
    );
    expect(preview.isPreview).toBe(true);
    expect(preview.percent).toBe(75);
    expect(preview.shownWords).toBeLessThanOrEqual(
      Math.ceil(preview.totalWords * 0.75)
    );
    expect(preview.shownWords).toBeGreaterThan(preview.totalWords * 0.6);
    expect(preview.lockedWords).toBe(preview.totalWords - preview.shownWords);
    expect(preview.content).toContain("Preview locked");
    expect(preview.content).toContain("Unlock the full notes to continue.");
    expect(preview.content).not.toContain("Paragraph 20");
  });

  it("returns the full document at 100 percent", () => {
    const preview = truncatePreview(longDoc, 100);
    expect(preview.isPreview).toBe(false);
    expect(preview.content).toBe(longDoc);
    expect(preview.lockedWords).toBe(0);
  });

  it("scores content quality with words, headings, strands and figures", () => {
    const modified = modifyUploadedNotes({
      content: SAMPLE,
      subject: "Agriculture",
      grade: "Grade 7",
    });
    const quality = contentQuality(modified);
    expect(quality.words).toBeGreaterThan(80);
    expect(quality.headings).toBeGreaterThan(4);
    expect(quality.strands).toBe(2);
    expect(quality.diagrams).toBeGreaterThan(0);
    expect(quality.photos).toBeGreaterThan(0);
    expect(quality.score).toBeGreaterThan(40);
    expect(quality.score).toBeLessThanOrEqual(100);
  });

  it("lists exactly 50 upload features", () => {
    expect(UPLOAD_FEATURES_50).toHaveLength(50);
    expect(new Set(UPLOAD_FEATURES_50).size).toBe(50);
  });
});

describe("uploaded notes text extraction", () => {
  it("extracts txt, md and csv", async () => {
    await expect(
      extractUploadedNotesText({
        fileName: "notes.txt",
        buffer: Buffer.from("Hello notes"),
      })
    ).resolves.toMatchObject({ text: "Hello notes", format: "txt" });
    await expect(
      extractUploadedNotesText({
        fileName: "notes.md",
        buffer: Buffer.from("# Title\n\nBody"),
      })
    ).resolves.toMatchObject({ format: "md" });
    await expect(
      extractUploadedNotesText({
        fileName: "data.csv",
        buffer: Buffer.from("a,b\n1,2"),
      })
    ).resolves.toMatchObject({ text: "a,b\n1,2", format: "csv" });
  });

  it("extracts docx paragraphs and headings", async () => {
    const docx = buildDocx([
      "# Crop Production",
      "Maize &amp; beans grow well together.",
      "Soil erosion is harmful.",
    ]);
    const result = await extractUploadedNotesText({
      fileName: "Grade 7 Agriculture.docx",
      buffer: docx,
    });
    expect(result.format).toBe("docx");
    expect(result.text).toContain("# Crop Production");
    expect(result.text).toContain("Maize & beans grow well together.");
  });

  it("extracts zip entries recursively, skipping images and unsafe names", async () => {
    const inner = buildZip([
      { name: "inner.txt", data: "Inner document text about rivers." },
    ]);
    const zip = buildZip([
      {
        name: "Grade 7 Agriculture.txt",
        data: "Agriculture notes about maize planting.",
      },
      {
        name: "lesson.docx",
        data: buildDocx(["Water cycle notes for revision."]),
      },
      { name: "photo.jpg", data: Buffer.from([0xff, 0xd8, 0xff, 0x00]) },
      { name: "../evil.txt", data: "should be skipped" },
      { name: "nested.zip", data: inner },
    ]);
    const result = await extractUploadedNotesText({
      fileName: "notes.zip",
      buffer: zip,
    });
    expect(result.format).toBe("zip");
    expect(result.text).toContain("Agriculture notes about maize planting.");
    expect(result.text).toContain("Water cycle notes for revision.");
    expect(result.text).toContain("Inner document text about rivers.");
    expect(result.text).not.toContain("should be skipped");
    expect(result.entries).toContain("Grade 7 Agriculture.txt");
  });

  it("extracts pdf Tj, TJ, hex and escaped strings, plain and FlateDecode", async () => {
    const stream = [
      "BT /F1 12 Tf",
      "(Grade 7 Agriculture Notes) Tj",
      "0 -14 Td",
      "[(Photo) -300 (synthesis is important.)] TJ",
      "0 -14 Td",
      "<536f696c2065726f73696f6e> Tj",
      "0 -14 Td",
      "(Escaped \\(brackets\\) and \\\\ slash) Tj",
      "ET",
    ].join("\n");
    for (const compress of [false, true]) {
      const result = await extractUploadedNotesText({
        fileName: "notes.pdf",
        buffer: buildPdf(stream, compress),
      });
      expect(result.format).toBe("pdf");
      expect(result.text).toContain("Grade 7 Agriculture Notes");
      expect(result.text).toContain("Photo synthesis is important.");
      expect(result.text).toContain("Soil erosion");
      expect(result.text).toContain("Escaped (brackets) and \\ slash");
    }
  });

  it("gives clear errors for unsupported, encrypted and scanned files", async () => {
    await expect(
      extractUploadedNotesText({
        fileName: "slides.pptx",
        buffer: Buffer.from("x"),
      })
    ).rejects.toThrow(/Unsupported file type/);
    const encrypted = Buffer.from(
      "%PDF-1.4\ntrailer\n<< /Encrypt 5 0 R >>\n%%EOF",
      "latin1"
    );
    await expect(
      extractUploadedNotesText({ fileName: "locked.pdf", buffer: encrypted })
    ).rejects.toThrow(/password-protected/);
    const scanned = buildPdf("q 612 0 0 792 0 0 cm /Im1 Do Q");
    await expect(
      extractUploadedNotesText({ fileName: "scan.pdf", buffer: scanned })
    ).rejects.toThrow(/scanned or image-only/);
  });
});
