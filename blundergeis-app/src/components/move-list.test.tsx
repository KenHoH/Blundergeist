// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { MoveList } from "./move-list";
import type { ExplainBudgetState, ExplainStatus } from "@/hooks/use-explain-budget";
import type { ReviewMove } from "@/types/review";
import sample from "@/mocks/sample-review.json";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// The demo PR: commit 6 is an Inaccuracy, commit 8 the Blunder (the worst).
const moves = sample.moves as ReviewMove[];
const INACCURACY = moves[5];

let container: HTMLDivElement;
let root: Root;
let requestExplanation: Mock<(commitSha: string) => Promise<void>>;
let onSelectMove: Mock<(index: number) => void>;

function explainState(statuses: Record<string, ExplainStatus> = {}): ExplainBudgetState {
  return { used: 0, exhausted: false, statuses, fetchBudget: async () => {}, requestExplanation };
}

function render(statuses: Record<string, ExplainStatus> = {}) {
  act(() =>
    root.render(
      <MoveList
        moves={moves}
        currentIndex={1}
        explain={explainState(statuses)}
        explainEnabled
        onSelectMove={onSelectMove}
      />
    )
  );
}

const byText = (text: string) =>
  [...container.querySelectorAll("*")].find(
    (el) => el.children.length === 0 && el.textContent?.trim() === text
  ) as HTMLElement | undefined;

const button = (text: string) =>
  [...container.querySelectorAll("button")].find((b) => b.textContent?.includes(text));

/** The "Why ▾" toggle of the commit at 1-based position `pos`. */
const whyToggle = (pos: number) =>
  container.querySelector<HTMLButtonElement>(`[data-move-position="${pos}"] button[aria-expanded]`)!;

beforeEach(() => {
  requestExplanation = vi.fn<(commitSha: string) => Promise<void>>(async () => {});
  onSelectMove = vi.fn<(index: number) => void>();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("MoveList: clicking in the Commits panel moves the board", () => {
  it("clicking a commit box moves the board to that commit", () => {
    render();
    act(() => byText(moves[3].commitMessage)!.click());
    expect(onSelectMove).toHaveBeenCalledWith(4);
  });

  it("every commit box is clickable", () => {
    render();
    moves.forEach((m, i) => {
      act(() => byText(m.commitMessage)!.click());
      expect(onSelectMove).toHaveBeenLastCalledWith(i + 1);
    });
  });

  it("clicking the PR Overview row goes back to the start", () => {
    render();
    act(() => byText("PR Overview (Initial State)")!.click());
    expect(onSelectMove).toHaveBeenCalledWith(0);
  });

  it("Jump to worst moves the board to the worst commit", () => {
    render();
    act(() => button("Jump to worst")!.click());
    expect(onSelectMove).toHaveBeenCalledWith(8);
  });

  it("Why ▾ opens a commit's details without moving the board", () => {
    render();
    act(() => whyToggle(6).click());
    expect(whyToggle(6).getAttribute("aria-expanded")).toBe("true");
    expect(onSelectMove).not.toHaveBeenCalled();
  });

  it("Explain this commit with AI asks for that commit's explanation in place", () => {
    render();
    act(() => whyToggle(6).click());
    act(() => button("Explain this commit with AI")!.click());
    expect(requestExplanation).toHaveBeenCalledWith(INACCURACY.commitSha);
    expect(onSelectMove).not.toHaveBeenCalled();
  });

  it("shows that the AI is working while that commit's explanation loads", () => {
    render({ [INACCURACY.commitSha]: { state: "loading" } });
    act(() => whyToggle(6).click());
    const asking = button("Asking the AI");
    expect(asking).toBeDefined();
    expect(asking!.disabled).toBe(true);
  });
});
