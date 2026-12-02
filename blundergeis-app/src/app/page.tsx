"use client";

import Link from "next/link";
import { PrInputForm } from "../components/pr-input-form";
import { HeroPreview } from "../components/hero-preview";
import { MoveBadge } from "../components/best-move-card";

export default function Home() {
  return (
    <main className="relative min-h-screen bg-zinc-950 text-zinc-100 flex flex-col justify-between overflow-hidden selection:bg-emerald-500/30 selection:text-emerald-200">
      {/* Ambient Background Glow */}
      <div
        className="absolute inset-0 -z-10 pointer-events-none bg-[radial-gradient(ellipse_75%_50%_at_50%_-15%,rgba(16,185,129,0.16),rgba(9,9,11,0))]"
        aria-hidden="true"
      />

      {/* Header & Navigation */}
      <header className="max-w-6xl w-full mx-auto px-6 sm:px-10 py-6 flex items-center justify-between border-b border-zinc-900">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
        >
          <div className="h-8 w-8 rounded-lg bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-400">
            <svg
              className="w-5 h-5 fill-current"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M12 2a3 3 0 0 0-3 3c0 .85.35 1.62.92 2.16C8.8 8.35 8 10.05 8 12c0 1.25.58 2.37 1.48 3.1-.3.26-.48.63-.48 1.05v.85h6v-.85c0-.42-.18-.79-.48-1.05.9-.73 1.48-1.85 1.48-3.1 0-1.95-.8-3.65-1.92-4.84.57-.54.92-1.31.92-2.16a3 3 0 0 0-3-3zm-6 16v3h12v-3H6z" />
            </svg>
          </div>
          <span className="font-bold text-lg tracking-tight text-zinc-50">
            BlunderGeist
          </span>
        </Link>

        <nav className="flex items-center gap-4 sm:gap-6 text-sm font-medium">
          <a
            href="#how-it-works"
            className="text-zinc-300 hover:text-white transition rounded-md px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            How it works
          </a>
          <a
            href="https://github.com/KenHoH/Blundergeist"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 hover:border-zinc-500 px-3 py-1.5 text-sm font-semibold text-zinc-100 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <svg
              className="w-4 h-4 fill-current"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                clipRule="evenodd"
                d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
              />
            </svg>
            <span>GitHub</span>
          </a>
        </nav>
      </header>

      {/* Hero Section (Split: Headline + CTA Left, Live Preview Right) */}
      <section className="max-w-6xl w-full mx-auto px-6 sm:px-10 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 flex flex-col items-start text-left gap-5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold tracking-wide">
            Chess.com Game Review for GitHub PRs
          </div>

          <h1
            className="text-4xl sm:text-5xl xl:text-6xl font-extrabold tracking-tight leading-[1.1] text-zinc-50 max-w-2xl"
            style={{ textWrap: "balance" }}
          >
            Turn Code Reviews into{" "}
            <span className="bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
              Grandmaster Games
            </span>
          </h1>

          <p className="text-base sm:text-lg text-zinc-300 max-w-xl leading-relaxed">
            Turn every commit into a chess move. Spot risky changes, track code health swings, and replay pull requests move by move.
          </p>

          {/* Main PR Input CTA */}
          <div className="w-full pt-1">
            <PrInputForm />
          </div>
        </div>

        {/* Live Looping Product Preview */}
        <div className="lg:col-span-5 flex justify-center w-full">
          <HeroPreview />
        </div>
      </section>

      {/* Benefit-Focused Feature Cards with Visuals */}
      <section className="max-w-6xl w-full mx-auto px-6 sm:px-10 py-10 border-t border-zinc-900">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Card 1: Code health score */}
          <div className="rounded-2xl bg-zinc-900/70 border border-zinc-800 hover:border-zinc-700 p-6 flex flex-col gap-4 transition">
            {/* Mini Visual: Eval Bar Swing */}
            <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-rose-300 font-semibold">Risk (-2.5)</span>
                <span className="text-emerald-300 font-semibold">Safe (+4.5)</span>
              </div>
              <div className="h-3 w-full rounded-full bg-zinc-800 overflow-hidden flex">
                <div className="h-full bg-rose-500/80 w-[32%]" />
                <div className="h-full bg-zinc-100 w-[68%]" />
              </div>
            </div>
            <div>
              <h2 className="text-base font-bold text-zinc-100">
                Code health score
              </h2>
              <p className="text-sm text-zinc-300 leading-relaxed mt-1.5">
                See immediately if a PR makes your branch safer or riskier. Scored from -10.0 to +10.0 using CI checks, diff size, and files touched.
              </p>
            </div>
          </div>

          {/* Card 2: Spot risky commits fast */}
          <div className="rounded-2xl bg-zinc-900/70 border border-zinc-800 hover:border-zinc-700 p-6 flex flex-col gap-4 transition">
            {/* Mini Visual: Badge Row */}
            <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-3 flex flex-wrap items-center gap-1.5">
              <MoveBadge label="Brilliant" />
              <MoveBadge label="Best" />
              <MoveBadge label="Inaccuracy" />
              <MoveBadge label="Blunder" />
            </div>
            <div>
              <h2 className="text-base font-bold text-zinc-100">
                Spot risky commits fast
              </h2>
              <p className="text-sm text-zinc-300 leading-relaxed mt-1.5">
                Jump straight to problematic commits with plain-English explanations, inline diffs, and a concrete &ldquo;Best move was…&rdquo; fix.
              </p>
            </div>
          </div>

          {/* Card 3: Replay the PR like a game */}
          <div className="rounded-2xl bg-zinc-900/70 border border-zinc-800 hover:border-zinc-700 p-6 flex flex-col gap-4 transition">
            {/* Mini Visual: Sliding Piece Preview */}
            <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded bg-[#d9c2b0] flex items-center justify-center text-xs font-mono font-bold text-zinc-900">
                  c4
                </div>
                <span className="text-emerald-400 font-mono text-sm">→</span>
                <div className="h-8 w-8 rounded bg-[#993535] ring-2 ring-[#ff3b3b] flex items-center justify-center text-xs font-mono font-bold text-zinc-100">
                  f7
                </div>
              </div>
              <span className="text-xs font-mono text-zinc-300">
                Move 7 of 8
              </span>
            </div>
            <div>
              <h2 className="text-base font-bold text-zinc-100">
                Replay the PR like a game
              </h2>
              <p className="text-sm text-zinc-300 leading-relaxed mt-1.5">
                Step through commits with keyboard arrows, animated Ghost chess pieces, sound effects, and an advantage graph across the whole PR.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works & Scoring Trust Strip */}
      <section
        id="how-it-works"
        className="max-w-6xl w-full mx-auto px-6 sm:px-10 py-10 border-t border-zinc-900 flex flex-col gap-6"
      >
        <div className="flex flex-col gap-1">
          <h2 className="text-xl sm:text-2xl font-bold text-zinc-100">
            How it works
          </h2>
          <p className="text-sm sm:text-base text-zinc-300">
            Transparent scoring from real PR signals—the chessboard only illustrates the result.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-xl bg-zinc-900/50 border border-zinc-800 p-5 flex items-start gap-3.5">
            <div className="h-9 w-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 flex items-center justify-center shrink-0">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-100">1. Paste PR</h3>
              <p className="text-sm text-zinc-300 mt-1">
                We fetch commits, diffs, and CI status checks from GitHub in real time.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-zinc-900/50 border border-zinc-800 p-5 flex items-start gap-3.5">
            <div className="h-9 w-9 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 flex items-center justify-center shrink-0">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M3 3v18h18" />
                <path d="m19 9-5 5-4-4-3 3" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-100">
                2. Commits become moves
              </h3>
              <p className="text-sm text-zinc-300 mt-1">
                Heuristics and an AI rubric evaluate each commit and assign an eval swing.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-zinc-900/50 border border-zinc-800 p-5 flex items-start gap-3.5">
            <div className="h-9 w-9 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 flex items-center justify-center shrink-0">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-100">
                3. Get a scored game
              </h3>
              <p className="text-sm text-zinc-300 mt-1">
                Inspect diffs, spot blunders on the advantage graph, and see suggested fixes.
              </p>
            </div>
          </div>
        </div>

        {/* Scoring Transparency Note */}
        <div className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <h3 className="font-bold text-zinc-100">What feeds the score</h3>
            <p className="text-zinc-300 mt-1 leading-relaxed">
              CI pass/fail results, diff size and complexity, files touched, revert/fix hindsight, and an AI rubric that cites the actual diff.
            </p>
          </div>
          <div>
            <h3 className="font-bold text-zinc-100">
              What doesn&apos;t &amp; data privacy
            </h3>
            <p className="text-zinc-300 mt-1 leading-relaxed">
              Chess piece positions never influence your score. Analysis runs statelessly on public PR data—your source code is never stored.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
