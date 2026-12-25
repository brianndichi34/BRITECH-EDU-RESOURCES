import { useEffect, useRef, useState } from "react";
// Vite ?url asset import for the bundled pdf.js worker
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

/**
 * In-page PDF rendering with pdf.js onto <canvas>.
 *
 * Android Chrome does not render blob-URL PDFs inside an iframe — it
 * shows a black screen with an "Open" button that leaves the site (and
 * exposes a download). Rendering each page to canvas inside BRITECH works
 * on mobile and desktop, with page navigation + zoom and NO download /
 * print toolbar. Used for generated-document previews and the official
 * KNEC paper preview alike.
 */

export function base64ToBytes(contentBase64: string): Uint8Array {
  const binary = atob(contentBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

const ZOOM_LEVELS = [0.75, 1, 1.25, 1.5, 2, 2.5, 3];

type PdfDoc = {
  numPages: number;
  getPage: (n: number) => Promise<any>;
  destroy: () => Promise<void>;
};

export default function PdfCanvasPreview({ bytes, title, onError }: {
  bytes: Uint8Array; title: string; onError?: (message: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const docRef = useRef<PdfDoc | null>(null);
  const renderTaskRef = useRef<{ cancel: () => void } | null>(null);
  const onErrorRef = useRef(onError); onErrorRef.current = onError;
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(1);
  const [pageInput, setPageInput] = useState("1");
  const [zoomIdx, setZoomIdx] = useState(1); // 1 = fit width
  const [containerWidth, setContainerWidth] = useState(0);
  const [rendering, setRendering] = useState(true);
  const [failed, setFailed] = useState("");
  const zoom = ZOOM_LEVELS[zoomIdx];

  // Load document (pdf.js is code-split; only fetched when a preview opens)
  useEffect(() => {
    let cancelled = false;
    setRendering(true); setFailed(""); setPage(1); setPageInput("1"); setZoomIdx(1); setNumPages(0);
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl as string;
        // pdf.js transfers/detaches the buffer — hand it a copy
        const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise as unknown as PdfDoc;
        if (cancelled) { void doc.destroy(); return; }
        docRef.current = doc;
        setNumPages(doc.numPages);
      } catch (e) {
        if (!cancelled) {
          const msg = e instanceof Error ? e.message : "PDF could not be opened.";
          setFailed(msg); setRendering(false); onErrorRef.current?.(msg);
        }
      }
    })();
    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel();
      const doc = docRef.current; docRef.current = null;
      if (doc) void doc.destroy().catch(() => undefined);
    };
  }, [bytes]);

  // Track container width so fit-width works on phones / rotation
  useEffect(() => {
    const el = scrollRef.current; if (!el) return;
    let timer = 0;
    const update = () => { window.clearTimeout(timer); timer = window.setTimeout(() => setContainerWidth(el.clientWidth), 120); };
    setContainerWidth(el.clientWidth);
    update();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    ro?.observe(el);
    window.addEventListener("orientationchange", update);
    return () => { ro?.disconnect(); window.removeEventListener("orientationchange", update); };
  }, []);

  // Render current page
  useEffect(() => {
    const doc = docRef.current, canvas = canvasRef.current;
    if (!doc || !canvas || !numPages || !containerWidth) return;
    let cancelled = false;
    setRendering(true);
    (async () => {
      try {
        const pdfPage = await doc.getPage(Math.min(Math.max(page, 1), numPages));
        if (cancelled) return;
        const base = pdfPage.getViewport({ scale: 1 });
        const fitScale = Math.max(containerWidth - 16, 200) / base.width;
        // Cap canvas pixels so zooming on low-end phones cannot OOM.
        let dpr = Math.min(window.devicePixelRatio || 1, 2);
        const estW = base.width * fitScale * zoom * dpr, estH = base.height * fitScale * zoom * dpr;
        if (estW * estH > 4_000_000) dpr *= Math.sqrt(4_000_000 / (estW * estH));
        const viewport = pdfPage.getViewport({ scale: fitScale * zoom * dpr });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
        canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas is not available on this device.");
        ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
        renderTaskRef.current?.cancel();
        const task = pdfPage.render({ canvasContext: ctx, viewport });
        renderTaskRef.current = task;
        await task.promise;
        if (!cancelled) setRendering(false);
      } catch (e: any) {
        if (e?.name === "RenderingCancelledException") { if (!cancelled) setRendering(false); return; }
        if (cancelled) return;
        const msg = e instanceof Error ? e.message : "Page could not be rendered.";
        setFailed(msg); setRendering(false); onErrorRef.current?.(msg);
      }
    })();
    return () => { cancelled = true; renderTaskRef.current?.cancel(); };
  }, [page, zoom, containerWidth, numPages]);

  const goTo = (n: number) => {
    const target = Math.min(Math.max(Math.floor(n) || 1, 1), Math.max(numPages, 1));
    setPage(target); setPageInput(String(target));
    scrollRef.current?.scrollTo({ top: 0, left: 0 });
  };

  if (failed) return (
    <div className="pdf-preview-loading" role="alert">
      PDF preview could not render on this device. {failed}
    </div>);

  return (
    <div className="pdf-canvas-preview" onContextMenu={e => e.preventDefault()}>
      <div className="pdf-canvas-toolbar" role="toolbar" aria-label={`${title} page controls`}>
        <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => goTo(page - 1)}>‹ Prev</button>
        <label className="pdf-canvas-pagebox">
          Page{" "}
          <input aria-label="Page number" inputMode="numeric" value={pageInput}
            onChange={e => setPageInput(e.target.value.replace(/[^0-9]/g, ""))}
            onBlur={() => goTo(Number(pageInput))}
            onKeyDown={e => { if (e.key === "Enter") goTo(Number(pageInput)); }} />
          {" "}of {numPages || "…"}
        </label>
        <button type="button" aria-label="Next page" disabled={!numPages || page >= numPages} onClick={() => goTo(page + 1)}>Next ›</button>
        <span className="pdf-canvas-zoom">
          <button type="button" aria-label="Zoom out" disabled={zoomIdx <= 0} onClick={() => setZoomIdx(i => Math.max(i - 1, 0))}>−</button>
          <button type="button" aria-label="Fit page width" onClick={() => setZoomIdx(1)}>{Math.round(zoom * 100)}%</button>
          <button type="button" aria-label="Zoom in" disabled={zoomIdx >= ZOOM_LEVELS.length - 1} onClick={() => setZoomIdx(i => Math.min(i + 1, ZOOM_LEVELS.length - 1))}>+</button>
        </span>
      </div>
      <div className="pdf-canvas-scroll" ref={scrollRef} tabIndex={0} role="region"
        aria-label={`${title}, page ${page} of ${numPages || "…"}`}
        onKeyDown={e => { if (e.key === "ArrowRight") goTo(page + 1); if (e.key === "ArrowLeft") goTo(page - 1); }}>
        {rendering && <div className="pdf-canvas-loading" role="status" aria-live="polite">Loading page {page}…</div>}
        <canvas ref={canvasRef} className="pdf-canvas-page" aria-label={`${title} page ${page}`} />
      </div>
      <div className="pdf-canvas-toolbar pdf-canvas-toolbar-bottom">
        <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => goTo(page - 1)}>‹ Prev</button>
        <span>Page {page} of {numPages || "…"}</span>
        <button type="button" aria-label="Next page" disabled={!numPages || page >= numPages} onClick={() => goTo(page + 1)}>Next ›</button>
      </div>
    </div>);
}
