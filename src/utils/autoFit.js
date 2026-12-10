/**
 * frontend/src/utils/autoFit.js
 * -----------------------------
 * Auto-fit-to-single-page scaler.
 *
 * Given a resume preview root element (the same element the live preview
 * already wraps in `.resume-typography`), this module finds the largest
 * zoom factor in [AUTO_FIT_MIN_SCALE, 1.0] that keeps EVERY section
 * inside one printable page, and writes it to the scoped CSS variable
 * `--resume-auto-fit-scale` on the root. Adding more content then never
 * overflows onto page 2; the scaler simply picks a smaller factor.
 *
 * HARD FLOOR — 8px BODY TEXT (matches the server-side font_size CHECK
 * constraint in V27/V28 and ResumeService.AUTO_FIT_MIN_FONT_PX). The
 * scaler refuses to shrink below the factor that would push the
 * template's body text under 8px; at that point it stops, sets the
 * scale to that floor, and lets the browser's normal pagination take
 * over so the user can SEE they have too much content rather than
 * getting an unreadable PDF.
 *
 * MANUAL OVERRIDE DETECTION — when the user manually increases font_size
 * (via the typography control), the calling hook MUST call
 * `detectManualFontIncrease(prevFontSize, nextFontSize)` and, if it
 * returns true, immediately persist `autoFit: false` to the backend so
 * the next save does not silently re-engage the scaler. This makes the
 * spec's rule explicit: ONLY a manual font increase turns auto-fit off;
 * adding more content does not.
 *
 * PREVIEW == PDF PARITY — this module is the SINGLE source of truth for
 * the auto-fit scale. The PDF render path (renderPdfHandler.jsx) imports
 * the SAME `computeAutoFitScale()` function and runs it against the
 * server-rendered DOM before printing, so the exported PDF applies the
 * exact factor the user verified on screen. The backend persists only
 * the boolean intent (Resume.autoFit); the actual scale is recomputed
 * every render on both sides so it can never drift.
 *
 * No globals are touched: the scaler reads from `--resume-typography-px`
 * (the existing scoped font-size CSS variable the live preview already
 * sets) and writes only to `--resume-auto-fit-scale` on the root.
 */

// Hard floor — MUST equal ResumeService.AUTO_FIT_MIN_FONT_PX (8.0) and
// the DB CHECK lower bound on font_size (V27/V28). If you change one,
// change all three (the ResumeAutoFitConsistencyTest pins the server
// side; a separate frontend test should pin this side).
export const MIN_FONT_SIZE_PX = 8.0;

// 10.5px is the body-text size every template is designed around (see
// Resume.java / resumeTypography.js DEFAULT_FONT_SIZE). The scaler
// expresses its output as a multiplier of this baseline.
export const BASE_FONT_SIZE_PX = 10.5;

// The scaler searches the open interval (AUTO_FIT_MIN_SCALE, 1.0]. 1.0
// means "no shrinkage needed — content already fits". The minimum is
// derived from the 8px floor: if the user has manually chosen a larger
// font_size, the floor relative to THAT chosen size is tighter.
//
// Examples (assuming layoutScale = 1.0):
//   font_size = 10.5 -> min scale = 8.0 / 10.5 ~= 0.762
//   font_size = 12.0 -> min scale = 8.0 / 12.0 ~= 0.667
//   font_size = 16.0 -> min scale = 8.0 / 16.0 = 0.5  (absolute floor)
export function autoFitMinScale(fontSize, layoutScale = 1.0) {
  const effective = (fontSize || BASE_FONT_SIZE_PX) * (layoutScale || 1.0);
  // Never go below 0.5 — that is the absolute shrink cap the backend
  // already enforces on layout_scale (V21/V22) and matches the visual
  // regression cap in compression.js MIN_SCALE.
  return Math.max(MIN_FONT_SIZE_PX / effective, 0.5);
}

// CSS variable names — kept in one place so the live preview and the PDF
// render path can NEVER refer to different variables.
export const CSS_VAR_AUTO_FIT_SCALE = "--resume-auto-fit-scale";
export const CSS_VAR_TYPOGRAPHY_PX   = "--resume-typography-px";

// Binary-search precision. 0.001 = a tenth of a percent. Going finer
// wastes a layout pass for no visible difference (the browser quantises
// to sub-pixel boundaries anyway).
const SCALE_PRECISION = 0.001;

// Max binary-search iterations. log2((1.0 - 0.5) / 0.001) ~= 9. 16 is a
// generous safety margin; the loop also bails early the moment a scale
// fits exactly.
const MAX_ITERATIONS = 16;

/**
 * Returns the largest scale in [minScale, 1.0] such that the rendered
 * height of `root` (with the scale applied) does not exceed `pageHeightPx`.
 *
 * Strategy: binary search. For each candidate scale we set the CSS
 * variable, force a synchronous layout pass (read offsetHeight), and
 * compare. The browser does the heavy lifting; we just bisect.
 *
 * If even scale = minScale does not fit, we return minScale and set
 * `overflowed: true` in the result so the caller can let normal
 * pagination take over (per the spec: "below that, allow overflow").
 *
 * @param {HTMLElement} root           The scoped .resume-typography root.
 * @param {number}      pageHeightPx   One page height in CSS px.
 * @param {object}      [opts]
 * @param {number}      [opts.fontSize]     Body px the preview is using
 *                                          (defaults to reading the CSS var).
 * @param {number}      [opts.layoutScale]  Existing layoutScale multiplier
 *                                          (defaults to 1.0).
 * @returns {{scale:number, overflowed:boolean, measuredHeight:number}}
 *          The chosen scale and the height that was measured at that scale.
 */
export function computeAutoFitScale(root, pageHeightPx, opts = {}) {
  if (!root || typeof pageHeightPx !== "number" || pageHeightPx <= 0) {
    return { scale: 1.0, overflowed: false, measuredHeight: 0 };
  }

  const fontSize = opts.fontSize != null
    ? opts.fontSize
    : readCssVarPx(root, CSS_VAR_TYPOGRAPHY_PX) || BASE_FONT_SIZE_PX;
  const layoutScale = opts.layoutScale != null ? opts.layoutScale : 1.0;
  const minScale = autoFitMinScale(fontSize, layoutScale);

  // Fast path: at scale = 1.0 it already fits, so no shrinkage needed.
  applyScale(root, 1.0);
  if (root.offsetHeight <= pageHeightPx) {
    return { scale: 1.0, overflowed: false, measuredHeight: root.offsetHeight };
  }

  // Fast path: even the floor doesn't fit — return the floor and flag
  // overflow so the caller can let pagination take over.
  applyScale(root, minScale);
  if (root.offsetHeight > pageHeightPx) {
    const measured = root.offsetHeight;
    applyScale(root, minScale); // leave the floor applied
    return { scale: minScale, overflowed: true, measuredHeight: measured };
  }

  // Binary search in (minScale, 1.0). We are looking for the largest
  // scale that still fits. Invariant: lo always fits, hi never fits.
  let lo = minScale;
  let hi = 1.0;
  let lastFittingScale = lo;
  let lastFittingHeight = root.offsetHeight;

  for (let i = 0; i < MAX_ITERATIONS && (hi - lo) > SCALE_PRECISION; i++) {
    const mid = (lo + hi) / 2;
    applyScale(root, mid);
    const h = root.offsetHeight;
    if (h <= pageHeightPx) {
      lastFittingScale = mid;
      lastFittingHeight = h;
      lo = mid;
    } else {
      hi = mid;
    }
  }

  applyScale(root, lastFittingScale);
  return { scale: lastFittingScale, overflowed: false, measuredHeight: lastFittingHeight };
}

/**
 * Writes the scale to the scoped CSS variable. The CSS layer (see
 * resumeAutoFit.css) turns this into a `transform: scale()` or a zoom
 * factor — whatever the templates already prefer — and NEVER touches
 * anything outside `.resume-typography`.
 */
export function applyScale(root, scale) {
  if (!root) return;
  const clamped = Math.max(0.5, Math.min(1.0, scale));
  root.style.setProperty(CSS_VAR_AUTO_FIT_SCALE, String(clamped));
}

/**
 * Removes the override — used when autoFit is toggled OFF so the live
 * preview falls back to the template's natural size.
 */
export function clearAutoFitScale(root) {
  if (!root) return;
  root.style.removeProperty(CSS_VAR_AUTO_FIT_SCALE);
}

/**
 * Manual-override detection. The hook calls this whenever font_size
 * changes; if it returns true, the hook flips autoFit to false on the
 * next save.
 *
 * Rule (per spec): ONLY a manual INCREASE turns auto-fit off. Decreases
 * (the user shrinking text) are treated as "the user is helping the
 * scaler" and auto-fit stays on.
 */
export function detectManualFontIncrease(prevFontSize, nextFontSize) {
  if (prevFontSize == null || nextFontSize == null) return false;
  if (typeof prevFontSize !== "number" || typeof nextFontSize !== "number") return false;
  // One-decimal noise tolerance (the sanitizer rounds to 0.1).
  return nextFontSize > prevFontSize + 0.05;
}

/* ── internal helpers ────────────────────────────────────────────── */

function readCssVarPx(root, varName) {
  if (!root || typeof window === "undefined") return null;
  const raw = window.getComputedStyle(root).getPropertyValue(varName).trim();
  if (!raw) return null;
  // Accept "10.5px" / "10.5" / "10.5pt".
  const num = parseFloat(raw);
  if (Number.isNaN(num)) return null;
  if (raw.endsWith("pt")) return num * (96 / 72); // pt -> px @ 96dpi
  return num;
}
