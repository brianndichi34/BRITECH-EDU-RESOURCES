import { useEffect, useState } from "react";

/** Beautiful waiting tap shown while a preview loads: BRITECH badge with
 *  a spinning ring, animated dots and elapsed seconds so teachers know
 *  the preview is working, not stuck. */
export default function BritechLoadingTap({ label = "Waiting… loading preview" }: { label?: string }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setSeconds(s => s + 1), 1000);
    return () => window.clearInterval(t);
  }, []);
  return (
    <div className="britech-loading-tap" role="status" aria-live="polite" aria-label={`${label}, ${seconds} seconds`}>
      <span className="britech-loading-badge">
        <img src="/brand/britech-icon.png" alt="BRITECH badge" />
        <span className="britech-loading-ring" aria-hidden="true" />
      </span>
      <span className="britech-loading-text">
        <strong>{label}<span className="britech-loading-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></strong>
        <small>{seconds < 6 ? "Preparing your official preview inside BRITECH" : seconds < 20 ? `Still loading (${seconds}s) — first load prepares the pages, repeats are faster` : `Taking long (${seconds}s) — check your connection, or tap Retry when it appears`}</small>
        <span className="britech-loading-bar" aria-hidden="true"><span /></span>
      </span>
    </div>
  );
}
