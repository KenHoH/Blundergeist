"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { GameReviewPayload } from "@/types/review";
import sampleReviewData from "@/mocks/sample-review.json";
import { useReviewPlayer } from "@/hooks/use-review-player";
import { ChessBoardPanel } from "@/components/chess-board-panel";
import { BestMoveCard } from "@/components/best-move-card";
import { MoveList } from "@/components/move-list";
import { SummaryModal } from "@/components/summary-modal";

interface ReviewClientViewProps {
  owner: string;
  repo: string;
  prNumber: number;
}

export default function ReviewClientView({
  owner,
  repo,
  prNumber,
}: ReviewClientViewProps) {
  const [payload, setPayload] = useState<GameReviewPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSummaryOpen, setIsSummaryOpen] = useState(false);
  const [isBannerDismissed, setIsBannerDismissed] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const handleRetry = () => {
    setPayload(null);
    setError(null);
    setIsBannerDismissed(false);
    setRetryCount((c) => c + 1);
  };

  // Fetch real review from API, fall back to mock on error
  useEffect(() => {
    let cancelled = false;

    async function loadReview() {
      try {
        const prUrl = `https://github.com/${owner}/${repo}/pull/${prNumber}`;
        const res = await fetch("/api/review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: prUrl }),
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({ error: "Request failed" }));
          throw new Error(body.error || `HTTP ${res.status}`);
        }

        const data: GameReviewPayload = await res.json();
        if (!cancelled) {
          if (data.moves?.length > 0) {
            setPayload(data);
          } else {
            throw new Error("No commits returned for this PR");
          }
        }
      } catch (err) {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : String(err);

        // Rate limit: show specific guidance, no mock
        if (message.includes("rate limit") || message.includes("API rate limit")) {
          console.warn("[review] GitHub rate limit hit:", message);
          setError("RATE_LIMIT");
          setPayload(null);
          return;
        }

        // Not found: show specific message, no mock
        if (message.includes("Not Found") || message.includes("HTTP 404")) {
          console.warn("[review] PR not found:", message);
          setError("NOT_FOUND");
          setPayload(null);
          return;
        }

        // Other errors: fall back to mock with clear warning
        console.warn("[review] API failed, falling back to mock:", err);
        setError(message);
        setPayload({ ...(sampleReviewData as GameReviewPayload), repo: `${owner}/${repo}`, prNumber });
      }
    }

    loadReview();
    return () => { cancelled = true; };
  }, [owner, repo, prNumber, retryCount]);

  // Rate limit error screen
  if (error === "RATE_LIMIT") {
    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-6">
        <div className="max-w-md text-center flex flex-col items-center gap-4">
          <div className="text-5xl">🚦</div>
          <h2 className="text-xl font-bold text-rose-400">GitHub Rate Limit Reached</h2>
          <p className="text-sm text-zinc-400">
            The unauthenticated GitHub API limit (60 requests/hour) has been exhausted.
            Add a <code className="text-emerald-400 font-mono">GITHUB_TOKEN</code> to{" "}
            <code className="text-emerald-400 font-mono">.env</code> to raise this to 5,000
            requests/hour, then restart the dev server.
          </p>
          <Link
            href="/"
            className="mt-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold px-5 py-2.5 text-sm transition"
          >
            ← Back to Home
          </Link>
        </div>
      </main>
    );
  }

  // Not found error screen
  if (error === "NOT_FOUND") {
    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-6">
        <div className="max-w-md text-center flex flex-col items-center gap-4">
          <div className="text-5xl">🔍</div>
          <h2 className="text-xl font-bold text-amber-400">PR Not Found</h2>
          <p className="text-sm text-zinc-400">
            Could not find{" "}
            <code className="text-emerald-400 font-mono">
              {owner}/{repo}#{prNumber}
            </code>
            . Make sure the URL is correct and the repository is public.
          </p>
          <Link
            href="/"
            className="mt-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold px-5 py-2.5 text-sm transition"
          >
            ← Back to Home
          </Link>
        </div>
      </main>
    );
  }

  if (!payload) {
    return (
      <ReviewDashboardSkeleton
        owner={owner}
        repo={repo}
        prNumber={prNumber}
      />
    );
  }

  return (
    <ReviewDashboard
      payload={payload}
      isSummaryOpen={isSummaryOpen}
      setIsSummaryOpen={setIsSummaryOpen}
      error={error}
      isBannerDismissed={isBannerDismissed}
      onDismissBanner={() => setIsBannerDismissed(true)}
      onRetry={handleRetry}
    />
  );
}

// ---------------------------------------------------------------------------
// Skeleton Loader — shown while /api/review is in flight
// ---------------------------------------------------------------------------

function ReviewDashboardSkeleton({
  owner,
  repo,
  prNumber,
}: {
  owner: string;
  repo: string;
  prNumber: number;
}) {
  return (
    <main
      className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col p-4 sm:p-6 lg:p-8"
      aria-busy="true"
      aria-label={`Analyzing PR ${owner}/${repo}#${prNumber}`}
    >
      {/* Top Navbar */}
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between pb-6 border-b border-zinc-800">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="text-xs font-semibold text-zinc-400 hover:text-zinc-100 transition flex items-center gap-1 bg-zinc-900 border border-zinc-800 px-3 py-1.5 rounded-lg"
          >
            ← Home
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-emerald-400 font-bold">
                {owner}/{repo}#{prNumber}
              </span>
              <span className="h-4 w-16 rounded-full bg-zinc-800 animate-pulse" />
              <span className="text-[11px] text-zinc-400 font-mono">
                Analyzing PR...
              </span>
            </div>
            <div className="h-4 w-64 sm:w-80 rounded bg-zinc-800 animate-pulse mt-1.5" />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex flex-col items-end gap-1">
            <div className="h-2.5 w-16 rounded bg-zinc-800 animate-pulse" />
            <div className="h-4 w-10 rounded bg-zinc-800 animate-pulse" />
          </div>
          <div className="h-8 w-24 rounded-xl bg-zinc-800 animate-pulse" />
        </div>
      </header>

      {/* Main Dashboard Skeleton */}
      <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 pt-6 flex-1 items-start">
        {/* Left: Board + Eval Bar + Controls + Sparkline */}
        <div className="lg:col-span-7 flex justify-center">
          <div className="w-fit mx-auto bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 shadow-xl flex flex-col items-center gap-3">
            <div className="w-full flex justify-end">
              <div className="h-7 w-28 rounded-lg bg-zinc-800 animate-pulse" />
            </div>

            <div className="flex items-center justify-center gap-3">
              {/* Eval Bar Skeleton */}
              <div className="w-8 h-[460px] rounded-lg bg-zinc-800 animate-pulse" />
              {/* Chessboard Skeleton */}
              <div className="w-[460px] h-[460px] rounded-lg bg-zinc-800/80 border border-zinc-700/60 animate-pulse grid grid-cols-8 grid-rows-8 overflow-hidden">
                {Array.from({ length: 64 }).map((_, i) => {
                  const row = Math.floor(i / 8);
                  const col = i % 8;
                  const isDark = (row + col) % 2 === 1;
                  return (
                    <div
                      key={i}
                      className={isDark ? "bg-zinc-800" : "bg-zinc-700/40"}
                    />
                  );
                })}
              </div>
            </div>

            {/* Playback Controls Skeleton */}
            <div className="w-full h-11 rounded-xl bg-zinc-800/80 animate-pulse" />
            {/* Sparkline Skeleton */}
            <div className="w-full h-[88px] rounded-xl bg-zinc-800/60 animate-pulse" />
          </div>
        </div>

        {/* Right: BestMoveCard + Commit List Skeletons */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* BestMoveCard Skeleton */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5 flex flex-col gap-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-6 w-20 rounded-full bg-zinc-800 animate-pulse" />
                <div className="h-4 w-10 rounded bg-zinc-800 animate-pulse" />
              </div>
              <div className="h-5 w-16 rounded bg-zinc-800 animate-pulse" />
            </div>
            <div className="h-4 w-4/5 rounded bg-zinc-800 animate-pulse" />
            <div className="rounded-lg bg-zinc-800/50 p-3 flex flex-col gap-2">
              <div className="h-3 w-16 rounded bg-zinc-700 animate-pulse" />
              <div className="h-3 w-full rounded bg-zinc-800 animate-pulse" />
              <div className="h-3 w-5/6 rounded bg-zinc-800 animate-pulse" />
            </div>
          </div>

          {/* MoveList Skeleton */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-900 flex flex-col h-[410px] overflow-hidden">
            <div className="p-3.5 border-b border-zinc-800 flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <div className="h-4 w-32 rounded bg-zinc-800 animate-pulse" />
                <div className="flex gap-1.5">
                  <div className="h-6 w-24 rounded-md bg-zinc-800 animate-pulse" />
                  <div className="h-6 w-14 rounded-md bg-zinc-800 animate-pulse" />
                </div>
              </div>
              <div className="flex gap-1.5">
                <div className="h-7 w-16 rounded-md bg-zinc-800 animate-pulse" />
                <div className="h-7 w-40 rounded-md bg-zinc-800 animate-pulse" />
              </div>
            </div>
            <div className="p-2 space-y-2 flex-1">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-[46px] rounded-lg bg-zinc-800/60 animate-pulse flex items-center justify-between px-3.5"
                >
                  <div className="flex items-center gap-2">
                    <div className="h-3 w-5 rounded bg-zinc-700" />
                    <div className="h-3 w-10 rounded bg-zinc-700" />
                    <div className="h-3 w-36 rounded bg-zinc-700/80" />
                  </div>
                  <div className="h-5 w-16 rounded-full bg-zinc-700" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

// ---------------------------------------------------------------------------
// Dashboard — separated so the hook runs unconditionally (Rules of Hooks)
// ---------------------------------------------------------------------------

function ReviewDashboard({
  payload,
  isSummaryOpen,
  setIsSummaryOpen,
  error,
  isBannerDismissed,
  onDismissBanner,
  onRetry,
}: {
  payload: GameReviewPayload;
  isSummaryOpen: boolean;
  setIsSummaryOpen: (open: boolean) => void;
  error: string | null;
  isBannerDismissed: boolean;
  onDismissBanner: () => void;
  onRetry: () => void;
}) {
  const [copiedSha, setCopiedSha] = useState(false);
  const {
    currentIndex,
    currentMove,
    currentFen,
    currentEval,
    lastBoardMove,
    isPlaying,
    goToMove,
    nextMove,
    prevMove,
    firstMove,
    lastMove,
    togglePlay,
  } = useReviewPlayer(payload.moves);

  const prUrl = `https://github.com/${payload.repo}/pull/${payload.prNumber}`;

  const handleCopySha = () => {
    navigator.clipboard?.writeText(payload.headSha).catch(() => {});
    setCopiedSha(true);
    setTimeout(() => setCopiedSha(false), 1500);
  };

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col p-4 sm:p-6 lg:p-8">
      {/* Top Navbar */}
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between pb-6 border-b border-zinc-800">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="text-xs font-semibold text-zinc-400 hover:text-zinc-100 transition flex items-center gap-1 bg-zinc-900 border border-zinc-800 px-3 py-1.5 rounded-lg"
          >
            ← Home
          </Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <a
                href={prUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-xs text-emerald-400 hover:text-emerald-300 font-bold hover:underline inline-flex items-center gap-1"
                title={`Open ${payload.repo}#${payload.prNumber} on GitHub`}
              >
                <span>
                  {payload.repo}#{payload.prNumber}
                </span>
                <span aria-hidden="true">↗</span>
              </a>
              <button
                type="button"
                onClick={handleCopySha}
                title="Copy head SHA"
                className="font-mono text-[11px] bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-600/80 px-2.5 py-0.5 rounded-full font-medium transition cursor-pointer"
              >
                {copiedSha ? "Copied!" : payload.headSha}
              </button>
              {error && isBannerDismissed && (
                <span
                  className="text-[10px] font-semibold uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded-full"
                  title={`Live API unavailable (${error})`}
                >
                  Demo data
                </span>
              )}
            </div>
            <h1 className="text-sm sm:text-base font-bold text-zinc-100 truncate max-w-lg mt-0.5">
              {payload.prTitle}
            </h1>
          </div>
        </div>

        {/* Accuracy & Report Action */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex flex-col items-end">
            <span className="text-[10px] uppercase font-bold text-zinc-500">
              PR Accuracy
            </span>
            <span className="font-mono text-sm font-extrabold text-emerald-400">
              {payload.accuracyScore}%
            </span>
          </div>
          <button
            onClick={() => setIsSummaryOpen(true)}
            className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs px-3.5 py-2 transition shadow-sm flex items-center gap-1.5"
          >
            <span>Game Report</span>
          </button>
        </div>
      </header>

      {/* Fallback warning */}
      {error && !isBannerDismissed && (
        <div className="max-w-6xl w-full mx-auto mt-4 rounded-lg bg-amber-500/10 border border-amber-500/30 px-4 py-2.5 text-xs text-amber-300 flex items-center justify-between gap-3">
          <span>
            Live API unavailable ({error}). Showing demo data.
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRetry}
              className="px-2.5 py-1 rounded-md bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-semibold transition cursor-pointer"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={onDismissBanner}
              className="px-2 py-1 rounded-md hover:bg-amber-500/20 text-amber-300/80 hover:text-amber-100 font-medium transition cursor-pointer"
              aria-label="Dismiss warning"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Review Dashboard (Grid: Board on Left, Review on Right) */}
      <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 pt-6 flex-1 items-start">
        {/* Left: Board & Eval Bar (7 Cols) */}
        <div className="lg:col-span-7 flex justify-center">
          <div className="w-fit mx-auto bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 shadow-xl flex flex-col items-center">
            <ChessBoardPanel
              fen={currentFen}
              evalScore={currentEval}
              lastMove={lastBoardMove}
              boardWidth={460}
              theme="ghost"
              moves={payload.moves}
              currentIndex={currentIndex}
              totalMoves={payload.moves.length}
              isPlaying={isPlaying}
              onSelectMove={goToMove}
              onFirst={firstMove}
              onPrev={prevMove}
              onNext={nextMove}
              onLast={lastMove}
              onTogglePlay={togglePlay}
            />
          </div>
        </div>

        {/* Right: Commit Review Analysis & Move List (5 Cols) */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* Active Commit Explanation & Diff Card */}
          <BestMoveCard
            move={currentMove}
            prTitle={payload.prTitle}
            payload={payload}
          />

          {/* Scrubbable Commit List */}
          <MoveList
            moves={payload.moves}
            currentIndex={currentIndex}
            repo={payload.repo}
            owner={payload.repo.split("/")[0]}
            prNumber={payload.prNumber}
            headSha={payload.headSha}
            onSelectMove={goToMove}
          />
        </div>
      </div>

      {/* Summary Recap Modal */}
      <SummaryModal
        payload={payload}
        isOpen={isSummaryOpen}
        onClose={() => setIsSummaryOpen(false)}
        onReplay={() => {
          firstMove();
        }}
      />
    </main>
  );
}
