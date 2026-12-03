import type { ReactNode } from "react";
import { MoveBadge } from "./best-move-card";
import { enterDelay } from "../hooks/use-enter-animations";

/**
 * The landing page's explainer, in three parts that each have
 * a plain centred title: the key features (three cards), how it works (three
 * connected steps on a faint full-width band), and what the score is based on
 * next to what happens to your data. Mostly dark and neutral; crimson marks
 * only the things that matter (numbers, the risk end of the eval, hover edges).
 * Type scale, a step down from the hero: section titles 30–40px, card and
 * step titles 18–20px, body 15–16px (one step smaller in the 3-column tablet range).
 * Styles: globals.css, "Landing sections".
 */

/* ── Content ────────────────────────────────────────────────────────────── */

const FEATURES = [
  {
    title: "One health score per PR",
    body: "A −10 to +10 eval built from CI results, diff size, and files touched.",
    visual: <EvalPreview />,
  },
  {
    title: "Every commit graded",
    body: "Brilliant to Blunder, with the reason for each grade and a fix for the misses.",
    visual: <GradePreview />,
  },
  {
    title: "Replay it move by move",
    body: "Step through commits with arrow keys and watch where the eval swings.",
    visual: <ReplayPreview />,
  },
];

const STEPS = [
  { title: "Paste a PR link", body: "Commits, diffs, and CI checks are fetched from GitHub.", icon: <LinkIcon /> },
  {
    title: "Commits become moves",
    body: "Heuristics and an AI rubric score each commit's eval swing.",
    icon: <CommitIcon />,
  },
  {
    title: "Review the game",
    body: "Jump to the blunders, read the diff, and see the better move.",
    icon: <SearchIcon />,
  },
];

// Listed column by column on wide screens: the first three, then the last two.
const SCORE_INPUTS = [
  "CI checks passing or failing",
  "Number of files touched",
  "An AI review that cites the diff",
  "Diff size and complexity",
  "Later reverts or fix-up commits",
];

const DATA_NOTES = [
  "Works with public repositories, no sign-up",
  "Commit diffs are sent to an AI model for grading",
  "Results are cached for up to an hour",
];

/* ── Shared pieces ──────────────────────────────────────────────────────── */

function SectionHeading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2
      id={id}
      data-enter="up"
      data-enter-on="view"
      className="text-center font-display text-[1.875rem] font-semibold leading-tight text-ivory sm:text-4xl lg:text-[2.5rem]"
    >
      {children}
    </h2>
  );
}

function Key({ children }: { children: ReactNode }) {
  return (
    <kbd className="flex h-8 min-w-8 items-center justify-center rounded-md border border-white/15 bg-white/5 px-1.5 font-mono text-sm text-ivory/90 shadow-[inset_0_-1px_0_rgba(255,255,255,0.06)]">
      {children}
    </kbd>
  );
}

function Icon({ children, className = "h-4 w-4" }: { children: ReactNode; className?: string }) {
  return (
    <svg
      className={`shrink-0 ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function LinkIcon() {
  return (
    <Icon>
      <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
      <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
    </Icon>
  );
}

function CommitIcon() {
  return (
    <Icon>
      <circle cx="12" cy="12" r="3.5" />
      <path d="M3 12h5.5M15.5 12H21" />
    </Icon>
  );
}

function SearchIcon() {
  return (
    <Icon>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </Icon>
  );
}

/* ── Feature previews (small, real product cues, not illustrations) ─────── */

// The eval scale from −10 (risk) to +10 (safe), with one PR's score marked.
function EvalPreview() {
  return (
    <div className="w-full font-mono text-xs tabular-nums">
      <div className="relative h-2 rounded-full bg-white/8">
        <div className="absolute inset-y-0 left-0 w-1/2 rounded-l-full bg-linear-to-r from-crimson/45 to-crimson/5" />
        <div className="absolute inset-y-0 left-1/2 w-[22.5%] bg-ivory/80" />
        <span className="absolute -top-1 left-1/2 h-4 w-px bg-ash/50" />
        <span className="absolute left-[72.5%] top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-ivory" />
        <span className="absolute -top-6 left-[72.5%] -translate-x-1/2 text-emerald-400">+4.5</span>
      </div>
      <div className="mt-2.5 flex justify-between text-ash/70">
        <span className="text-crimson-hover">−10</span>
        <span>0</span>
        <span className="text-emerald-400/80">+10</span>
      </div>
    </div>
  );
}

function GradePreview() {
  return (
    // Wraps on narrow cards (tablets) instead of spilling out of the inset
    <div className="flex flex-wrap items-center justify-center gap-2 lg:gap-2.5">
      <MoveBadge label="Brilliant" />
      <span className="hidden h-px w-8 bg-linear-to-r from-cyan-400/40 to-red-400/40 lg:block" aria-hidden="true" />
      <MoveBadge label="Blunder" />
    </div>
  );
}

// Arrow keys and an 8-commit progress track, on move 7.
function ReplayPreview() {
  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="flex gap-1.5">
          <Key>←</Key>
          <Key>→</Key>
        </div>
        <span className="font-mono text-xs text-ash">
          move <span className="text-ivory">7</span> of 8
        </span>
      </div>
      <div className="flex gap-1" aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => (
          <span
            key={i}
            className={`h-1 flex-1 rounded-full ${i < 6 ? "bg-ivory/45" : i === 6 ? "bg-crimson" : "bg-white/10"}`}
          />
        ))}
      </div>
    </div>
  );
}

/* ── Sections ───────────────────────────────────────────────────────────── */

function KeyFeatures() {
  return (
    <section aria-labelledby="features-heading">
      <SectionHeading id="features-heading">Features</SectionHeading>

      <ul className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3 lg:mt-10 lg:gap-6">
        {FEATURES.map((f, i) => (
          <li
            key={f.title}
            data-enter="up"
            data-enter-on="view"
            style={enterDelay(i * 90)}
            className="lp-card flex flex-col p-5 lg:p-6"
          >
            <div className="lp-inset flex h-24 items-center justify-center px-4 lg:px-6">{f.visual}</div>
            <h3 className="mt-5 text-lg font-semibold leading-snug text-ivory md:text-base lg:text-lg xl:text-xl">{f.title}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-ash md:text-sm lg:text-[15px] xl:text-base">{f.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-heading" className="relative isolate flex scroll-mt-4 flex-col justify-center py-10 md:min-h-[42svh] md:py-8">
      {/* Faint full-width band, so this part reads as its own stretch of the page */}
      <div aria-hidden="true" className="lp-band" />

      <SectionHeading id="how-heading">How it works</SectionHeading>

      {/* Vertical timeline on phones, one connected row from md up */}
      <ol className="mx-auto mt-8 grid max-w-6xl grid-cols-1 gap-y-9 md:grid-cols-3 md:gap-x-8 lg:mt-12">
        {STEPS.map((step, i) => (
          <li
            key={step.title}
            data-enter="up"
            data-enter-on="view"
            style={enterDelay(i * 140)}
            className="group relative pl-13 md:pl-0 md:text-center"
          >
            {i < STEPS.length - 1 && (
              <span
                aria-hidden="true"
                className="absolute bottom-[-2.25rem] left-[1.125rem] top-11 w-px bg-crimson/25 md:bottom-auto md:left-[calc(50%+1.75rem)] md:right-[calc(-50%-0.25rem)] md:top-[1.125rem] md:h-px md:w-auto"
              />
            )}
            <span className="absolute left-0 top-0 flex h-9 w-9 items-center justify-center rounded-full border border-crimson/50 bg-ink font-mono text-sm text-ivory transition-colors duration-200 group-hover:border-crimson group-hover:bg-crimson/15 md:static md:mx-auto">
              {i + 1}
            </span>
            <h3 className="flex items-center gap-2 pt-1 text-lg font-semibold leading-snug text-ivory md:mt-4 md:justify-center md:pt-0 md:text-base lg:text-lg xl:text-xl">
              <span className="text-crimson-hover [&>svg]:h-5 [&>svg]:w-5">{step.icon}</span>
              {step.title}
            </h3>
            <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-ash md:mx-auto md:text-sm lg:text-[15px] xl:text-base">{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function ScoreAndData() {
  return (
    <section aria-labelledby="score-heading">
      <SectionHeading id="score-heading">Scoring &amp; data</SectionHeading>

      <div className="mt-8 grid grid-cols-1 gap-4 lg:mt-10 lg:grid-cols-[3fr_2fr] lg:gap-6">
        <div data-enter="up" data-enter-on="view" className="lp-card flex flex-col p-5 lg:p-7">
          <PanelHeading icon={<GaugeIcon />}>What the score is based on</PanelHeading>
          <ul className="mt-5 grid grid-cols-1 gap-x-8 gap-y-3 text-[15px] text-ivory/90 sm:grid-flow-col sm:grid-cols-2 sm:grid-rows-3 lg:text-base">
            {SCORE_INPUTS.map((item) => (
              <li key={item} className="flex gap-2.5">
                <Icon className="mt-1 h-4 w-4 text-emerald-400">
                  <path d="m5 12 5 5 9-10" />
                </Icon>
                {item}
              </li>
            ))}
          </ul>
          {/* Pushes the note to the bottom when the data panel is taller */}
          <div aria-hidden="true" className="min-h-5 flex-1" />
          <p className="border-t border-white/8 pt-5 text-[15px] leading-relaxed text-ash lg:text-base">
            <span className="font-medium text-ivory">The chess board is only a visual.</span> Positions are picked to
            match the score. They never change it.
          </p>
        </div>

        <div data-enter="up" data-enter-on="view" style={enterDelay(110)} className="lp-card p-5 lg:p-7">
          <PanelHeading icon={<ShieldIcon />}>Your data</PanelHeading>
          <ul className="mt-5 flex flex-col gap-3 text-[15px] text-ivory/90 lg:text-base">
            {DATA_NOTES.map((item) => (
              <li key={item} className="flex gap-3">
                <span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-ash" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function PanelHeading({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <h3 className="flex items-center gap-3 text-lg font-semibold text-ivory lg:text-xl">
      <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/4 text-crimson-hover [&>svg]:h-5 [&>svg]:w-5">
        {icon}
      </span>
      {children}
    </h3>
  );
}

function GaugeIcon() {
  return (
    <Icon>
      <path d="M4 18a8 8 0 1 1 16 0" />
      <path d="m12 18 4-5" />
    </Icon>
  );
}

function ShieldIcon() {
  return (
    <Icon>
      <path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6Z" />
    </Icon>
  );
}

export function FeaturesAndExplanation() {
  return (
    // One content width for all three parts. From md up the parts are sized in
    // screen heights (58 + 42 + 58) so the page's scroll stops frame exactly
    // two at a time: features with how it works, then how it works with scoring
    // and data. Each part only grows past its share if its content needs it.
    <div className="mx-auto w-full max-w-6xl">
      <div className="flex flex-col justify-center py-10 md:min-h-[58svh] md:py-8">
        <KeyFeatures />
      </div>
      <HowItWorks />
      <div className="flex flex-col justify-center py-10 md:min-h-[58svh] md:py-8">
        <ScoreAndData />
      </div>
    </div>
  );
}
