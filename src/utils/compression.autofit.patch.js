/**
 * frontend/src/utils/compression.autofit.patch.js
 * -----------------------------------------------
 * Drop-in patch showing exactly where the existing
 * frontend/src/utils/compression.js hooks into the new auto-fit
 * feature. Apply these edits to your real compression.js; do NOT
 * replace the file wholesale (it has logic this patch deliberately
 * does not duplicate).
 *
 * The compress feature and the auto-fit feature are intentionally
 * SEPARATE:
 *   - Compress = the user has explicitly asked to fit the resume into N
 *     pages (N chosen up front). layoutScale is persisted.
 *   - Auto-fit = the user wants everything on ONE page no matter how
 *     much content they keep adding. autoFit flag is persisted; the
 *     scale itself is recomputed every render.
 *
 * They compose: when autoFit is on, the auto-fit scaler's output is
 * MULTIPLIED by the user's existing layoutScale. The hook already does
 * this (computeAutoFitScale takes layoutScale as an option); the only
 * job of this patch is to make sure compression.js EXPORTS the
 * constants the auto-fit path needs (MIN_SCALE / MAX_SCALE) so there
 * is one shared source of truth.
 */

// --- existing constants in compression.js --------------------------------
// export const MIN_SCALE = 0.72;
// export const MAX_SCALE = 1.35;

// --- new export to add at the bottom of compression.js -------------------
//
// The auto-fit scaler in utils/autoFit.js defines its own 8px floor
// independently (MIN_FONT_SIZE_PX), but it does NOT redefine the
// layout-scale bounds — it imports them from here so changing the
// professional-size ceiling in one place updates every consumer.
//
// After your edit, utils/autoFit.js should `import { MIN_SCALE, MAX_SCALE }
// from "./compression.js";` and use them in autoFitMinScale() instead of
// the hardcoded 0.5 fallback. (The patch below shows the suggested
// final form of autoFitMinScale.)

/*
export function autoFitMinScale(fontSize, layoutScale = 1.0) {
  const effective = (fontSize || BASE_FONT_SIZE_PX) * (layoutScale || 1.0);
  // The absolute floor: 8px body text, but never below MIN_SCALE so we
  // never contradict the compress feature's own readability cap.
  return Math.max(MIN_FONT_SIZE_PX / effective, MIN_SCALE);
}
*/
