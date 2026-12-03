"use client";

import { useSyncExternalStore } from "react";

const MAX = 460;

/**
 * Height the review page needs besides the board itself on wide screens:
 * page padding and header above it, and the panel's theme picker, playback
 * controls and advantage graph below it. Keeps all of them in view together.
 */
const DESKTOP_CHROME_HEIGHT = 390;

/** Page and panel padding, eval bar and its gap, on narrow screens. */
const NARROW_CHROME_WIDTH = 112;

const LG = 1024;

function compute(): number {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (w >= LG) {
    // Side by side: fit the height, but never shrink past readable.
    return Math.round(Math.max(300, Math.min(MAX, h - DESKTOP_CHROME_HEIGHT)));
  }
  // Stacked: fit the width (phones), the page scrolls vertically.
  return Math.round(Math.max(232, Math.min(MAX, w - NARROW_CHROME_WIDTH)));
}

function subscribe(onChange: () => void) {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}

/** Board width in px for the review page, following the viewport. */
export function useBoardSize(): number {
  return useSyncExternalStore(subscribe, compute, () => MAX);
}
