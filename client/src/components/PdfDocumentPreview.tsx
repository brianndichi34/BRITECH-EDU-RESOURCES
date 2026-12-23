import { useEffect, useRef, useState, type ReactNode } from "react";
import { trpc } from "@/lib/trpc";

/**
 * PDF-format preview for ANY document type.
 * Renders the actual server-generated PDF (same layout as the paid
 * download) in an iframe from a blob URL, so tables/notes/papers never
 * show abnormal HTML arrangements. The server applies the 75% preview
 * gate (admin full preview) when a documentToken is supplied; otherwise
 * only the already-gated preview content the client holds is sent.
 * Falls back to the HTML preview if PDF rendering fails.
 */
export default function PdfDocumentPreview({ content, documentType, title, grade, subject, documentToken, fallback }: {
  content: string; documentType: string; title: string; grade?: string; subject?: string;
  documentToken?: string | null; fallback: ReactNode;
}) {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [showText, setShowText] = useState(false);
  const previewPdf = trpc.documents.previewPdf.useMutation();
  const mutateRef = useRef(previewPdf.mutateAsync);
  mutateRef.current = previewPdf.mutateAsync;
  const key = `${documentType}|${title}|${documentToken ?? ""}|${content.length}|${content.slice(0, 120)}|${content.slice(-120)}`;

  useEffect(() => {
    if (!content.trim()) return;
    let cancelled = false; let objectUrl: string | null = null;
    setState("loading"); setShowText(false);
    const timer = window.setTimeout(() => {
      mutateRef.current({ documentType, title, grade, subject, content, documentToken: documentToken ?? undefined })
        .then(file => {
          if (cancelled) return;
          const binary = atob(file.contentBase64);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
          objectUrl = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
          setPdfUrl(objectUrl); setState("ready");
        })
        .catch(() => { if (!cancelled) setState("error"); });
    }, 500);
    return () => { cancelled = true; window.clearTimeout(timer); if (objectUrl) URL.revokeObjectURL(objectUrl); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (showText || state === "error") return (
    <div className="pdf-preview-wrap">
      <div className="pdf-preview-bar"><span>{state === "error" ? "PDF preview could not load — showing text preview." : "Text preview"}</span>
        {state !== "error" && pdfUrl && <button type="button" onClick={() => setShowText(false)}>PDF preview</button>}</div>
      {fallback}
    </div>);

  return (
    <div className="pdf-preview-wrap">
      <div className="pdf-preview-bar"><span>PDF preview — exactly as the downloaded document will look. Download unlocks after payment (admin free when switched on).</span>
        <button type="button" onClick={() => setShowText(true)}>Text preview</button></div>
      {state === "loading" || !pdfUrl
        ? <div className="pdf-preview-loading" role="status" aria-live="polite">Preparing PDF preview…</div>
        : <iframe className="pdf-preview-frame" src={`${pdfUrl}#toolbar=0&navpanes=0`} title={`${title} PDF preview`} />}
    </div>);
}
