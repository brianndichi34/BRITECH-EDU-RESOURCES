import { useEffect, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";

/** Official KNEC paper preview INSIDE BRITECH: server proxies the PDF and
 *  returns only the preview pages. No Drive/external link, no toolbar,
 *  no download/print pointer — full download is the Download tab. */
export default function OfficialKnecPreview({ levelKey, area, year, mode, title }: {
  levelKey: string; area: string; year: string; mode: "papers" | "answers"; title: string;
}) {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [info, setInfo] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const mutation = trpc.knecPapers.officialPreview.useMutation();
  const mutateRef = useRef(mutation.mutateAsync); mutateRef.current = mutation.mutateAsync;

  useEffect(() => {
    let cancelled = false; let objectUrl: string | null = null;
    setError(""); setPdfUrl(null); setInfo("Loading official KNEC paper preview inside BRITECH…");
    mutateRef.current({ levelKey: levelKey as any, area, year, mode })
      .then(file => {
        if (cancelled) return;
        const binary = atob(file.contentBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        objectUrl = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
        setPdfUrl(objectUrl);
        setInfo(file.preview.isPreview
          ? `Preview: ${file.preview.shownPages} of ${file.preview.totalPages} pages inside BRITECH. Full paper unlocks in the Download tab after payment (admin free).`
          : "Full official paper preview inside BRITECH (admin).");
      })
      .catch(e => { if (!cancelled) { setError(e instanceof Error ? e.message : "Official preview could not load."); setInfo(""); } });
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [levelKey, area, year, mode, attempt]);

  return (
    <div className="official-knec-preview" onContextMenu={e => e.preventDefault()}>
      {info && <p role="status" aria-live="polite"><small>{info}</small></p>}
      {error && <div role="alert"><p>Official preview could not load inside BRITECH. {error}</p>
        <button type="button" onClick={() => setAttempt(a => a + 1)}>Retry official preview</button>
        <p><small>BRITECH practice preview below remains available; download unlocks after payment.</small></p></div>}
      {pdfUrl && <iframe title={`Official KNEC preview: ${title}`} src={`${pdfUrl}#page=1&toolbar=0&navpanes=0&scrollbar=1`}
        style={{ width: "100%", height: 640, border: "2px solid #0f766e", borderRadius: 10 }} />}
    </div>
  );
}
