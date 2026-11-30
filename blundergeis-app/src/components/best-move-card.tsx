"use client";

import React, { useState } from "react";
import { ReviewMove, MoveLabel, GameReviewPayload } from "../types/review";

export interface BestMoveCardProps {
  move: ReviewMove | null;
  prTitle?: string;
  payload?: GameReviewPayload;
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
  const files = new Set<string>();

  for (const line of lines) {
    if (line.startsWith("@@ ")) {
      files.add(line.replace(/^@@\s*/, "").trim());
    } else if (line.startsWith("+") && !line.startsWith("+++")) {
      additions++;
    } else if (line.startsWith("-") && !line.startsWith("---")) {
      deletions++;
    }
  }

  return {
    additions,
    deletions,
    filesCount: files.size > 0 ? files.size : lines.length > 0 ? 1 : 0,
    lines,
  };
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
        bg: "bg-cyan-500/15 dark:bg-cyan-950/40",
        text: "text-cyan-700 dark:text-cyan-300",
        border: "border-cyan-500/40",
        icon: "!!",
      };
    case "Best":
      return {
        bg: "bg-emerald-500/15 dark:bg-emerald-950/40",
        text: "text-emerald-700 dark:text-emerald-300",
        border: "border-emerald-500/40",
        icon: "*",
      };
    case "Good":
      return {
        bg: "bg-blue-500/15 dark:bg-blue-950/40",
        text: "text-blue-700 dark:text-blue-300",
        border: "border-blue-500/40",
        icon: "+",
      };
    case "Inaccuracy":
      return {
        bg: "bg-yellow-500/15 dark:bg-yellow-950/40",
        text: "text-yellow-700 dark:text-yellow-300",
        border: "border-yellow-500/40",
        icon: "?!",
      };
    case "Mistake":
      return {
        bg: "bg-orange-500/15 dark:bg-orange-950/40",
        text: "text-orange-700 dark:text-orange-300",
        border: "border-orange-500/40",
        icon: "?",
      };
    case "Blunder":
      return {
        bg: "bg-rose-500/15 dark:bg-rose-950/40",
        text: "text-rose-700 dark:text-rose-300",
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

function getCiStatusSummary(outcome: GameReviewPayload["outcome"]): {
  label: string;
  badgeClass: string;
} {
  switch (outcome) {
    case "white_win":
      return {
        label: "CI Passing",
        badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
      };
    case "recovery_win":
      return {
        label: "Recovered / Passing",
        badgeClass: "bg-cyan-500/15 text-cyan-300 border-cyan-500/40",
      };
    case "black_mate":
      return {
        label: "CI Failed",
        badgeClass: "bg-rose-500/15 text-rose-300 border-rose-500/40",
      };
    case "draw":
      return {
        label: "Checks Pending",
        badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/40",
      };
  }
}

export function BestMoveCard({ move, prTitle, payload }: BestMoveCardProps) {
  const [copiedSha, setCopiedSha] = useState<string | null>(null);

  if (!move) {
    const owner = payload?.repo.split("/")[0] ?? "author";
    const totalFilesChanged = payload
      ? new Set(
          payload.moves
            .flatMap((m) => (m.codeSnippet ? m.codeSnippet.split("\n") : []))
            .filter((l) => l.startsWith("@@ "))
            .map((l) => l.replace(/^@@\s*/, "").trim())
        ).size || payload.moves.filter((m) => Boolean(m.codeSnippet)).length
      : 0;
    const totalDiff = payload?.moves.reduce(
      (acc, m) => {
        const s = getDiffStats(m.codeSnippet);
        return { add: acc.add + s.additions, del: acc.del + s.deletions };
      },
      { add: 0, del: 0 }
    ) ?? { add: 0, del: 0 };
    const issueCount =
      payload?.moves.filter(
        (m) => m.label === "Inaccuracy" || m.label === "Mistake" || m.label === "Blunder"
      ).length ?? 0;
    const ci = payload ? getCiStatusSummary(payload.outcome) : null;

    return (
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-sm flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
            PR Summary
          </span>
          {ci && (
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${ci.badgeClass}`}
            >
              {ci.label}
            </span>
          )}
        </div>

        <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 leading-snug">
          {payload?.prTitle || prTitle || "Pull Request Overview"}
        </h4>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="rounded-lg bg-zinc-950/70 border border-zinc-800 p-2.5">
            <span className="block text-[10px] uppercase text-zinc-500 font-semibold">
              Author
            </span>
            <span className="font-mono text-zinc-200 font-medium truncate block mt-0.5">
              @{owner}
            </span>
          </div>
          <div className="rounded-lg bg-zinc-950/70 border border-zinc-800 p-2.5">
            <span className="block text-[10px] uppercase text-zinc-500 font-semibold">
              Files Changed
            </span>
            <span className="font-mono text-zinc-200 font-medium block mt-0.5">
              {totalFilesChanged} {totalFilesChanged === 1 ? "file" : "files"}
            </span>
          </div>
          <div className="rounded-lg bg-zinc-950/70 border border-zinc-800 p-2.5">
            <span className="block text-[10px] uppercase text-zinc-500 font-semibold">
              Diff Size
            </span>
            <span className="font-mono font-medium block mt-0.5">
              <span className="text-emerald-400">+{totalDiff.add}</span>{" "}
              <span className="text-rose-400">−{totalDiff.del}</span>
            </span>
          </div>
          <div className="rounded-lg bg-zinc-950/70 border border-zinc-800 p-2.5">
            <span className="block text-[10px] uppercase text-zinc-500 font-semibold">
              Flagged
            </span>
            <span className="font-mono text-amber-300 font-medium block mt-0.5">
              {issueCount} {issueCount === 1 ? "issue" : "issues"}
            </span>
          </div>
        </div>

        <p className="text-xs text-zinc-400">
          Select any commit below or press Play to inspect its diff, evaluation swing, and suggested fixes.
        </p>
      </div>
    );
  }

  const isProblematic =
    move.label === "Inaccuracy" || move.label === "Mistake" || move.label === "Blunder";
  const diff = getDiffStats(move.codeSnippet);
  const commitUrl = payload?.repo
    ? `https://github.com/${payload.repo}/commit/${move.commitSha}`
    : null;

  return (
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-sm flex flex-col gap-3.5 transition-all">
      {/* Header with Classification Badge */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MoveBadge label={move.label} />
          <span className="font-mono text-[11px] text-zinc-400 bg-zinc-950 border border-zinc-800 px-1.5 py-0.5 rounded">
            {move.san}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(move.commitSha).catch(() => {});
            setCopiedSha(move.commitSha);
            setTimeout(() => setCopiedSha(null), 1500);
          }}
          title="Copy commit SHA"
          className="font-mono text-[11px] font-medium text-zinc-700 dark:text-zinc-200 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 border border-zinc-300 dark:border-zinc-700 px-2 py-0.5 rounded transition cursor-pointer"
        >
          {copiedSha === move.commitSha ? "Copied!" : move.commitSha}
        </button>
      </div>

      {/* Commit Message */}
      <div>
        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 leading-snug">
          {move.commitMessage}
        </p>
      </div>

      {/* LLM / Evaluator Reason */}
      <div className="rounded-lg bg-zinc-50 dark:bg-zinc-800/60 p-3 border border-zinc-100 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
        <span className="font-semibold text-zinc-800 dark:text-zinc-200 block mb-0.5">
          Why {move.label}
        </span>
        {move.reason}
      </div>

      {/* Suggested Fix ("Best move was...") */}
      {isProblematic && move.bestMove && (
        <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-3 text-xs flex flex-col gap-1">
          <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
            Best move was…
          </span>
          <p className="text-zinc-700 dark:text-zinc-200">{move.bestMove}</p>
        </div>
      )}

      {/* Commit Diff Section (always shown for selected commit) */}
      <div className="rounded-lg border border-zinc-800 bg-zinc-950/90 overflow-hidden">
        <div className="flex items-center justify-between px-3 py-2 border-b border-zinc-800 bg-zinc-900/70 text-[11px]">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-zinc-300">Commit Diff</span>
            {diff.lines.length > 0 && (
              <span className="font-mono text-zinc-400">
                {diff.filesCount} {diff.filesCount === 1 ? "file" : "files"} ·{" "}
                <span className="text-emerald-400">+{diff.additions}</span>{" "}
                <span className="text-rose-400">−{diff.deletions}</span>
              </span>
            )}
          </div>
          {commitUrl && (
            <a
              href={commitUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-emerald-400 hover:text-emerald-300 hover:underline font-medium"
            >
              View on GitHub ↗
            </a>
          )}
        </div>

        {diff.lines.length > 0 ? (
          <div className="p-2.5 font-mono text-[11px] overflow-x-auto text-zinc-100 leading-normal max-h-48 overflow-y-auto">
            {diff.lines.map((line, i) => {
              const isAdd = line.startsWith("+");
              const isDel = line.startsWith("-");
              const isHeader = line.startsWith("@@");
              return (
                <div
                  key={i}
                  className={
                    isHeader
                      ? "text-cyan-400/90 font-semibold pb-1"
                      : isAdd
                        ? "text-emerald-400 bg-emerald-950/40 -mx-2.5 px-2.5"
                        : isDel
                          ? "text-rose-400 bg-rose-950/40 -mx-2.5 px-2.5"
                          : "text-zinc-400"
                  }
                >
                  {line}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-3 text-xs text-zinc-500">
            No inline diff hunk available for this commit.
          </div>
        )}
      </div>
    </div>
  );
}
