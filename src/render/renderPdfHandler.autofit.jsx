/**
 * frontend/src/render/renderPdfHandler.autofit.jsx
 * ------------------------------------------------
 * Reference impl of the PDF render handler's auto-fit pass. Drop this
 * into your existing renderPdfHandler.jsx — it shows the EXACT calls
 * the export path must make so that the PDF applies the same scaler
 * the live preview applies.
 *
 * Contract:
 *   - The backend (ExportService.buildRenderPayload) forwards
 *     `autoFit: boolean` in the resume payload. (See the V29 edit.)
 *   - When autoFit === true, the render handler must:
 *       1. Render the resume into a real DOM root with the SAME
 *          template + fontFamily + fontSize + layoutScale the preview
 *          used. The .resume-typography wrapper and the
 *          .resume-auto-fit-wrapper from resumeAutoFit.css must be
 *          applied.
 *       2. Import computeAutoFitScale() from ../utils/autoFit.js
 *          (the SAME module the live preview imports — never a copy).
 *       3. Run it against the rendered DOM with the page height the
 *          PDF will use (A4 = 1123px @ 96dpi; US Letter = 1056px).
 *       4. Wait one rAF for the scale to apply, then call
 *          page.pdf(...) with `printBackground: true` and the same
 *          page format.
 *   - When autoFit === false, render normally with whatever
 *     layoutScale was persisted (unchanged behaviour).
 *
 * This is the ONLY way preview and PDF can stay byte-for-byte
 * identical: both call the same function on the same DOM shape with
 * the same page height.
 */

import { computeAutoFitScale, applyScale, CSS_VAR_AUTO_FIT_SCALE } from "../utils/autoFit.js";
import "../styles/resumeAutoFit.css";

// 96dpi page heights in CSS px. Keep in sync with whatever the render
// service's page.pdf() call uses.
const PAGE_HEIGHT_PX = {
  A4:     1123,
  Letter: 1056,
};

/**
 * @param {Page} page         Playwright Page with the resume already
 *                            mounted into the DOM.
 * @param {object} resume     The flat resume payload from
 *                            ExportService.buildRenderPayload.
 * @param {string} pageFormat "A4" | "Letter".
 */
export async function applyAutoFitBeforePdf(page, resume, pageFormat = "A4") {
  if (!resume || resume.autoFit !== true) {
    // No-op when the flag is off — preserve the existing layoutScale-only
    // behaviour so existing resumes render exactly as before V29.
    return;
  }

  const pageHeightPx = PAGE_HEIGHT_PX[pageFormat] || PAGE_HEIGHT_PX.A4;

  // The scaler runs INSIDE the page so it sees the real layout the
  // browser just computed (web fonts loaded, images decoded, etc).
  await page.evaluate(({ pageHeightPx, CSS_VAR_AUTO_FIT_SCALE }) => {
    const root = document.querySelector(".resume-typography");
    if (!root) return;

    const fontSize = parseFloat(
      getComputedStyle(root).getPropertyValue("--resume-typography-px") || "10.5"
    );
    const layoutScale = parseFloat(
      getComputedStyle(root).getPropertyValue("--resume-layout-scale") || "1"
    );

    const result = window.__autoFitCompute(root, pageHeightPx, { fontSize, layoutScale });
    // The wrapper also needs the measured height so it does not leave
    // phantom whitespace below the scaled content (see resumeAutoFit.css).
    const wrapper = root.closest(".resume-auto-fit-wrapper");
    if (wrapper) {
      wrapper.style.setProperty("--resume-auto-fit-measured-px", result.measuredHeight + "px");
      wrapper.classList.toggle("is-overflowed", result.overflowed);
    }
    root.classList.add("is-auto-fit");
  }, { pageHeightPx, CSS_VAR_AUTO_FIT_SCALE });

  // One rAF so the browser commits the scale before we snapshot to PDF.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
}

// The compute function is exposed on window because Playwright's
// page.evaluate runs in the page context and cannot directly import
// ES modules from the renderer's bundle. The render-service HTML must
// stamp this onto window before calling applyAutoFitBeforePdf:
//
//   <script>
//     window.__autoFitCompute = (root, pageHeightPx, opts) =>
//       computeAutoFitScale(root, pageHeightPx, opts);
//   </script>
//
// Importing the function via the bundle (not the page) is also fine —
// this is just the most decoupled way to wire it for a serverless
// render function.
