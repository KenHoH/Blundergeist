"use client";

import React, { useState } from "react";
import { ReviewMove, MoveLabel, GameReviewPayload } from "../types/review";
import { CommitDiffModal } from "./commit-diff-modal";
import { parseDiffByFile } from "./commit-diff-modal";
import { MAX_EXPLANATIONS, type ExplainBudgetState } from "@/hooks/use-explain-budget";
import { commitNotation } from "@/lib/chess/notation";
import { ExplainMeter, explainButtonLabel, EXPLAIN_RESET_NOTE } from "./explain-meter";
import {
  ISSUE_LABELS,
  LABEL_ORDER,
  TONE_BADGE,
  TONE_TEXT,
  countIssues,
  countLabels,
  reviewVerdict,
  scoreExplanation,
  scoreTone,
} from "@/lib/review-verdict";

export interface BestMoveCardProps {
  /** The selected commit; null shows the PR summary. */
  move: ReviewMove | null;
  payload: GameReviewPayload;
  /** The page's explanation budget (shared with the commit list). */
  explain: ExplainBudgetState;
  /** False in demo mode: explanations can't be requested. */
  explainEnabled: boolean;
}

export function getDiffStats(codeSnippet?: string): {
  additions: number;
  deletions: number;
  filesCount: number;
  lines: string[];
} {
  if (!codeSnippet) {
    return { additions: 0, deletions: 0, filesCount: 0, lines: [] };
  }
  const lines = codeSnippet.split("\n");
  let additions = 0;
  let deletions = 0;

  for (const line of lines) {
    if (line.startsWith("+") && !line.startsWith("+++")) additions++;
    else if (line.startsWith("-") && !line.startsWith("---")) deletions++;
  }

  // Use parseDiffByFile for an accurate file count instead of counting @@ markers,
  // which over-counts when a single file has multiple hunks.
  const filesCount = parseDiffByFile(codeSnippet).length || (lines.length > 0 ? 1 : 0);

  return { additions, deletions, filesCount, lines };
}

export function getLabelBadgeStyle(label: MoveLabel): {
  bg: string;
  text: string;
  border: string;
  icon: string;
} {
  switch (label) {
    case "Brilliant":
      return {
        bg: "bg-cyan-950/40",
        text: "text-cyan-300",
        border: "border-cyan-500/40",
        icon: "!!",
      };
    case "Best":
      return {
        bg: "bg-emerald-950/40",
        text: "text-emerald-300",
        border: "border-emerald-500/40",
        icon: "*",
      };
    case "Good":
      return {
        bg: "bg-blue-950/40",
        text: "text-blue-300",
        border: "border-blue-500/40",
        icon: "+",
      };
    case "Inaccuracy":
      return {
        bg: "bg-yellow-950/40",
        text: "text-yellow-300",
        border: "border-yellow-500/40",
        icon: "?!",
      };
    case "Mistake":
      return {
        bg: "bg-orange-950/40",
        text: "text-orange-300",
        border: "border-orange-500/40",
        icon: "?",
      };
    case "Blunder":
      return {
        bg: "bg-rose-950/40",
        text: "text-rose-300",
        border: "border-rose-500/40",
        icon: "??",
      };
  }
}

export const MOVE_LABEL_LEGEND: Array<{
  label: MoveLabel;
  description: string;
}> = [
  {
    label: "Brilliant",
    description: "High-impact optimization or critical architectural win.",
  },
  {
    label: "Best",
    description: "Clean, well-tested commit with minimal risk.",
  },
  {
    label: "Good",
    description: "Solid change following project conventions.",
  },
  {
    label: "Inaccuracy",
    description: "Minor complexity, scope creep, or missing edge-case check.",
  },
  {
    label: "Mistake",
    description: "Introduces regression risk, tech debt, or test gaps.",
  },
  {
    label: "Blunder",
    description: "Breaks CI, introduces a bug, or creates severe risk.",
  },
];

export function MoveLabelIcon({
  label,
  className = "w-3.5 h-3.5 shrink-0",
}: {
  label: MoveLabel;
  className?: string;
}) {
  switch (label) {
    case "Brilliant":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z" />
        </svg>
      );
    case "Best":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case "Good":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v8M8 12h8" />
        </svg>
      );
    case "Inaccuracy":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v5M12 16h.01" />
        </svg>
      );
    case "Mistake":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m10.29 3.86-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.71-3.14l-8-14a2 2 0 0 0-3.42 0Z" />
          <path d="M12 9v4M12 17h.01" />
        </svg>
      );
    case "Blunder":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2" />
          <path d="m15 9-6 6M9 9l6 6" />
        </svg>
      );
  }
}

export function MoveBadge({ label }: { label: MoveLabel }) {
  const badge = getLabelBadgeStyle(label);
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold border ${badge.bg} ${badge.text} ${badge.border}`}
    >
      <MoveLabelIcon label={label} />
      <span>{label}</span>
    </span>
  );
}

export function BestMoveCard({ move, payload, explain, explainEnabled }: BestMoveCardProps) {
  if (!move) return <PrSummaryCard payload={payload} />;
  // Keyed so the diff popup and copy state reset per commit.
  return (
    <CommitCard
      key={move.commitSha}
      move={move}
      repo={payload.repo}
      explain={explain}
      explainEnabled={explainEnabled}
    />
  );
}

/** "Unknown author", "@a", or "@a +2" for several commit authors. */
function authorsSummary(moves: readonly ReviewMove[]): string {
  const all = [
    ...new Set(moves.flatMap((m) => (m.author ? m.author.split(", ") : []))),
  ];
  if (all.length === 0) return "Unknown";
  return all.length === 1 ? all[0] : `${all[0]} +${all.length - 1}`;
}

const TILE_LABEL =
  "block whitespace-nowrap text-xs uppercase tracking-wider text-ash/80 font-semibold";

/** Selected position 0: the verdict first, then the PR's numbers. */
function PrSummaryCard({ payload }: { payload: GameReviewPayload }) {
  const totalFilesChanged =
    new Set(
      payload.moves
        .flatMap((m) => (m.codeSnippet ? m.codeSnippet.split("\n") : []))
        .filter((l) => l.startsWith("@@ "))
        .map((l) => l.replace(/^@@\s*/, "").trim())
    ).size || payload.moves.filter((m) => Boolean(m.codeSnippet)).length;
  const totalDiff = payload.moves.reduce(
    (acc, m) => {
      const s = getDiffStats(m.codeSnippet);
      return { add: acc.add + s.additions, del: acc.del + s.deletions };
    },
    { add: 0, del: 0 }
  );
  const issueCount = countIssues(payload.moves);
  const counts = countLabels(payload.moves);
  const verdict = reviewVerdict(payload);
  const authors = authorsSummary(payload.moves);

  return (
    <div className="rv-panel p-5 flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-ivory">
          PR Summary
        </h2>
        <span
          className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${TONE_BADGE[verdict.tone]}`}
          title={verdict.detail}
        >
          {verdict.label}
        </span>
      </div>

      {/* Verdict: score, what it's made of, CI */}
      <div className="flex items-center gap-4">
        <span
          className={`font-display text-4xl font-bold leading-none ${TONE_TEXT[scoreTone(payload.accuracyScore)]}`}
        >
          {payload.accuracyScore}%
        </span>
        <div className="min-w-0 flex flex-col gap-1">
          <p className="text-base text-ivory/90 leading-snug">{scoreExplanation(payload.moves)}</p>
          <p className="text-sm text-ash leading-snug">{verdict.detail}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5" aria-label="Commit grades">
        {LABEL_ORDER.filter((l) => counts[l] > 0).map((l) => {
          const b = getLabelBadgeStyle(l);
          return (
            <span
              key={l}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${b.bg} ${b.text} ${b.border}`}
            >
              <MoveLabelIcon label={l} className="size-3 shrink-0" />
              {counts[l]} {l}
            </span>
          );
        })}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
        <div className="rv-inset p-2.5 min-w-0">
          <span className={TILE_LABEL}>{authors.includes("+") ? "Authors" : "Author"}</span>
          <span className="font-mono text-ivory font-medium truncate block mt-0.5" title={authors}>
            {authors}
          </span>
        </div>
        <div className="rv-inset p-2.5 min-w-0">
          <span className={TILE_LABEL}>Files</span>
          <span className="font-mono text-ivory font-medium block mt-0.5">
            {totalFilesChanged}
          </span>
        </div>
        <div className="rv-inset p-2.5 min-w-0">
          <span className={TILE_LABEL}>Diff</span>
          <span className="font-mono font-medium block mt-0.5 whitespace-nowrap">
            <span className="text-emerald-400">+{totalDiff.add}</span>{" "}
            <span className="text-rose-400">−{totalDiff.del}</span>
          </span>
        </div>
        <div className="rv-inset p-2.5 min-w-0">
          <span className={TILE_LABEL}>Issues</span>
          <span
            className={`font-mono font-medium block mt-0.5 ${issueCount > 0 ? "text-amber-300" : "text-emerald-300"}`}
          >
            {issueCount}
          </span>
        </div>
      </div>

      <p className="text-sm text-ash">
        Select a commit below or press Play to see its explanation, suggested fix and diff.
      </p>
    </div>
  );
}

function CommitCard({
  move,
  repo,
  explain,
  explainEnabled,
}: {
  move: ReviewMove;
  repo: string;
  explain: ExplainBudgetState;
  explainEnabled: boolean;
}) {
  const [isDiffOpen, setIsDiffOpen] = useState(false);

  const isProblematic = ISSUE_LABELS.has(move.label);
  const diff = getDiffStats(move.codeSnippet);
  const commitUrl = `https://github.com/${repo}/commit/${move.commitSha}`;

  const status = explainEnabled ? explain.statuses[move.commitSha] : undefined;
  const ai = status?.state === "done" ? status.result : null;
  const reason = ai?.reason ?? move.reason;
  // Live heuristic payloads only carry a placeholder fix; a real one comes
  // from the AI. Demo data carries its own.
  const fix = ai ? ai.bestMove : explainEnabled ? undefined : move.bestMove;
  const left = Math.max(0, MAX_EXPLANATIONS - explain.used);

  return (
    <div className="rv-panel p-5 flex flex-col gap-3.5 transition-all">
      {/* Grade and board move */}
      <div className="flex items-center gap-2">
        <MoveBadge label={move.label} />
        <span
          className="rv-inset font-mono text-sm text-ash px-1.5 py-0.5 rounded"
          title="This commit's White move and Black's reply"
        >
          {commitNotation(move)}
        </span>
      </div>

      {/* Commit Message */}
      <p className="text-lg font-semibold text-ivory leading-snug">{move.commitMessage}</p>

      {/* Explanation: the heuristic signals, or the AI's reading */}
      <div className="rv-inset p-3 text-base text-ivory/80 leading-relaxed flex flex-col gap-2">
        <div>
          <span className="font-semibold text-ivory flex items-center gap-1.5 mb-0.5">
            Why {move.label}
            {ai && (
              <span className="text-xs font-medium text-ash/80 uppercase tracking-wider">
                · AI explanation
              </span>
            )}
          </span>
          {reason}
        </div>
        {explainEnabled && !ai && (
          <ExplainAction
            status={status}
            left={left}
            label={isProblematic ? "Explain & suggest a fix" : "Explain with AI"}
            onRequest={() => void explain.requestExplanation(move.commitSha)}
          />
        )}
      </div>

      {/* Suggested Fix */}
      {fix && (
        <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-3 text-base flex flex-col gap-1">
          <span className="text-emerald-300 font-semibold">Suggested fix</span>
          <p className="text-ivory/85">{fix}</p>
        </div>
      )}

      {/* Commit Diff: opens a side-by-side popup on this same page */}
      <div className="rv-inset overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 border-b border-crimson/12 bg-crimson/4 text-sm">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-ivory/85">Commit Diff</span>
            {diff.lines.length > 0 && (
              <span className="font-mono text-ash">
                {diff.filesCount} {diff.filesCount === 1 ? "file" : "files"} ·{" "}
                <span className="text-emerald-400">+{diff.additions}</span>{" "}
                <span className="text-rose-400">−{diff.deletions}</span>
              </span>
            )}
          </div>
          <a
            href={commitUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-crimson-hover hover:text-ivory hover:underline font-medium transition-colors"
          >
            View on GitHub ↗
          </a>
        </div>

        <div className="p-3">
          <button
            type="button"
            disabled={diff.lines.length === 0}
            onClick={() => setIsDiffOpen(true)}
            className="rv-btn w-full py-2 text-sm"
          >
            {diff.lines.length === 0 ? "No diff available" : "View Code Diff"}
          </button>
        </div>
      </div>

      <CommitDiffModal
        isOpen={isDiffOpen}
        onClose={() => setIsDiffOpen(false)}
        codeSnippet={move.codeSnippet}
        commitSha={move.commitSha}
        commitMessage={move.commitMessage}
        filesOmitted={move.filesOmitted}
        linesTruncated={move.linesTruncated}
      />
    </div>
  );
}

function ExplainAction({
  status,
  left,
  label,
  onRequest,
}: {
  status: ExplainBudgetState["statuses"][string] | undefined;
  left: number;
  label: string;
  onRequest: () => void;
}) {
  const loading = status?.state === "loading";
  const error =
    status?.state === "error"
      ? status.message
      : status?.state === "rate_limited"
      ? "The AI is busy. Try again in a moment; this didn't use an explanation."
      : null;

  if (left === 0 && !loading) {
    return (
      <p className="text-sm text-ash/80">
        No AI explanations left for this PR. {EXPLAIN_RESET_NOTE} The grade above comes from CI, diff size and history.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onRequest}
        disabled={loading}
        aria-busy={loading}
        className="rv-btn-ghost px-3 py-1.5 text-sm font-semibold"
      >
        {loading ? "Asking the AI…" : explainButtonLabel(label, left)}
      </button>
      <span className="inline-flex items-center gap-2 text-sm text-ash/80">
        <ExplainMeter left={left} max={MAX_EXPLANATIONS} />
        Shared by everyone viewing this PR
      </span>
      {error && <p className="basis-full text-sm text-rose-400">{error}</p>}
    </div>
  );
}
