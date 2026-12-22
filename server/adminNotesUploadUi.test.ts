import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const component = readFileSync(
  new URL("../client/src/components/AdminNotesUpload.tsx", import.meta.url),
  "utf8",
);
const admin = readFileSync(new URL("../client/src/pages/Admin.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../client/src/index.css", import.meta.url), "utf8");

describe("admin uploaded-notes UI wiring", () => {
  it("is integrated into the Admin page only (admin-gated shell)", () => {
    expect(admin).toContain('import AdminNotesUpload from "@/components/AdminNotesUpload"');
    expect(admin).toContain("<AdminNotesUpload />");
    // Existing admin functions remain wired alongside it.
    expect(admin).toContain("Admin free download");
    expect(admin).toContain("Photo &amp; media manager");
  });

  it("calls every expected adminNotes tRPC procedure", () => {
    for (const call of [
      "adminNotes.list.useQuery",
      "adminNotes.upload.useMutation",
      "adminNotes.update.useMutation",
      "adminNotes.remove.useMutation",
      "adminNotes.preview.useQuery",
      "adminNotes.settings.useQuery",
      "adminNotes.updateSettings.useMutation",
      "adminNotes.features.useQuery",
    ]) {
      expect(component).toContain(call);
    }
    // Upload payload carries the agreed fields.
    for (const field of ["fileName", "mimeType", "dataBase64", "sizeBytes", "rightsConfirmed: true", "mode: uploadMode"]) {
      expect(component).toContain(field);
    }
    // Update payload carries the agreed fields.
    for (const field of ["id: item.id", "title:", "grade:", "subject:", "term:", "mode:", "enabled:"]) {
      expect(component).toContain(field);
    }
    expect(component).toContain("removeMutation.mutateAsync({ id: item.id })");
    expect(component).toContain("{ id: previewTarget?.id ?? 0, mode: previewTarget?.mode");
  });

  it("supports drag-drop and file input for ZIP/DOCX/PDF/TXT/MD only", () => {
    expect(component).toContain("onDrop={onDrop}");
    expect(component).toContain("onDragOver");
    expect(component).toContain('accept=".zip,.docx,.pdf,.txt,.md"');
    expect(component).toContain('ACCEPTED_EXTENSIONS = [".zip", ".docx", ".pdf", ".txt", ".md"]');
    expect(component).toContain("Drag &amp; drop notes files here");
  });

  it("blocks upload until the rights confirmation is ticked", () => {
    expect(component).toContain("I own / have rights to use this material");
    expect(component).toContain("const canUpload = rightsConfirmed && pendingFiles.length > 0 && !uploading");
    expect(component).toContain("disabled={!canUpload}");
    expect(component).toContain("Tick the rights confirmation above to enable upload.");
  });

  it("offers optional grade/subject/term corrections before upload and per item", () => {
    expect(component).toContain("Grade (optional correction)");
    expect(component).toContain("Subject (optional correction)");
    expect(component).toContain("Term (optional correction)");
    expect(component).toContain("Edit details");
    expect(component).toContain("Save corrections");
    expect(component).toContain("anu-grade-suggestions");
    expect(component).toContain("anu-subject-suggestions");
  });

  it("has Original/Modified mode buttons, preview, enable/disable and confirmed delete per item", () => {
    expect(component).toContain("Unmodified-Original");
    expect(component).toContain(">Modify<");
    expect(component).toContain('applyUpdate(item, { mode: "modified" }');
    expect(component).toContain('applyUpdate(item, { mode: "original" }');
    expect(component).toContain("setPreviewTarget({ id: item.id, mode, title: item.title })");
    expect(component).toContain('enabled ? "Disable" : "Enable"');
    expect(component).toContain("window.confirm(`Delete");
    expect(component).toContain('role="dialog"');
    expect(component).toContain('aria-modal="true"');
  });

  it("renders preview content safely: no raw HTML, allowlisted figure images only", () => {
    expect(component).not.toContain("dangerouslySetInnerHTML={");
    expect(component).toContain("isAllowlistedImageUrl");
    expect(component).toContain("image link is not allowlisted");
    expect(component).toContain("anu-preview-figure");
    expect(component).toContain("anu-preview-heading");
  });

  it("shows stats, search/filter, quality, word count and timestamps", () => {
    expect(component).toContain("UPLOADED NOTES");
    expect(component).toContain("ENABLED FOR TEACHERS");
    expect(component).toContain("Search uploaded notes");
    expect(component).toContain("Filter uploaded notes by grade");
    expect(component).toContain("Filter uploaded notes by subject");
    expect(component).toContain("words · Quality");
    expect(component).toContain("Uploaded {formatDate(item.createdAt)}");
    expect(component).toContain("Updated {formatDate(item.updatedAt)}");
  });

  it("preview settings: slider + number (default 75), lock message, admin toggle, default mode, save feedback", () => {
    expect(component).toContain("previewPercent: 75");
    expect(component).toContain('type="range"');
    expect(component).toContain('aria-label="Free preview percentage slider"');
    expect(component).toContain('aria-label="Free preview percentage number"');
    expect(component).toContain("Lock message shown where the preview ends");
    expect(component).toContain("Admin full preview");
    expect(component).toContain("Default mode for new uploads");
    expect(component).toContain("Save preview settings");
    expect(component).toContain("Preview settings saved:");
    expect(component).toContain("defaultNotesMode");
    expect(component).toContain("adminFullPreview");
  });

  it("What's new lists server features with a fallback summary", () => {
    expect(component).toContain("What&apos;s new");
    expect(component).toContain("FALLBACK_FEATURES");
    expect(component).toContain("full list of 50 improvements");
    expect(component).toContain("anu-features");
  });

  it("is accessible and responsively styled in the colourful admin style", () => {
    expect(component).toContain('aria-labelledby="anu-heading"');
    expect(component).toContain('role="alert"');
    expect(component).toContain('role="status"');
    expect(component).toContain("aria-pressed={mode ===");
    for (const selector of [
      ".anu-card",
      ".anu-dropzone",
      ".anu-rights",
      ".anu-mode-toggle",
      ".anu-item",
      ".anu-modal",
      ".anu-preview-bar",
      ".anu-features",
      "@media (max-width:520px)",
      "prefers-reduced-motion",
    ]) {
      expect(css).toContain(selector);
    }
  });
});
