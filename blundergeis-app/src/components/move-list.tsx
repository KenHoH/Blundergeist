"use client";

import React, { useRef, useEffect, useState, useMemo } from "react";
import { ReviewMove, MoveLabel } from "../types/review";
import { MoveBadge, MOVE_LABEL_LEGEND, getDiffStats } from "./best-move-card";
import { MAX_EXPLANATIONS, type ExplainBudgetState, type ExplainStatus } from "@/hooks/use-explain-budget";
import { ISSUE_LABELS } from "@/lib/review-verdict";
import { commitNotation } from "@/lib/chess/notation";
import { ExplainMeter, explainSummary, EXPLAIN_RESET_NOTE } from "./explain-meter";

export interface MoveListProps {
  moves: ReviewMove[];
  currentIndex: number;
  repo?: string;
  /** The page's explanation budget (shared with the selected commit's card). */
  explain: ExplainBudgetState;
  /** False in demo mode: explanations can't be requested. */
  explainEnabled: boolean;
}

type FilterMode = "all" | "issues";

const SEVERITY_RANK: Record<MoveLabel, number> = {
  Blunder: 3,
  Mistake: 2,
  Inaccuracy: 1,
  Good: 0,
  Best: 0,
  Brilliant: 0,
};

const SHORT_SHA = 7;

export function MoveList({
  moves,
  currentIndex,
  explain,
  explainEnabled,
}: MoveListProps) {
  const listContainerRef = useRef<HTMLDivElement | null>(null);
  const activeItemRef = useRef<HTMLDivElement | null>(null);
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [showLegend, setShowLegend] = useState(false);
  const [expandedPositions, setExpandedPositions] = useState<Record<number, boolean>>({});
  const [copiedSha, setCopiedSha] = useState<string | null>(null);
  const left = Math.max(0, MAX_EXPLANATIONS - explain.used);

  const copySha = (sha: string) => {
    navigator.clipboard?.writeText(sha).catch(() => {});
    setCopiedSha(sha);
    setTimeout(() => setCopiedSha((c) => (c === sha ? null : c)), 1500);
  };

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

  // An empty filter can't be picked; drop back to All if it empties.
  const activeFilter: FilterMode = issueCount === 0 ? "all" : filterMode;

  const filteredMoves = useMemo(() => {
    if (activeFilter === "issues") {
      return indexedMoves.filter(({ move }) => ISSUE_LABELS.has(move.label));
    }
    return indexedMoves;
  }, [indexedMoves, activeFilter]);

  // Only meaningful when something was flagged.
  const worstMovePosition = useMemo(() => {
    if (issueCount === 0) return null;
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
  }, [indexedMoves, issueCount]);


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
  }, [currentIndex, activeFilter]);

  // The list follows the board; it never moves it. "Jump to worst" opens the
  // worst commit's details here and scrolls to it, leaving the board alone.
  const jumpToWorst = () => {
    if (worstMovePosition === null) return;
    if (worstMovePosition !== currentIndex) {
      setExpandedPositions((prev) => ({ ...prev, [worstMovePosition]: true }));
    }
    const container = listContainerRef.current;
    const row = container?.querySelector<HTMLElement>(`[data-move-position="${worstMovePosition}"]`);
    if (container && row) container.scrollTo({ top: row.offsetTop - 8, behavior: "smooth" });
  };

  const toggleExpand = (pos: number) => {
    setExpandedPositions((prev) => ({ ...prev, [pos]: !prev[pos] }));
  };

  return (
    <div className="rv-panel flex flex-col h-[440px] overflow-hidden">
      {/* Header */}
      <div className="shrink-0 flex flex-col gap-2.5 border-b border-crimson/15 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-lg font-semibold text-ivory">
              Commits ({moves.length})
            </h2>
            <span className="text-sm font-mono text-ash/80">
              {currentIndex === 0
                ? "Position: Start"
                : `Move ${currentIndex} of ${moves.length}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {worstMovePosition !== null && (
              <button
                type="button"
                onClick={jumpToWorst}
                className="px-2 py-1 rounded-md bg-crimson/15 hover:bg-crimson/30 border border-crimson/45 text-[#ff8a92] hover:text-ivory text-sm font-semibold transition cursor-pointer"
                title={`Show the worst commit (Move ${worstMovePosition}) in the list`}
              >
                Jump to worst
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowLegend((prev) => !prev)}
              className={`px-2 py-1 rounded-md border text-sm font-semibold transition cursor-pointer ${
                showLegend
                  ? "bg-crimson/15 border-crimson/50 text-ivory"
                  : "bg-white/3 hover:bg-crimson/10 border-crimson/20 hover:border-crimson/45 text-ivory/80 hover:text-ivory"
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
            className={`px-2.5 py-1 rounded-md text-sm font-medium transition cursor-pointer ${
              activeFilter === "all"
                ? "bg-crimson/15 text-ivory border border-crimson/50"
                : "bg-white/3 text-ash border border-crimson/15 hover:bg-crimson/10 hover:text-ivory"
            }`}
          >
            All ({moves.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode("issues")}
            disabled={issueCount === 0}
            title={
              issueCount === 0
                ? "No commits were graded Inaccuracy, Mistake or Blunder"
                : "Commits graded Inaccuracy, Mistake or Blunder"
            }
            className={`px-2.5 py-1 rounded-md text-sm font-medium transition ${
              activeFilter === "issues"
                ? "bg-amber-500/15 text-amber-300 border border-amber-500/40 cursor-pointer"
                : issueCount === 0
                ? "bg-white/2 text-ash/45 border border-crimson/10 cursor-not-allowed"
                : "bg-white/3 text-ash border border-crimson/15 hover:bg-crimson/10 hover:text-ivory cursor-pointer"
            }`}
          >
            Issues ({issueCount})
          </button>
        </div>

        {/* Explanation budget */}
        {explainEnabled && (
          <div
            className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium rounded-md px-2.5 py-1.5 border bg-black/30 ${
              left === 1 ? "border-amber-500/30 text-amber-200/90" : "border-crimson/12 text-ash"
            }`}
          >
            <SparkleIcon />
            <span className="text-ivory/90">AI explanations</span>
            <ExplainMeter left={left} max={MAX_EXPLANATIONS} />
            <span>{explainSummary(left, MAX_EXPLANATIONS)}</span>
            <span
              tabIndex={0}
              role="img"
              aria-label={EXPLAIN_LIMIT_HELP}
              title={EXPLAIN_LIMIT_HELP}
              className="ml-auto inline-flex rounded-full text-ash/70 hover:text-ivory focus-visible:text-ivory focus-visible:outline focus-visible:outline-crimson/60 cursor-help"
            >
              <InfoIcon />
            </span>
          </div>
        )}
        {explainEnabled && left === 0 && (
          <p className="-mt-1 px-1 text-sm text-ash">{EXPLAIN_RESET_NOTE}</p>
        )}

        {/* Collapsible Badge Legend */}
        {showLegend && (
          <div className="rv-inset p-2.5 grid grid-cols-1 gap-1.5 text-sm">
            {MOVE_LABEL_LEGEND.map((item) => (
              <div key={item.label} className="flex items-center gap-2">
                <div className="shrink-0">
                  <MoveBadge label={item.label} />
                </div>
                <span className="text-ash text-sm leading-snug">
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
        className="rv-scroll relative flex-1 min-h-0 overflow-y-auto p-2 space-y-1.5"
      >
        {/* Starting Position Row (shown in All mode) */}
        {activeFilter === "all" && (
          <div
            ref={currentIndex === 0 ? activeItemRef : null}
            className={`rounded-lg border transition ${
              currentIndex === 0
                ? "bg-crimson/12 border-crimson/45 border-l-4 border-l-crimson shadow-[0_0_20px_-10px_rgba(201,22,36,0.6)]"
                : "border-transparent"
            }`}
          >
            <div className="w-full min-h-[46px] px-3.5 py-3 flex items-center justify-between text-sm">
              <span
                className={
                  currentIndex === 0
                    ? "font-bold text-ivory"
                    : "text-ivory/80 font-medium"
                }
              >
                PR Overview (Initial State)
              </span>
              <span className="font-mono text-sm text-ash">start</span>
            </div>
          </div>
        )}

        {/* Moves */}
        {filteredMoves.length === 0 ? (
          <div className="py-8 text-center text-sm text-ash/80">
            No issues in this PR.
          </div>
        ) : (
          filteredMoves.map(({ move: m, movePosition }) => {
            const isSelected = currentIndex === movePosition;
            const isExpanded = Boolean(expandedPositions[movePosition]);
            const diff = getDiffStats(m.codeSnippet);

            // An AI explanation already fetched for this commit, if any.
            const explained = explainEnabled ? explain.statuses[m.commitSha] : undefined;
            const ai = explained?.state === "done" ? explained.result : null;
            const displayReason = ai?.reason ?? m.reason;
            const displayBestMove = ai ? ai.bestMove : explainEnabled ? undefined : m.bestMove;
            // The selected commit's explanation is open in the card above;
            // other rows can be peeked at without selecting them.
            const showPeek = isExpanded && !isSelected;
            const shortSha = m.commitSha.slice(0, SHORT_SHA);

            return (
              <div
                key={`${m.commitSha}-${movePosition}`}
                ref={isSelected ? activeItemRef : null}
                data-move-position={movePosition}
                className={`rounded-lg border transition ${
                  isSelected
                    ? "bg-crimson/12 border-crimson/45 border-l-4 border-l-crimson shadow-[0_0_20px_-10px_rgba(201,22,36,0.6)]"
                    : "border-transparent"
                }`}
              >
                <div className="flex items-start justify-between gap-2 px-3.5 py-3">
                  {/* The commit's message. Not clickable: the board controls move the board. */}
                  <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                    {/* Commit Message (Primary) */}
                    <div className="flex items-start gap-2 min-w-0">
                      <span
                        className={`font-mono text-sm shrink-0 pt-0.5 ${
                          isSelected
                            ? "text-crimson-hover font-bold"
                            : "text-ash/70"
                        }`}
                      >
                        {movePosition}.
                      </span>
                      <span
                        className={`text-sm leading-snug line-clamp-2 ${
                          isSelected
                            ? "font-bold text-ivory"
                            : "font-medium text-ivory/85"
                        }`}
                      >
                        {m.commitMessage}
                      </span>
                    </div>
                  </div>

                  {/* Right side: grade, and Why for rows that aren't selected */}
                  <div className="shrink-0 flex flex-col items-end gap-1.5">
                    <MoveBadge label={m.label} />
                    {ai && (
                      <span
                        className="inline-flex items-center gap-1 text-xs font-medium text-crimson-hover"
                        title="Already explained. Opening it again is free."
                      >
                        <SparkleIcon />
                        Explained
                      </span>
                    )}
                    {!isSelected && (
                      <button
                        type="button"
                        onClick={() => toggleExpand(movePosition)}
                        aria-expanded={isExpanded}
                        title="Why this grade"
                        className="text-sm font-medium px-1.5 py-0.5 rounded transition text-ash hover:text-ivory hover:bg-crimson/15 cursor-pointer"
                      >
                        {isExpanded ? "Hide ▴" : "Why ▾"}
                      </button>
                    )}
                  </div>
                </div>

                {/* Secondary metadata: short SHA (copy), author, diff size, board move */}
                <div className="flex items-center flex-wrap gap-2 pl-[2.125rem] pr-3.5 pb-3 -mt-1.5 text-sm text-ash">
                  <button
                    type="button"
                    onClick={() => copySha(m.commitSha)}
                    title={`Copy full SHA ${m.commitSha}`}
                    aria-label={`Copy commit SHA ${shortSha}`}
                    className="inline-flex items-center gap-1 font-mono text-ivory/80 hover:text-ivory bg-white/5 hover:bg-crimson/12 border border-transparent hover:border-crimson/35 px-1.5 py-0.5 rounded transition cursor-pointer"
                  >
                    {copiedSha === m.commitSha ? "Copied!" : shortSha}
                    {copiedSha !== m.commitSha && <CopyIcon />}
                  </button>
                  <span className="truncate max-w-[12rem]" title={m.author ? `Author: ${m.author}` : "Author unknown"}>
                    {m.author ?? "Unknown author"}
                  </span>
                  {diff.lines.length > 0 && (
                    <span className="font-mono">
                      <span className="text-emerald-400">+{diff.additions}</span>{" "}
                      <span className="text-rose-400">−{diff.deletions}</span>
                    </span>
                  )}
                  <span
                    className="font-mono text-sm text-ash/80 bg-black/40 border border-crimson/12 px-1.5 py-0.5 rounded"
                    title="This commit's White move and Black's reply"
                  >
                    {commitNotation(m)}
                  </span>
                </div>

                {/* Peek at an unselected commit's grade */}
                {showPeek && (
                  <div className="rv-inset mx-3.5 mb-3 p-2.5 text-base flex flex-col gap-1.5">
                    <p className="text-ivory/80 leading-relaxed">
                      <span className="font-semibold text-ivory">Why {m.label}: </span>
                      {displayReason}
                    </p>
                    {displayBestMove && (
                      <p className="text-emerald-300 leading-relaxed">
                        <span className="font-semibold">Suggested fix: </span>
                        {displayBestMove}
                      </p>
                    )}
                    {ai ? (
                      <p className="text-ash/60 text-xs mt-0.5">AI explanation</p>
                    ) : (
                      explainEnabled && (
                        <PeekExplain
                          status={explained}
                          left={left}
                          onRequest={() => void explain.requestExplanation(m.commitSha)}
                        />
                      )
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

const EXPLAIN_LIMIT_HELP =
  `Each pull request gets ${MAX_EXPLANATIONS} AI explanations, shared by everyone who views it, to keep AI costs down. Select a commit and use "Explain with AI" in its card. Commits marked Explained are free to open again. ${EXPLAIN_RESET_NOTE}`;

function SparkleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 16v-4M12 8h.01" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-3 opacity-70" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15V5a2 2 0 0 1 2-2h10" />
    </svg>
  );
}

/** Asks the AI about one commit from its row, without moving the board. */
function PeekExplain({
  status,
  left,
  onRequest,
}: {
  status: ExplainStatus | undefined;
  left: number;
  onRequest: () => void;
}) {
  if (status?.state === "loading") {
    return (
      <button type="button" disabled aria-busy className="self-start text-sm font-medium text-ash">
        Asking the AI…
      </button>
    );
  }
  if (left === 0) {
    return <p className="text-sm text-ash/80">No AI explanations left for this PR.</p>;
  }
  const error =
    status?.state === "error"
      ? status.message
      : status?.state === "rate_limited"
      ? "The AI is busy. Try again in a moment; this didn't use an explanation."
      : null;
  return (
    <>
      <button
        type="button"
        onClick={onRequest}
        className="self-start text-sm font-medium text-crimson-hover hover:text-ivory hover:underline cursor-pointer"
      >
        Explain this commit with AI →
      </button>
      {error && <p className="text-sm text-rose-400">{error}</p>}
    </>
  );
}
