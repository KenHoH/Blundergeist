import { octokit } from "./client";
import { groupCommits } from "./group-commits";
import { cached } from "@/lib/cache";
import type {
  NormalizedPR,
  NormalizedCommit,
  NormalizedFile,
  NormalizedReviewComment,
  CommitCiStatus,
  PrOutcomeSignal,
  FileChangeStatus,
} from "@/types/github";

// ---------------------------------------------------------------------------
// Diff budget: cap per-file patch to avoid blowing the LLM context window.
// Files on the denylist are dropped entirely (lock files, minified bundles).
// ---------------------------------------------------------------------------

const DIFF_BUDGET_CHARS = 6000;

// Per-commit data is immutable once a commit is merged.
// Cache it for 24 hours to protect the GitHub rate limit (5000 req/hour).
const TTL_COMMIT_DATA  = 24 * 60 * 60; // 24 hours
const TTL_CI_STATUS    = 5 * 60;        // 5 min — CI can still change on open PRs

const DENYLIST_PATTERNS = [
  /package-lock\.json$/,
  /yarn\.lock$/,
  /pnpm-lock\.yaml$/,
  /\.min\.(js|css)$/,
  /dist\//,
  /build\//,
  /\.next\//,
  /node_modules\//,
];

function isDenylisted(path: string): boolean {
  return DENYLIST_PATTERNS.some((re) => re.test(path));
}

// ---------------------------------------------------------------------------
// CI status helpers
// ---------------------------------------------------------------------------

/**
 * A merge commit (e.g. "Merge branch 'main' into feature") is not the
 * author's work and is never counted as a PR commit. GitHub marks it by
 * having two or more parents; any message is possible, so the parent count
 * is the reliable signal and the "Merge " prefix only a fallback.
 */
export function isMergeCommit(c: {
  parents?: ReadonlyArray<unknown> | null;
  commit: { message: string };
}): boolean {
  if ((c.parents?.length ?? 0) > 1) return true;
  return c.commit.message.startsWith("Merge ");
}

function mapCiStatus(state: string | undefined): CommitCiStatus {
  switch (state) {
    case "success": return "success";
    case "failure":
    case "error":   return "failure";
    case "pending": return "pending";
    default:        return "unknown";
  }
}

/**
 * One commit's CI result from both places GitHub reports CI:
 *   - legacy commit statuses (`repos.getCombinedStatusForRef`), and
 *   - check runs (`checks.listForRef`), where GitHub Actions reports.
 * Many repos (e.g. vercel/next.js) only use Actions, so reading statuses
 * alone made every commit look like "no CI" and hid real failures.
 *
 * failure  → any status or check run failed (failure, error, timed_out)
 * pending  → otherwise, anything still running
 * success  → otherwise, everything reported passed (skipped/neutral count)
 * unknown  → nothing reported, or only results that are neither (e.g. cancelled)
 */
export function combineCiStatus(
  legacy: { state?: string | null; total_count?: number },
  runs: ReadonlyArray<{ status?: string | null; conclusion?: string | null }>
): CommitCiStatus {
  const results: CommitCiStatus[] = [];
  // GitHub reports "pending" for a commit with no statuses at all; that
  // means no CI used statuses, not that something is still running.
  if (legacy.total_count !== 0) results.push(mapCiStatus(legacy.state ?? undefined));
  for (const run of runs) {
    if (run.status !== "completed") results.push("pending");
    else if (run.conclusion === "failure" || run.conclusion === "timed_out") results.push("failure");
    else if (["success", "skipped", "neutral"].includes(run.conclusion ?? "")) results.push("success");
    else results.push("unknown");
  }
  if (results.includes("failure")) return "failure";
  if (results.includes("pending")) return "pending";
  if (results.length > 0 && results.every((r) => r === "success")) return "success";
  return "unknown";
}

/** Fetches both CI sources for one commit and combines them. */
async function fetchCommitCi(owner: string, repo: string, sha: string): Promise<CommitCiStatus> {
  const [{ data: legacy }, { data: checks }] = await Promise.all([
    octokit.repos.getCombinedStatusForRef({ owner, repo, ref: sha }),
    octokit.checks.listForRef({ owner, repo, ref: sha, per_page: 100 }),
  ]);
  return combineCiStatus(legacy, checks.check_runs);
}

function ciToOutcome(ci: CommitCiStatus): PrOutcomeSignal {
  if (ci === "success") return "passing";
  if (ci === "failure") return "failing";
  return "unresolved";
}

// ---------------------------------------------------------------------------
// Hindsight helpers
// Scan commit messages for revert/fix patterns and cross-reference files.
// ---------------------------------------------------------------------------

const REVERT_RE = /\brevert\b/i;
const FIX_RE = /\bfix(es|ed)?\s+(#\d+|commit|sha|[0-9a-f]{7,40})\b/i;

function detectHindsight(commits: Array<{ sha: string; message: string; files: string[] }>): Map<string, string | null> {
  // Returns a map of sha → fixing commit sha (or null if not fixed)
  const result = new Map<string, string | null>();
  for (const c of commits) result.set(c.sha, null);

  for (const later of commits) {
    if (REVERT_RE.test(later.message)) {
      // Mark the previous commit (adjacent revert heuristic)
      const idx = commits.indexOf(later);
      if (idx > 0) {
        const prev = commits[idx - 1];
        result.set(prev.sha, later.sha);
      }
    }
    if (FIX_RE.test(later.message)) {
      // Mark any earlier commit that touched the same files
      for (const earlier of commits) {
        if (earlier.sha === later.sha) continue;
        const sharedFile = earlier.files.some((f) => later.files.includes(f));
        if (sharedFile && !result.get(earlier.sha)) {
          result.set(earlier.sha, later.sha);
        }
      }
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// Main fetch function
// ---------------------------------------------------------------------------

/**
 * Fetches a GitHub PR and normalises it into the locked M1→M2 contract.
 *
 * @param owner    - GitHub org or user, e.g. "vercel"
 * @param repo     - Repository name, e.g. "next.js"
 * @param prNumber - Pull request number
 * @returns NormalizedPR ready for the scoring pipeline
 */
export async function fetchPR(
  owner: string,
  repo: string,
  prNumber: number
): Promise<NormalizedPR> {
  // ── 1. PR metadata ────────────────────────────────────────────────────────
  const { data: pr } = await octokit.pulls.get({ owner, repo, pull_number: prNumber });

  const prState: NormalizedPR["prState"] =
    pr.state === "open" ? "open" :
    pr.merged_at ? "merged" : "closed";

  // ── 2. Commits ────────────────────────────────────────────────────────────
  // GitHub paginates at 250 commits max per PR; we fetch all pages.
  const rawCommits = await octokit.paginate(
    octokit.pulls.listCommits,
    { owner, repo, pull_number: prNumber, per_page: 100 }
  );

  const rawCommitCount = rawCommits.length;

  // Filter noise: merge commits. A merge commit has more than one parent;
  // the "Merge " message prefix is kept as a fallback for list items that
  // come back without `parents`.
  // Empty commits are detected below from the full commit detail —
  // pulls.listCommits does not return `stats` on its items, so the
  // empty check cannot be done here.
  const meaningfulCommits = rawCommits.filter((c) => !isMergeCommit(c));

  // ── 3. Per-commit files + CI ──────────────────────────────────────────────
  const commitData: Array<{
    sha: string;
    message: string;
    authorLogin: string | null;
    authorName: string | null;
    authoredAt: string;
    ciStatus: CommitCiStatus;
    files: NormalizedFile[];
    additions: number;
    deletions: number;
    filePaths: string[];
  }> = [];

  for (const c of meaningfulCommits) {
    // Gap #1: cache commit file+diff data by SHA — immutable once committed.
    // Request the default JSON representation (not v3.diff) so `files` and `stats` are populated.
    const detail = await cached(
      `commit:v2:${owner}:${repo}:${c.sha}`,
      async () => {
        const { data } = await octokit.repos.getCommit({
          owner, repo, ref: c.sha,
        });
        return data;
      },
      TTL_COMMIT_DATA
    );

    // Gap #1: cache CI status by SHA — short TTL since CI can still change.
    // v2: statuses + check runs combined (see combineCiStatus).
    const ciStatus = await cached(
      `ci:v2:${owner}:${repo}:${c.sha}`,
      () => fetchCommitCi(owner, repo, c.sha),
      TTL_CI_STATUS
    );

    // Empty commits (zero additions + deletions) are not gradable and must
    // not count toward totalCommits. stats comes from the full commit
    // detail, not from the list endpoint. Derive the total from
    // additions+deletions as a fallback — not every representation of a
    // commit detail includes `stats.total`.
    const statsAdditions = detail.stats?.additions ?? 0;
    const statsDeletions = detail.stats?.deletions ?? 0;
    const statsTotal = detail.stats?.total ?? (statsAdditions + statsDeletions);
    if (statsTotal === 0) continue;

    const rawFiles = detail.files ?? [];
    let budgetRemaining = DIFF_BUDGET_CHARS;

    const normalizedFiles: NormalizedFile[] = rawFiles.map((f) => {
      const path = f.filename;
      const fileStatus: FileChangeStatus =
        f.status === "added"    ? "added"    :
        f.status === "removed"  ? "removed"  :
        f.status === "renamed"  ? "renamed"  : "modified";

      if (isDenylisted(path)) {
        return {
          path,
          previousPath: f.previous_filename ?? null,
          status: fileStatus,
          additions: f.additions,
          deletions: f.deletions,
          patch: "",
          omitted: true,
          omittedReason: "denylist",
        };
      }

      const patch = f.patch ?? "";
      if (patch.length > budgetRemaining) {
        const trimmed = patch.slice(0, budgetRemaining);
        budgetRemaining = 0;
        return {
          path,
          previousPath: f.previous_filename ?? null,
          status: fileStatus,
          additions: f.additions,
          deletions: f.deletions,
          patch: trimmed,
          omitted: true,
          omittedReason: "budget",
        };
      }

      budgetRemaining -= patch.length;
      return {
        path,
        previousPath: f.previous_filename ?? null,
        status: fileStatus,
        additions: f.additions,
        deletions: f.deletions,
        patch,
        omitted: false,
        omittedReason: null,
      };
    });

    commitData.push({
      sha: c.sha,
      message: c.commit.message.split("\n")[0], // first line only
      authorLogin: c.author?.login ?? null,
      authorName: c.commit.author?.name ?? null,
      authoredAt: c.commit.author?.date ?? new Date().toISOString(),
      ciStatus,
      files: normalizedFiles,
      additions: detail.stats?.additions ?? 0,
      deletions: detail.stats?.deletions ?? 0,
      filePaths: rawFiles.map((f) => f.filename),
    });
  }

  // ── 4. Hindsight pass ─────────────────────────────────────────────────────
  const hindsightMap = detectHindsight(
    commitData.map((c) => ({ sha: c.sha, message: c.message, files: c.filePaths }))
  );

  // ── 5. Build NormalizedCommit[] ───────────────────────────────────────────
  const normalizedCommits: NormalizedCommit[] = commitData.map((c) => ({
    sha: c.sha,
    message: c.message,
    authorLogin: c.authorLogin,
    authorName: c.authorName,
    authoredAt: c.authoredAt,
    ciStatus: c.ciStatus,
    files: c.files,
    additions: c.additions,
    deletions: c.deletions,
    wasRevertedLater: hindsightMap.get(c.sha) !== null,
    fixedByLaterCommit: hindsightMap.get(c.sha) ?? null,
  }));

  // ── 6. Review comments ───────────────────────────────────────────────────
  const rawComments = await octokit.paginate(
    octokit.pulls.listReviewComments,
    { owner, repo, pull_number: prNumber, per_page: 100 }
  );

  const reviewComments: NormalizedReviewComment[] = rawComments.map((c) => ({
    author: c.user?.login ?? null,
    body: c.body,
    path: c.path ?? null,
    createdAt: c.created_at,
  }));

  // ── 7. Head CI (for outcome signal) ──────────────────────────────────────
  // Same rule as each commit's grade (statuses + check runs), so the ending
  // and the grades never disagree about CI. Usually a cache hit: the head is
  // normally the last commit fetched above.
  const outcomeSignal = ciToOutcome(
    await cached(
      `ci:v2:${owner}:${repo}:${pr.head.sha}`,
      () => fetchCommitCi(owner, repo, pr.head.sha),
      TTL_CI_STATUS
    )
  );

  // ── 8. Group into moves ───────────────────────────────────────────────────
  const moves = groupCommits(normalizedCommits);

  // ── 9. Aggregate totals ───────────────────────────────────────────────────
  const totalFilesChanged = new Set(
    normalizedCommits.flatMap((c) => c.files.map((f) => f.path))
  ).size;

  return {
    owner,
    repo,
    prNumber,
    title: pr.title,
    headSha: pr.head.sha,
    prState,
    outcomeSignal,
    moves,
    reviewComments,
    totalCommits: normalizedCommits.length,
    rawCommitCount,
    totalFilesChanged,
    totalAdditions: normalizedCommits.reduce((s, c) => s + c.additions, 0),
    totalDeletions: normalizedCommits.reduce((s, c) => s + c.deletions, 0),
  };
}
