import { useEffect, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import PdfCanvasPreview, { base64ToBytes } from "@/components/PdfCanvasPreview";
import BritechLoadingTap from "@/components/BritechLoadingTap";

/** Official KNEC paper preview INSIDE BRITECH: server proxies the PDF and
 *  returns only the preview pages; pages render on canvas via pdf.js so
 *  Android Chrome shows the paper in-page (no black blob "Open" screen).
 *  No Drive/external link, no download/print toolbar — full download is
 *  the Download tab after payment (admin free). */
export default function OfficialKnecPreview({ levelKey, area, year, mode, title }: {
  levelKey: string; area: string; year: string; mode: "papers" | "answers"; title: string;
}) {
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [info, setInfo] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [docTitle, setDocTitle] = useState(title);
  const [slow, setSlow] = useState(false);
  const mutation = trpc.knecPapers.officialPreview.useMutation();
  const mutateRef = useRef(mutation.mutateAsync); mutateRef.current = mutation.mutateAsync;

  useEffect(() => {
    let cancelled = false;
    setError(""); setPdfBytes(null); setSlow(false); setDocTitle(title);
    setInfo("Loading official KNEC paper preview inside BRITECH…");
    const slowTimer = window.setTimeout(() => setSlow(true), 6000);
    const timeout = new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error("timeout")), 45000));
    Promise.race([mutateRef.current({ levelKey: levelKey as any, area, year, mode }), timeout])
      .then(file => {
        if (cancelled) return;
        setDocTitle(file.title || title);
        setPdfBytes(base64ToBytes(file.contentBase64));
        setInfo(file.preview.isPreview
          ? `${file.preview.percent}% preview: pages 1–${file.preview.shownPages} of ${file.preview.totalPages} (${file.preview.shownPages} of ${file.preview.totalPages} pages), starting at page 1 of the official paper file, inside BRITECH. Use Prev/Next and zoom. The full ${mode === "answers" ? "marking scheme" : "question paper"} unlocks in the Download tab after payment (admin free).`
          : `Full official ${mode === "answers" ? "marking scheme" : "question paper"} preview inside BRITECH (admin), starting at page 1 of the official paper file. Use Prev/Next and zoom.`);
      })
      .catch(e => { if (!cancelled) { setError(e instanceof Error && e.message === "timeout" ? "This is taking long on your connection. Tap Retry — the preview is cached after the first load." : e instanceof Error ? e.message : "Official preview could not load."); setInfo(""); } })
      .finally(() => window.clearTimeout(slowTimer));
    return () => { cancelled = true; window.clearTimeout(slowTimer); };
  }, [levelKey, area, year, mode, attempt]);

  return (
    <div className="official-knec-preview" onContextMenu={e => e.preventDefault()}>
      {pdfBytes && !error && <h3 className="official-knec-doc-title">{docTitle}</h3>}
      {!pdfBytes && !error && <BritechLoadingTap label={mode === "answers" ? "Waiting… loading marking scheme preview" : "Waiting… loading preview"} />}
      {info && pdfBytes && <p role="status" aria-live="polite"><small>{info}</small></p>}
      {error && <div role="alert"><p>Official preview could not load inside BRITECH. {error}</p>
        <button type="button" onClick={() => setAttempt(a => a + 1)}>Retry official preview</button>
        <p><small>Only the official KNEC paper is previewed here. Retry, or choose another year/learning area.</small></p></div>}
      {pdfBytes && !error && <PdfCanvasPreview key={`${levelKey}-${area}-${year}-${mode}`} bytes={pdfBytes} title={`Official KNEC preview: ${title}`}
        onError={msg => setError(msg)} />}
    </div>
  );
}
