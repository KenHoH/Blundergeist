"use client";

import { useEffect, type CSSProperties, type RefObject } from "react";

/**
 * Drives the entrance animations declared in markup (styles in globals.css,
 * "Entrance animations"):
 *
 *   data-enter="up | down | fade | scale | pop"   which animation
 *   data-enter-on="view"                           wait until it scrolls into view
 *   style={{ "--enter-delay": "120ms" }}           stagger
 *
 * Elements without data-enter-on play on first paint, straight from the
 * server HTML. Scroll-triggered elements stay invisible until an
 * IntersectionObserver sees them, then get data-entered and play once.
 *
 * Once an element's entrance has finished it gets data-enter-done, which
 * removes the animation. That keeps it from replaying when React's
 * <Activity> hides and shows the page again (display: none restarts CSS
 * animations), and hands opacity back to the element's own styles (e.g.
 * disabled:opacity-50).
 */
export function useEnterAnimations(rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const markDoneWhenFinished = (el: HTMLElement) => {
      // getAnimations() flushes styles, so it sees an animation started a moment ago.
      const entrances = (el.getAnimations?.() ?? []).filter(
        (a) => a instanceof CSSAnimation && a.animationName.startsWith("enter-")
      );
      Promise.all(entrances.map((a) => a.finished))
        .then(() => el.setAttribute("data-enter-done", ""))
        // Cancelled (element removed or hidden mid-animation): its next run marks it.
        .catch(() => {});
    };

    const pending = Array.from(root.querySelectorAll<HTMLElement>("[data-enter]:not([data-enter-done])"));
    const onLoad = pending.filter((el) => el.dataset.enterOn !== "view" || el.hasAttribute("data-entered"));
    const onView = pending.filter((el) => el.dataset.enterOn === "view" && !el.hasAttribute("data-entered"));

    onLoad.forEach(markDoneWhenFinished);

    const reveal = (el: HTMLElement) => {
      el.setAttribute("data-entered", "");
      markDoneWhenFinished(el);
    };

    if (typeof IntersectionObserver === "undefined") {
      onView.forEach(reveal);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          observer.unobserve(entry.target);
          reveal(entry.target as HTMLElement);
        }
      },
      // No negative bottom margin: a short element at the very end of the page
      // (the footer) must still count as visible once the page is scrolled to the bottom.
      { threshold: 0.15 }
    );
    onView.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [rootRef]);
}

/** Inline style for a staggered entrance delay. */
export function enterDelay(ms: number) {
  return { "--enter-delay": `${ms}ms` } as CSSProperties;
}
