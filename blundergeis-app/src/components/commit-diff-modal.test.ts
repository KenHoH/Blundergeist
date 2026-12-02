import { describe, it, expect } from "vitest";
import { parseUnifiedDiff } from "./commit-diff-modal";
import { getDiffStats } from "./best-move-card";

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

    expect(rows).toEqual([
      { oldLine: "const keep = true;", newLine: "const keep = true;", kind: "context" },
      { oldLine: "return false;", newLine: "return verify();", kind: "change" },
      { oldLine: "", newLine: "logSuccess();", kind: "addition" },
    ]);
  });

  it("handles unmatched deletions without throwing", () => {
    const rows = parseUnifiedDiff("-removedOnly");
    expect(rows).toEqual([{ oldLine: "removedOnly", newLine: "", kind: "deletion" }]);
  });
});

describe("getDiffStats", () => {
  it("reports non-zero lines so View Code Diff button is enabled when codeSnippet exists", () => {
    const stats = getDiffStats("@@ -1,1 +1,1 @@\n-a\n+b");
    expect(stats.lines.length).toBeGreaterThan(0);
    expect(stats.additions).toBe(1);
    expect(stats.deletions).toBe(1);
  });

  it("reports zero lines when codeSnippet is missing", () => {
    const stats = getDiffStats(undefined);
    expect(stats.lines).toHaveLength(0);
  });
});
