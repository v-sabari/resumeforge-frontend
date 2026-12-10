/**
 * frontend/src/hooks/useAutoFit.js
 * --------------------------------
 * React hook that engages the auto-fit-to-single-page scaler on the
 * live preview root.
 *
 * Usage:
 *
 *   const previewRef = useRef(null);
 *   const { overflowed } = useAutoFit({
 *     rootRef: previewRef,
 *     enabled: resume.autoFit === true,
 *     pageHeightPx: PAGE_HEIGHT_PX,        // one printable page in CSS px
 *     fontSize: resume.fontSize,           // 10.5 baseline default
 *     layoutScale: resume.layoutScale,     // existing compress factor
 *     onManualFontIncrease: () => persistAutoFitFalse(resume.id),
 *   });
 *
 * Behaviour:
 *   - When `enabled` is true the hook attaches a ResizeObserver to the
 *     root, recomputes the scale on every observed resize AND whenever
 *     fontSize/layoutScale/content changes, and writes the chosen scale
 *     to the scoped CSS variable `--resume-auto-fit-scale`.
 *   - When the scaler hits the 8px floor and STILL does not fit, the
 *     hook returns `overflowed: true` so the UI can switch the preview
 *     container to "normal pagination" (no longer single-page).
 *   - When `enabled` is false the hook clears the override and detaches
 *     the observer; the preview falls back to template natural size.
 *   - Manual font increase detection: the hook watches fontSize for
 *     strict increases and calls `onManualFontIncrease()` so the parent
 *     can flip autoFit=false on the next save (spec: ONLY manual
 *     increase reactivates pagination).
 *
 * Preview == PDF parity: renderPdfHandler.jsx imports the SAME
 * computeAutoFitScale() from utils/autoFit.js, so the PDF render path
 * applies the identical factor the user verified on screen.
 */

import { useEffect, useRef, useState } from "react";
import {
  computeAutoFitScale,
  clearAutoFitScale,
  detectManualFontIncrease,
} from "../utils/autoFit.js";

const RESIZE_DEBOUNCE_MS = 60;

export function useAutoFit({
  rootRef,
  enabled,
  pageHeightPx,
  fontSize,
  layoutScale = 1.0,
  onManualFontIncrease,
}) {
  const [overflowed, setOverflowed] = useState(false);
  const [scale, setScale] = useState(1.0);
  const prevFontSizeRef = useRef(fontSize);
  const rafHandleRef = useRef(null);
  const lastComputeTsRef = useRef(0);

  // 1. Manual override detection — runs BEFORE the scaler so a manual
  //    font bump disables auto-fit on the same render that re-rendered
  //    the preview at the new size.
  useEffect(() => {
    if (!enabled) {
      prevFontSizeRef.current = fontSize;
      return;
    }
    if (detectManualFontIncrease(prevFontSizeRef.current, fontSize)) {
      if (typeof onManualFontIncrease === "function") {
        onManualFontIncrease();
      }
    }
    prevFontSizeRef.current = fontSize;
  }, [enabled, fontSize, onManualFontIncrease]);

  // 2. Scaler + ResizeObserver. Re-runs whenever enabled, pageHeightPx,
  //    fontSize, layoutScale change; the ResizeObserver picks up
  //    content edits (added/removed sections, longer bullets) without
  //    needing a dependency on each individual content field.
  useEffect(() => {
    const root = rootRef && rootRef.current;
    if (!root || typeof window === "undefined") return;

    if (!enabled) {
      clearAutoFitScale(root);
      setOverflowed(false);
      setScale(1.0);
      return;
    }

    if (typeof ResizeObserver === "undefined") {
      // Very old browser — fall back to a single compute. The scaler
      // still works for the initial paint; we just won't react to
      // mid-session content edits. PDF export uses the server-side
      // compute, so it is unaffected.
      runCompute(root, pageHeightPx, fontSize, layoutScale);
      return () => {};
    }

    const ro = new ResizeObserver(() => {
      scheduleCompute(root, pageHeightPx, fontSize, layoutScale);
    });
    ro.observe(root);

    // Also observe the document body for font loads (web fonts can
    // change measured heights after first paint).
    const bodyRo = new ResizeObserver(() => {
      scheduleCompute(root, pageHeightPx, fontSize, layoutScale);
    });
    if (document.body) bodyRo.observe(document.body);

    // Initial compute — don't wait for the first RO callback.
    scheduleCompute(root, pageHeightPx, fontSize, layoutScale);

    return () => {
      ro.disconnect();
      bodyRo.disconnect();
      if (rafHandleRef.current != null) {
        cancelAnimationFrame(rafHandleRef.current);
        rafHandleRef.current = null;
      }
    };
  }, [enabled, pageHeightPx, fontSize, layoutScale, rootRef]);

  function scheduleCompute(root, pageHeightPx, fontSize, layoutScale) {
    const now = performance.now();
    if (now - lastComputeTsRef.current < RESIZE_DEBOUNCE_MS) {
      // Replace any pending frame with a fresh one — we always want the
      // latest content to drive the next measurement.
      if (rafHandleRef.current != null) {
        cancelAnimationFrame(rafHandleRef.current);
      }
    }
    rafHandleRef.current = requestAnimationFrame(() => {
      rafHandleRef.current = null;
      lastComputeTsRef.current = performance.now();
      runCompute(root, pageHeightPx, fontSize, layoutScale);
    });
  }

  function runCompute(root, pageHeightPx, fontSize, layoutScale) {
    const result = computeAutoFitScale(root, pageHeightPx, {
      fontSize,
      layoutScale,
    });
    setScale(result.scale);
    setOverflowed(result.overflowed);
  }

  return { scale, overflowed };
}
