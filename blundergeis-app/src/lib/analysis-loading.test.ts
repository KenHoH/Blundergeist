import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MIN_LOADING_MS,
  beginAnalysis,
  cancelAnalysis,
  completeAnalysis,
  failAnalysis,
  finishAnalysisLeave,
  getAnalysisLoadingState as current,
  markAnalysisStage,
  retryAnalysis,
  startAnalysisStage,
} from "./analysis-loading";

const HREF = "/review/facebook/react/28100";
const FAILURE = { title: "Pull request not found", message: "Check the URL." };

const stage = () => {
  const s = current();
  return s.phase === "loading" ? s.stage : null;
};

afterEach(() => {
  cancelAnalysis();
  vi.useRealTimers();
});

describe("analysis loading store", () => {
  it("starts at the castle stage and refuses a second start", () => {
    expect(beginAnalysis(HREF)).toBe(true);
    expect(current()).toEqual({ phase: "loading", stage: "castle", href: HREF });

    expect(beginAnalysis(HREF)).toBe(false);
    failAnalysis(FAILURE);
    expect(beginAnalysis(HREF)).toBe(false);
  });

  it("only moves stages forward", () => {
    beginAnalysis(HREF);
    markAnalysisStage("analysis");
    // The castle image finishing after the review page mounted must not regress.
    markAnalysisStage("board");
    expect(stage()).toBe("analysis");
    markAnalysisStage("position");
    markAnalysisStage("final");
    expect(stage()).toBe("final");
  });

  it("ignores stage reports when nothing is loading", () => {
    markAnalysisStage("final");
    expect(current().phase).toBe("idle");

    beginAnalysis(HREF);
    failAnalysis(FAILURE);
    markAnalysisStage("board");
    expect(current().phase).toBe("error");
  });

  it("opens at a later stage for a direct visit or a page-level retry", () => {
    startAnalysisStage("analysis");
    expect(stage()).toBe("analysis");
  });

  it("stays up for the minimum time when the work finishes sooner", () => {
    vi.useFakeTimers();
    beginAnalysis(HREF);
    vi.advanceTimersByTime(800);
    completeAnalysis();
    expect(stage()).toBe("final");
    // Done: a late failure can't take over while it waits.
    failAnalysis(FAILURE);
    vi.advanceTimersByTime(MIN_LOADING_MS - 800 - 1);
    expect(current().phase).toBe("loading");
    vi.advanceTimersByTime(1);
    expect(current().phase).toBe("leaving");
  });

  it("closes at once when loading took longer than the minimum", () => {
    vi.useFakeTimers();
    beginAnalysis(HREF);
    vi.advanceTimersByTime(MIN_LOADING_MS + 500);
    completeAnalysis();
    expect(current().phase).toBe("leaving");
  });

  it("cancel while waiting out the minimum stops the pending close", () => {
    vi.useFakeTimers();
    beginAnalysis(HREF);
    completeAnalysis();
    cancelAnalysis();
    expect(beginAnalysis(HREF)).toBe(true);
    vi.advanceTimersByTime(MIN_LOADING_MS - 1);
    expect(current().phase).toBe("loading");
  });

  it("fades out on completion, then goes idle", () => {
    vi.useFakeTimers();
    beginAnalysis(HREF);
    vi.advanceTimersByTime(MIN_LOADING_MS);
    completeAnalysis();
    expect(current().phase).toBe("leaving");
    // A late failure after completion is ignored.
    failAnalysis(FAILURE);
    expect(current().phase).toBe("leaving");
    finishAnalysisLeave();
    expect(current().phase).toBe("idle");
  });

  it("retries through the failed step's handler", () => {
    const onRetry = vi.fn();
    beginAnalysis(HREF);
    markAnalysisStage("analysis");
    failAnalysis(FAILURE, onRetry);
    expect(current()).toEqual({ phase: "error", failure: FAILURE, href: HREF });

    retryAnalysis();
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(stage()).toBe("analysis");

    // A second click on a stale Retry does nothing.
    retryAnalysis();
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("cancel hides it immediately from any phase", () => {
    beginAnalysis(HREF);
    failAnalysis(FAILURE, vi.fn());
    cancelAnalysis();
    expect(current().phase).toBe("idle");
    expect(beginAnalysis(HREF)).toBe(true);
  });
});
