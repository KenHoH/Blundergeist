import { describe, it, expect } from "vitest";
import { parseUnifiedDiff, parseDiffByFile, numberDiffRows, defaultCollapsed } from "./commit-diff-modal";
import type { FileDiff } from "./commit-diff-modal";
import { getDiffStats } from "./best-move-card";

// ---------------------------------------------------------------------------
// parseUnifiedDiff
// ---------------------------------------------------------------------------

describe("parseUnifiedDiff", () => {
  it("pairs removed and added lines into side-by-side change rows", () => {
    const diff = [
      "@@ -10,3 +10,4 @@ function check()",
      " const keep = true;",
      "-return false;",
      "+return verify();",
      "+logSuccess();",
    ].join("\n");

    const rows = parseUnifiedDiff(diff);

    // First row is the hunk header
    expect(rows[0]).toEqual({
      oldLine: "@@ -10,3 +10,4 @@ function check()",
      newLine: "@@ -10,3 +10,4 @@ function check()",
      kind: "hunk-header",
    });
    expect(rows[1]).toEqual({ oldLine: "const keep = true;", newLine: "const keep = true;", kind: "context" });
    expect(rows[2]).toEqual({ oldLine: "return false;", newLine: "return verify();", kind: "change" });
    expect(rows[3]).toEqual({ oldLine: "", newLine: "logSuccess();", kind: "addition" });
  });

  it("handles unmatched deletions without throwing", () => {
    const rows = parseUnifiedDiff("-removedOnly");
    expect(rows).toEqual([{ oldLine: "removedOnly", newLine: "", kind: "deletion" }]);
  });

  it("strips file-level headers (diff --git, ---, +++)", () => {
    const diff = [
      "diff --git a/src/foo.ts b/src/foo.ts",
      "--- a/src/foo.ts",
      "+++ b/src/foo.ts",
      "@@ -1,1 +1,1 @@",
      "-old",
      "+new",
    ].join("\n");

    const rows = parseUnifiedDiff(diff);
    const kinds = rows.map((r) => r.kind);
    expect(kinds).toContain("hunk-header");
    expect(kinds).toContain("change");
    // No row should contain the raw diff header text
    expect(rows.every((r) => !r.oldLine.startsWith("diff --git"))).toBe(true);
    expect(rows.every((r) => !r.oldLine.startsWith("---"))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// parseDiffByFile
// ---------------------------------------------------------------------------

describe("parseDiffByFile", () => {
  it("returns empty array for empty input", () => {
    expect(parseDiffByFile("")).toHaveLength(0);
    expect(parseDiffByFile("   ")).toHaveLength(0);
  });

  it("parses a single added file", () => {
    const raw = [
      "diff --git a/src/new.ts b/src/new.ts",
      "new file mode 100644",
      "index 0000000..abc1234",
      "--- /dev/null",
      "+++ b/src/new.ts",
      "@@ -0,0 +1,3 @@",
      "+import React from 'react';",
      "+",
      "+export default function Foo() {}",
    ].join("\n");

    const files = parseDiffByFile(raw);
    expect(files).toHaveLength(1);
    expect(files[0].path).toBe("src/new.ts");
    expect(files[0].status).toBe("added");
    expect(files[0].additions).toBe(3);
    expect(files[0].deletions).toBe(0);
  });

  it("parses a single deleted file", () => {
    const raw = [
      "diff --git a/src/old.ts b/src/old.ts",
      "deleted file mode 100644",
      "--- a/src/old.ts",
      "+++ /dev/null",
      "@@ -1,2 +0,0 @@",
      "-line1",
      "-line2",
    ].join("\n");

    const files = parseDiffByFile(raw);
    expect(files).toHaveLength(1);
    expect(files[0].status).toBe("removed");
    expect(files[0].deletions).toBe(2);
    expect(files[0].additions).toBe(0);
  });

  it("parses a modified file", () => {
    const raw = [
      "diff --git a/src/auth.ts b/src/auth.ts",
      "index abc..def 100644",
      "--- a/src/auth.ts",
      "+++ b/src/auth.ts",
      "@@ -12,3 +12,4 @@",
      " keep this",
      "-remove this",
      "+add this",
    ].join("\n");

    const files = parseDiffByFile(raw);
    expect(files).toHaveLength(1);
    expect(files[0].path).toBe("src/auth.ts");
    expect(files[0].status).toBe("modified");
    expect(files[0].additions).toBe(1);
    expect(files[0].deletions).toBe(1);
  });

  it("splits multiple files correctly", () => {
    const raw = [
      "diff --git a/src/a.ts b/src/a.ts",
      "--- a/src/a.ts",
      "+++ b/src/a.ts",
      "@@ -1,1 +1,1 @@",
      "-old a",
      "+new a",
      "diff --git a/src/b.ts b/src/b.ts",
      "new file mode 100644",
      "--- /dev/null",
      "+++ b/src/b.ts",
      "@@ -0,0 +1,1 @@",
      "+new b",
    ].join("\n");

    const files = parseDiffByFile(raw);
    expect(files).toHaveLength(2);
    expect(files[0].path).toBe("src/a.ts");
    expect(files[0].status).toBe("modified");
    expect(files[1].path).toBe("src/b.ts");
    expect(files[1].status).toBe("added");
  });

  it("handles a renamed file", () => {
    const raw = [
      "diff --git a/src/old.ts b/src/renamed.ts",
      "rename from src/old.ts",
      "rename to src/renamed.ts",
      "--- a/src/old.ts",
      "+++ b/src/renamed.ts",
      "@@ -1,1 +1,1 @@",
      " same content",
    ].join("\n");

    const files = parseDiffByFile(raw);
    expect(files).toHaveLength(1);
    expect(files[0].status).toBe("renamed");
    expect(files[0].previousPath).toBe("src/old.ts");
    expect(files[0].path).toBe("src/renamed.ts");
  });
});

// ---------------------------------------------------------------------------
// getDiffStats
// ---------------------------------------------------------------------------

describe("getDiffStats", () => {
  it("reports non-zero lines so View Code Diff button is enabled when codeSnippet exists", () => {
    const raw = [
      "diff --git a/src/x.ts b/src/x.ts",
      "--- a/src/x.ts",
      "+++ b/src/x.ts",
      "@@ -1,1 +1,1 @@",
      "-a",
      "+b",
    ].join("\n");
    const stats = getDiffStats(raw);
    expect(stats.lines.length).toBeGreaterThan(0);
    expect(stats.additions).toBe(1);
    expect(stats.deletions).toBe(1);
    expect(stats.filesCount).toBe(1);
  });

  it("reports zero lines when codeSnippet is missing", () => {
    const stats = getDiffStats(undefined);
    expect(stats.lines).toHaveLength(0);
    expect(stats.filesCount).toBe(0);
  });

  it("counts files accurately across multiple files (not by @@ count)", () => {
    // One file with two hunks — should still count as 1 file
    const raw = [
      "diff --git a/src/a.ts b/src/a.ts",
      "--- a/src/a.ts",
      "+++ b/src/a.ts",
      "@@ -1,1 +1,1 @@",
      "-old1",
      "+new1",
      "@@ -20,1 +20,1 @@",
      "-old2",
      "+new2",
    ].join("\n");
    const stats = getDiffStats(raw);
    expect(stats.filesCount).toBe(1);
    expect(stats.additions).toBe(2);
    expect(stats.deletions).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// numberDiffRows
// ---------------------------------------------------------------------------

describe("numberDiffRows", () => {
  const nums = (diff: string[]) =>
    numberDiffRows(parseUnifiedDiff(diff.join("\n"))).map((r) => [r.kind, r.oldNo, r.newNo]);

  it("numbers context, change, and addition rows from the hunk header", () => {
    expect(
      nums(["@@ -10,3 +10,4 @@", " keep", "-old", "+new", "+extra"]),
    ).toEqual([
      ["hunk-header", null, null],
      ["context", 10, 10],
      ["change", 11, 11],
      ["addition", null, 12],
    ]);
  });

  it("numbers a deletion-only hunk on the old side only", () => {
    expect(nums(["@@ -5,2 +4,0 @@", "-a", "-b"])).toEqual([
      ["hunk-header", null, null],
      ["deletion", 5, null],
      ["deletion", 6, null],
    ]);
  });

  it("numbers an addition-only hunk on the new side only", () => {
    expect(nums(["@@ -0,0 +1,2 @@", "+a", "+b"])).toEqual([
      ["hunk-header", null, null],
      ["addition", null, 1],
      ["addition", null, 2],
    ]);
  });

  it("resets numbering at each hunk header", () => {
    const rows = nums(["@@ -1,1 +1,1 @@", " a", "@@ -40,1 +41,1 @@", " b"]);
    expect(rows[3]).toEqual(["context", 40, 41]);
  });

  it("starts at 1/1 when rows come before any hunk header", () => {
    expect(nums([" a"])).toEqual([["context", 1, 1]]);
  });

  it("keeps counting through a malformed hunk header without NaN", () => {
    const rows = numberDiffRows(parseUnifiedDiff(["@@ -3,1 +3,1 @@", " a", "@@ bogus @@", " b"].join("\n")));
    for (const r of rows) {
      expect(Number.isNaN(r.oldNo)).toBe(false);
      expect(Number.isNaN(r.newNo)).toBe(false);
    }
    expect([rows[3].oldNo, rows[3].newNo]).toEqual([4, 4]);
  });
});

describe("defaultCollapsed", () => {
  const file = (additions: number, deletions: number): FileDiff => ({
    path: "a.ts",
    previousPath: null,
    status: "modified",
    additions,
    deletions,
    patch: "",
  });

  it("collapses files with more than 400 changed lines", () => {
    expect(defaultCollapsed(file(300, 101))).toBe(true);
    expect(defaultCollapsed(file(300, 100))).toBe(false);
  });
});
