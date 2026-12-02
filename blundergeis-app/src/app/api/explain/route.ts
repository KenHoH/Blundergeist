import { NextRequest, NextResponse } from "next/server";
import { redis } from "@/lib/cache";
import { fetchPR } from "@/lib/github/fetch-pr";
import { scoreCommit } from "@/lib/scoring/heuristics";
import { judgeCommit } from "@/lib/scoring/llm-judge";
import type { LLMJudgeResult } from "@/lib/scoring/llm-judge";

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
  const prNumber = searchParams.get("prNumber");
  const headSha  = searchParams.get("headSha");

  if (!owner || !repo || !prNumber || !headSha) {
    return NextResponse.json(
      { error: "Missing required query params: owner, repo, prNumber, headSha" },
      { status: 400 }
    );
  }

  const budgetKey = `explain-budget:${owner}:${repo}:${prNumber}:${headSha}`;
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

  const { owner, repo, prNumber, headSha, commitSha } = body;

  if (!owner || !repo || !prNumber || !headSha || !commitSha) {
    return NextResponse.json(
      { error: "Missing required fields: owner, repo, prNumber, headSha, commitSha" },
      { status: 400 }
    );
  }

  // ── Cache check — no Groq call if already explained ───────────────────
  // Cached explanations are always free and do not consume budget.
  const cacheKey = `explain:${owner}:${repo}:${prNumber}:${headSha}:${commitSha}`;
  const cached = await redis.get<LLMJudgeResult>(cacheKey);
  if (cached) {
    return NextResponse.json({ explanation: cached, fromCache: true });
  }

  // ── Budget check — max 3 successful explanations per PR/headSha ───────
  // Enforced server-side in Redis so the limit persists across sessions,
  // browsers, and page reloads. Failed calls never increment this.
  const budgetKey = `explain-budget:${owner}:${repo}:${prNumber}:${headSha}`;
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
    const targetMove = pr.moves.find((m) =>
      m.commits.some((c) => c.sha === commitSha || c.sha.startsWith(commitSha))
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
    return NextResponse.json({ error: `Failed to fetch PR data: ${message}` }, { status: 500 });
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

    return NextResponse.json(
      { error: `LLM unavailable: ${message}` },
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
