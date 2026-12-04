import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const redisGetMock = vi.fn();
const redisSetMock = vi.fn();
const cachedMock = vi.fn(async (_key: string, fn: () => Promise<unknown>) => fn());
const pullsGetMock = vi.fn();
const fetchPRMock = vi.fn();
const isPublicRepoMock = vi.fn();
const rateLimitMock = vi.fn();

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

vi.mock("@/lib/security/public-repo", () => ({
  isPublicRepo: isPublicRepoMock,
}));

vi.mock("@/lib/security/rate-limit", () => ({
  clientIp: () => "1.2.3.4",
  rateLimit: rateLimitMock,
}));

function reviewRequest(url = "https://github.com/acme/app/pull/7") {
  return new NextRequest("http://localhost/api/review", {
    method: "POST",
    body: JSON.stringify({ url }),
    headers: { "Content-Type": "application/json" },
  });
}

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

function basePR() {
  return {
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
  };
}

describe("POST /api/review", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    pullsGetMock.mockResolvedValue({ data: { head: { sha: "head123" } } });
    redisGetMock.mockResolvedValue(null);
    redisSetMock.mockResolvedValue("OK");
    isPublicRepoMock.mockResolvedValue(true);
    rateLimitMock.mockResolvedValue(true);
    fetchPRMock.mockResolvedValue(basePR());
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
    expect(redisGetMock).toHaveBeenCalledWith("review:v7:acme:app:7:head123");
  });

  it("makes every commit a White move with Black's reply, ending on White's mate for a passing PR", async () => {
    const { POST } = await import("./route");
    const body = await (await POST(reviewRequest())).json();

    expect(body.outcome).toBe("white_win");
    body.moves.forEach((m: { fen: string }) => expect(m.fen.split(" ")[1]).toBe("b"));
    expect(body.moves[0].reply).toMatchObject({ san: expect.any(String), fen: expect.any(String) });
    expect(body.moves[1].reply).toBeDefined();
    const last = body.moves[body.moves.length - 1];
    expect(last.san.endsWith("#")).toBe(true);
    expect(last.reply).toBeUndefined();
  });

  it("returns 404 and calls no GitHub PR API for a private repo", async () => {
    isPublicRepoMock.mockResolvedValue(false);
    const { POST } = await import("./route");

    const res = await POST(reviewRequest());
    const body = await res.json();

    expect(res.status).toBe(404);
    expect(body.error).toContain("Not Found");
    expect(pullsGetMock).not.toHaveBeenCalled();
    expect(fetchPRMock).not.toHaveBeenCalled();
  });

  it("returns 429 when the rate limit is hit", async () => {
    rateLimitMock.mockResolvedValue(false);
    const { POST } = await import("./route");

    const res = await POST(reviewRequest());
    const body = await res.json();

    expect(res.status).toBe(429);
    expect(body.error).toContain("rate limit");
    expect(isPublicRepoMock).not.toHaveBeenCalled();
  });

  it("does not send the raw error message to the browser", async () => {
    fetchPRMock.mockRejectedValue(new Error("secret internal detail: token abc"));
    const { POST } = await import("./route");

    const res = await POST(reviewRequest());
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body.error).toBe("Review failed. Please try again later.");
    expect(JSON.stringify(body)).not.toContain("secret internal detail");
  });

  it("uses lowercase owner and repo in cache keys", async () => {
    const { POST } = await import("./route");

    await POST(reviewRequest("https://github.com/Acme/App/pull/7"));

    expect(redisGetMock).toHaveBeenCalledWith("review:v7:acme:app:7:head123");
  });

  it("rejects a PR that still has fewer than 3 board moves after splitting (PR_TOO_SMALL)", async () => {
    // 1 real commit + 1 merge commit; the commit touches 2 files → 2 moves.
    fetchPRMock.mockResolvedValue({
      ...basePR(),
      moves: [makeMove(0, "@@ -1 +1 @@\n-a\n+b"), makeMove(1, "@@ -1 +1 @@\n-c\n+d")],
      totalCommits: 1,
      rawCommitCount: 2,
    });
    const { POST } = await import("./route");

    const res = await POST(reviewRequest());
    const body = await res.json();

    expect(res.status).toBe(422);
    expect(body).toMatchObject({
      code: "PR_TOO_SMALL",
      totalCommits: 1,
      rawCommitCount: 2,
      moveCount: 2,
      minMoves: 3,
    });
    expect(body.error).toContain("1 commit (1 merge or empty commit excluded)");
    expect(body.error).toContain("2 board moves");
    expect(body.error).toContain("at least 3 moves");
    // Rejected before scoring: nothing is cached.
    expect(redisSetMock).not.toHaveBeenCalled();
  });

  it("accepts a 1-commit PR that splits into 3 board moves", async () => {
    fetchPRMock.mockResolvedValue({
      ...basePR(),
      moves: [makeMove(0, "a"), makeMove(1, "b"), makeMove(2, "c")],
      totalCommits: 1,
      rawCommitCount: 1,
    });
    const { POST } = await import("./route");

    const res = await POST(reviewRequest());

    expect(res.status).toBe(200);
    expect((await res.json()).moves).toHaveLength(3);
  });

  it("rejects a PR whose commits are all merge or empty commits (NO_GRADABLE_COMMITS)", async () => {
    fetchPRMock.mockResolvedValue({
      ...basePR(),
      moves: [],
      totalCommits: 0,
      rawCommitCount: 2,
    });
    const { POST } = await import("./route");

    const res = await POST(reviewRequest());
    const body = await res.json();

    expect(res.status).toBe(422);
    expect(body.code).toBe("NO_GRADABLE_COMMITS");
    expect(body.error).toContain("2 commits but all are merge commits or empty");
  });

  it("rejects owner names with characters GitHub does not allow", async () => {
    const { POST } = await import("./route");

    const res = await POST(reviewRequest("https://github.com/ac%2Fme/app/pull/7"));

    expect(res.status).toBe(400);
  });
});
