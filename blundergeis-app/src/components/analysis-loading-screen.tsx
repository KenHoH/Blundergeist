"use client";

import { useCallback, useEffect, useId, useRef, useState, type AnimationEvent } from "react";
import { useRouter } from "next/navigation";
import {
  CASTLE_SOURCES,
  STAGE_MESSAGES,
  cancelAnalysis,
  failAnalysis,
  finishAnalysisLeave,
  markAnalysisStage,
  retryAnalysis,
  useAnalysisLoading,
  type AnalysisLoadingState,
} from "@/lib/analysis-loading";
import { VampireSpinner } from "./vampire-spinner";

// Full-screen transition from Review PR to the chess analysis page: the
// animated castle under a light dark veil, with a heading, a spinner and the
// current preparation step in the exact centre. Mounted once in the root
// layout so it stays up across the route change; it is driven entirely by
// src/lib/analysis-loading.ts, which the landing form and the review page
// update as each real step starts and finishes. Styles: globals.css,
// "Analysis loading screen".

/**
 * If the review route still hasn't mounted after this long (castle/board
 * stages), navigation is assumed stuck and the error screen offers a reload.
 * A failure guard only: the screen never closes on a timer.
 */
const NAVIGATION_TIMEOUT_MS = 20_000;

/** Unmount even if the fade-out's animationend never arrives. */
const LEAVE_FALLBACK_MS = 1_500;

const SCROLL_KEYS = new Set([" ", "PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown"]);

type VisibleState = Exclude<AnalysisLoadingState, { phase: "idle" }>;

export function AnalysisLoadingScreen() {
  const state = useAnalysisLoading();
  if (state.phase === "idle") return null;
  return <LoadingScreen state={state} />;
}

function LoadingScreen({ state }: { state: VisibleState }) {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  // The first action on the error screen: "Try again", or "Back to home" when retrying can't help.
  const firstActionRef = useRef<HTMLButtonElement>(null);
  const [castleReady, setCastleReady] = useState(false);
  const titleId = useId();
  const statusId = useId();

  const { phase } = state;
  const stage = state.phase === "loading" ? state.stage : null;

  // "Awakening the castle" lasts until the backdrop is decoded. A failed
  // image ends it too: the screen still works on its dark base.
  const settleCastle = useCallback(() => {
    setCastleReady(true);
    markAnalysisStage("board");
  }, []);

  // A cached image can finish before React's onLoad is attached.
  useEffect(() => {
    if (imgRef.current?.complete) settleCastle();
  }, [settleCastle]);

  // Take focus, and keep the page underneath from scrolling or snapping
  // between sections while it's covered (overflow: hidden would drop the
  // scrollbar and shift the layout). Window listeners run after these.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    root.focus({ preventScroll: true });

    const block = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Tab") {
        trapFocus(root, e);
        return;
      }
      const onButton = e.target instanceof HTMLButtonElement;
      if (SCROLL_KEYS.has(e.key) && !(onButton && e.key === " ")) block(e);
    };
    root.addEventListener("wheel", block, { passive: false });
    root.addEventListener("touchmove", block, { passive: false });
    root.addEventListener("keydown", onKeyDown);
    return () => {
      root.removeEventListener("wheel", block);
      root.removeEventListener("touchmove", block);
      root.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  // Navigation watchdog: only while waiting for the review route to mount.
  useEffect(() => {
    if (stage !== "castle" && stage !== "board") return;
    const timer = window.setTimeout(() => {
      failAnalysis({
        title: "The chessboard didn't load",
        message: "The analysis page is taking too long to open. Check your connection and try again.",
      });
    }, NAVIGATION_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [stage]);

  // On error, put the keyboard on the way out.
  useEffect(() => {
    if (phase === "error") firstActionRef.current?.focus({ preventScroll: true });
  }, [phase]);

  useEffect(() => {
    if (phase !== "leaving") return;
    const timer = window.setTimeout(finishAnalysisLeave, LEAVE_FALLBACK_MS);
    return () => window.clearTimeout(timer);
  }, [phase]);

  const onAnimationEnd = (e: AnimationEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && e.animationName === "al-out") finishAnalysisLeave();
  };

  const goHome = () => {
    cancelAnalysis();
    router.push("/");
  };

  // While fading out, the work is done: keep showing the last step.
  const message = STAGE_MESSAGES[stage ?? "final"];

  return (
    <div
      ref={rootRef}
      className="al-screen"
      data-phase={phase}
      role={phase === "error" ? "alertdialog" : "dialog"}
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={statusId}
      aria-busy={phase === "loading"}
      tabIndex={-1}
      onAnimationEnd={onAnimationEnd}
    >
      {/* Out of the grid flow, so only .al-content is centred. The whole
          frame is shown; the space around it is filled by a blurred, dimmed
          still of the same scene, so the sides read as mist, not black bars. */}
      <div className="al-castle-frame" data-ready={castleReady || undefined}>
        {/* eslint-disable-next-line @next/next/no-img-element -- blurred decoration; nothing to optimise */}
        <img src={CASTLE_SOURCES.glow} alt="" className="al-castle-glow" decoding="async" draggable={false} />
        <picture className="al-castle-picture">
          {/* Reduced motion: the first frame, still. */}
          <source
            media="(prefers-reduced-motion: reduce)"
            srcSet={CASTLE_SOURCES.still}
            sizes={CASTLE_SOURCES.sizes}
          />
          <source type="image/webp" srcSet={CASTLE_SOURCES.animated} sizes={CASTLE_SOURCES.sizes} />
          <img
            ref={imgRef}
            src={CASTLE_SOURCES.fallback}
            alt=""
            className="al-castle"
            onLoad={settleCastle}
            onError={settleCastle}
            decoding="async"
            fetchPriority="high"
            draggable={false}
          />
        </picture>
      </div>
      <div className="al-scrim" aria-hidden="true" />

      <div className="al-content">
        {state.phase === "error" ? (
          <>
            <h2 id={titleId} className="al-title">
              {state.failure.title}
            </h2>
            <p id={statusId} className="al-error-message">
              {state.failure.message}
            </p>
            <div className="al-actions">
              {state.failure.retryable !== false && (
                <button ref={firstActionRef} type="button" onClick={retryAnalysis} className="rv-btn px-5 py-2.5 text-sm">
                  Try again
                </button>
              )}
              <button
                ref={state.failure.retryable === false ? firstActionRef : undefined}
                type="button"
                onClick={goHome}
                className={`${state.failure.retryable === false ? "rv-btn" : "rv-btn-ghost"} px-5 py-2.5 text-sm`}
              >
                Back to home
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 id={titleId} className="al-title">
              Preparing your chessboard
            </h2>
            <VampireSpinner className="al-spinner" />
            <p id={statusId} className="al-status" role="status">
              {/* Keyed so each new step fades in. */}
              <span key={message} className="al-status-text">
                {message}
              </span>
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/** Keep Tab and Shift+Tab inside the screen while it's modal. */
function trapFocus(root: HTMLElement, e: KeyboardEvent) {
  const focusable = Array.from(
    root.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])")
  );
  if (focusable.length === 0) {
    e.preventDefault();
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  const active = document.activeElement;
  if (e.shiftKey && (active === first || active === root)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && active === last) {
    e.preventDefault();
    first.focus();
  }
}
