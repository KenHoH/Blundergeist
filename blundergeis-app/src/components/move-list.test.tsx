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
const WORST = moves[7];
const INACCURACY = moves[5];

let container: HTMLDivElement;
let root: Root;
let requestExplanation: Mock<(commitSha: string) => Promise<void>>;
const scrollTo = vi.fn();

function explainState(statuses: Record<string, ExplainStatus> = {}): ExplainBudgetState {
  return { used: 0, exhausted: false, statuses, fetchBudget: async () => {}, requestExplanation };
}

function render(statuses: Record<string, ExplainStatus> = {}) {
  act(() =>
    root.render(
      <MoveList moves={moves} currentIndex={1} explain={explainState(statuses)} explainEnabled />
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
  scrollTo.mockClear();
  HTMLElement.prototype.scrollTo = scrollTo as unknown as HTMLElement["scrollTo"];
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("MoveList: the board moves only with the board controls", () => {
  it("commit rows are not buttons, so clicking one can't move the board", () => {
    render();
    for (const m of moves) {
      const message = byText(m.commitMessage);
      expect(message, m.commitMessage).toBeDefined();
      expect(message!.closest("button")).toBeNull();
    }
  });

  it("the PR Overview row is not a button", () => {
    render();
    expect(byText("PR Overview (Initial State)")!.closest("button")).toBeNull();
  });

  it("Jump to worst opens the worst commit's details in the list and scrolls to it", () => {
    render();
    expect(whyToggle(8).getAttribute("aria-expanded")).toBe("false");

    act(() => button("Jump to worst")!.click());

    expect(whyToggle(8).getAttribute("aria-expanded")).toBe("true");
    expect(container.textContent).toContain(`Why ${WORST.label}:`);
    expect(scrollTo).toHaveBeenCalled();
  });

  it("Explain this commit with AI asks for that commit's explanation in place", () => {
    render();
    act(() => whyToggle(6).click());
    act(() => button("Explain this commit with AI")!.click());
    expect(requestExplanation).toHaveBeenCalledWith(INACCURACY.commitSha);
  });

  it("shows that the AI is working while that commit's explanation loads", () => {
    render({ [INACCURACY.commitSha]: { state: "loading" } });
    act(() => whyToggle(6).click());
    const asking = button("Asking the AI");
    expect(asking).toBeDefined();
    expect(asking!.disabled).toBe(true);
  });
});
