// @vitest-environment jsdom
import React, { act, useEffect } from "react";
import { createRoot, Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useReviewPlayer, REPLY_DELAY_MS } from "./use-review-player";
import type { ReviewMove } from "@/types/review";

// One shared mock: every call lands in the same vi.fn().
const playSoundMock = vi.fn();
vi.mock("./use-chess-sounds", () => ({
  useChessSounds: () => ({ playSound: playSoundMock }),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// The reply's soundType is distinct from the commit's ("capture" vs "move")
// so assertions can tell the two sounds apart.
const mv = (i: number, reply: boolean): ReviewMove => ({
  index: i,
  commitSha: `sha${i}`,
  commitMessage: `c${i}`,
  label: "Good",
  evalScore: 0,
  reason: "",
  filesOmitted: 0,
  linesTruncated: 0,
  fen: `w${i}`,
  san: `W${i}`,
  fromSquare: "a2",
  toSquare: "a3",
  soundType: "move",
  reply: reply
    ? { fen: `r${i}`, san: `B${i}`, fromSquare: "h7", toSquare: "h6", soundType: "capture" }
    : undefined,
});

const moves = [mv(1, true), mv(2, true), mv(3, false)];

let container: HTMLDivElement;
let root: Root;
let player: ReturnType<typeof useReviewPlayer> | null = null;

function PlayerHarness() {
  const result = useReviewPlayer(moves, 1600, "start");
  useEffect(() => {
    player = result;
  });
  return null;
}

beforeEach(() => {
  vi.useFakeTimers();
  playSoundMock.mockClear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
  player = null;
});

function render() {
  act(() => root.render(<PlayerHarness />));
  return player!;
}

/** The hook's return value from the latest render (state updates re-render). */
const cur = () => player!;

describe("useReviewPlayer: Black's reply", () => {
  it("exports REPLY_DELAY_MS = 600", () => {
    expect(REPLY_DELAY_MS).toBe(600);
  });

  it("nextMove shows the White move first, then Black's reply after REPLY_DELAY_MS", () => {
    render();
    act(() => cur().nextMove());
    expect(cur().currentFen).toBe("w1");
    expect(cur().replyShown).toBe(false);
    expect(cur().replyBoardMove).toBeNull();
    expect(cur().lastBoardMove).toEqual({ from: "a2", to: "a3" });

    act(() => vi.advanceTimersByTime(599));
    expect(cur().currentFen).toBe("w1");

    act(() => vi.advanceTimersByTime(1));
    expect(cur().currentFen).toBe("r1");
    expect(cur().replyBoardMove).toEqual({ from: "h7", to: "h6" });
    expect(cur().lastBoardMove).toEqual({ from: "a2", to: "a3" });
  });

  it("plays the reply's sound once the reply appears", () => {
    render();
    playSoundMock.mockClear();
    act(() => cur().nextMove());
    // Only the commit's White-move sound so far.
    expect(playSoundMock).toHaveBeenCalledTimes(1);
    expect(playSoundMock).toHaveBeenLastCalledWith("move");
    act(() => vi.advanceTimersByTime(600));
    expect(cur().currentFen).toBe("r1");
    expect(playSoundMock).toHaveBeenLastCalledWith("capture");
  });

  it("goToMove shows the settled reply without playing the reply's sound", () => {
    render();
    playSoundMock.mockClear();
    act(() => cur().goToMove(2));
    expect(cur().currentFen).toBe("r2");
    expect(playSoundMock).not.toHaveBeenCalledWith("capture");
  });

  it("prevMove lands on the earlier commit with its reply already played", () => {
    render();
    act(() => cur().nextMove());
    act(() => vi.runAllTimers());
    act(() => cur().nextMove());
    act(() => vi.runAllTimers());
    act(() => cur().prevMove());
    expect(cur().currentFen).toBe("r1");
  });

  it("goToMove jumps straight to the settled position", () => {
    render();
    act(() => cur().goToMove(2));
    expect(cur().currentFen).toBe("r2");
  });

  it("lastMove on a commit without a reply shows its White move", () => {
    render();
    act(() => cur().lastMove());
    expect(cur().currentFen).toBe("w3");
    expect(cur().replyBoardMove).toBeNull();
    act(() => vi.runAllTimers());
    expect(cur().currentFen).toBe("w3");
  });

  it("navigating before the reply plays cancels it", () => {
    render();
    act(() => cur().nextMove());
    act(() => vi.advanceTimersByTime(300));
    act(() => cur().nextMove());
    expect(cur().currentFen).toBe("w2");
    act(() => vi.advanceTimersByTime(300));
    expect(cur().currentFen).toBe("w2");
    act(() => vi.advanceTimersByTime(300));
    expect(cur().currentFen).toBe("r2");
  });
});
