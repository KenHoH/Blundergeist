"use client";

import React, { useState, useRef } from "react";
import { useRouter } from "next/navigation";

interface ParsedPr {
  owner: string;
  repo: string;
  pr: string;
}

function parsePrInput(input: string): ParsedPr | null {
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

export function PrInputForm() {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const router = useRouter();

  const parsedPreview = url.trim() ? parsePrInput(url) : null;

  const navigateToPr = (parsed: ParsedPr) => {
    setError("");
    setLoading(true);
    router.push(`/review/${parsed.owner}/${parsed.repo}/${parsed.pr}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!url.trim()) {
      setError("Paste a GitHub PR URL or shorthand like owner/repo#142.");
      inputRef.current?.focus();
      return;
    }

    const parsed = parsePrInput(url);
    if (!parsed) {
      setError(
        "That doesn't look like a PR URL. Try https://github.com/owner/repo/pull/142 or owner/repo#142."
      );
      return;
    }

    navigateToPr(parsed);
  };

  const handlePasteEvent = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text");
    const parsed = parsePrInput(pasted);
    if (parsed) {
      e.preventDefault();
      setUrl(pasted.trim());
      navigateToPr(parsed);
    }
  };

  const handleClipboardButton = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setUrl(text.trim());
        const parsed = parsePrInput(text);
        if (parsed) {
          navigateToPr(parsed);
          return;
        }
        setError(
          "Clipboard text doesn't look like a PR URL. Try owner/repo#142 or a GitHub pull URL."
        );
      }
    } catch {
      inputRef.current?.focus();
    }
  };

  const handleTryDemo = () => {
    setLoading(true);
    router.push("/review/acme-corp/quantum-api/142");
  };

  return (
    <div className="w-full max-w-2xl flex flex-col gap-3.5">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col sm:flex-row items-stretch gap-2.5 w-full"
        noValidate
      >
        <div className="relative flex-1 flex items-center">
          <button
            type="button"
            onClick={handleClipboardButton}
            title="Paste PR URL from clipboard"
            aria-label="Paste PR URL from clipboard"
            className="absolute left-3 p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 cursor-pointer"
          >
            <svg
              className="w-4 h-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
              <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
            </svg>
          </button>

          <input
            ref={inputRef}
            type="text"
            value={url}
            onChange={(e) => {
              const next = e.target.value;
              setUrl(next);
              if (error) setError("");
            }}
            onPaste={handlePasteEvent}
            placeholder="Paste GitHub PR URL or owner/repo#142"
            aria-label="GitHub Pull Request URL or shorthand"
            aria-invalid={Boolean(error)}
            className={`w-full rounded-xl border bg-zinc-900 pl-11 pr-4 py-3.5 sm:py-4 text-base text-zinc-100 placeholder:text-zinc-400 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 ${
              error
                ? "border-rose-500/80 focus-visible:ring-rose-400"
                : parsedPreview
                  ? "border-emerald-500/70 focus-visible:ring-emerald-400"
                  : "border-zinc-700 hover:border-zinc-500 focus-visible:ring-emerald-400"
            }`}
          />
        </div>

        <div className="flex items-stretch gap-2 shrink-0">
          <button
            type="submit"
            disabled={loading}
            className="flex-1 sm:flex-initial rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 disabled:opacity-70 text-zinc-950 font-bold px-6 py-3.5 sm:py-4 text-base transition shadow-lg shadow-emerald-950/50 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 cursor-pointer"
          >
            {loading && (
              <span className="w-4 h-4 border-2 border-zinc-950 border-t-transparent rounded-full animate-spin" />
            )}
            <span>{loading ? "Analyzing..." : "Review PR"}</span>
          </button>

          <button
            type="button"
            onClick={handleTryDemo}
            disabled={loading}
            className="rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 hover:border-zinc-500 text-zinc-100 font-semibold px-4 py-3.5 sm:py-4 text-sm sm:text-base transition flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 cursor-pointer"
          >
            <svg
              className="w-4 h-4 text-emerald-400 fill-current shrink-0"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M8 5v14l11-7z" />
            </svg>
            <span>Try the demo</span>
          </button>
        </div>
      </form>

      {/* Inline Validation / Status Message */}
      {error ? (
        <p className="text-sm text-rose-400 font-medium" role="alert">
          {error}
        </p>
      ) : parsedPreview ? (
        <p className="text-sm text-emerald-400 font-medium">
          Ready to analyze {parsedPreview.owner}/{parsedPreview.repo} #{parsedPreview.pr}
        </p>
      ) : (
        <p className="text-sm text-zinc-300">
          No sign-up. Takes about 10 seconds.{" "}
          <span className="text-zinc-400">
            Supports public repos (add a <code className="font-mono text-zinc-200">GITHUB_TOKEN</code> in <code className="font-mono text-zinc-200">.env</code> for private repos or higher rate limits).
          </span>
        </p>
      )}

      {/* Real PRs to Try */}
      <div className="flex flex-col gap-2 pt-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
          Real PRs to try
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setUrl("https://github.com/facebook/react/pull/28100");
              setError("");
            }}
            className="rounded-lg bg-zinc-900 border border-zinc-700 hover:border-emerald-400/60 hover:bg-zinc-800 px-3 py-1.5 text-sm font-mono text-zinc-200 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 cursor-pointer"
          >
            Try: facebook/react #28100
          </button>

          <button
            type="button"
            onClick={() => {
              setUrl("https://github.com/vercel/next.js/pull/62000");
              setError("");
            }}
            className="rounded-lg bg-zinc-900 border border-zinc-700 hover:border-emerald-400/60 hover:bg-zinc-800 px-3 py-1.5 text-sm font-mono text-zinc-200 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 cursor-pointer"
          >
            Try: vercel/next.js #62000
          </button>

          <button
            type="button"
            onClick={handleTryDemo}
            className="rounded-lg bg-zinc-900 border border-zinc-700 hover:border-emerald-400/60 hover:bg-zinc-800 px-3 py-1.5 text-sm font-mono text-zinc-200 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 cursor-pointer"
          >
            Try: acme-corp/quantum-api #142
          </button>
        </div>
      </div>
    </div>
  );
}
