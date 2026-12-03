"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type AnimationEvent, type CSSProperties } from "react";
import { INTRO_ATTR, INTRO_STORAGE_KEY } from "./pumpkin-intro-boot";
import { playPumpkinLaugh } from "./pumpkin-laugh";

// One-time Halloween intro: the pumpkin artwork plays its 8 frames once
// (dark → blazing → dark), filling most of the screen, then the black veil
// lifts off the site. Timing lives in globals.css ("Pumpkin intro").
//
// The frames are the original animated GIF's, upscaled to 1920px (Lanczos +
// light sharpening) and saved as WebP. They are stacked and each one fades in
// over the one before, so the 8 frames play as continuous motion rather than
// the GIF's 4fps steps. Playback starts only once every frame is decoded.
//
// Whether it plays is decided before the first paint by the inline script in
// pumpkin-intro-boot.ts, which writes the decision to <html data-intro>. This
// component reads that attribute as an external store, so the server HTML
// (overlay present) hydrates cleanly and returning visitors, hidden by CSS
// from the first frame, simply unmount it.

const FRAME_SRCS = Array.from({ length: 8 }, (_, i) => `/img/halloween/pumpkin-intro/${i}.webp`);

/** Skip the intro rather than hold a black screen if the frames are slow to arrive. */
const LOAD_TIMEOUT_MS = 1200;

/** Stop waiting for animationend this long after playback starts (CSS total is ~1.8s). */
const FALLBACK_MS = 3000;

/** Keys that would scroll the page behind the overlay. */
const SCROLL_KEYS = new Set([" ", "PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

const root = () => document.documentElement;

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(root(), { attributes: true, attributeFilter: [INTRO_ATTR] });
  return () => observer.disconnect();
}

function isActive() {
  const state = root().getAttribute(INTRO_ATTR);
  return state === "playing" || state === "revealing";
}

// Server HTML always carries the overlay; CSS hides it unless the boot script said "playing".
const isActiveOnServer = () => true;

function setIntroState(state: "revealing" | "done") {
  root().setAttribute(INTRO_ATTR, state);
}

export interface PumpkinIntroProps {
  /** Called once when the intro has finished and the site is fully revealed. */
  onComplete?: () => void;
}

export function PumpkinIntro({ onComplete }: PumpkinIntroProps) {
  const active = useSyncExternalStore(subscribe, isActive, isActiveOnServer);
  const [ready, setReady] = useState(false);
  const frameRefs = useRef<(HTMLImageElement | null)[]>([]);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  });

  const finish = useCallback(() => {
    if (!isActive()) return;
    setIntroState("done");
    onCompleteRef.current?.();
  }, []);

  useEffect(() => {
    if (!active) return;

    try {
      sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
    } catch {
      // Storage blocked mid-session: the intro just may play again on reload.
    }

    // Lock the site underneath. The overlay itself swallows every pointer
    // event; keyboard focus is kept off the page by refusing Tab. (Not the
    // `inert` attribute: the page may still be hydrating, and React would
    // flag the extra attribute as a hydration mismatch.)
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      document.activeElement.blur();
    }

    // Block scrolling without toggling overflow, so the scrollbar never
    // appears or disappears and the page doesn't shift sideways on reveal.
    const preventScroll = (e: Event) => e.preventDefault();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      else if (e.key === "Tab" || SCROLL_KEYS.has(e.key)) e.preventDefault();
    };
    window.addEventListener("wheel", preventScroll, { passive: false });
    window.addEventListener("touchmove", preventScroll, { passive: false });
    window.addEventListener("keydown", onKeyDown);

    // Start the timeline only once every frame is decoded; give up quietly
    // if a frame fails or they take too long.
    let cancelled = false;
    const loadTimer = window.setTimeout(finish, LOAD_TIMEOUT_MS);
    Promise.all(frameRefs.current.map((img) => img?.decode())).then(
      () => {
        if (cancelled) return;
        window.clearTimeout(loadTimer);
        setReady(true);
      },
      () => {
        if (!cancelled) finish();
      }
    );

    return () => {
      cancelled = true;
      window.clearTimeout(loadTimer);
      window.removeEventListener("wheel", preventScroll);
      window.removeEventListener("touchmove", preventScroll);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [active, finish]);

  // In case animationend never arrives (e.g. styles failed to load).
  useEffect(() => {
    if (!active || !ready) return;
    const fallback = window.setTimeout(finish, FALLBACK_MS);
    return () => window.clearTimeout(fallback);
  }, [active, ready, finish]);

  // The pumpkin laughs as it lights up. Browsers block sound until the
  // visitor has interacted with the site, so if it can't play straight away
  // it plays on the first click, tap or key press during the intro instead
  // (not Escape, which skips the intro). The laugh outlives the overlay and
  // finishes over the revealed page.
  useEffect(() => {
    if (!active || !ready) return;
    let waiting = false;
    const onGesture = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key === "Escape") return;
      removeGestureListeners();
      void playPumpkinLaugh();
    };
    const removeGestureListeners = () => {
      if (!waiting) return;
      waiting = false;
      window.removeEventListener("pointerdown", onGesture, true);
      window.removeEventListener("keydown", onGesture, true);
    };
    let cancelled = false;
    void playPumpkinLaugh().then((played) => {
      if (played || cancelled || !isActive()) return;
      waiting = true;
      window.addEventListener("pointerdown", onGesture, true);
      window.addEventListener("keydown", onGesture, true);
    });
    // Cleanup also runs when the intro ends, so a late click never laughs.
    return () => {
      cancelled = true;
      removeGestureListeners();
    };
  }, [active, ready]);

  if (!active) return null;

  const onAnimationStart = (e: AnimationEvent<HTMLDivElement>) => {
    // The veil starts lifting: let the landing page's entrance animations run under it.
    if (e.target === e.currentTarget && e.animationName === "pumpkin-intro-out") setIntroState("revealing");
  };
  const onAnimationEnd = (e: AnimationEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && e.animationName === "pumpkin-intro-out") finish();
  };

  return (
    <div
      className="pumpkin-intro"
      data-ready={ready ? "" : undefined}
      aria-hidden="true"
      onAnimationStart={onAnimationStart}
      onAnimationEnd={onAnimationEnd}
    >
      <div className="pumpkin-intro__frame">
        {FRAME_SRCS.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element -- pre-sized animation frames, must stay unoptimised
          <img
            key={src}
            ref={(el) => {
              frameRefs.current[i] = el;
            }}
            className="pumpkin-intro__layer"
            style={{ "--pi-i": i } as CSSProperties}
            src={src}
            alt=""
            width={1920}
            height={1274}
            decoding="async"
            fetchPriority="high"
            draggable={false}
          />
        ))}
      </div>
    </div>
  );
}
