"use client";

import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { enterDelay } from "../hooks/use-enter-animations";
import { beginAnalysis, warmAnalysisBackdrop } from "../lib/analysis-loading";

interface ParsedPr {
  owner: string;
  repo: string;
  pr: string;
}

export function parsePrInput(input: string): ParsedPr | null {
  const trimmed = input.trim();

  // Match github.com/owner/repo/pull/123
  const matchFull = trimmed.match(
    /(?:https?:\/\/)?(?:www\.)?github\.com\/([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+)\/pull\/([0-9]+)/
  );
  if (matchFull) {
    return { owner: matchFull[1], repo: matchFull[2], pr: matchFull[3] };
  }

  // Match owner/repo#123
  const matchShort = trimmed.match(
    /^([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+)#([0-9]+)$/
  );
  if (matchShort) {
    return { owner: matchShort[1], repo: matchShort[2], pr: matchShort[3] };
  }

  return null;
}

const EXAMPLES = [
  // Both are closed, so their reviews don't change: 62005 is merged (White
  // wins), 102821 was closed with failing CI (Black mates).
  { label: "vercel/next.js#62005", url: "https://github.com/vercel/next.js/pull/62005" },
  { label: "vercel/next.js#102821", url: "https://github.com/vercel/next.js/pull/102821" },
];

function GitHubMark({ className = "h-4 w-4" }: { className?: string }) {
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

/**
 * PR URL input. The input only collects and validates text: a review starts
 * solely from an explicit submit (Review PR button or Enter), never from
 * paste, typing, the clipboard button, or the example chips.
 */
export function PrInputForm() {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Synchronous guard: blocks a second submit before React re-renders the disabled button.
  const busyRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const router = useRouter();
  const statusId = useId();

  const parsed = url.trim() ? parsePrInput(url) : null;

  // Cache Components keeps this page alive (hidden in React's <Activity>) after
  // router.push, so `busy` would survive and Back would show a stuck
  // "Reviewing…" button. The cleanup runs when the page is hidden: release the
  // lock there, before it can be seen again. The typed URL is kept.
  useLayoutEffect(() => {
    return () => {
      busyRef.current = false;
      setBusy(false);
    };
  }, []);

  // If the user comes back via the browser's back/forward cache, release the lock.
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        busyRef.current = false;
        setBusy(false);
      }
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (busyRef.current) return;

    if (!url.trim()) {
      setError("Enter a pull request URL first.");
      inputRef.current?.focus();
      return;
    }

    const target = parsePrInput(url);
    if (!target) {
      setError("Use a GitHub pull request URL, e.g. github.com/owner/repo/pull/123, or owner/repo#123.");
      inputRef.current?.focus();
      return;
    }

    // Opens the full-screen loading transition (analysis-loading-screen.tsx);
    // the review page takes it from there. Refused while one is already running.
    const href = `/review/${target.owner}/${target.repo}/${target.pr}`;
    if (!beginAnalysis(href)) return;

    setError("");
    busyRef.current = true;
    setBusy(true);
    router.push(href);
  };

  // Fills the field only; the user still has to press Review PR.
  const handleClipboardButton = async () => {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (text) {
        setUrl(text);
        setError("");
      }
    } catch {
      // Clipboard permission denied: let the user paste manually.
    }
    inputRef.current?.focus();
  };

  const fillExample = (exampleUrl: string) => {
    setUrl(exampleUrl);
    setError("");
    inputRef.current?.focus();
  };

  // Button states: loading (busy) > error (invalid submit) > empty (nothing to review) > ready.
  const isEmpty = !url.trim();
  const buttonState = busy ? "loading" : error ? "error" : isEmpty ? "empty" : "ready";
  const BUTTON_STYLES: Record<typeof buttonState, string> = {
    ready:
      "bg-crimson text-white shadow-[0_0_22px_-4px_rgba(201,22,36,0.6)] hover:bg-crimson-hover hover:shadow-[0_0_30px_-4px_rgba(221,34,50,0.75)] active:translate-y-px active:bg-crimson-active",
    loading: "bg-crimson/80 text-white cursor-wait",
    // Still red, slightly muted until there is something to review.
    empty: "bg-crimson/85 text-white/90 shadow-[0_0_18px_-6px_rgba(201,22,36,0.5)] hover:bg-crimson",
    error: "bg-crimson-active text-white ring-1 ring-inset ring-[#ff6b72]/50 hover:bg-crimson",
  };

  return (
    <div className="flex w-full max-w-2xl flex-col items-center gap-3">
      <form
        onSubmit={handleSubmit}
        // Start fetching the loading screen's backdrop once a review looks likely.
        onPointerEnter={warmAnalysisBackdrop}
        onFocus={warmAnalysisBackdrop}
        noValidate
        aria-busy={busy}
        className="flex w-full flex-col gap-2.5 sm:flex-row"
      >
        <div data-enter="up" style={enterDelay(500)} className="group relative min-w-0 flex-1">
          <span
            className={`pointer-events-none absolute left-4 top-1/2 z-10 -translate-y-1/2 transition-colors ${
              error ? "text-[#ff6b72]" : parsed ? "text-ivory" : "text-ash group-focus-within:text-ivory"
            }`}
          >
            <GitHubMark className="h-4.5 w-4.5" />
          </span>
          <label htmlFor="pr-url" className="sr-only">
            GitHub pull request URL
          </label>
          <input
            ref={inputRef}
            id="pr-url"
            type="text"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={url}
            readOnly={busy}
            onChange={(e) => {
              setUrl(e.target.value);
              if (error) setError("");
            }}
            placeholder="github.com/owner/repo/pull/123"
            aria-invalid={Boolean(error)}
            aria-describedby={error || parsed ? statusId : undefined}
            className={`h-12 w-full rounded-lg border bg-black/40 pl-12 pr-12 font-mono text-base text-ivory backdrop-blur-[2px] placeholder:text-ash/60 transition-[border-color,box-shadow,background-color] duration-200 focus:bg-black/60 focus:outline-none focus-visible:ring-[3px] read-only:text-ash ${
              error
                ? "border-[#ff6b72]/70 focus-visible:ring-crimson/30"
                : "border-crimson/40 hover:border-crimson/60 focus-visible:border-crimson focus-visible:shadow-[0_0_26px_-6px_rgba(201,22,36,0.55)] focus-visible:ring-crimson/25"
            }`}
          />
          <button
            type="button"
            onClick={handleClipboardButton}
            disabled={busy}
            title="Paste from clipboard"
            aria-label="Paste from clipboard"
            className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-ash/70 transition-colors hover:bg-crimson/15 hover:text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson/70 disabled:pointer-events-none disabled:opacity-40"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
              <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
            </svg>
          </button>
        </div>

        <button
          type="submit"
          disabled={busy}
          aria-disabled={buttonState === "empty" || undefined}
          aria-describedby={error ? statusId : undefined}
          data-state={buttonState}
          data-enter="pop"
          style={enterDelay(580)}
          className={`group/btn inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg px-6 text-base font-semibold transition-[background-color,box-shadow,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ivory/80 focus-visible:ring-offset-2 focus-visible:ring-offset-ink ${BUTTON_STYLES[buttonState]}`}
        >
          {busy ? (
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden="true" />
          ) : (
            <svg className="h-3.5 w-3.5 fill-current transition-transform duration-200 group-hover/btn:translate-x-0.5" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z" />
            </svg>
          )}
          {busy ? "Reviewing…" : "Review PR"}
        </button>
      </form>

      {/* Status (validation / ready) */}
      <div aria-live="polite" className="text-sm leading-5 empty:hidden">
        {error ? (
          <p id={statusId} role="alert" className="flex items-start gap-1.5 text-left text-[#ff6b72]">
            <svg className="mt-0.5 h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 8v5M12 16h.01" />
            </svg>
            {error}
          </p>
        ) : parsed ? (
          <p id={statusId} className="flex items-center gap-1.5 text-ash">
            <svg className="h-3.5 w-3.5 shrink-0 text-crimson" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m5 12 5 5 9-10" />
            </svg>
            <span className="truncate">
              {busy ? "Analyzing " : "Ready to review "}
              <span className="font-mono text-ivory">
                {parsed.owner}/{parsed.repo} #{parsed.pr}
              </span>
            </span>
          </p>
        ) : null}
      </div>

      {/* Example PRs: fill the input, never submit */}
      <p
        data-enter="fade"
        style={enterDelay(680)}
        className="mt-3 flex w-full max-w-md items-center gap-4 font-mono text-xs font-medium uppercase tracking-[0.2em] text-ash/70"
      >
        <span aria-hidden="true" className="h-px flex-1 bg-gradient-to-r from-transparent to-crimson/35" />
        Try an example
        <span aria-hidden="true" className="h-px flex-1 bg-gradient-to-l from-transparent to-crimson/35" />
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {EXAMPLES.map((ex, i) => {
          const isSelected = url.trim() === ex.url;
          return (
            <button
              key={ex.url}
              type="button"
              onClick={() => fillExample(ex.url)}
              disabled={busy}
              aria-pressed={isSelected}
              data-enter="up"
              style={enterDelay(740 + i * 70)}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 font-mono text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson/70 disabled:cursor-not-allowed disabled:opacity-50 ${
                isSelected
                  ? "border-crimson/70 bg-crimson/15 text-ivory"
                  : "border-crimson/20 bg-black/40 text-ash hover:border-crimson/50 hover:text-ivory"
              }`}
            >
              <GitHubMark className="h-3.5 w-3.5" />
              {ex.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
