import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

describe("mobile PDF preview renders in-page on canvas (no black blob Open screen)", () => {
  it("pdf.js is a bundled dependency, worker bundled too (no CDN)", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.dependencies["pdfjs-dist"]).toBeTruthy();
    expect(read("pnpm-lock.yaml")).toContain("pdfjs-dist");
    const canvas = read("client/src/components/PdfCanvasPreview.tsx");
    expect(canvas).toContain('import("pdfjs-dist")');
    expect(canvas).toContain("pdfjs-dist/build/pdf.worker.min.mjs?url");
    expect(canvas).not.toMatch(/https?:\/\//);
  });

  it("canvas viewer: page navigation, page jump, zoom, fit-width, mobile sizing", () => {
    const canvas = read("client/src/components/PdfCanvasPreview.tsx");
    expect(canvas).toContain("<canvas");
    expect(canvas).toContain("Previous page");
    expect(canvas).toContain("Next page");
    expect(canvas).toContain("Page number");
    expect(canvas).toContain("Zoom in");
    expect(canvas).toContain("Zoom out");
    expect(canvas).toContain("Fit page width");
    expect(canvas).toContain("ResizeObserver");
    expect(canvas).toContain("devicePixelRatio");
    expect(canvas).toContain("onContextMenu");
    // no download/print affordance in the viewer
    expect(canvas).not.toMatch(/download\s*=|>\s*Download|window\.print/);
    expect(canvas).not.toContain("createObjectURL");
    expect(canvas).not.toContain("<iframe");
  });

  it("ALL previews use canvas: generated docs + official KNEC, text fallback kept", () => {
    for (const f of ["client/src/components/PdfDocumentPreview.tsx", "client/src/components/OfficialKnecPreview.tsx"]) {
      const src = read(f);
      expect(src, f).toContain("PdfCanvasPreview");
      expect(src, f).not.toContain("<iframe");
      expect(src, f).not.toContain("createObjectURL");
      expect(src, f).not.toContain("drive.google.com");
    }
    // generated docs fall back to text preview on render error
    expect(read("client/src/components/PdfDocumentPreview.tsx")).toContain('onError={() => setState("error")}');
    expect(read("client/src/components/PdfDocumentPreview.tsx")).toContain("Text preview");
    // official preview offers retry, never an external link
    expect(read("client/src/components/OfficialKnecPreview.tsx")).toContain("Retry official preview");
  });

  it("mobile CSS: scrollable page area, 40px touch targets", () => {
    const css = read("client/src/index.css");
    expect(css).toContain(".pdf-canvas-scroll{overflow:auto;max-height:78vh");
    expect(css).toContain("-webkit-overflow-scrolling:touch");
    expect(css).toContain(".pdf-canvas-toolbar button{min-height:40px");
    expect(css).toContain("@media (max-width:640px){.pdf-canvas-scroll{max-height:70vh");
    expect(css).not.toContain(".pdf-preview-frame");
  });
});
