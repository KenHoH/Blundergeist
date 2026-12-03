"use client";

import { useEffect, type RefObject } from "react";

/**
 * Section-by-section scrolling for mouse and keyboard on the landing page.
 * One wheel gesture or key press glides to the next `.snap-section` with a
 * slow ease-in-out, instead of the browser's fast native snap. A section
 * taller than the screen gets extra stops (its bottom edge, and more if it's
 * much taller), so it glides too instead of switching to plain scrolling.
 *
 * Off for touch-first devices (they keep native CSS snapping, see
 * globals.css) and with reduced motion (plain scrolling).
 */

const SECTION = ".snap-section";
// Wheel events closer together than this belong to the same gesture
// (trackpad inertia, a fast-spun wheel) and move at most one section.
const GESTURE_GAP_MS = 200;
const EDGE = 2;

const NEXT_KEYS = new Set(["PageDown", "ArrowDown", " "]);
const PREV_KEYS = new Set(["PageUp", "ArrowUp"]);

// Slow start, long soft landing: closer to a physical glide than a symmetric curve.
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
// About a second for a full screen, quicker for a short nudge to an edge.
const durationFor = (distance: number) => Math.min(1100, 300 + distance * 1.1);

function isTyping(el: Element | null) {
  return (
    el instanceof HTMLElement &&
    (el.isContentEditable || el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT")
  );
}

export function useSectionScroll(rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const fine = window.matchMedia("(pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const html = document.documentElement;

    let frame = 0;
    let animating = false;
    let lastWheel = 0;
    let gestureUsed = false;

    const enabled = () => fine.matches && !reduced.matches;
    // The intro overlay owns scrolling while it plays.
    const introPlaying = () => {
      const intro = html.getAttribute("data-intro");
      return intro === "playing" || intro === "revealing";
    };

    /**
     * Every scroll position a step can land on, in order: the top of each
     * section and, for a section taller than the screen, its bottom edge
     * (plus a stop roughly every screen in between if it's much taller). On
     * the landing page that's three stops: the hero, then features with how
     * it works, then how it works with scoring and data.
     */
    const stops = () => {
      const vh = window.innerHeight;
      const max = html.scrollHeight - vh;
      const out: number[] = [];
      for (const el of root.querySelectorAll<HTMLElement>(SECTION)) {
        const top = el.getBoundingClientRect().top + window.scrollY;
        const end = top + el.offsetHeight - vh; // bottom edge on screen
        out.push(top);
        if (end > top + EDGE) {
          const legs = Math.ceil((end - top) / (vh * 0.85));
          for (let k = 1; k <= legs; k++) out.push(top + ((end - top) * k) / legs);
        }
      }
      return out.map((s) => Math.min(max, Math.max(0, Math.round(s))));
    };

    /** The next stop in `dir` from here, or null at either end of the page. */
    const targetFor = (dir: 1 | -1): number | null => {
      const y = window.scrollY;
      const list = stops();
      const target = dir === 1 ? list.find((s) => s > y + EDGE) : list.findLast((s) => s < y - EDGE);
      return target ?? null;
    };

    const glideTo = (target: number) => {
      const start = window.scrollY;
      const distance = target - start;
      if (Math.abs(distance) < 1) return;
      cancelAnimationFrame(frame);
      const duration = durationFor(Math.abs(distance));
      const t0 = performance.now();
      animating = true;
      // Smooth scroll-behavior would make each scrollTo animate on its own.
      html.style.scrollBehavior = "auto";
      const step = (now: number) => {
        const t = Math.min(1, (now - t0) / duration);
        window.scrollTo(0, start + distance * ease(t));
        if (t < 1) frame = requestAnimationFrame(step);
        else {
          animating = false;
          html.style.scrollBehavior = "";
        }
      };
      frame = requestAnimationFrame(step);
    };

    const go = (dir: 1 | -1, e: Event) => {
      const target = targetFor(dir);
      if (target === null) return false;
      e.preventDefault();
      glideTo(target);
      return true;
    };

    const onWheel = (e: WheelEvent) => {
      if (!enabled() || e.defaultPrevented || e.ctrlKey || introPlaying()) return;
      if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      const now = performance.now();
      const sameGesture = now - lastWheel < GESTURE_GAP_MS;
      lastWheel = now;
      if (animating || (sameGesture && gestureUsed)) {
        e.preventDefault();
        return;
      }
      if (e.deltaY === 0) return;
      gestureUsed = go(e.deltaY > 0 ? 1 : -1, e);
    };

    const onKey = (e: KeyboardEvent) => {
      if (!enabled() || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || introPlaying()) return;
      if (isTyping(document.activeElement)) return;
      if (e.key === " " && document.activeElement instanceof HTMLButtonElement) return;
      let dir: 1 | -1 | 0 = 0;
      if (e.key === " " && e.shiftKey) dir = -1;
      else if (NEXT_KEYS.has(e.key)) dir = 1;
      else if (PREV_KEYS.has(e.key)) dir = -1;
      else if (e.key === "Home" || e.key === "End") {
        e.preventDefault();
        glideTo(e.key === "Home" ? 0 : html.scrollHeight - window.innerHeight);
        return;
      }
      if (!dir) return;
      if (animating) {
        e.preventDefault();
        return;
      }
      go(dir, e);
    };

    // Grabbing the scrollbar or touching the screen takes over from a glide.
    const stop = () => {
      if (!animating) return;
      cancelAnimationFrame(frame);
      animating = false;
      html.style.scrollBehavior = "";
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", stop);
    window.addEventListener("touchstart", stop, { passive: true });
    return () => {
      stop();
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", stop);
      window.removeEventListener("touchstart", stop);
    };
  }, [rootRef]);
}
