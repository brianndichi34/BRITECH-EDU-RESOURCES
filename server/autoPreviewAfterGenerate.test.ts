import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const home = readFileSync("client/src/pages/Home.tsx", "utf8");
const css = readFileSync("client/src/index.css", "utf8");
describe("generated preview auto-opens", () => {
  it("helper opens preview tab/step and scrolls panel into view", () => {
    expect(home).toContain("const showGeneratedPreview");
    expect(home).toContain('setPreviewTab("preview")');
    expect(home).toContain("previewPanelRef.current?.scrollIntoView");
    expect(home).toContain('id="generated-preview"');
    expect(css).toContain(".preview-panel{scroll-margin-top:84px}");
  });
  it("all generation paths call it", () => {
    // generateDocument + automaticScheme onSuccess, offline, batch, exam/KNEC/uploaded
    expect((home.match(/showGeneratedPreview\(\);/g) ?? []).length).toBeGreaterThanOrEqual(8);
    expect(home).toContain("persistGeneratedResource(activeDocType, content);\n      showGeneratedPreview();");
    expect(home).toContain("persistGeneratedResource(docType, gatedContent);\n      showGeneratedPreview();");
  });
});
