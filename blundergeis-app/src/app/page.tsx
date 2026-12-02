"use client";

import type React from "react";
import { useRef } from "react";
import Link from "next/link";
import { PrInputForm } from "../components/pr-input-form";
import { HeroPreview } from "../components/hero-preview";
import { HauntedBackground } from "../components/haunted-background";
import { VampireBats } from "../components/vampire-bats";
import { HalloweenDecorations } from "../components/halloween-decorations";
import { MoveBadge } from "../components/best-move-card";
import { enterDelay, useEnterAnimations } from "../hooks/use-enter-animations";

const REPO_URL = "https://github.com/KenHoH/Blundergeist";

// Shared page container: widens in steps on large screens, capped so ultrawide stays centered.
const CONTAINER = "mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10 2xl:max-w-[88rem]";

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950";

function GitHubIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={`${className} fill-current`} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
      />
    </svg>
  );
}

const FEATURES = [
  {
    title: "One health score per PR",
    body: "A −10 to +10 eval built from CI results, diff size, and files touched.",
    visual: (
      <div className="flex w-full items-center gap-2 font-mono text-[11px] tabular-nums">
        <span className="text-rose-400">−2.5</span>
        <div className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-800">
          <div className="w-[38%] bg-rose-500/70" />
          <div className="flex-1 bg-zinc-300" />
        </div>
        <span className="text-emerald-400">+4.5</span>
      </div>
    ),
  },
  {
    title: "Every commit graded",
    body: "Brilliant to Blunder, with the reason for each grade and a fix for the misses.",
    visual: (
      <div className="flex flex-wrap gap-1.5">
        <MoveBadge label="Brilliant" />
        <span className="self-center text-xs text-zinc-600" aria-hidden="true">…</span>
        <MoveBadge label="Blunder" />
      </div>
    ),
  },
  {
    title: "Replay it move by move",
    body: "Step through commits with arrow keys and watch where the eval swings.",
    visual: (
      <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
        <kbd className="flex h-6 min-w-6 items-center justify-center rounded border border-zinc-700 bg-zinc-800 px-1.5 font-mono text-zinc-300">←</kbd>
        <kbd className="flex h-6 min-w-6 items-center justify-center rounded border border-zinc-700 bg-zinc-800 px-1.5 font-mono text-zinc-300">→</kbd>
        <span className="ml-1 font-mono">move 7 of 8</span>
      </div>
    ),
  },
];

const STEPS = [
  { title: "Paste a PR link", body: "Commits, diffs, and CI checks are fetched from GitHub." },
  { title: "Commits become moves", body: "Heuristics and an AI rubric score each commit's eval swing." },
  { title: "Review the game", body: "Jump to the blunders, read the diff, and see the better move." },
];

const SCORE_INPUTS = [
  "CI checks passing or failing",
  "Diff size and complexity",
  "Number of files touched",
  "Later reverts or fix-up commits",
  "An AI review that cites the diff",
];

const DATA_NOTES = [
  "Works with public repositories, no sign-up",
  "Commit diffs are sent to an AI model for grading",
  "Results are cached for up to an hour",
];

function CheckIcon() {
  return (
    <svg className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m5 12 5 5 9-10" />
    </svg>
  );
}

function DotIcon() {
  return <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-500" aria-hidden="true" />;
}

// Shown only without JavaScript: scroll-triggered sections would otherwise stay hidden.
const NO_JS_ENTER = "<style>[data-enter]{opacity:1!important;animation:none!important}</style>";

export default function Home() {
  const rootRef = useRef<HTMLDivElement>(null);
  useEnterAnimations(rootRef);

  return (
    <div ref={rootRef} className="relative isolate flex min-h-screen flex-col bg-zinc-950 text-zinc-100 selection:bg-blood-500/30 selection:text-blood-100">
      <HauntedBackground />
      <HalloweenDecorations />
      <noscript dangerouslySetInnerHTML={{ __html: NO_JS_ENTER }} />

      {/* Navigation */}
      <header data-enter="down" className="border-b border-blood-950/70">
        <div className={`${CONTAINER} flex h-14 items-center justify-between`}>
          <Link href="/" className={`flex items-center gap-2 rounded-md ${FOCUS_RING}`}>
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-400 text-zinc-950">
              <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 2a3 3 0 0 0-3 3c0 .85.35 1.62.92 2.16C8.8 8.35 8 10.05 8 12c0 1.25.58 2.37 1.48 3.1-.3.26-.48.63-.48 1.05v.85h6v-.85c0-.42-.18-.79-.48-1.05.9-.73 1.48-1.85 1.48-3.1 0-1.95-.8-3.65-1.92-4.84.57-.54.92-1.31.92-2.16a3 3 0 0 0-3-3zm-6 16v3h12v-3H6z" />
              </svg>
            </span>
            <span className="text-[15px] font-semibold tracking-tight text-zinc-50">BlunderGeist</span>
          </Link>

          <nav aria-label="Main" className="flex items-center gap-1 text-sm">
            <a
              href="#how-it-works"
              className={`rounded-md px-3 py-1.5 text-zinc-400 transition-colors hover:text-zinc-100 ${FOCUS_RING}`}
            >
              How it works
            </a>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="BlunderGeist on GitHub"
              className={`inline-flex h-8 items-center gap-1.5 rounded-md border border-zinc-800 px-2.5 text-zinc-300 transition-colors hover:border-zinc-700 hover:bg-zinc-900 hover:text-zinc-100 ${FOCUS_RING}`}
            >
              <GitHubIcon />
              <span className="hidden sm:inline">GitHub</span>
            </a>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className={`${CONTAINER} grid grid-cols-1 items-center gap-10 py-12 md:py-16 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-12 lg:py-20 xl:grid-cols-[minmax(0,1fr)_460px] xl:gap-20 2xl:grid-cols-[minmax(0,1fr)_500px] 2xl:gap-24`}>
          <div className="flex min-w-0 flex-col items-start">
            <p className="mb-4 font-mono text-xs uppercase tracking-[0.14em] text-emerald-400">
              Game review for pull requests
            </p>
            <h1
              data-enter="up"
              style={{ ...enterDelay(120), textWrap: "balance" }}
              className="max-w-2xl text-4xl font-semibold leading-[1.1] tracking-tight text-zinc-50 sm:text-[2.75rem] xl:text-5xl 2xl:text-[3.25rem]"
            >
              Every commit is a move. Find the blunders before you merge.
            </h1>
            <p data-enter="up" style={enterDelay(260)} className="mt-5 max-w-[44rem] text-base leading-relaxed text-pretty text-zinc-300 sm:text-lg">
              BlunderGeist scores each commit in a GitHub PR and replays the
              whole thing as a chess game.
            </p>
            <div className="mt-8 w-full">
              <PrInputForm />
            </div>
          </div>

          <div data-enter="scale" style={enterDelay(480)} className="relative isolate flex min-w-0 justify-center lg:justify-end">
            {/* Soft crimson glow that lifts the preview off the page background */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-x-5 -inset-y-10 -z-10 sm:-inset-x-6 bg-[radial-gradient(closest-side,rgba(220,38,50,0.28),rgba(92,11,19,0.18)_55%,transparent)] blur-2xl lg:-right-10"
            />
            <HeroPreview />
          </div>
        </section>

        {/* Features */}
        <section aria-labelledby="features-heading" className="border-t border-zinc-900">
          <div className={`${CONTAINER} py-12 md:py-16`}>
            <h2 id="features-heading" className="sr-only">
              Features
            </h2>
            <ul className="grid grid-cols-1 gap-4 md:grid-cols-3 xl:gap-6">
              {FEATURES.map((f, i) => (
                <li
                  key={f.title}
                  data-enter="up"
                  data-enter-on="view"
                  style={enterDelay(i * 100)}
                  className="group flex flex-col rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-5 transition-colors duration-200 hover:border-zinc-700 hover:bg-zinc-900/70"
                >
                  <div className="flex h-7 items-center">{f.visual}</div>
                  <div>
                    <h3 className="text-[15px] font-semibold text-zinc-100">{f.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{f.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* How it works */}
        <section
          id="how-it-works"
          aria-labelledby="how-heading"
          className="scroll-mt-4 border-t border-zinc-900"
        >
          <div className={`${CONTAINER} py-12 md:py-16`}>
            <h2 id="how-heading" data-enter="up" data-enter-on="view" className="font-display text-2xl font-semibold text-zinc-50">
              How it works
            </h2>
            <p data-enter="up" data-enter-on="view" style={enterDelay(80)} className="mt-2 max-w-xl text-base leading-relaxed text-zinc-400">
              From a pull request link to a graded review in three steps.
            </p>

            <ol className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-6">
              {STEPS.map((step, i) => (
                <li key={step.title} data-enter="up" data-enter-on="view" style={enterDelay(i * 110)} className="relative">
                  {/* Connector between step cards (desktop) */}
                  {i < STEPS.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="absolute left-10 -right-4 top-4 hidden h-px bg-zinc-800 md:block"
                    />
                  )}
                  <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-950 font-mono text-sm text-zinc-200">
                    {i + 1}
                  </span>
                  <div className="md:pr-6">
                    <h3 className="text-[15px] font-semibold text-zinc-100">{step.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-zinc-400">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>

            {/* Scoring + data details */}
            <div className="mt-12 grid grid-cols-1 gap-4 lg:grid-cols-[3fr_2fr]">
              <div data-enter="up" data-enter-on="view" className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                <h3 className="text-base font-semibold text-zinc-50">What the score is based on</h3>
                <ul className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2.5 text-sm text-zinc-200 sm:grid-cols-2">
                  {SCORE_INPUTS.map((item) => (
                    <li key={item} className="flex gap-2.5">
                      <CheckIcon />
                      {item}
                    </li>
                  ))}
                </ul>
                <p className="mt-5 border-t border-zinc-800 pt-4 text-sm leading-relaxed text-zinc-400">
                  <span className="font-medium text-zinc-200">The chess board is only a visual.</span>{" "}
                  Positions are picked to match the score. They never change it.
                </p>
              </div>

              <div data-enter="up" data-enter-on="view" style={enterDelay(110)} className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-6">
                <h3 className="text-base font-semibold text-zinc-50">Your data</h3>
                <ul className="mt-4 flex flex-col gap-2.5 text-sm text-zinc-200">
                  {DATA_NOTES.map((item) => (
                    <li key={item} className="flex gap-2.5">
                      <DotIcon />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <dt className="font-medium text-zinc-200">Data</dt>
                <dd className="mt-1 leading-relaxed text-zinc-400">
                  Public repos, no sign-up. Diffs are sent to an AI model for
                  scoring, and results are cached for up to an hour.
                </dd>
              </div>
            </dl>
          </div>
        </section>
      </main>

      <footer data-enter="up" data-enter-on="view" className="border-t border-zinc-900">
        <div className={`${CONTAINER} flex items-center justify-between py-6 text-xs text-zinc-500`}>
          <span>BlunderGeist</span>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1.5 rounded transition-colors hover:text-zinc-300 ${FOCUS_RING}`}
          >
            <GitHubIcon className="h-3.5 w-3.5" />
            Source on GitHub
          </a>
        </div>
      </footer>
    </div>
  );
}
