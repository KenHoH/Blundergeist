"use client";

import React, { useState, useEffect, type ReactNode } from "react";
import Link from "next/link";
import { GameReviewPayload } from "@/types/review";
import sampleReviewData from "@/mocks/sample-review.json";
import { useReviewPlayer } from "@/hooks/use-review-player";
import { ChessBoardPanel } from "@/components/chess-board-panel";
import { BestMoveCard } from "@/components/best-move-card";
import { MoveList } from "@/components/move-list";
import { SummaryModal } from "@/components/summary-modal";

// Same palette and surfaces as the landing page (globals.css, "Review page").
const PAGE = "relative isolate min-h-screen bg-ink text-ivory selection:bg-crimson/40 selection:text-ivory";
const CONTAINER = "max-w-6xl w-full mx-auto";
const SKELETON = "bg-crimson/7 animate-pulse";
// Header: wordmark, then the PR details (on their own line on phones).
const HEADER_LEFT = "flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2";
const HEADER_INFO = "min-w-0 basis-full sm:basis-auto sm:flex-1";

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
      <ErrorScreen title="GitHub rate limit reached">
        The unauthenticated GitHub API limit (60 requests/hour) has been exhausted.
        Add a <code className="font-mono text-crimson-hover">GITHUB_TOKEN</code> to{" "}
        <code className="font-mono text-crimson-hover">.env</code> to raise this to 5,000
        requests/hour, then restart the dev server.
      </ErrorScreen>
    );
  }

  // Not found error screen
  if (error === "NOT_FOUND") {
    return (
      <ErrorScreen title="Pull request not found">
        Could not find{" "}
        <code className="font-mono text-ivory">
          {owner}/{repo}#{prNumber}
        </code>
        . Make sure the URL is correct and the repository is public.
      </ErrorScreen>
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
// Shared pieces
// ---------------------------------------------------------------------------

/** The landing page's star between two fading rules. */
function StarOrnament({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`flex items-center gap-3 ${className}`}>
      <span className="h-px flex-1 bg-linear-to-r from-transparent to-crimson/80" />
      <svg viewBox="0 0 24 24" className="hero-star h-5 w-5 text-crimson">
        <path fill="currentColor" d="M12 0C12.9 7.6 16.4 11.1 24 12 16.4 12.9 12.9 16.4 12 24 11.1 16.4 7.6 12.9 0 12 7.6 11.1 11.1 7.6 12 0Z" />
      </svg>
      <span className="h-px flex-1 bg-linear-to-l from-transparent to-crimson/80" />
    </div>
  );
}

/** Back-arrow button that leads home. */
function HomeLink() {
  return (
    <Link
      href="/"
      title="Back to home"
      aria-label="Back to home"
      className="rv-btn-ghost size-9 shrink-0 p-0"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M19 12H5M12 19l-7-7 7-7" />
      </svg>
    </Link>
  );
}

function ErrorScreen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className={`${PAGE} flex items-center justify-center p-6`}>
      <div aria-hidden="true" className="snap-ambient" />
      <div className="rv-panel flex max-w-md flex-col items-center gap-4 p-8 text-center">
        <StarOrnament className="w-40" />
        <h2 className="font-display text-3xl font-semibold text-ivory">{title}</h2>
        <p className="text-sm leading-relaxed text-ash">{children}</p>
        <Link href="/" className="rv-btn mt-2 px-5 py-2.5 text-sm">
          ← Back to home
        </Link>
      </div>
    </main>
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
      className={`${PAGE} flex flex-col p-4 sm:p-6 lg:p-8`}
      aria-busy="true"
      aria-label={`Analyzing PR ${owner}/${repo}#${prNumber}`}
    >
      <div aria-hidden="true" className="snap-ambient" />

      {/* Top Navbar */}
      <header className={`${CONTAINER} flex items-center justify-between gap-4 pb-6 border-b border-crimson/15`}>
        <div className={HEADER_LEFT}>
          <HomeLink />
          <span aria-hidden="true" className="hidden sm:block h-8 w-px bg-crimson/20" />
          <div className={HEADER_INFO}>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-crimson-hover font-bold">
                {owner}/{repo}#{prNumber}
              </span>
              <span className="text-[11px] text-ash font-mono">
                Analyzing PR…
              </span>
            </div>
            <div className={`h-4 w-48 sm:w-80 rounded mt-1.5 ${SKELETON}`} />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex flex-col items-end gap-1">
            <div className={`h-2.5 w-16 rounded ${SKELETON}`} />
            <div className={`h-4 w-10 rounded ${SKELETON}`} />
          </div>
          <div className={`h-8 w-24 rounded-lg ${SKELETON}`} />
        </div>
      </header>

      {/* Main Dashboard Skeleton */}
      <div className={`${CONTAINER} grid grid-cols-1 lg:grid-cols-12 gap-6 pt-6 flex-1 items-start`}>
        {/* Left: Board + Eval Bar + Controls + Sparkline */}
        <div className="lg:col-span-7 flex justify-center">
          <div className="rv-panel w-fit mx-auto p-4 shadow-xl flex flex-col items-center gap-3">
            <div className="w-full flex justify-end">
              <div className={`h-7 w-28 rounded-lg ${SKELETON}`} />
            </div>

            <div className="flex items-center justify-center gap-3">
              {/* Eval Bar Skeleton */}
              <div className={`w-8 h-[460px] rounded-lg ${SKELETON}`} />
              {/* Chessboard Skeleton */}
              <div className="w-[460px] h-[460px] rounded-lg border border-crimson/15 animate-pulse grid grid-cols-8 grid-rows-8 overflow-hidden">
                {Array.from({ length: 64 }).map((_, i) => {
                  const row = Math.floor(i / 8);
                  const col = i % 8;
                  const isDark = (row + col) % 2 === 1;
                  return (
                    <div
                      key={i}
                      className={isDark ? "bg-crimson/10" : "bg-ivory/4"}
                    />
                  );
                })}
              </div>
            </div>

            {/* Playback Controls Skeleton */}
            <div className={`w-full h-11 rounded-xl ${SKELETON}`} />
            {/* Sparkline Skeleton */}
            <div className={`w-full h-[88px] rounded-xl ${SKELETON}`} />
          </div>
        </div>

        {/* Right: BestMoveCard + Commit List Skeletons */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* BestMoveCard Skeleton */}
          <div className="rv-panel p-5 flex flex-col gap-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className={`h-6 w-20 rounded-full ${SKELETON}`} />
                <div className={`h-4 w-10 rounded ${SKELETON}`} />
              </div>
              <div className={`h-5 w-16 rounded ${SKELETON}`} />
            </div>
            <div className={`h-4 w-4/5 rounded ${SKELETON}`} />
            <div className="rv-inset p-3 flex flex-col gap-2">
              <div className={`h-3 w-16 rounded ${SKELETON}`} />
              <div className={`h-3 w-full rounded ${SKELETON}`} />
              <div className={`h-3 w-5/6 rounded ${SKELETON}`} />
            </div>
          </div>

          {/* MoveList Skeleton */}
          <div className="rv-panel flex flex-col h-[410px] overflow-hidden">
            <div className="p-3.5 border-b border-crimson/15 flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <div className={`h-4 w-32 rounded ${SKELETON}`} />
                <div className="flex gap-1.5">
                  <div className={`h-6 w-24 rounded-md ${SKELETON}`} />
                  <div className={`h-6 w-14 rounded-md ${SKELETON}`} />
                </div>
              </div>
              <div className="flex gap-1.5">
                <div className={`h-7 w-16 rounded-md ${SKELETON}`} />
                <div className={`h-7 w-40 rounded-md ${SKELETON}`} />
              </div>
            </div>
            <div className="p-2 space-y-2 flex-1">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className={`h-[46px] rounded-lg flex items-center justify-between px-3.5 ${SKELETON}`}
                >
                  <div className="flex items-center gap-2">
                    <div className="h-3 w-5 rounded bg-crimson/10" />
                    <div className="h-3 w-10 rounded bg-crimson/10" />
                    <div className="h-3 w-36 rounded bg-crimson/8" />
                  </div>
                  <div className="h-5 w-16 rounded-full bg-crimson/10" />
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
    <main className={`${PAGE} flex flex-col p-4 sm:p-6 lg:p-8`}>
      <div aria-hidden="true" className="snap-ambient" />

      {/* Top Navbar */}
      <header className={`${CONTAINER} flex items-center justify-between gap-4 pb-6 border-b border-crimson/15`}>
        <div className={HEADER_LEFT}>
          <HomeLink />
          <span aria-hidden="true" className="hidden sm:block h-8 w-px bg-crimson/20" />
          <div className={HEADER_INFO}>
            <div className="flex items-center gap-2 flex-wrap">
              <a
                href={prUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-xs text-crimson-hover hover:text-ivory font-bold hover:underline inline-flex items-center gap-1 transition-colors"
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
                className="max-w-full truncate font-mono text-[11px] bg-white/4 hover:bg-crimson/10 text-ivory/85 hover:text-ivory border border-crimson/20 hover:border-crimson/45 px-2.5 py-0.5 rounded-full font-medium transition cursor-pointer"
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
            <h1 className="font-display text-lg sm:text-xl font-semibold text-ivory truncate max-w-lg mt-0.5 leading-tight">
              {payload.prTitle}
            </h1>
          </div>
        </div>

        {/* Accuracy & Report Action */}
        <div className="flex items-center gap-4 shrink-0">
          <div className="hidden sm:flex flex-col items-end">
            <span className="text-[10px] uppercase tracking-[0.18em] font-semibold text-ash">
              PR Accuracy
            </span>
            <span className="font-display text-2xl font-bold leading-none text-ivory">
              {payload.accuracyScore}
              <span className="text-crimson">%</span>
            </span>
          </div>
          <button
            onClick={() => setIsSummaryOpen(true)}
            className="rv-btn text-xs px-4 py-2"
          >
            <span>Game Report</span>
          </button>
        </div>
      </header>

      {/* Fallback warning */}
      {error && !isBannerDismissed && (
        <div className={`${CONTAINER} mt-4 rounded-lg bg-amber-500/10 border border-amber-500/30 px-4 py-2.5 text-xs text-amber-300 flex items-center justify-between gap-3`}>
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
      <div className={`${CONTAINER} grid grid-cols-1 lg:grid-cols-12 gap-6 pt-6 flex-1 items-start`}>
        {/* Left: Board & Eval Bar (7 Cols) */}
        <div className="lg:col-span-7 flex justify-center">
          <div className="rv-panel w-fit mx-auto p-4 shadow-[0_20px_60px_-30px_rgba(201,22,36,0.35)] flex flex-col items-center">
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
