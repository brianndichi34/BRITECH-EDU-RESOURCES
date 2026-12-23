import { useEffect, useRef, useState, type ReactNode } from "react";
import { trpc } from "@/lib/trpc";
import PdfCanvasPreview, { base64ToBytes } from "@/components/PdfCanvasPreview";

/**
 * PDF-format preview for ANY document type.
 * Renders the actual server-generated PDF (same layout as the paid
 * download) page-by-page on canvas via pdf.js, so it works on Android
 * Chrome (blob-URL iframes show a black "Open" screen there) and tables/
 * notes/papers never show abnormal HTML arrangements. The server applies
 * the 75% preview gate (admin full preview) when a documentToken is
 * supplied; otherwise only the already-gated preview content the client
 * holds is sent. No download toolbar. Falls back to the HTML/text
 * preview if PDF rendering fails.
 */
export default function PdfDocumentPreview({ content, documentType, title, grade, subject, documentToken, fallback }: {
  content: string; documentType: string; title: string; grade?: string; subject?: string;
  documentToken?: string | null; fallback: ReactNode;
}) {
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [showText, setShowText] = useState(false);
  const previewPdf = trpc.documents.previewPdf.useMutation();
  const mutateRef = useRef(previewPdf.mutateAsync);
  mutateRef.current = previewPdf.mutateAsync;
  const key = `${documentType}|${title}|${documentToken ?? ""}|${content.length}|${content.slice(0, 120)}|${content.slice(-120)}`;

  useEffect(() => {
    if (!content.trim()) return;
    let cancelled = false;
    setState("loading"); setShowText(false); setPdfBytes(null);
    const timer = window.setTimeout(() => {
      mutateRef.current({ documentType, title, grade, subject, content, documentToken: documentToken ?? undefined })
        .then(file => {
          if (cancelled) return;
          setPdfBytes(base64ToBytes(file.contentBase64)); setState("ready");
        })
        .catch(() => { if (!cancelled) setState("error"); });
    }, 500);
    return () => { cancelled = true; window.clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (showText || state === "error") return (
    <div className="pdf-preview-wrap">
      <div className="pdf-preview-bar"><span>{state === "error" ? "PDF preview could not load — showing text preview." : "Text preview"}</span>
        {state !== "error" && pdfBytes && <button type="button" onClick={() => setShowText(false)}>PDF preview</button>}</div>
      {fallback}
    </div>);

  return (
    <div className="pdf-preview-wrap">
      <div className="pdf-preview-bar"><span>PDF preview — exactly as the downloaded document will look. Use Prev/Next and zoom below. Download unlocks after payment (admin free when switched on).</span>
        <button type="button" onClick={() => setShowText(true)}>Text preview</button></div>
      {state === "loading" || !pdfBytes
        ? <div className="pdf-preview-loading" role="status" aria-live="polite">Preparing PDF preview…</div>
        : <PdfCanvasPreview bytes={pdfBytes} title={title} onError={() => setState("error")} />}
    </div>);
}
