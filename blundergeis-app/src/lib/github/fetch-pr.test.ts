import { describe, it, expect, vi, beforeEach } from "vitest";

const getCommitMock = vi.fn();
const pullsGetMock = vi.fn();
const paginateMock = vi.fn();
const getCombinedStatusForRefMock = vi.fn();
const checksListForRefMock = vi.fn();
const cachedMock = vi.fn(async (_key: string, fn: () => Promise<unknown>) => fn());

vi.mock("@/lib/cache", () => ({
  cached: cachedMock,
}));

vi.mock("./client", () => ({
  octokit: {
    pulls: {
      get: pullsGetMock,
      listCommits: vi.fn(),
      listReviewComments: vi.fn(),
    },
    repos: {
      getCommit: getCommitMock,
      getCombinedStatusForRef: getCombinedStatusForRefMock,
    },
    checks: {
      listForRef: checksListForRefMock,
    },
    paginate: paginateMock,
  },
}));

/** Fake GitHub: an open PR with 3 one-file commits, CI passing. */
function setupDefaultMocks() {
  vi.clearAllMocks();
  pullsGetMock.mockResolvedValue({
    data: {
      state: "open",
      merged_at: null,
      title: "Test PR",
      head: { sha: "head123" },
    },
  });
  paginateMock
    .mockResolvedValueOnce([
      {
        sha: "sha1",
        commit: { message: "feat: first", author: { date: "2026-01-01T00:00:00Z" } },
        author: { login: "alice" },
        stats: { total: 4 },
      },
      {
        sha: "sha2",
        commit: { message: "fix: second", author: { date: "2026-01-01T01:00:00Z" } },
        author: { login: "alice" },
        stats: { total: 2 },
      },
      {
        sha: "sha3",
        commit: { message: "test: third", author: { date: "2026-01-01T02:00:00Z" } },
        author: { login: "alice" },
        stats: { total: 2 },
      },
    ])
    .mockResolvedValueOnce([]);
  getCombinedStatusForRefMock.mockResolvedValue({ data: { state: "success" } });
  checksListForRefMock.mockResolvedValue({ data: { check_runs: [] } });
  getCommitMock.mockResolvedValue({
    data: {
      stats: { additions: 2, deletions: 1 },
      files: [
        {
          filename: "src/auth.ts",
          status: "modified",
          additions: 2,
          deletions: 1,
          patch: "@@ -1,2 +1,3 @@\n-const a = 1;\n+const a = 2;\n+const b = 3;",
        },
      ],
    },
  });
}

describe("fetchPR", () => {
  beforeEach(() => {
    setupDefaultMocks();
  });

  it("fetches commit JSON without v3.diff Accept header and populates combinedDiff", async () => {
    const { fetchPR } = await import("./fetch-pr");
    const pr = await fetchPR("acme", "repo", 42);

    expect(getCommitMock).toHaveBeenCalledTimes(3);
    for (const call of getCommitMock.mock.calls) {
      expect(call[0]).not.toHaveProperty("headers");
    }
    expect(cachedMock).toHaveBeenCalledWith(
      "commit:v2:acme:repo:sha1",
      expect.any(Function),
      expect.any(Number)
    );
    expect(pr.moves[0].combinedDiff).toContain("-const a = 1;");
    expect(pr.moves[0].combinedDiff).toContain("+const a = 2;");
  });

  it("does not count merge commits, detected by parent count or 'Merge ' message", async () => {
    paginateMock.mockReset();
    paginateMock
      .mockResolvedValueOnce([
        { sha: "sha1", parents: [{ sha: "p0" }], commit: { message: "feat: real work", author: { date: "2026-01-01T00:00:00Z" } }, author: { login: "alice" } },
        // Merge commit with a custom message: only the parent count gives it away.
        { sha: "sha2", parents: [{ sha: "p1" }, { sha: "p2" }], commit: { message: "Sync with main", author: { date: "2026-01-01T01:00:00Z" } }, author: { login: "alice" } },
        // No parents in the payload: fall back to the message prefix.
        { sha: "sha3", commit: { message: "Merge branch 'main' into feature", author: { date: "2026-01-01T02:00:00Z" } }, author: { login: "alice" } },
      ])
      .mockResolvedValueOnce([]);
    const { fetchPR } = await import("./fetch-pr");

    const pr = await fetchPR("acme", "repo", 42);

    expect(pr.rawCommitCount).toBe(3);
    expect(pr.totalCommits).toBe(1);
    expect(getCommitMock).toHaveBeenCalledTimes(1);
    expect(getCommitMock.mock.calls[0][0]).toMatchObject({ ref: "sha1" });
  });
});

describe("fetchPR: CI per commit reads GitHub Actions check runs too", () => {
  // Like vercel/next.js: no legacy commit statuses at all, CI runs on Actions.
  const noLegacyStatuses = { data: { state: "pending", total_count: 0, statuses: [] } };
  const runs = (...conclusions: Array<string | null>) => ({
    data: {
      check_runs: conclusions.map((conclusion) => ({
        status: conclusion === null ? "in_progress" : "completed",
        conclusion,
      })),
    },
  });

  beforeEach(() => {
    setupDefaultMocks();
    getCombinedStatusForRefMock.mockResolvedValue(noLegacyStatuses);
  });

  it("grades a commit whose Actions checks failed as a CI failure", async () => {
    checksListForRefMock.mockImplementation(async ({ ref }: { ref: string }) =>
      ref === "sha2" ? runs("success", "failure") : runs("success", "skipped")
    );
    const { fetchPR } = await import("./fetch-pr");

    const pr = await fetchPR("acme", "repo", 42);

    expect(pr.moves.map((m) => m.anyCommitFailedCi)).toEqual([false, true, false]);
    expect(pr.moves.map((m) => m.commits[0].ciStatus)).toEqual(["success", "failure", "success"]);
  });

  it("caches each commit's combined CI result under a new key", async () => {
    const { fetchPR } = await import("./fetch-pr");
    await fetchPR("acme", "repo", 42);
    expect(cachedMock).toHaveBeenCalledWith("ci:v2:acme:repo:sha1", expect.any(Function), expect.any(Number));
  });

  it("uses the same rule for the PR outcome: a failing check on the head fails the PR", async () => {
    // Legacy statuses say success, but an Actions check on the head failed.
    getCombinedStatusForRefMock.mockResolvedValue({ data: { state: "success", total_count: 1 } });
    checksListForRefMock.mockImplementation(async ({ ref }: { ref: string }) =>
      ref === "head123" ? runs("failure") : runs("success")
    );
    const { fetchPR } = await import("./fetch-pr");

    const pr = await fetchPR("acme", "repo", 42);

    expect(pr.outcomeSignal).toBe("failing");
  });
});

describe("combineCiStatus", () => {
  const legacy = (state: string, total_count: number) => ({ state, total_count });
  const run = (conclusion: string | null) => ({
    status: conclusion === null ? "in_progress" : "completed",
    conclusion,
  });

  it("is failure when any check run failed or timed out, even with no legacy statuses", async () => {
    const { combineCiStatus } = await import("./fetch-pr");
    expect(combineCiStatus(legacy("pending", 0), [run("success"), run("failure")])).toBe("failure");
    expect(combineCiStatus(legacy("pending", 0), [run("timed_out")])).toBe("failure");
  });

  it("is failure when legacy statuses failed, even if every check run passed", async () => {
    const { combineCiStatus } = await import("./fetch-pr");
    expect(combineCiStatus(legacy("failure", 2), [run("success")])).toBe("failure");
    expect(combineCiStatus(legacy("error", 1), [])).toBe("failure");
  });

  it("is pending while a check run is still running and nothing failed", async () => {
    const { combineCiStatus } = await import("./fetch-pr");
    expect(combineCiStatus(legacy("pending", 0), [run("success"), run(null)])).toBe("pending");
  });

  it("is success when every reported result passed (skipped and neutral count as passed)", async () => {
    const { combineCiStatus } = await import("./fetch-pr");
    expect(combineCiStatus(legacy("pending", 0), [run("success"), run("skipped"), run("neutral")])).toBe("success");
    expect(combineCiStatus(legacy("success", 3), [])).toBe("success");
    expect(combineCiStatus(legacy("success", 1), [run("success")])).toBe("success");
  });

  it("is unknown when no CI reported anything", async () => {
    const { combineCiStatus } = await import("./fetch-pr");
    expect(combineCiStatus(legacy("pending", 0), [])).toBe("unknown");
  });

  it("is unknown when the only results are neither passed nor failed (e.g. cancelled)", async () => {
    const { combineCiStatus } = await import("./fetch-pr");
    expect(combineCiStatus(legacy("pending", 0), [run("cancelled")])).toBe("unknown");
  });
});

describe("isMergeCommit", () => {
  it("is true for two or more parents, whatever the message", async () => {
    const { isMergeCommit } = await import("./fetch-pr");
    expect(isMergeCommit({ parents: [{}, {}], commit: { message: "Sync with main" } })).toBe(true);
    expect(isMergeCommit({ parents: [{}], commit: { message: "feat: x" } })).toBe(false);
    expect(isMergeCommit({ commit: { message: "Merge pull request #1 from a/b" } })).toBe(true);
    expect(isMergeCommit({ parents: null, commit: { message: "Merged the docs" } })).toBe(false);
  });
});
