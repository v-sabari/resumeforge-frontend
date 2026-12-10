/**
 * frontend/src/components/ResumePreviewAutoFit.jsx
 * ------------------------------------------------
 * Minimal reference wiring of useAutoFit into a preview component.
 *
 * This is intentionally NOT a full preview implementation — your real
 * preview already renders the chosen template inside `.resume-typography`.
 * This file shows ONLY the three lines you need to add to that existing
 * component to engage the auto-fit scaler, plus the optional overflow
 * banner so the user knows they have hit the 8px floor.
 */

import React, { useRef } from "react";
import { useAutoFit } from "../hooks/useAutoFit.js";
import "../styles/resumeAutoFit.css";

// One printable page in CSS px @ 96dpi. A4 height = 297mm = 1123px.
// Use whatever your preview's "page" element already uses — the
// scaler only cares that this number matches the CSS height of one
// page in the preview AND the page.pdf() height the render service
// uses. They MUST be the same number; otherwise preview and PDF will
// disagree.
const PREVIEW_PAGE_HEIGHT_PX = 1123;

export function ResumePreviewAutoFit({ resume, children, onAutoFitDisabled }) {
  const rootRef = useRef(null);

  const { overflowed, scale } = useAutoFit({
    rootRef,
    enabled: resume.autoFit === true,
    pageHeightPx: PREVIEW_PAGE_HEIGHT_PX,
    fontSize: resume.fontSize,        // 10.5 baseline default
    layoutScale: resume.layoutScale,  // existing compress factor
    onManualFontIncrease: () => {
      // Spec: ONLY a manual font increase turns auto-fit off. The hook
      // detected one — flip the persisted flag.
      if (typeof onAutoFitDisabled === "function") onAutoFitDisabled();
    },
  });

  return (
    <div
      className={
        "resume-auto-fit-wrapper" + (overflowed ? " is-overflowed" : "")
      }
    >
      {/* The .resume-typography class already exists in your codebase —
          it's the scoped wrapper the typography feature uses. We just
          add `is-auto-fit` to it when autoFit is on so the CSS rule in
          resumeAutoFit.css applies the transform. */}
      <div
        ref={rootRef}
        className={"resume-typography" + (resume.autoFit ? " is-auto-fit" : "")}
      >
        {children}
      </div>

      {resume.autoFit && overflowed && (
        <div className="resume-auto-fit-overflow-banner" role="status">
          Content exceeds the 8&nbsp;px minimum — the resume will
          paginate onto a second page. Remove some content or disable
          auto-fit to keep one page.
        </div>
      )}

      {resume.autoFit && !overflowed && (
        <div className="resume-auto-fit-scale-readout" aria-hidden="true">
          Auto-fit scale: {Math.round(scale * 100)}%
        </div>
      )}
    </div>
  );
}

/* How your existing preview component would use this:

   // BEFORE:
   <div className="resume-typography">
     <ModernTemplate resume={resume} />
   </div>

   // AFTER (when auto-fit is enabled):
   <ResumePreviewAutoFit resume={resume}
                         onAutoFitDisabled={() => persistResume({ ...resume, autoFit: false })}>
     <ModernTemplate resume={resume} />
   </ResumePreviewAutoFit>

   The two children trees are the SAME — you are only swapping the
   wrapper, so the templates continue to render exactly as before.
*/
