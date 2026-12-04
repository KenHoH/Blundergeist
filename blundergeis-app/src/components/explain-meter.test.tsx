// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ExplainMeter, explainButtonLabel, explainSummary, EXPLAIN_RESET_NOTE } from "./explain-meter";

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

describe("ExplainMeter", () => {
  it("shows one slot per explanation, filled for the ones left", () => {
    act(() => root.render(<ExplainMeter left={2} max={3} />));
    const slots = [...container.querySelectorAll("[data-slot]")];
    expect(slots.map((s) => s.getAttribute("data-slot"))).toEqual(["left", "left", "used"]);
  });

  it("reads as a sentence for screen readers", () => {
    act(() => root.render(<ExplainMeter left={1} max={3} />));
    expect(container.querySelector("[role=img]")!.getAttribute("aria-label")).toBe(
      "1 of 3 AI explanations left for this PR",
    );
  });

  it("clamps out-of-range values", () => {
    act(() => root.render(<ExplainMeter left={-2} max={3} />));
    expect(container.querySelectorAll('[data-slot="left"]').length).toBe(0);
    act(() => root.render(<ExplainMeter left={9} max={3} />));
    expect(container.querySelectorAll('[data-slot="left"]').length).toBe(3);
  });
});

describe("explainButtonLabel", () => {
  it("states the cost while several are left", () => {
    expect(explainButtonLabel("Explain with AI", 3)).toBe("Explain with AI · uses 1 of 3 left");
  });

  it("warns on the last one", () => {
    expect(explainButtonLabel("Explain with AI", 1)).toBe("Explain with AI · last one left");
  });
});

describe("explainSummary", () => {
  it("says the explanations are shared by the PR's viewers", () => {
    expect(explainSummary(2, 3)).toBe("2 of 3 left · shared by everyone viewing this PR");
  });

  it("says when they come back once none are left", () => {
    expect(explainSummary(0, 3)).toBe("None left for this PR");
    expect(EXPLAIN_RESET_NOTE).toBe("Resets when this PR gets new commits, or 24 hours after the last one was used.");
  });
});
