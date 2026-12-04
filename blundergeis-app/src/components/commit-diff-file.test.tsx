// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FileDiffSection, fileAnchorId } from "./commit-diff-file";
import { CommitDiffModal } from "./commit-diff-modal";
import type { FileDiff } from "./commit-diff-modal";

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

const render = (el: React.ReactElement) => act(() => root.render(el));

const MODIFIED: FileDiff = {
  path: "src/a.ts",
  previousPath: null,
  status: "modified",
  additions: 2,
  deletions: 1,
  patch: ["@@ -1,2 +1,3 @@", " keep", "-old", "+new", "+extra"].join("\n"),
};

describe("FileDiffSection", () => {
  it("anchors each section by index", () => {
    expect(fileAnchorId(3)).toBe("diff-file-3");
  });

  it("renamed file header shows previous path", () => {
    render(
      <FileDiffSection
        file={{ ...MODIFIED, status: "renamed", previousPath: "old/a.ts", path: "new/a.ts" }}
        index={0}
        collapsed={false}
        onToggle={() => {}}
      />,
    );
    expect(container.querySelector("header")!.textContent).toContain("old/a.ts → new/a.ts");
    expect(container.querySelector("header")!.textContent).toContain("Renamed");
  });

  it("file without a name (older cached diff) shows a fallback label", () => {
    render(<FileDiffSection file={{ ...MODIFIED, path: "" }} index={1} collapsed={false} onToggle={() => {}} />);
    expect(container.querySelector("header")!.textContent).toContain("File 2 (name unavailable)");
  });

  it("collapsed hides rows", () => {
    render(<FileDiffSection file={MODIFIED} index={0} collapsed onToggle={() => {}} />);
    expect(container.querySelectorAll("[data-diff-row]").length).toBe(0);
  });

  it("toggle calls onToggle", () => {
    const onToggle = vi.fn();
    render(<FileDiffSection file={MODIFIED} index={0} collapsed={false} onToggle={onToggle} />);
    const btn = container.querySelector<HTMLButtonElement>("button[aria-expanded]")!;
    expect(btn.getAttribute("aria-expanded")).toBe("true");
    act(() => btn.click());
    expect(onToggle).toHaveBeenCalledOnce();
  });

  it("side-by-side cells", () => {
    render(<FileDiffSection file={MODIFIED} index={0} collapsed={false} onToggle={() => {}} />);
    const rows = [...container.querySelectorAll<HTMLElement>("[data-diff-row]")];
    const change = rows.find((r) => r.dataset.diffRow === "change")!;
    const cells = change.querySelectorAll(":scope > *");
    expect(cells.length).toBe(4);
    expect(cells[0].textContent).toBe("2");
    expect(cells[1].className).toContain("bg-rose-950/40");
    expect(cells[2].textContent).toBe("2");
    expect(cells[3].className).toContain("bg-emerald-950/40");
    const addition = rows.find((r) => r.dataset.diffRow === "addition")!;
    expect(addition.querySelectorAll(":scope > *")[1].className).toContain("bg-white/2");
  });
});

describe("CommitDiffModal", () => {
  it("jump list renders one link per file", () => {
    const snippet = [
      "diff --git a/a.ts b/a.ts",
      "--- a/a.ts",
      "+++ b/a.ts",
      "@@ -1,1 +1,1 @@",
      "-x",
      "+y",
      "diff --git a/b.ts b/b.ts",
      "--- a/b.ts",
      "+++ b/b.ts",
      "@@ -1,1 +1,1 @@",
      "-p",
      "+q",
    ].join("\n");
    render(
      <CommitDiffModal isOpen onClose={() => {}} codeSnippet={snippet} commitSha="abc1234" commitMessage="fix" />,
    );
    expect(container.querySelectorAll('a[href^="#diff-file-"]').length).toBe(2);
    expect(container.querySelectorAll('section[id^="diff-file-"]').length).toBe(2);
  });

  it("collapsing one file leaves the others open", () => {
    const snippet = [
      "diff --git a/a.ts b/a.ts", "@@ -1,1 +1,1 @@", "-x", "+y",
      "diff --git a/b.ts b/b.ts", "@@ -1,1 +1,1 @@", "-p", "+q",
    ].join("\n");
    render(<CommitDiffModal isOpen onClose={() => {}} codeSnippet={snippet} commitSha="abc" commitMessage="fix" />);
    const first = container.querySelector<HTMLButtonElement>("#diff-file-0 button[aria-expanded]")!;
    act(() => first.click());
    expect(container.querySelectorAll("#diff-file-0 [data-diff-row]").length).toBe(0);
    expect(container.querySelectorAll("#diff-file-1 [data-diff-row]").length).toBeGreaterThan(0);
  });
});
