import { NextRequest, NextResponse } from "next/server";
import { cached, redis } from "@/lib/cache";
import { fetchPR } from "@/lib/github/fetch-pr";
import { octokit } from "@/lib/github/client";
import { scoreCommit } from "@/lib/scoring/heuristics";
import { calculateEval } from "@/lib/scoring/eval-calculator";
import { matchGame, hasGameFor, maxPliesForOutcome, MIN_PLIES } from "@/lib/chess/match-game";
import { pgnToSequence } from "@/lib/chess/pgn-to-moves";
import type { LLMJudgeResult } from "@/lib/scoring/llm-judge";
import type { GameReviewPayload, ReviewMove, MoveLabel, ReviewErrorBody } from "@/types/review";
import type { NormalizedMove, PrOutcomeSignal, NormalizedPR } from "@/types/github";
import { isPublicRepo } from "@/lib/security/public-repo";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";
import { toSafeError } from "@/lib/security/github-error";

// ---------------------------------------------------------------------------
// POST /api/review
// Body: { url: "https://github.com/owner/repo/pull/42" }
//
// Pipeline:
//   - headSha resolved from a short-TTL cache (1 GitHub call, not per request)
//   - Scoring is heuristics-only. LLM explanations are on-demand via /api/explain.
//   - Full payload cached for 1 hour keyed by owner/repo/pr/headSha
// ---------------------------------------------------------------------------

// Owner: letters, digits, "-". Repo: letters, digits, "-", "_", ".".
const PR_URL_RE = /^https?:\/\/github\.com\/([A-Za-z0-9-]{1,39})\/([A-Za-z0-9_.-]{1,100})\/pull\/(\d{1,9})(?:[/?#]|$)/;

const RATE_LIMIT_PER_MINUTE = 20; // review requests per IP per minute

const TTL_HEAD_SHA  = 5 * 60;        // 5 min  — short so open PRs pick up new commits
const TTL_PAYLOAD   = 60 * 60;       // 1 hour — same headSha → same result

// ---------------------------------------------------------------------------
// Adapter: NormalizedMove → CommitInput
// ---------------------------------------------------------------------------

function moveToCommitInput(move: NormalizedMove) {
  const scopeCreep =
    move.commits.length > 1
      ? move.filesOmitted > 0
      : move.commits[0].files.length > 10;

  const totalAdditions = move.commits.reduce((s, c) => s + c.additions, 0);
  const totalDeletions = move.commits.reduce((s, c) => s + c.deletions, 0);

  return {
    commitSha:     move.commits[0].sha,
    commitMessage: move.commits.map((c) => c.message).join("; "),
    diff:          move.combinedDiff,
    ciPassed:      !move.anyCommitFailedCi,
    wasReverted:   move.anyCommitRevertedLater,
    diffLineCount: totalAdditions + totalDeletions,
    scopeCreep,
  };
}

/** "1 commit", "3 commits". */
function plural(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? "" : "s"}`;
}

/**
 * The commit's author as people know them on GitHub: "@login" when the commit
 * is linked to an account, else the git author name. Bundled commits by
 * several people list each once.
 */
function moveAuthor(move: NormalizedMove): string | null {
  const names = move.commits
    .map((c) => (c.authorLogin ? `@${c.authorLogin}` : c.authorName?.trim() || null))
    .filter((n): n is string => Boolean(n));
  const unique = [...new Set(names)];
  return unique.length > 0 ? unique.join(", ") : null;
}

/**
 * Plain statement of the signals the heuristic grade is based on, so the
 * grade is explained before anyone asks the LLM.
 */
function describeSignals(move: NormalizedMove, input: ReturnType<typeof moveToCommitInput>): string {
  const statuses = move.commits.map((c) => c.ciStatus);
  const ci = statuses.includes("failure")
    ? "CI failed."
    : statuses.every((st) => st === "success")
    ? "CI passed."
    : statuses.includes("pending")
    ? "CI still running."
    : "No CI result reported.";
  const lines = input.diffLineCount;
  const size =
    lines > 500
      ? `Very large change (${lines} lines), hard to review.`
      : lines > 200
      ? `Large change (${lines} lines).`
      : `Small change (${lines} ${lines === 1 ? "line" : "lines"}).`;
  const parts = [ci, size];
  if (input.wasReverted) parts.push("Reverted or fixed by a later commit in this PR.");
  if (input.scopeCreep) parts.push("Touches many unrelated files.");
  return parts.join(" ");
}

// ---------------------------------------------------------------------------
// Outcome helpers
// ---------------------------------------------------------------------------

function outcomeSignalToPayload(
  signal: PrOutcomeSignal,
  hasRecovery: boolean,
  prState: NormalizedPR["prState"]
): GameReviewPayload["outcome"] {
  if (signal === "passing") return hasRecovery ? "recovery_win" : "white_win";
  if (signal === "failing") return "black_mate";
  // signal is "unresolved" — use prState as final fallback
  if (prState === "merged") return "white_win";
  return "draw";
}

function detectRecovery(labels: MoveLabel[]): boolean {
  let hadBad = false;
  for (const label of labels) {
    if (label === "Blunder" || label === "Mistake") hadBad = true;
    if (hadBad && (label === "Best" || label === "Brilliant")) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Route handler
// ---------------------------------------------------------------------------

export async function POST(req: NextRequest): Promise<NextResponse> {
  // ── Parse + validate request ─────────────────────────────────────────────
  let body: { url?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { url } = body;
  if (!url || typeof url !== "string") {
    return NextResponse.json({ error: "Missing field: url" }, { status: 400 });
  }

  const match = PR_URL_RE.exec(url);
  if (!match) {
    return NextResponse.json(
      { error: "Invalid GitHub PR URL. Expected: https://github.com/owner/repo/pull/N" },
      { status: 400 }
    );
  }

  const [, owner, repo, prStr] = match;
  const prNumber = parseInt(prStr, 10);
  // GitHub names are case-insensitive. Use lowercase in cache keys so
  // "Owner/Repo" and "owner/repo" share one cache entry.
  const keyBase = `${owner.toLowerCase()}:${repo.toLowerCase()}:${prNumber}`;

  try {
    // ── Rate limit per client IP ──────────────────────────────────────────
    if (!(await rateLimit("review", clientIp(req), RATE_LIMIT_PER_MINUTE, 60))) {
      return NextResponse.json(
        { error: "Too many requests: rate limit reached. Please wait a minute and try again." },
        { status: 429 }
      );
    }

    // ── Public repos only ─────────────────────────────────────────────────
    // The server token may be able to read private repos. Never expose them.
    if (!(await isPublicRepo(owner, repo))) {
      return NextResponse.json(
        { error: "Not Found: only public GitHub repositories can be reviewed." },
        { status: 404 }
      );
    }

    // ── Gap #3: resolve headSha from short-TTL cache ──────────────────────
    // Costs 1 GitHub call on first hit, then zero until TTL expires.
    // This means a cache hit on the full payload below costs zero GitHub calls.
    const headSha = await cached<string>(
      `head:${keyBase}`,
      async () => {
        const { data: prMeta } = await octokit.pulls.get({
          owner, repo, pull_number: prNumber,
        });
        return prMeta.head.sha;
      },
      TTL_HEAD_SHA
    );

    // v6: move diffs carry "diff --git" file headers (file names in the diff popup).
    const payloadKey = `review:v6:${keyBase}:${headSha}`;

    // ── Full payload cache check — zero GitHub/LLM calls on hit ──────────
    const hit = await redis.get<GameReviewPayload>(payloadKey);
    if (hit) {
      return NextResponse.json(hit);
    }

    // ── Cache miss: run the full pipeline ────────────────────────────────
    const pr = await fetchPR(owner, repo, prNumber);

    // ── Validate: at least one gradable commit survived merge-commit filtering ──
    if (pr.moves.length === 0) {
      const mergeOnly = pr.rawCommitCount > 0 && pr.totalCommits === 0;
      const body: ReviewErrorBody = {
        code: "NO_GRADABLE_COMMITS",
        error: mergeOnly
          ? `PR #${prNumber} has ${plural(pr.rawCommitCount, "commit")} but all are merge commits or empty. There are no gradable commits to review.`
          : `PR #${prNumber} has no commits to review.`,
        totalCommits: pr.totalCommits,
        rawCommitCount: pr.rawCommitCount,
        moveCount: 0,
        minMoves: MIN_PLIES,
      };
      return NextResponse.json(body, { status: 422 });
    }

    // ── Validate: enough board moves for a game in the library ──────────────────
    // 1–2 gradable commits are first split into moves by file (or by hunk
    // when a single commit touches one file). The library only has games for
    // 3–10 moves, so a PR that is still below the minimum after splitting
    // can't be represented: reject it before any scoring work.
    if (pr.moves.length < MIN_PLIES) {
      const excluded = pr.rawCommitCount - pr.totalCommits;
      const excludedNote =
        excluded > 0 ? `${plural(excluded, "merge or empty commit")} excluded` : "merge commits excluded";
      const body: ReviewErrorBody = {
        code: "PR_TOO_SMALL",
        error:
          `PR #${prNumber} has ${plural(pr.totalCommits, "commit")} (${excludedNote}), which gives ` +
          `${plural(pr.moves.length, "board move")} after splitting by file and hunk. ` +
          `A review needs at least ${MIN_PLIES} moves. Try a PR with more commits or changes.`,
        totalCommits: pr.totalCommits,
        rawCommitCount: pr.rawCommitCount,
        moveCount: pr.moves.length,
        minMoves: MIN_PLIES,
      };
      return NextResponse.json(body, { status: 422 });
    }

    // ── Validate: moves count is consistent with the gradable commit count ──
    // For 3–10 gradable commits, grouping maps one commit per move, so the
    // move count must equal the commit count. A mismatch means the grouping
    // layer is out of sync with the fetch layer.
    if (
      pr.totalCommits >= 3 &&
      pr.totalCommits <= 10 &&
      pr.moves.length !== pr.totalCommits
    ) {
      return NextResponse.json(
        {
          error:
            `Internal consistency error: ${pr.totalCommits} gradable commits ` +
            `produced ${pr.moves.length} moves (expected a 1:1 mapping for 3–10 commits).`,
        },
        { status: 500 }
      );
    }

    // ── Validate: chess library covers the gradable commit count + likely outcome ──
    // totalCommits = commits on the PR excluding merge commits and empty
    // commits. The board needs one ply per grouped move; grouping maps
    // 3–10 commits 1:1 onto moves, 1–2 commits split by file/hunk, and
    // >10 commits into 10 buckets — so moves.length is always 3–10.
    // We can't know the final outcome until scoring runs, but we can check
    // whether the library has ANY game long enough for this many moves for
    // at least one outcome. If not, no amount of scoring can produce a valid
    // board, so we reject early rather than wasting LLM calls.
    const moveCount = pr.moves.length;
    const hasAnyGame =
      hasGameFor(moveCount, "white_win") ||
      hasGameFor(moveCount, "black_mate") ||
      hasGameFor(moveCount, "draw");

    if (!hasAnyGame) {
      const coverage = (["white_win", "black_mate", "draw"] as const)
        .map((o) => maxPliesForOutcome(o))
        .filter((p): p is number => p !== null);
      const longest = coverage.length > 0 ? Math.max(...coverage) : 0;
      return NextResponse.json(
        {
          error:
            `No chess game in the library can represent this PR: ${moveCount} board moves required ` +
            `(${pr.totalCommits} gradable commits after excluding merge/empty commits, ` +
            `grouped to ${moveCount} moves), but the longest game has ${longest} plies. ` +
            `PRs are grouped to 3–10 board moves; ` +
            `add a longer game to src/lib/chess/games.json to support this PR.`,
        },
        { status: 422 }
      );
    }

    // ── Heuristics-only scoring ──────────────────────────────────────────
    // The LLM is never called during the main pipeline. Explanations are
    // fetched on demand by the user (max 3) via POST /api/explain, which
    // has its own budget tracking. This also completely avoids the Groq
    // output-token-per-minute rate limit that killed batch scoring.
    const judgeResults: Array<LLMJudgeResult & { commitSha: string; index: number }> = [];
    for (const move of pr.moves) {
      const commitInput  = moveToCommitInput(move);
      const heuristicCtx = scoreCommit(commitInput);

      const needsBestMove = ["Inaccuracy", "Mistake", "Blunder"].includes(
        heuristicCtx.heuristicLabel
      );
      const judgeResult: LLMJudgeResult = {
        label:     heuristicCtx.heuristicLabel,
        evalScore: heuristicCtx.heuristicScore,
        reason:    describeSignals(move, commitInput),
        bestMove:  needsBestMove
          ? "Request an explanation to get a suggested fix."
          : undefined,
        codeSnippet: move.combinedDiff || undefined,
      };

      judgeResults.push({ ...judgeResult, commitSha: move.commits[0].sha, index: move.index });
    }

    // ── Eval calculator ───────────────────────────────────────────────────
    const evalResult = calculateEval(judgeResults);

    // ── Outcome ───────────────────────────────────────────────────────────
    const labels  = judgeResults.map((r) => r.label);
    const outcome = outcomeSignalToPayload(pr.outcomeSignal, detectRecovery(labels), pr.prState);

    // ── Chess show layer ──────────────────────────────────────────────────
    // Final guard: verify the library has a game for the computed outcome
    // at the exact move count. This should not fail (the upfront check
    // passed and matchGame has fallbacks), but we surface a clear error
    // if the library is somehow missing a needed entry.
    if (!hasGameFor(pr.moves.length, outcome)) {
      console.warn(
        `[api/review] No exact game for outcome=${outcome} moveCount=${pr.moves.length}; matchGame fallback will fire`
      );
    }
    const pgn        = matchGame(pr.moves.length, outcome, prNumber);
    const { startFen, moves: chessMoves } = pgnToSequence(pgn, labels);

    // ── Merge → ReviewMove[] ──────────────────────────────────────────────
    const reviewMoves: ReviewMove[] = pr.moves.map((move, i) => {
      const judge = judgeResults[i];
      const chess = chessMoves[i];

      return {
        index:         move.index,
        commitSha:     move.commits[0].sha,
        commitMessage: move.commits.map((c) => c.message).join("; "),
        author:        moveAuthor(move),
        // Truth Layer
        label:       judge.label,
        evalScore:   judge.evalScore,
        reason:      judge.reason,
        bestMove:    judge.bestMove,
        codeSnippet: judge.codeSnippet,
        // Diff transparency
        filesOmitted:   move.filesOmitted,
        linesTruncated: move.linesTruncated,
        // Show Layer
        fen:        chess.fen,
        san:        chess.san,
        fromSquare: chess.fromSquare,
        toSquare:   chess.toSquare,
        soundType:  chess.soundType,
      };
    });

    // ── Assemble + cache payload ──────────────────────────────────────────
    const payload: GameReviewPayload = {
      prTitle:       pr.title,
      repo:          `${owner}/${repo}`,
      prNumber,
      headSha:       pr.headSha,
      startFen,
      ciSignal:      pr.outcomeSignal,
      prState:       pr.prState,
      outcome,
      accuracyScore: evalResult.accuracyScore,
      moves:         reviewMoves,
    };

    await redis.set(payloadKey, payload, { ex: TTL_PAYLOAD });

    return NextResponse.json(payload);

  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[api/review] Error:", message);
    // Do not send the raw error to the browser.
    const safe = toSafeError(err, "Review failed. Please try again later.");
    return NextResponse.json({ error: safe.error }, { status: safe.status });
  }
}
