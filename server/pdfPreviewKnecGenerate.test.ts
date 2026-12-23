import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createPdfBuffer, purchasedDocumentPdfOptions } from "./_core/pdf";
import { truncatePreview } from "../shared/uploadedNotes";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

describe("PDF-format preview for any document", () => {
  it("server previewPdf renders actual PDF and re-applies 75% gate for token docs", () => {
    const routers = read("server/routers.ts");
    expect(routers).toContain("previewPdf: publicProcedure");
    expect(routers).toContain("truncatePreview(stored.content, settings.previewPercent");
    expect(routers).toContain("adminFullPreview");
    expect(routers).toContain('mimeType: "application/pdf"');
    // preview never unlocks download: paid/admin paths unchanged
    expect(routers).toContain("downloadAdminFreePdf: adminProcedure");
    expect(routers).toContain('payment.status !== "success"');
  });

  it("every doc type maps to a PDF variant (scheme landscape, notes, standard)", () => {
    for (const [type, variant, orientation] of [
      ["Schemes of Work", "scheme", "landscape"],
      ["Annual Teaching Plans", "scheme", "landscape"],
      ["Lesson Notes", "notes", "portrait"],
      ["KNEC Past Paper Practice", "exam", "portrait"],
      ["Marking Schemes", "exam", "portrait"],
      ["CATs", "exam", "portrait"],
      ["Lesson Plans", "standard", "portrait"],
    ] as const) {
      const opts = purchasedDocumentPdfOptions({ documentType: type, title: type, grade: "Grade 9", subject: "Mathematics", content: type === "Lesson Notes" ? "# COMPLETE NOTES — BY BRITECH\nCOMPLETE RATIONALISED NOTES\nBody" : "# Document\nBody text" });
      expect(opts.variant).toBe(variant);
      expect(opts.orientation).toBe(orientation);
      expect(createPdfBuffer(opts).subarray(0, 4).toString()).toBe("%PDF");
    }
  });

  it("75% truncation keeps locked text out of preview content", () => {
    const full = Array.from({ length: 40 }, (_, i) => `## Section ${i}\n${"word ".repeat(50)}secret${i}`).join("\n");
    const t = truncatePreview(full, 75, "locked");
    expect(t.isPreview).toBe(true);
    expect(t.content).not.toContain("secret39");
  });

  it("client renders PDF on canvas in-page (no blob iframe) with HTML fallback for all previews", () => {
    const comp = read("client/src/components/PdfDocumentPreview.tsx");
    expect(comp).toContain("trpc.documents.previewPdf");
    expect(comp).toContain("PdfCanvasPreview");
    expect(comp).not.toContain("<iframe");
    expect(comp).not.toContain("createObjectURL");
    expect(comp).toContain("fallback");
    const home = read("client/src/pages/Home.tsx");
    expect(home).toContain("<PdfDocumentPreview content={generatedContent}");
    expect(home).toContain("fallback={isSchemeDocument");
    expect(read("client/src/index.css")).toContain(".pdf-canvas-scroll");
  });
});

describe("KNEC Generate previews paper on website", () => {
  it("Generate searches online then previews practice with found links + locked download", () => {
    const ui = read("client/src/components/RealKnecPastPapers.tsx");
    expect(ui).toContain("generateWithSearch");
    expect(ui).toContain("searchOnline.mutateAsync");
    expect(ui).toContain("Generate & preview");
    expect(ui).toContain("onlineFound");
    const home = read("client/src/pages/Home.tsx");
    expect(home).toContain("onlineFound.then")
    expect(home).toContain("Found online · official papers & schemes");
    expect(home).toContain("OfficialKnecPreview"); expect(home).not.toContain("Open official question paper at source");
    expect(home).toContain("Download unlocks after M-Pesa payment");
    expect(home).toContain('generationMode: forceAllAi ? "both" : generationMode');
    expect(home).toContain("not an official KNEC past paper");
    // download button still locked until payment/admin
    expect(home).toContain("(!(isAdminUser && adminFreeDownload) && !paymentVerified)");
  });
});
