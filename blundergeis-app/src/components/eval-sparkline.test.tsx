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
  it("clicking a graph dot moves the board to that commit", () => {
    const onSelectMove = vi.fn();
    act(() =>
      root.render(
        <EvalSparkline moves={sample.moves as ReviewMove[]} currentIndex={2} onSelectMove={onSelectMove} />
      )
    );
    const dots = container.querySelectorAll("svg g");
    // Dot 0 is the start position, dot 5 is commit 5.
    act(() => dots[5].dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(onSelectMove).toHaveBeenCalledWith(5);
    expect(dots[5].getAttribute("class")).toContain("cursor-pointer");
  });
});
