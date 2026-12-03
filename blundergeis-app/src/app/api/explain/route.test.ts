import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const redisGetMock = vi.fn();
const redisSetMock = vi.fn();
const redisIncrMock = vi.fn();
const redisExpireMock = vi.fn();
const fetchPRMock = vi.fn();
const judgeCommitMock = vi.fn();
const isPublicRepoMock = vi.fn();
const rateLimitMock = vi.fn();

vi.mock("@/lib/cache", () => ({
  redis: {
    get: redisGetMock,
    set: redisSetMock,
    incr: redisIncrMock,
    expire: redisExpireMock,
  },
}));

vi.mock("@/lib/github/fetch-pr", () => ({ fetchPR: fetchPRMock }));

vi.mock("@/lib/scoring/llm-judge", () => ({ judgeCommit: judgeCommitMock }));

vi.mock("@/lib/security/public-repo", () => ({ isPublicRepo: isPublicRepoMock }));

vi.mock("@/lib/security/rate-limit", () => ({
  clientIp: () => "1.2.3.4",
  rateLimit: rateLimitMock,
}));

// Skip the 2-second Groq delay in tests.
vi.useFakeTimers({ toFake: ["setTimeout"] });

const HEAD = "a".repeat(40);
const COMMIT = "b".repeat(40);

function explainRequest(overrides: Record<string, unknown> = {}) {
  return new NextRequest("http://localhost/api/explain", {
    method: "POST",
    body: JSON.stringify({
      owner: "acme",
      repo: "app",
      prNumber: 7,
      headSha: HEAD,
      commitSha: COMMIT,
      ...overrides,
    }),
    headers: { "Content-Type": "application/json" },
  });
}

describe("POST /api/explain", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    redisGetMock.mockResolvedValue(null);
    isPublicRepoMock.mockResolvedValue(true);
    rateLimitMock.mockResolvedValue(true);
    fetchPRMock.mockResolvedValue({
      headSha: HEAD,
      moves: [
        {
          commits: [{ sha: COMMIT, message: "m", files: [], additions: 1, deletions: 0 }],
          combinedDiff: "+x",
          anyCommitFailedCi: false,
          anyCommitRevertedLater: false,
          filesOmitted: 0,
        },
      ],
    });
  });

  it("returns 409 and does not call the LLM when headSha is not the real PR head", async () => {
    const { POST } = await import("./route");

    const res = await POST(explainRequest({ headSha: "c".repeat(40) }));

    expect(res.status).toBe(409);
    expect(judgeCommitMock).not.toHaveBeenCalled();
    expect(redisIncrMock).not.toHaveBeenCalled();
  });

  it("returns 400 for a headSha that is not a 40-character hex SHA", async () => {
    const { POST } = await import("./route");

    const res = await POST(explainRequest({ headSha: "anything" }));

    expect(res.status).toBe(400);
    expect(fetchPRMock).not.toHaveBeenCalled();
  });

  it("returns 404 for a private repo and fetches nothing", async () => {
    isPublicRepoMock.mockResolvedValue(false);
    const { POST } = await import("./route");

    const res = await POST(explainRequest());

    expect(res.status).toBe(404);
    expect(fetchPRMock).not.toHaveBeenCalled();
    expect(judgeCommitMock).not.toHaveBeenCalled();
  });

  it("returns 429 when the rate limit is hit", async () => {
    rateLimitMock.mockResolvedValue(false);
    const { POST } = await import("./route");

    const res = await POST(explainRequest());

    expect(res.status).toBe(429);
    expect(fetchPRMock).not.toHaveBeenCalled();
  });

  it("uses one lowercase budget key for different letter cases", async () => {
    redisGetMock.mockImplementation(async (key: string) =>
      key.startsWith("explain-budget:") ? 3 : null
    );
    const { POST } = await import("./route");

    const res = await POST(explainRequest({ owner: "ACME", repo: "App" }));

    expect(res.status).toBe(403);
    expect(redisGetMock).toHaveBeenCalledWith(`explain-budget:acme:app:7:${HEAD}`);
  });

  it("does not send the raw error message to the browser", async () => {
    fetchPRMock.mockRejectedValue(new Error("secret internal detail"));
    const { POST } = await import("./route");

    const res = await POST(explainRequest());
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(JSON.stringify(body)).not.toContain("secret internal detail");
  });
});
