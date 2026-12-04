import { describe, it, expect } from "vitest";
import { groupCommits } from "./group-commits";
import { parseDiffByFile } from "@/components/commit-diff-modal";
import type { NormalizedCommit } from "@/types/github";

function makeCommit(
  sha: string,
  files: number = 1,
  ci: "success" | "failure" = "success",
  reverted: boolean = false,
): NormalizedCommit {
  return {
    sha,
    message: `commit ${sha}`,
    authorLogin: "dev",
    authoredAt: "2024-01-01T00:00:00Z",
    ciStatus: ci,
    wasRevertedLater: reverted,
    fixedByLaterCommit: null,
    additions: files * 10,
    deletions: files * 2,
    files: Array.from({ length: files }, (_, i) => ({
      path: `src/file${i}.ts`,
      previousPath: null,
      status: "modified" as const,
      additions: 10,
      deletions: 2,
      patch: `@@ -1,5 +1,5 @@\n-old line ${i}\n+new line ${i}\n`,
      omitted: false,
      omittedReason: null,
    })),
  };
}

describe("groupCommits", () => {
  it("returns empty array for empty input", () => {
    expect(groupCommits([])).toEqual([]);
  });

  it("splits single commit by file when multiple files", () => {
    const moves = groupCommits([makeCommit("aaa", 4)]);
    expect(moves).toHaveLength(4);
    expect(moves.every((m) => m.splitReason === "split-by-file")).toBe(true);
  });

  it("uses one-commit strategy for 3-10 commits", () => {
    const moves = groupCommits(Array.from({ length: 5 }, (_, i) => makeCommit(`c${i}`)));
    expect(moves).toHaveLength(5);
    expect(moves.every((m) => m.splitReason === "one-commit")).toBe(true);
  });

  it("groups >10 commits into ≤10 moves", () => {
    const moves = groupCommits(Array.from({ length: 15 }, (_, i) => makeCommit(`d${i}`)));
    expect(moves.length).toBeLessThanOrEqual(10);
    expect(moves.every((m) => m.splitReason === "grouped-commits")).toBe(true);
  });

  it("50 commits never exceeds 10 moves", () => {
    const moves = groupCommits(Array.from({ length: 50 }, (_, i) => makeCommit(`h${i}`)));
    expect(moves.length).toBeLessThanOrEqual(10);
  });

  it("indices are 0-based sequential", () => {
    const moves = groupCommits(Array.from({ length: 7 }, (_, i) => makeCommit(`e${i}`)));
    moves.forEach((m, i) => expect(m.index).toBe(i));
  });

  it("CI failure propagates to anyCommitFailedCi", () => {
    const commits = [
      makeCommit("f0", 1, "success"),
      makeCommit("f1", 1, "failure"),
      makeCommit("f2", 1, "success"),
    ];
    const moves = groupCommits(commits);
    expect(moves[1].anyCommitFailedCi).toBe(true);
    expect(moves[0].anyCommitFailedCi).toBe(false);
  });

  it("revert flag propagates to anyCommitRevertedLater", () => {
    const commits = [
      makeCommit("r0", 1, "success", false),
      makeCommit("r1", 1, "success", true),
    ];
    const moves = groupCommits(commits);
    expect(moves[1].anyCommitRevertedLater).toBe(true);
    expect(moves[0].anyCommitRevertedLater).toBe(false);
  });

  it("combinedDiff is capped at 6000 chars", () => {
    const bigPatch = "x".repeat(8000);
    const bigCommit: NormalizedCommit = {
      ...makeCommit("g0", 1),
      files: [
        {
          path: "big.ts",
          previousPath: null,
          status: "modified",
          additions: 100,
          deletions: 0,
          patch: bigPatch,
          omitted: false,
          omittedReason: null,
        },
      ],
    };
    const moves = groupCommits([bigCommit]);
    moves.forEach((m) => expect(m.combinedDiff.length).toBeLessThanOrEqual(6000));
  });

  it("all commits are accounted for after grouping", () => {
    const commits = Array.from({ length: 12 }, (_, i) => makeCommit(`i${i}`));
    const moves = groupCommits(commits);
    const totalCommits = moves.reduce((s, m) => s + m.commits.length, 0);
    expect(totalCommits).toBe(12);
  });

  it("two-commit PR splits by file", () => {
    const moves = groupCommits([makeCommit("a", 2), makeCommit("b", 2)]);
    expect(moves.length).toBeGreaterThanOrEqual(3);
    expect(moves.every((m) => m.splitReason === "split-by-file")).toBe(true);
  });

  it("grouped moves bundle correct number of commits", () => {
    const commits = Array.from({ length: 20 }, (_, i) => makeCommit(`g${i}`));
    const moves = groupCommits(commits);
    const totalCommits = moves.reduce((s, m) => s + m.commits.length, 0);
    expect(totalCommits).toBe(20);
    expect(moves.length).toBeLessThanOrEqual(10);
  });

  it("retains budget-trimmed patch text in combinedDiff for multi-commit PRs", () => {
    const commits = [makeCommit("b0", 1), makeCommit("b1", 1), makeCommit("b2", 1)];
    commits[1].files[0] = {
      path: "src/large.ts",
      previousPath: null,
      status: "modified",
      additions: 300,
      deletions: 100,
      patch: "@@ -1,3 +1,3 @@\n-old\n+new",
      omitted: true,
      omittedReason: "budget",
    };

    const moves = groupCommits(commits);
    expect(moves[1].combinedDiff).toBe("diff --git a/src/large.ts b/src/large.ts\n@@ -1,3 +1,3 @@\n-old\n+new");
  });

  // The diff popup reads file names from "diff --git" headers; GitHub's
  // per-file patches have none, so grouping must add them.
  describe("names each file in combinedDiff", () => {
    const paths = (diff: string) => parseDiffByFile(diff).map((f) => [f.path, f.status, f.previousPath]);

    it("one commit per move, several files", () => {
      const moves = groupCommits([makeCommit("c0", 2), makeCommit("c1", 2), makeCommit("c2", 2)]);
      expect(paths(moves[0].combinedDiff)).toEqual([
        ["src/file0.ts", "modified", null],
        ["src/file1.ts", "modified", null],
      ]);
      expect(parseDiffByFile(moves[0].combinedDiff)[0].additions).toBe(1);
    });

    it("split by file", () => {
      const moves = groupCommits([makeCommit("s0", 3)]);
      expect(moves.map((m) => paths(m.combinedDiff))).toEqual([
        [["src/file0.ts", "modified", null]],
        [["src/file1.ts", "modified", null]],
        [["src/file2.ts", "modified", null]],
      ]);
    });

    it("split by hunk keeps the file name on every hunk", () => {
      const c = makeCommit("h0", 1);
      c.files[0].patch = "@@ -1,1 +1,1 @@\n-a\n+b\n@@ -9,1 +9,1 @@\n-c\n+d";
      const moves = groupCommits([c]);
      expect(moves.length).toBe(2);
      for (const m of moves) expect(paths(m.combinedDiff)).toEqual([["src/file0.ts", "modified", null]]);
    });

    it("added, removed, and renamed files carry their status", () => {
      const c = makeCommit("r0", 3);
      c.files[0].status = "added";
      c.files[1].status = "removed";
      c.files[2].status = "renamed";
      c.files[2].previousPath = "src/old.ts";
      const moves = groupCommits([c, makeCommit("r1", 1), makeCommit("r2", 1)]);
      expect(paths(moves[0].combinedDiff)).toEqual([
        ["src/file0.ts", "added", null],
        ["src/file1.ts", "removed", null],
        ["src/file2.ts", "renamed", "src/old.ts"],
      ]);
    });
  });
});
