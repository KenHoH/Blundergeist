import { NextRequest, NextResponse } from "next/server";
import { redis } from "@/lib/cache";
import { fetchPR } from "@/lib/github/fetch-pr";
import { scoreCommit } from "@/lib/scoring/heuristics";
import { judgeCommit } from "@/lib/scoring/llm-judge";
import type { LLMJudgeResult } from "@/lib/scoring/llm-judge";
import { isPublicRepo } from "@/lib/security/public-repo";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";
import { toSafeError } from "@/lib/security/github-error";

// ---------------------------------------------------------------------------
// POST /api/explain
// Body: { owner, repo, prNumber, headSha, commitSha }
//
// Returns an LLM explanation for a single commit.
// Budget enforcement (max 3 per PR per headSha) is handled client-side via
// localStorage. This route trusts the client but adds a safety valve: once
// the explanation is cached in Redis it costs zero Groq calls on repeat requests.
//
// Rate-limit strategy:
//   - 2-second idle delay before the Groq call to stay under the OTPM limit.
//   - On 429 the route returns HTTP 429 so the client does NOT count the slot.
//   - Cached results (Redis) are returned immediately, no delay needed.
// ---------------------------------------------------------------------------

const TTL_EXPLAIN = 60 * 60 * 24; // 24 hours — explanations are immutable per headSha
const MAX_EXPLANATIONS = 3;
const RATE_LIMIT_PER_MINUTE = 10; // explain requests per IP per minute

const OWNER_RE = /^[A-Za-z0-9-]{1,39}$/;
const REPO_RE = /^[A-Za-z0-9_.-]{1,100}$/;
const HEAD_SHA_RE = /^[0-9a-f]{40}$/i;
const COMMIT_SHA_RE = /^[0-9a-f]{7,40}$/i;

/** Parse a positive PR number from a number or a digit string. */
function parsePrNumber(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" && /^\d{1,9}$/.test(value) ? Number(value) : NaN;
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** Cache keys use lowercase names: GitHub names are case-insensitive. */
function keyBase(owner: string, repo: string, prNumber: number, headSha: string): string {
  return `${owner.toLowerCase()}:${repo.toLowerCase()}:${prNumber}:${headSha.toLowerCase()}`;
}

/** Pause for `ms` milliseconds. */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------------------------------------------------------------------------
// GET /api/explain?owner=&repo=&prNumber=&headSha=
// Returns the current budget state for a PR without spending a slot.
// ---------------------------------------------------------------------------

export async function GET(req: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(req.url);
  const owner    = searchParams.get("owner");
  const repo     = searchParams.get("repo");
  const prNumber = parsePrNumber(searchParams.get("prNumber"));
  const headSha  = searchParams.get("headSha");

  if (!owner || !repo || !prNumber || !headSha) {
    return NextResponse.json(
      { error: "Missing required query params: owner, repo, prNumber, headSha" },
      { status: 400 }
    );
  }

  const budgetKey = `explain-budget:${keyBase(owner, repo, prNumber, headSha)}`;
  const used = (await redis.get<number>(budgetKey)) ?? 0;

  return NextResponse.json({ used, max: MAX_EXPLANATIONS });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: {
    owner?: string;
    repo?: string;
    prNumber?: number;
    headSha?: string;
    commitSha?: string;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { owner, repo, headSha, commitSha } = body;
  const prNumber = parsePrNumber(body.prNumber);

  if (!owner || !repo || !prNumber || !headSha || !commitSha) {
    return NextResponse.json(
      { error: "Missing required fields: owner, repo, prNumber, headSha, commitSha" },
      { status: 400 }
    );
  }

  // ── Validate field types and formats ──────────────────────────────────
  if (
    typeof owner !== "string" || !OWNER_RE.test(owner) ||
    typeof repo !== "string" || !REPO_RE.test(repo) ||
    typeof headSha !== "string" || !HEAD_SHA_RE.test(headSha) ||
    typeof commitSha !== "string" || !COMMIT_SHA_RE.test(commitSha)
  ) {
    return NextResponse.json({ error: "Invalid request fields" }, { status: 400 });
  }

  // ── Rate limit per client IP ──────────────────────────────────────────
  // 429 tells the client not to count the slot.
  if (!(await rateLimit("explain", clientIp(req), RATE_LIMIT_PER_MINUTE, 60))) {
    return NextResponse.json(
      { error: "Too many requests: rate limit reached. Please wait a minute and try again." },
      { status: 429 }
    );
  }

  // ── Public repos only ─────────────────────────────────────────────────
  try {
    if (!(await isPublicRepo(owner, repo))) {
      return NextResponse.json(
        { error: "Not Found: only public GitHub repositories can be explained." },
        { status: 404 }
      );
    }
  } catch (err) {
    console.error("[api/explain] Repo visibility check failed:", err instanceof Error ? err.message : String(err));
    const safe = toSafeError(err, "Could not check the repository. Please try again later.");
    return NextResponse.json({ error: safe.error }, { status: safe.status });
  }

  const base = keyBase(owner, repo, prNumber, headSha);

  // ── Cache check — no Groq call if already explained ───────────────────
  // Cached explanations are always free and do not consume budget.
  const cacheKey = `explain:${base}:${commitSha.toLowerCase()}`;
  const cached = await redis.get<LLMJudgeResult>(cacheKey);
  if (cached) {
    return NextResponse.json({ explanation: cached, fromCache: true });
  }

  // ── Budget check — max 3 successful explanations per PR/headSha ───────
  // Enforced server-side in Redis so the limit persists across sessions,
  // browsers, and page reloads. Failed calls never increment this.
  const budgetKey = `explain-budget:${base}`;
  const used = (await redis.get<number>(budgetKey)) ?? 0;
  if (used >= MAX_EXPLANATIONS) {
    return NextResponse.json(
      { error: "3/3 explanations used", used, max: MAX_EXPLANATIONS },
      { status: 403 }
    );
  }

  // ── Fetch PR data to reconstruct the commit context ───────────────────
  // fetchPR already has its own caching layer for the GitHub calls.
  let heuristicCtx: ReturnType<typeof scoreCommit> | null = null;
  try {
    const pr = await fetchPR(owner, repo, prNumber);

    // ── Verify headSha on the server ──────────────────────────────────────
    // The budget key uses headSha. If the client could send any headSha,
    // each new value would get a new budget of 3. Only the real head counts.
    if (pr.headSha.toLowerCase() !== headSha.toLowerCase()) {
      return NextResponse.json(
        { error: "This PR has new commits. Reload the review and try again." },
        { status: 409 }
      );
    }

    const sha = commitSha.toLowerCase();
    const targetMove = pr.moves.find((m) =>
      m.commits.some((c) => c.sha === sha || c.sha.startsWith(sha))
    );

    if (!targetMove) {
      return NextResponse.json(
        { error: `Commit ${commitSha} not found in PR #${prNumber}` },
        { status: 404 }
      );
    }

    const scopeCreep =
      targetMove.commits.length > 1
        ? targetMove.filesOmitted > 0
        : targetMove.commits[0].files.length > 10;

    const totalAdditions = targetMove.commits.reduce((s, c) => s + c.additions, 0);
    const totalDeletions = targetMove.commits.reduce((s, c) => s + c.deletions, 0);

    heuristicCtx = scoreCommit({
      commitSha:     targetMove.commits[0].sha,
      commitMessage: targetMove.commits.map((c) => c.message).join("; "),
      diff:          targetMove.combinedDiff,
      ciPassed:      !targetMove.anyCommitFailedCi,
      wasReverted:   targetMove.anyCommitRevertedLater,
      diffLineCount: totalAdditions + totalDeletions,
      scopeCreep,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[api/explain] Failed to fetch PR context for ${commitSha}:`, message);
    // Do not send the raw error to the browser.
    const safe = toSafeError(err, "Could not load the PR data. Please try again later.");
    return NextResponse.json({ error: safe.error }, { status: safe.status });
  }

  // ── Idle delay to stay under Groq's OTPM limit ────────────────────────
  // Even a single on-demand call can hit the limit if the user is fast.
  // 2 seconds of breathing room is enough for the token window to clear.
  await sleep(2000);

  // ── LLM call ──────────────────────────────────────────────────────────
  let result: LLMJudgeResult;
  try {
    result = await judgeCommit(heuristicCtx);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[api/explain] Groq call failed for ${commitSha}:`, message);

    // Propagate 429 as-is so the client knows not to count the slot
    if (message.includes("429")) {
      return NextResponse.json(
        { error: "Rate limit reached. Please wait a moment and try again." },
        { status: 429 }
      );
    }

    // Do not send the raw error to the browser.
    return NextResponse.json(
      { error: "The AI judge is not available right now. Please try again later." },
      { status: 502 }
    );
  }

  // ── Cache successful result + consume one budget slot ──────────────────
  await redis.set(cacheKey, result, { ex: TTL_EXPLAIN });
  const newUsed = await redis.incr(budgetKey);
  // Keep the counter alive as long as the explanations it guards
  await redis.expire(budgetKey, TTL_EXPLAIN);

  return NextResponse.json({
    explanation: result,
    fromCache: false,
    used: newUsed,
    max: MAX_EXPLANATIONS,
  });
}
