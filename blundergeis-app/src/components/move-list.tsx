"use client";

import React, { useRef, useEffect, useState, useMemo } from "react";
import { ReviewMove, MoveLabel } from "../types/review";
import { MoveBadge, MOVE_LABEL_LEGEND, getDiffStats } from "./best-move-card";
import { useExplainBudget, MAX_EXPLANATIONS } from "@/hooks/use-explain-budget";

export interface MoveListProps {
  moves: ReviewMove[];
  currentIndex: number;
  repo?: string;
  owner?: string;
  prNumber?: number;
  headSha?: string;
  onSelectMove: (index: number) => void;
}

type FilterMode = "all" | "issues";

const ISSUE_LABELS = new Set<MoveLabel>(["Inaccuracy", "Mistake", "Blunder"]);

const SEVERITY_RANK: Record<MoveLabel, number> = {
  Blunder: 3,
  Mistake: 2,
  Inaccuracy: 1,
  Good: 0,
  Best: 0,
  Brilliant: 0,
};

export function MoveList({
  moves,
  currentIndex,
  repo,
  owner,
  prNumber,
  headSha,
  onSelectMove,
}: MoveListProps) {
  const listContainerRef = useRef<HTMLDivElement | null>(null);
  const activeItemRef = useRef<HTMLDivElement | null>(null);
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [showLegend, setShowLegend] = useState(false);
  const [expandedPositions, setExpandedPositions] = useState<Record<number, boolean>>({});

  // ── Explain budget ────────────────────────────────────────────────────
  // Gracefully degrade when params are missing (e.g. mock/demo mode).
  const explainEnabled = Boolean(owner && prNumber && headSha);
  const budget = useExplainBudget({
    owner:    owner ?? "",
    repo:     repo?.split("/")[1] ?? repo ?? "",
    prNumber: prNumber ?? 0,
    headSha:  headSha ?? "",
  });

  const authorHandle = repo ? `@${repo.split("/")[0]}` : "@author";

  const indexedMoves = useMemo(
    () =>
      moves.map((move, idx) => ({
        move,
        movePosition: idx + 1,
      })),
    [moves]
  );

  const issueCount = useMemo(
    () => indexedMoves.filter(({ move }) => ISSUE_LABELS.has(move.label)).length,
    [indexedMoves]
  );

  const filteredMoves = useMemo(() => {
    if (filterMode === "issues") {
      return indexedMoves.filter(({ move }) => ISSUE_LABELS.has(move.label));
    }
    return indexedMoves;
  }, [indexedMoves, filterMode]);

  const worstMovePosition = useMemo(() => {
    if (indexedMoves.length === 0) return null;
    let worst = indexedMoves[0];
    for (const item of indexedMoves) {
      const sevDiff =
        SEVERITY_RANK[item.move.label] - SEVERITY_RANK[worst.move.label];
      if (
        sevDiff > 0 ||
        (sevDiff === 0 && item.move.evalScore < worst.move.evalScore)
      ) {
        worst = item;
      }
    }
    return worst.movePosition;
  }, [indexedMoves]);

  useEffect(() => {
    const container = listContainerRef.current;
    const activeItem = activeItemRef.current;
    if (!container || !activeItem) return;

    const itemTop = activeItem.offsetTop;
    const itemBottom = itemTop + activeItem.offsetHeight;
    const viewTop = container.scrollTop;
    const viewBottom = viewTop + container.clientHeight;

    if (itemTop < viewTop) {
      container.scrollTo({ top: itemTop - 8, behavior: "smooth" });
    } else if (itemBottom > viewBottom) {
      container.scrollTo({
        top: itemBottom - container.clientHeight + 8,
        behavior: "smooth",
      });
    }
  }, [currentIndex, filterMode]);

  const toggleExpand = (pos: number) => {
    setExpandedPositions((prev) => ({ ...prev, [pos]: !prev[pos] }));
  };

  return (
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm flex flex-col h-[440px] overflow-hidden">
      {/* Header */}
      <div className="shrink-0 flex flex-col gap-2.5 border-b border-zinc-100 dark:border-zinc-800 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Commits ({moves.length})
            </span>
            <span className="text-xs font-mono text-zinc-400">
              {currentIndex === 0
                ? "Start"
                : `Move ${currentIndex} of ${moves.length}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {worstMovePosition !== null && (
              <button
                type="button"
                onClick={() => onSelectMove(worstMovePosition)}
                className="px-2 py-1 rounded-md bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 text-[11px] font-semibold transition cursor-pointer"
                title={`Jump to worst move (Move ${worstMovePosition})`}
              >
                Jump to worst
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowLegend((prev) => !prev)}
              className={`px-2 py-1 rounded-md border text-[11px] font-semibold transition cursor-pointer ${
                showLegend
                  ? "bg-zinc-700 border-zinc-500 text-zinc-100"
                  : "bg-zinc-800/80 hover:bg-zinc-800 border-zinc-700 text-zinc-300"
              }`}
              aria-expanded={showLegend}
            >
              Legend
            </button>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilterMode("all")}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
              filterMode === "all"
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                : "bg-zinc-800/60 text-zinc-400 border border-zinc-800 hover:bg-zinc-800 hover:text-zinc-200"
            }`}
          >
            All ({moves.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode("issues")}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
              filterMode === "issues"
                ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                : "bg-zinc-800/60 text-zinc-400 border border-zinc-800 hover:bg-zinc-800 hover:text-zinc-200"
            }`}
          >
            Inaccuracies / Mistakes ({issueCount})
          </button>
        </div>

        {/* Explain budget notice */}
        {explainEnabled && (
          <div className={`flex items-center gap-1.5 text-[11px] font-medium rounded-md px-2.5 py-1.5 border ${
            budget.exhausted
              ? "bg-zinc-800/80 border-zinc-700 text-zinc-400"
              : "bg-zinc-900/60 border-zinc-800 text-zinc-400"
          }`}>
            <span
              aria-label={`${budget.used} of ${MAX_EXPLANATIONS} LLM explanations used`}
              title="Click 'Why' on any commit to request an AI explanation. Limit: 3 per PR review."
            >
              🔍 Explanations:{" "}
              <span className={budget.exhausted ? "text-zinc-500" : "text-emerald-400 font-bold"}>
                {budget.used}/{MAX_EXPLANATIONS}
              </span>
            </span>
            {budget.exhausted && (
              <span className="text-zinc-500">— limit reached</span>
            )}
            {!budget.exhausted && (
              <span className="text-zinc-600">
                · {MAX_EXPLANATIONS - budget.used} remaining
              </span>
            )}
          </div>
        )}

        {/* Collapsible Badge Legend */}
        {showLegend && (
          <div className="rounded-lg bg-zinc-950/90 border border-zinc-800 p-2.5 grid grid-cols-1 gap-1.5 text-xs">
            {MOVE_LABEL_LEGEND.map((item) => (
              <div key={item.label} className="flex items-center gap-2">
                <div className="shrink-0">
                  <MoveBadge label={item.label} />
                </div>
                <span className="text-zinc-400 text-[11px] leading-snug">
                  {item.description}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Scrubbable Moves List */}
      <div
        ref={listContainerRef}
        className="relative flex-1 min-h-0 overflow-y-auto p-2 space-y-1.5"
      >
        {/* Starting Position Row (shown in All mode) */}
        {filterMode === "all" && (
          <div
            ref={currentIndex === 0 ? activeItemRef : null}
            className={`rounded-lg border transition ${
              currentIndex === 0
                ? "bg-emerald-500/15 border-emerald-500/50 border-l-4 border-l-emerald-400"
                : "border-transparent hover:bg-zinc-800/75 hover:border-zinc-700/70"
            }`}
          >
            <button
              type="button"
              onClick={() => onSelectMove(0)}
              className="w-full min-h-[46px] text-left px-3.5 py-3 flex items-center justify-between text-xs cursor-pointer"
            >
              <span
                className={
                  currentIndex === 0
                    ? "font-bold text-zinc-50"
                    : "text-zinc-300 font-medium"
                }
              >
                PR Overview (Initial State)
              </span>
              <span className="font-mono text-xs text-zinc-400">start</span>
            </button>
          </div>
        )}

        {/* Moves */}
        {filteredMoves.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-500">
            No inaccuracies, mistakes, or blunders in this PR.
          </div>
        ) : (
          filteredMoves.map(({ move: m, movePosition }) => {
            const isSelected = currentIndex === movePosition;
            const isExpanded = Boolean(expandedPositions[movePosition]);
            const diff = getDiffStats(m.codeSnippet);

            // Explain budget state for this commit
            const explainStatus = explainEnabled
              ? budget.statuses[m.commitSha]
              : undefined;
            const isLoading    = explainStatus?.state === "loading";
            const hasExplain   = explainStatus?.state === "done";
            const explainError = explainStatus?.state === "error"
              ? explainStatus.message
              : explainStatus?.state === "rate_limited"
              ? "Rate limited — try again in a moment"
              : null;
            // Why button disabled when: loading, budget exhausted (and not yet explained), or no explainEnabled
            const whyDisabled =
              !explainEnabled ||
              isLoading ||
              (!hasExplain && budget.exhausted);

            const whyLabel = isLoading
              ? "Loading…"
              : isExpanded
              ? "Hide ▴"
              : budget.exhausted && !hasExplain
              ? "3/3 used"
              : "Why ▾";

            const handleWhyClick = () => {
              if (whyDisabled) return;
              if (!hasExplain && !isLoading) {
                // Not yet fetched — request explanation, then expand
                budget.requestExplanation(m.commitSha).then(() => {
                  setExpandedPositions((prev) => ({ ...prev, [movePosition]: true }));
                });
              } else {
                // Already have result (or heuristic fallback) — just toggle
                setExpandedPositions((prev) => ({
                  ...prev,
                  [movePosition]: !prev[movePosition],
                }));
              }
            };

            // The reason + bestMove to display: prefer LLM result, else heuristic string
            const displayReason = hasExplain
              ? (explainStatus as { state: "done"; result: { reason: string } }).result.reason
              : m.reason;
            const displayBestMove = hasExplain
              ? (explainStatus as { state: "done"; result: { bestMove?: string } }).result.bestMove
              : m.bestMove;

            return (
              <div
                key={`${m.commitSha}-${movePosition}`}
                ref={isSelected ? activeItemRef : null}
                className={`rounded-lg border transition ${
                  isSelected
                    ? "bg-emerald-500/15 border-emerald-500/50 border-l-4 border-l-emerald-400"
                    : "border-transparent hover:bg-zinc-800/75 hover:border-zinc-700/70"
                }`}
              >
                <div className="flex items-start justify-between gap-2 px-3.5 py-3">
                  {/* Primary clickable area: leads with commit message + metadata */}
                  <button
                    type="button"
                    onClick={() => onSelectMove(movePosition)}
                    className="flex-1 min-w-0 text-left flex flex-col gap-1.5 cursor-pointer"
                  >
                    {/* Commit Message (Primary) */}
                    <div className="flex items-start gap-2 min-w-0">
                      <span
                        className={`font-mono text-xs shrink-0 pt-0.5 ${
                          isSelected
                            ? "text-emerald-400 font-bold"
                            : "text-zinc-500"
                        }`}
                      >
                        {movePosition}.
                      </span>
                      <span
                        className={`text-xs leading-snug line-clamp-2 ${
                          isSelected
                            ? "font-bold text-zinc-50"
                            : "font-medium text-zinc-200"
                        }`}
                      >
                        {m.commitMessage}
                      </span>
                    </div>

                    {/* Secondary Metadata: SHA, Author, Diff Size, Chess SAN */}
                    <div className="flex items-center flex-wrap gap-2 pl-5 text-[11px] text-zinc-400">
                      <span className="font-mono text-zinc-300 bg-zinc-800/90 px-1.5 py-0.5 rounded">
                        {m.commitSha}
                      </span>
                      <span>{authorHandle}</span>
                      {diff.lines.length > 0 && (
                        <span className="font-mono">
                          <span className="text-emerald-400">
                            +{diff.additions}
                          </span>{" "}
                          <span className="text-rose-400">
                            −{diff.deletions}
                          </span>
                        </span>
                      )}
                      <span
                        className="font-mono text-[10px] text-zinc-500 bg-zinc-950/90 border border-zinc-800 px-1.5 py-0.5 rounded"
                        title={`Board move: ${m.san}`}
                      >
                        {m.san}
                      </span>
                    </div>
                  </button>

                  {/* Right side: Badge + Why toggle */}
                  <div className="shrink-0 flex flex-col items-end gap-1.5">
                    <MoveBadge label={m.label} />
                    <button
                      type="button"
                      onClick={handleWhyClick}
                      aria-expanded={isExpanded}
                      disabled={whyDisabled}
                      title={
                        budget.exhausted && !hasExplain
                          ? "3/3 AI explanations used for this PR"
                          : !explainEnabled
                          ? "Explanations not available in demo mode"
                          : "Request an AI explanation for this commit"
                      }
                      className={`text-[11px] font-medium px-1.5 py-0.5 rounded transition ${
                        whyDisabled
                          ? "text-zinc-600 cursor-not-allowed opacity-60"
                          : isLoading
                          ? "text-amber-400 cursor-wait animate-pulse"
                          : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 cursor-pointer"
                      }`}
                    >
                      {whyLabel}
                    </button>
                  </div>
                </div>

                {/* Expandable Classification Reason & Best Move */}
                {isExpanded && (
                  <div className="mx-3.5 mb-3 rounded-lg bg-zinc-950/80 border border-zinc-800 p-2.5 text-xs flex flex-col gap-1.5">
                    {explainError ? (
                      <p className="text-rose-400 leading-relaxed">{explainError}</p>
                    ) : (
                      <>
                        <p className="text-zinc-300 leading-relaxed">
                          <span className="font-semibold text-zinc-100">
                            Why {m.label}:{" "}
                          </span>
                          {displayReason}
                        </p>
                        {displayBestMove ? (
                          <p className="text-emerald-300 leading-relaxed">
                            <span className="font-semibold">Best move was… </span>
                            {displayBestMove}
                          </p>
                        ) : (
                          <p className="text-zinc-500 text-[11px]">
                            Optimal move played — no alternative change suggested.
                          </p>
                        )}
                        {hasExplain && (
                          <p className="text-zinc-600 text-[10px] mt-0.5">AI explanation</p>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
