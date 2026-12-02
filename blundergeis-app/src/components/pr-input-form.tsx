"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { enterDelay } from "../hooks/use-enter-animations";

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
  { label: "facebook/react#28100", url: "https://github.com/facebook/react/pull/28100" },
  { label: "vercel/next.js#62000", url: "https://github.com/vercel/next.js/pull/62000" },
];

function PullRequestIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="6" cy="6" r="2.5" />
      <circle cx="6" cy="18" r="2.5" />
      <circle cx="18" cy="18" r="2.5" />
      <path d="M6 8.5v7M18 15.5V9a3 3 0 0 0-3-3h-4" />
      <path d="m13 3.5-2.5 2.5L13 8.5" />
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

    setError("");
    busyRef.current = true;
    setBusy(true);
    router.push(`/review/${target.owner}/${target.repo}/${target.pr}`);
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

  return (
    <div className="flex w-full max-w-2xl flex-col gap-3">
      <form
        onSubmit={handleSubmit}
        noValidate
        aria-busy={busy}
        className="flex w-full flex-col gap-2 sm:flex-row"
      >
        <div data-enter="up" style={enterDelay(380)} className="group relative min-w-0 flex-1">
          <span
            className={`pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 transition-colors ${
              error ? "text-rose-400" : parsed ? "text-emerald-400" : "text-zinc-400 group-focus-within:text-zinc-100"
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
            className={`h-11 w-full rounded-lg border bg-zinc-900 pl-3.5 pr-11 font-mono text-sm text-zinc-100 placeholder:text-zinc-500 transition-colors focus:outline-none focus-visible:ring-2 read-only:text-zinc-400 ${
              error
                ? "border-rose-500/70 focus-visible:ring-rose-500/30"
                : "border-zinc-800 hover:border-zinc-700 focus-visible:border-emerald-500/70 focus-visible:ring-emerald-500/25"
            }`}
          />
          <button
            type="button"
            onClick={handleClipboardButton}
            disabled={busy}
            title="Paste from clipboard"
            aria-label="Paste from clipboard"
            className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 disabled:pointer-events-none disabled:opacity-40"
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
          style={enterDelay(480)}
          className={`inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg px-6 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blood-300 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 ${BUTTON_STYLES[buttonState]}`}
        >
          {busy && (
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-zinc-950 border-t-transparent" aria-hidden="true" />
          )}
          {busy ? "Reviewing…" : "Review PR"}
        </button>
      </form>

      {/* Status (validation / ready) */}
      <div aria-live="polite" className="text-[13px] leading-5 empty:hidden">
        {error ? (
          <p id={statusId} role="alert" className="flex items-start gap-1.5 text-rose-400">
            <svg className="mt-0.5 h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 8v5M12 16h.01" />
            </svg>
            {error}
          </p>
        ) : parsed ? (
          <p id={statusId} className="flex items-center gap-1.5 text-zinc-400">
            <svg className="h-3.5 w-3.5 shrink-0 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m5 12 5 5 9-10" />
            </svg>
            <span className="truncate">
              {busy ? "Analyzing " : "Ready to review "}
              <span className="font-mono text-zinc-200">
                {parsed.owner}/{parsed.repo} #{parsed.pr}
              </span>
            </span>
          </p>
        ) : null}
      </div>

      {/* Example PRs: fill the input, never submit */}
      <div className="flex flex-wrap items-center gap-2">
        <span data-enter="fade" style={enterDelay(580)} className="text-[13px] font-medium text-zinc-400">Try an example:</span>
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
              style={enterDelay(640 + i * 70)}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 font-mono text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blood-500/60 disabled:cursor-not-allowed disabled:opacity-50 ${
                isSelected
                  ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-300"
                  : "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-emerald-500/50 hover:bg-zinc-800 hover:text-emerald-300"
              }`}
            >
              <PullRequestIcon />
              {ex.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
