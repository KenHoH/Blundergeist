"use client";

import { useEffect, useRef } from "react";
import { PrInputForm } from "../components/pr-input-form";
import { GothicBackdrop } from "../components/gothic-backdrop";
import { FeaturesAndExplanation } from "../components/landing-sections";
import { enterDelay, useEnterAnimations } from "../hooks/use-enter-animations";
import { useSectionScroll } from "../hooks/use-section-scroll";

// Shared page container: widens in steps on large screens, capped so ultrawide stays centered.
const CONTAINER = "mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10 2xl:max-w-[88rem]";

// Each major section fills the screen and is a scroll-snap point ("Full-page
// scroll snapping" in globals.css). Content taller than the screen still scrolls.
const SNAP_SECTION = "snap-section flex flex-col justify-center";

// Shown only without JavaScript: scroll-triggered sections would otherwise stay hidden.
const NO_JS_ENTER = "<style>[data-enter]{opacity:1!important;animation:none!important}</style>";

export default function Home() {
  const rootRef = useRef<HTMLDivElement>(null);
  useEnterAnimations(rootRef);
  useSectionScroll(rootRef);

  // Snap only while this page is on screen: the cleanup also runs when the
  // router hides it (Cache Components keeps it mounted in <Activity>).
  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute("data-snap", "");
    return () => html.removeAttribute("data-snap");
  }, []);

  return (
    <div
      ref={rootRef}
      className="relative isolate flex min-h-screen flex-col overflow-x-clip bg-ink text-ivory selection:bg-crimson/40 selection:text-ivory"
    >
      <noscript dangerouslySetInnerHTML={{ __html: NO_JS_ENTER }} />

      {/* One fixed glow behind every screen, so the sections read as one place */}
      <div aria-hidden="true" className="snap-ambient" />

      {/* Hero: the headline over the atmospheric backdrop */}
      <main className="snap-section relative isolate flex flex-col">
        <GothicBackdrop />

        <section
          aria-labelledby="hero-title"
          className={`${CONTAINER} flex flex-1 flex-col items-center justify-center pb-16 pt-10 text-center tall:pb-24`}
        >
          {/* Ornament: a four-point star between two fading rules */}
          <div data-enter="fade" aria-hidden="true" className="mb-3 flex w-full max-w-xl items-center gap-4 tall:mb-5">
            <span className="h-px flex-1 bg-linear-to-r from-transparent to-crimson/80" />
            <svg viewBox="0 0 24 24" className="hero-star h-7 w-7 text-crimson tall:h-9 tall:w-9">
              <path fill="currentColor" d="M12 0C12.9 7.6 16.4 11.1 24 12 16.4 12.9 12.9 16.4 12 24 11.1 16.4 7.6 12.9 0 12 7.6 11.1 11.1 7.6 12 0Z" />
            </svg>
            <span className="h-px flex-1 bg-linear-to-l from-transparent to-crimson/80" />
          </div>

          <h1
            id="hero-title"
            data-enter="fade"
            style={enterDelay(80)}
            className="hero-title font-display text-[2.75rem] font-bold leading-[0.95] tracking-[-0.015em] sm:text-7xl md:text-[5.5rem] lg:text-[7.5rem] tall:xl:text-[8.5rem]"
          >
            <span className="text-ivory">Blunder</span>
            <span className="text-crimson">Geist</span>
          </h1>

          <h2
            data-enter="up"
            style={{ ...enterDelay(220), textWrap: "balance" }}
            className="mt-4 max-w-4xl font-display text-[1.85rem] font-semibold leading-[1.12] text-ivory sm:text-[2.25rem] lg:text-[2.6rem] tall:sm:mt-6 tall:lg:text-[3rem]"
          >
            <span className="block">Every commit is a move.</span>
            <span className="block">
              Find the <span className="text-crimson">blunders</span> before you merge.
            </span>
          </h2>

          <p
            data-enter="up"
            style={enterDelay(340)}
            className="mt-4 max-w-lg text-base leading-relaxed text-pretty text-ash sm:text-lg tall:mt-6 tall:lg:text-xl"
          >
            BlunderGeist scores each commit in a GitHub PR and replays the whole thing as a chess game.
          </p>

          <div className="mt-4 flex w-full justify-center tall:mt-9">
            <PrInputForm />
          </div>
        </section>
      </main>

      {/* Features, how it works, scoring and data: about 1.6 screens tall, sized
          so the scroll stops show two parts at a time (see landing-sections.tsx). */}
      <div className={`${SNAP_SECTION} border-t border-crimson/10`}>
        <div className={CONTAINER}>
          <FeaturesAndExplanation />
        </div>
      </div>
    </div>
  );
}
