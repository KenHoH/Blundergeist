// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EvalSparkline } from "./eval-sparkline";
import type { ReviewMove } from "@/types/review";
import sample from "@/mocks/sample-review.json";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("EvalSparkline", () => {
  it("graph dots don't look or act clickable: the board moves only with the board controls", () => {
    const onSelectMove = vi.fn();
    act(() =>
      root.render(
        <EvalSparkline
          moves={sample.moves as ReviewMove[]}
          currentIndex={2}
          // @ts-expect-error The graph no longer navigates, so it takes no onSelectMove.
          onSelectMove={onSelectMove}
        />
      )
    );
    const dots = container.querySelectorAll("circle");
    expect(dots.length).toBeGreaterThan(0);
    dots.forEach((dot) => act(() => dot.dispatchEvent(new MouseEvent("click", { bubbles: true }))));
    expect(onSelectMove).not.toHaveBeenCalled();
    expect(container.querySelectorAll(".cursor-pointer")).toHaveLength(0);
  });
});
