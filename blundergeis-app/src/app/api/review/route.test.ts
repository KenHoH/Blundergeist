import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const redisGetMock = vi.fn();
const redisSetMock = vi.fn();
const cachedMock = vi.fn(async (_key: string, fn: () => Promise<unknown>) => fn());
const pullsGetMock = vi.fn();
const fetchPRMock = vi.fn();

vi.mock("@/lib/cache", () => ({
  cached: cachedMock,
  redis: {
    get: redisGetMock,
    set: redisSetMock,
  },
}));

vi.mock("@/lib/github/client", () => ({
  octokit: {
    pulls: {
      get: pullsGetMock,
    },
  },
}));

vi.mock("@/lib/github/fetch-pr", () => ({
  fetchPR: fetchPRMock,
}));

function makeMove(index: number, combinedDiff: string) {
  return {
    index,
    splitReason: "one-commit" as const,
    commits: [
      {
        sha: `0c429252e7c9e8eb48c4872e96ba180f9578c44${index}`,
        message: `commit ${index}`,
        authorLogin: "dev",
        authoredAt: "2026-01-01T00:00:00Z",
        ciStatus: "success" as const,
        files: [],
        additions: 2,
        deletions: 1,
        wasRevertedLater: false,
        fixedByLaterCommit: null,
      },
    ],
    combinedDiff,
    anyCommitFailedCi: false,
    anyCommitRevertedLater: false,
    filesOmitted: 0,
    linesTruncated: 0,
  };
}

describe("POST /api/review", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    pullsGetMock.mockResolvedValue({ data: { head: { sha: "head123" } } });
    redisGetMock.mockResolvedValue(null);
    redisSetMock.mockResolvedValue("OK");
    fetchPRMock.mockResolvedValue({
      owner: "acme",
      repo: "app",
      prNumber: 7,
      title: "Harden Apple auth",
      headSha: "head123",
      prState: "open",
      outcomeSignal: "passing",
      moves: [
        makeMove(0, "@@ -1,2 +1,2 @@\n-oldLine\n+newLine"),
        makeMove(1, "@@ -10,1 +10,2 @@\n+addedLine"),
        makeMove(2, ""),
      ],
      reviewComments: [],
      totalCommits: 3,
      rawCommitCount: 3,
      totalFilesChanged: 2,
      totalAdditions: 3,
      totalDeletions: 1,
    });
  });

  it("populates codeSnippet from move.combinedDiff when available", async () => {
    const { POST } = await import("./route");
    const req = new NextRequest("http://localhost/api/review", {
      method: "POST",
      body: JSON.stringify({ url: "https://github.com/acme/app/pull/7" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.moves[0].codeSnippet).toBe("@@ -1,2 +1,2 @@\n-oldLine\n+newLine");
    expect(body.moves[1].codeSnippet).toBe("@@ -10,1 +10,2 @@\n+addedLine");
    expect(body.moves[2].codeSnippet).toBeUndefined();
    expect(redisGetMock).toHaveBeenCalledWith("review:v2:acme:app:7:head123");
  });
});
