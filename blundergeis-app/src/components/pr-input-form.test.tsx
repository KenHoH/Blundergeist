// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

import { PrInputForm, parsePrInput } from "./pr-input-form";
import { cancelAnalysis } from "../lib/analysis-loading";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const PR_URL = "https://github.com/facebook/react/pull/28100";

let container: HTMLDivElement;
let root: Root;

const input = () => container.querySelector<HTMLInputElement>("#pr-url")!;
const reviewButton = () => container.querySelector<HTMLButtonElement>('button[type="submit"]')!;

function typeInto(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  setter.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

function paste(el: HTMLInputElement, text: string) {
  const event = new Event("paste", { bubbles: true, cancelable: true });
  Object.assign(event, { clipboardData: { getData: () => text } });
  el.dispatchEvent(event);
  // A real paste inserts the text unless prevented; simulate that.
  if (!event.defaultPrevented) typeInto(el, text);
}

beforeEach(() => {
  push.mockClear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<PrInputForm />));
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  // A submit opens the shared loading-screen store; reset it for the next test.
  cancelAnalysis();
});

describe("PrInputForm", () => {
  it("does not start a review when a PR URL is pasted", () => {
    act(() => paste(input(), PR_URL));
    expect(input().value).toBe(PR_URL);
    expect(push).not.toHaveBeenCalled();
  });

  it("does not start a review while typing", () => {
    act(() => typeInto(input(), PR_URL));
    expect(push).not.toHaveBeenCalled();
  });

  it("starts exactly one review on click, even with repeated clicks", () => {
    act(() => typeInto(input(), PR_URL));
    act(() => {
      reviewButton().click();
      reviewButton().click();
    });
    act(() => reviewButton().click());

    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith("/review/facebook/react/28100");
    expect(reviewButton().disabled).toBe(true);
    expect(reviewButton().textContent).toContain("Reviewing");
  });

  it("shows a validation message instead of submitting empty or invalid input", () => {
    act(() => reviewButton().click());
    expect(push).not.toHaveBeenCalled();
    expect(container.querySelector('[role="alert"]')?.textContent).toMatch(/Enter a pull request URL/);

    act(() => typeInto(input(), "not a url"));
    act(() => reviewButton().click());
    expect(push).not.toHaveBeenCalled();
    expect(input().getAttribute("aria-invalid")).toBe("true");
  });

  it("offers two example PRs that review successfully, with different endings", () => {
    // vercel/next.js#62005: merged, White wins. vercel/next.js#102821: closed
    // with failing CI, Black mates. Both are closed, so their results don't change.
    const labels = Array.from(container.querySelectorAll("button"))
      .map((b) => b.textContent?.trim() ?? "")
      .filter((t) => t.includes("#"));
    expect(labels).toEqual(["vercel/next.js#62005", "vercel/next.js#102821"]);
  });

  it("example links fill the input without submitting", () => {
    const example = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("vercel/next.js#62005")
    )!;
    act(() => example.click());
    expect(input().value).toBe("https://github.com/vercel/next.js/pull/62005");
    expect(push).not.toHaveBeenCalled();
  });
});

describe("parsePrInput", () => {
  it("parses full URLs and shorthand", () => {
    expect(parsePrInput(PR_URL)).toEqual({ owner: "facebook", repo: "react", pr: "28100" });
    expect(parsePrInput("vercel/next.js#62000")).toEqual({ owner: "vercel", repo: "next.js", pr: "62000" });
    expect(parsePrInput("github.com/foo")).toBeNull();
  });
});
