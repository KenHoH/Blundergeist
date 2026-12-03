/**
 * State for the full-screen loading screen shown between pressing Review PR
 * and the chess analysis page being ready (src/components/analysis-loading-screen.tsx).
 *
 * It is a module-level store rather than component state because the work it
 * tracks spans two routes: the landing form starts it, and the review page,
 * which mounts after navigation, drives it to completion. The screen itself
 * is mounted once in the root layout, so it survives the route change.
 *
 * Each stage is a real step, reported by the code doing that step:
 *   castle   – the castle backdrop is downloading/decoding (the screen)
 *   board    – navigating to the review route and loading its code
 *   analysis – /api/review is fetching and scoring the PR's commits (review page)
 *   position – the payload is in: building the board and decoding piece images
 *   final    – everything is in the DOM: waiting for fonts and the first paint
 * Stages only move forward within one attempt, so a late report from a step
 * that finished out of order never sends the message backwards.
 */

import { useSyncExternalStore } from "react";

export type AnalysisStage = "castle" | "board" | "analysis" | "position" | "final";

const STAGE_ORDER: readonly AnalysisStage[] = ["castle", "board", "analysis", "position", "final"];

export const STAGE_MESSAGES: Record<AnalysisStage, string> = {
  castle: "Awakening the castle...",
  board: "Summoning the chessboard...",
  analysis: "Initializing chess analysis...",
  position: "Preparing the game position...",
  final: "Almost ready...",
};

export interface AnalysisFailure {
  title: string;
  message: string;
  /**
   * Whether "Try again" can help. False for a final answer (e.g. the PR is
   * too small to review): the screen then offers only "Back to home".
   * Defaults to true.
   */
  retryable?: boolean;
}

export type AnalysisLoadingState =
  | { phase: "idle" }
  | { phase: "loading"; stage: AnalysisStage; href: string | null }
  | { phase: "error"; failure: AnalysisFailure; href: string | null }
  /** Fading out over the ready page; becomes idle when the fade ends. */
  | { phase: "leaving" };

/**
 * The castle backdrop: a 1920x1080 pixel-art loop (80 frames, 8 s), encoded
 * as lossless WebP (smaller than the GIF, and no blur on the pixel blocks)
 * at 1x and, for 4K and high-density screens, 2x scaled with nearest-neighbour.
 */
export const CASTLE_SOURCES = {
  animated: "/img/castle/castle.webp 1920w, /img/castle/castle@2x.webp 3840w",
  still: "/img/castle/castle-still.png 1920w, /img/castle/castle-still@2x.png 3840w",
  /** Only for browsers without WebP: the original GIF. */
  fallback: "/img/castle/castle.gif",
  /** Its blurred version fills the space around the frame. */
  glow: "/img/castle/castle-still.png",
  /**
   * Drawn width: the whole frame fitted to the screen, but never less than
   * 55% of the screen's height tall (phones). Matches .al-castle-picture.
   */
  sizes: "max(min(100vw, 177.8vh), 97.8vh)",
} as const;

let state: AnalysisLoadingState = { phase: "idle" };
/**
 * The screen stays up at least this long once it opens, even when the review
 * is ready sooner (a cached PR), so it reads as a deliberate transition
 * rather than a flash. Slower loads close as soon as they are ready.
 */
export const MIN_LOADING_MS = 3000;

let retryHandler: (() => void) | null = null;
/** When the screen last opened from idle (Date.now()). */
let shownAt = 0;
/** The work is done but the minimum time isn't up yet. */
let completeTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function setState(next: AnalysisLoadingState) {
  if (completeTimer !== null && next.phase !== "loading") {
    clearTimeout(completeTimer);
    completeTimer = null;
  }
  // Opening the screen (not a retry from its own error state) starts the clock.
  if (next.phase === "loading" && (state.phase === "idle" || state.phase === "leaving")) {
    shownAt = Date.now();
  }
  state = next;
  listeners.forEach((listener) => listener());
}

function currentHref() {
  return typeof window === "undefined" ? null : window.location.pathname;
}

/**
 * Start from the landing form. Returns false (and changes nothing) while an
 * analysis is already loading or showing an error, so a second click, an
 * Enter key repeat or a double submit can't start a second request.
 */
export function beginAnalysis(href: string): boolean {
  if (state.phase === "loading" || state.phase === "error") return false;
  retryHandler = null;
  setState({ phase: "loading", stage: "castle", href });
  return true;
}

/**
 * Report that a stage has started. Only moves a screen that is loading, and
 * only forward; otherwise does nothing (a late report after an error, a
 * cancel or completion must not bring the screen back).
 */
export function markAnalysisStage(stage: AnalysisStage) {
  if (state.phase !== "loading") return;
  if (STAGE_ORDER.indexOf(stage) > STAGE_ORDER.indexOf(state.stage)) {
    setState({ ...state, stage });
  }
}

/**
 * Like markAnalysisStage, but opens the screen at this stage when it isn't
 * loading: a direct visit to a review URL, or a retry from the review page.
 */
export function startAnalysisStage(stage: AnalysisStage) {
  if (state.phase === "loading") {
    markAnalysisStage(stage);
    return;
  }
  const href = state.phase === "error" ? state.href : currentHref();
  setState({ phase: "loading", stage, href });
}

/**
 * Everything is ready: fade the screen out over the page, once it has been
 * up for MIN_LOADING_MS. Until then it waits on "Almost ready...".
 */
export function completeAnalysis() {
  if (state.phase !== "loading" || completeTimer !== null) return;
  retryHandler = null;
  const remaining = shownAt + MIN_LOADING_MS - Date.now();
  if (remaining <= 0) {
    setState({ phase: "leaving" });
    return;
  }
  markAnalysisStage("final");
  completeTimer = setTimeout(() => {
    completeTimer = null;
    if (state.phase === "loading") setState({ phase: "leaving" });
  }, remaining);
}

/**
 * Preparation failed. `onRetry` restarts the failed step; without one, Retry
 * reloads the target URL (used when navigation itself never completed).
 */
export function failAnalysis(failure: AnalysisFailure, onRetry: (() => void) | null = null) {
  // Ignored once complete, including while only waiting out the minimum time.
  if (state.phase === "idle" || state.phase === "leaving" || completeTimer !== null) return;
  retryHandler = onRetry;
  setState({ phase: "error", failure, href: state.href });
}

/** The Retry button on the error screen. */
export function retryAnalysis() {
  if (state.phase !== "error") return;
  const { href } = state;
  const handler = retryHandler;
  retryHandler = null;
  if (handler) {
    setState({ phase: "loading", stage: "analysis", href });
    handler();
  } else if (href) {
    setState({ phase: "loading", stage: "board", href });
    window.location.assign(href);
  }
}

/** Hide immediately: the page that started it went away, or the user left. */
export function cancelAnalysis() {
  retryHandler = null;
  if (state.phase !== "idle") setState({ phase: "idle" });
}

/** The fade-out finished. */
export function finishAnalysisLeave() {
  if (state.phase === "leaving") setState({ phase: "idle" });
}

let warmed = false;

/**
 * Start downloading the backdrop before it's needed (the form calls this when
 * the user reaches for the input), so the castle is usually already there
 * when the screen opens. Fetches only the version the screen will show.
 */
export function warmAnalysisBackdrop() {
  if (warmed || typeof window === "undefined") return;
  warmed = true;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  // Same srcset and sizes as the screen, so the browser fetches the same file.
  const img = new Image();
  img.decoding = "async";
  img.sizes = CASTLE_SOURCES.sizes;
  img.srcset = reduce ? CASTLE_SOURCES.still : CASTLE_SOURCES.animated;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The current state, outside React. */
export const getAnalysisLoadingState = (): AnalysisLoadingState => state;

const getSnapshot = getAnalysisLoadingState;
const SERVER_STATE: AnalysisLoadingState = { phase: "idle" };
const getServerSnapshot = () => SERVER_STATE;

export function useAnalysisLoading(): AnalysisLoadingState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** Resolves once every image is downloaded and decoded; failures are ignored. */
export function preloadImages(srcs: readonly string[]): Promise<void> {
  return Promise.all(
    srcs.map((src) => {
      const img = new Image();
      img.src = src;
      return img.decode().catch(() => undefined);
    })
  ).then(() => undefined);
}
