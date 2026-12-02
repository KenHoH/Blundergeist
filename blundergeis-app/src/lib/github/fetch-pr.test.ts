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

describe("fetchPR", () => {
  beforeEach(() => {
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
});
