import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const routers = readFileSync(new URL("./routers.ts", import.meta.url), "utf8");
const db = readFileSync(new URL("./db.ts", import.meta.url), "utf8");
const home = readFileSync(new URL("../client/src/pages/Home.tsx", import.meta.url), "utf8");

describe("admin uploaded notes + preview gate wiring", () => {
  it("admin-only upload with rights confirmation", () => {
    expect(routers).toContain("adminNotes: router({");
    expect(routers).toContain("upload: adminProcedure");
    expect(routers).toContain("rightsConfirmed: z.literal(true)");
    expect(routers).toContain("extractUploadedNotesText");
    expect(routers).toContain("detectNotesMetadata");
  });
  it("generation uses uploaded notes original/modified with fallback", () => {
    expect(routers).toContain("findUploadedNotesForGeneration");
    expect(routers).toContain("rebrandUploadedNotes");
    expect(routers).toContain("modifyUploadedNotes");
    expect(routers).toContain("generateQualityTeachingDocument(sharedKey ?");
  });
  it("preview is truncated server-side and full content is token-held", () => {
    expect(routers).toContain("gatePreview");
    expect(routers).toContain("truncatePreview(fullContent, settings.previewPercent");
    expect(routers).toContain("storeGeneratedDocumentToken");
    expect(routers).toContain("getGeneratedDocumentByToken(input.documentToken)");
    expect(db).toContain("generated_document_tokens");
    expect(db).toContain("uploaded_notes");
    expect(db).toContain("preview_settings");
  });
  it("home shows lock banner, source badge and sends token on payment/admin-free", () => {
    expect(home).toContain("preview-lock-banner");
    expect(home).toContain("generation-source-badge");
    expect(home).toContain("documentToken: documentToken ?? undefined");
    expect(home).toContain("applyPreviewGate");
    expect(home).toContain("previewSettings");
  });
});
