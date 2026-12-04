"use client";

import React, { useEffect, useRef, useState } from "react";
import { FileDiffSection, fileAnchorId, fileLabel } from "./commit-diff-file";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type DiffRowKind = "context" | "change" | "addition" | "deletion" | "hunk-header";

export interface DiffRow {
  oldLine: string;
  newLine: string;
  kind: DiffRowKind;
}

export type FileStatus = "added" | "modified" | "removed" | "renamed";

export interface FileDiff {
  path: string;
  previousPath: string | null; // non-null for renames
  status: FileStatus;
  additions: number;
  deletions: number;
  patch: string; // raw unified diff text for this file only
}

// ---------------------------------------------------------------------------
// parseDiffByFile
// Splits a concatenated unified diff string (the codeSnippet field) into
// one FileDiff per file. GitHub always emits a "diff --git a/... b/..."
// boundary line between files, so we split on that.
// ---------------------------------------------------------------------------

export function parseDiffByFile(raw: string): FileDiff[] {
  if (!raw || raw.trim() === "") return [];

  // Split on "diff --git" boundaries, keeping the delimiter
  const chunks = raw.split(/(?=^diff --git )/m).filter(Boolean);

  return chunks.map((chunk): FileDiff => {
    const lines = chunk.split("\n");

    // Parse file paths from "diff --git a/<path> b/<path>"
    const gitLine = lines[0] ?? "";
    const gitMatch = gitLine.match(/^diff --git a\/(.+?) b\/(.+)$/);
    const aPath = gitMatch?.[1] ?? "";
    const bPath = gitMatch?.[2] ?? "";

    // Determine status from mode lines / /dev/null
    let status: FileStatus = "modified";
    let previousPath: string | null = null;

    for (const line of lines.slice(1, 8)) {
      if (line.startsWith("new file mode")) { status = "added"; break; }
      if (line.startsWith("deleted file mode")) { status = "removed"; break; }
      if (line.startsWith("rename from ")) {
        status = "renamed";
        previousPath = line.replace("rename from ", "").trim();
        break;
      }
    }

    // Also detect via --- /dev/null or +++ /dev/null
    if (status === "modified") {
      const devNull = lines.some((l) => l === "--- /dev/null");
      if (devNull) status = "added";
      const devNullB = lines.some((l) => l === "+++ /dev/null");
      if (devNullB) status = "removed";
    }

    // Count actual diff lines for the stats
    let additions = 0;
    let deletions = 0;
    for (const line of lines) {
      if (line.startsWith("+") && !line.startsWith("+++")) additions++;
      if (line.startsWith("-") && !line.startsWith("---")) deletions++;
    }

    const path = status === "removed" ? aPath : bPath || aPath;

    return { path, previousPath, status, additions, deletions, patch: chunk };
  });
}

// ---------------------------------------------------------------------------
// parseUnifiedDiff
// Converts a single file's patch into side-by-side DiffRows.
// @@ hunk headers are preserved as "hunk-header" rows.
// ---------------------------------------------------------------------------

export function parseUnifiedDiff(diffText: string): DiffRow[] {
  const rows: DiffRow[] = [];
  const pendingRemovals: string[] = [];

  const flushRemovals = () => {
    while (pendingRemovals.length > 0) {
      rows.push({ oldLine: pendingRemovals.shift()!, newLine: "", kind: "deletion" });
    }
  };

  for (const rawLine of diffText.split("\n")) {
    // Skip file-level headers
    if (
      rawLine.startsWith("diff --git") ||
      rawLine.startsWith("index ") ||
      rawLine.startsWith("new file mode") ||
      rawLine.startsWith("deleted file mode") ||
      rawLine.startsWith("rename from") ||
      rawLine.startsWith("rename to") ||
      rawLine.startsWith("---") ||
      rawLine.startsWith("+++")
    ) {
      continue;
    }

    // Hunk header — show as a separator row
    if (rawLine.startsWith("@@")) {
      flushRemovals();
      rows.push({ oldLine: rawLine, newLine: rawLine, kind: "hunk-header" });
      continue;
    }

    if (rawLine.startsWith("-")) {
      pendingRemovals.push(rawLine.slice(1));
      continue;
    }

    if (rawLine.startsWith("+")) {
      const added = rawLine.slice(1);
      if (pendingRemovals.length > 0) {
        rows.push({ oldLine: pendingRemovals.shift()!, newLine: added, kind: "change" });
      } else {
        rows.push({ oldLine: "", newLine: added, kind: "addition" });
      }
      continue;
    }

    flushRemovals();
    if (rawLine.length === 0) continue;
    const contextText = rawLine.startsWith(" ") ? rawLine.slice(1) : rawLine;
    rows.push({ oldLine: contextText, newLine: contextText, kind: "context" });
  }
  flushRemovals();

  return rows;
}

// ---------------------------------------------------------------------------
// numberDiffRows
// Adds old/new line numbers to parsed rows, read from each @@ hunk header.
// A header that doesn't parse keeps the running counters.
// ---------------------------------------------------------------------------

export type NumberedDiffRow = DiffRow & { oldNo: number | null; newNo: number | null };

const HUNK_RE = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

export function numberDiffRows(rows: DiffRow[]): NumberedDiffRow[] {
  let oldNo = 1;
  let newNo = 1;
  return rows.map((row): NumberedDiffRow => {
    switch (row.kind) {
      case "hunk-header": {
        const m = row.oldLine.match(HUNK_RE);
        if (m) {
          oldNo = Number(m[1]);
          newNo = Number(m[2]);
        }
        return { ...row, oldNo: null, newNo: null };
      }
      case "addition":
        return { ...row, oldNo: null, newNo: newNo++ };
      case "deletion":
        return { ...row, oldNo: oldNo++, newNo: null };
      default:
        return { ...row, oldNo: oldNo++, newNo: newNo++ };
    }
  });
}

/** Very large files start collapsed so the rest of the commit stays reachable. */
export function defaultCollapsed(file: FileDiff): boolean {
  return file.additions + file.deletions > 400;
}

// ---------------------------------------------------------------------------
// CommitDiffModal
// Every changed file stacked one after another, GitHub "Files changed" style,
// each with a sticky header and a Before/After side-by-side view.
// ---------------------------------------------------------------------------

export interface CommitDiffModalProps {
  isOpen: boolean;
  onClose: () => void;
  codeSnippet?: string;
  commitSha: string;
  commitMessage: string;
  filesOmitted?: number;
  linesTruncated?: number;
}

export function CommitDiffModal({
  isOpen,
  onClose,
  codeSnippet,
  commitSha,
  commitMessage,
  filesOmitted = 0,
  linesTruncated = 0,
}: CommitDiffModalProps) {
  const snippet = codeSnippet ?? "";
  const files = parseDiffByFile(snippet);
  const paneRef = useRef<HTMLDivElement>(null);

  // Collapse state belongs to one snippet: a new snippet starts from the
  // defaults again. (The pane unmounts while closed, so scroll resets itself.)
  const [saved, setSaved] = useState<{ snippet: string; value: boolean[] }>({ snippet: "", value: [] });
  const collapsed = saved.snippet === snippet ? saved.value : files.map(defaultCollapsed);
  const setCollapsed = (update: (current: boolean[]) => boolean[]) =>
    setSaved({ snippet, value: update(collapsed) });

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const totalAdditions = files.reduce((s, f) => s + f.additions, 0);
  const totalDeletions = files.reduce((s, f) => s + f.deletions, 0);
  const isTruncated = filesOmitted > 0 || linesTruncated > 0;

  const jumpTo = (e: React.MouseEvent, idx: number) => {
    e.preventDefault();
    setCollapsed((c) => c.map((v, i) => (i === idx ? false : v)));
    const pane = paneRef.current;
    const target = pane?.querySelector<HTMLElement>(`#${fileAnchorId(idx)}`);
    if (pane && target) pane.scrollTo({ top: target.offsetTop - pane.offsetTop, behavior: "smooth" });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Code diff for commit ${commitSha}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-7xl h-[90vh] rounded-2xl bg-[#0a0405] border border-crimson/25 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9),0_0_40px_-18px_rgba(201,22,36,0.5)] flex flex-col overflow-hidden"
      >
        {/* ── Top bar ── */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-crimson/15 shrink-0 bg-[linear-gradient(180deg,rgba(201,22,36,0.08),rgba(201,22,36,0.02))]">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-semibold text-ivory truncate leading-tight">{commitMessage}</h2>
            <p className="mt-1 font-mono text-sm text-ash truncate">
              {commitSha}
              {files.length > 0 && (
                <>
                  {" · "}
                  {files.length} {files.length === 1 ? "file" : "files"} changed{" · "}
                  <span className="text-emerald-400">+{totalAdditions}</span>{" "}
                  <span className="text-rose-400">−{totalDeletions}</span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close code diff"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-ash hover:bg-crimson/15 hover:text-ivory transition"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        {/* ── Truncation warning ── */}
        {isTruncated && (
          <div role="status" className="shrink-0 px-5 py-2.5 bg-amber-950/60 border-b border-amber-800/50 text-sm text-amber-300">
            Diff is partial:
            {filesOmitted > 0 && ` ${filesOmitted} ${filesOmitted === 1 ? "file" : "files"} omitted (denylist/budget)`}
            {filesOmitted > 0 && linesTruncated > 0 && ";"}
            {linesTruncated > 0 && ` ${linesTruncated} chars truncated to fit the 6 000-char cap`}.
          </div>
        )}

        {files.length === 0 ? (
          <div className="flex-1 flex items-center justify-center">
            <p className="text-base text-ash">No diff available for this move.</p>
          </div>
        ) : (
          <>
            {/* ── Jump list: every changed file ── */}
            <nav aria-label="Changed files" className="shrink-0 px-5 py-3 border-b border-crimson/15 bg-black/30">
              <ul className="flex flex-wrap gap-2 max-h-24 overflow-y-auto rv-scroll">
                {files.map((file, idx) => (
                  <li key={file.path + idx}>
                    <a
                      href={`#${fileAnchorId(idx)}`}
                      onClick={(e) => jumpTo(e, idx)}
                      title={fileLabel(file, idx)}
                      className="inline-flex items-center gap-2 rounded-md border border-crimson/20 bg-black/40 px-2.5 py-1 font-mono text-sm text-ivory/90 hover:border-crimson/50 hover:text-ivory focus-visible:outline-2 focus-visible:outline-crimson"
                    >
                      {file.path ? file.path.split("/").pop() : `File ${idx + 1}`}
                      <span className="text-emerald-400">+{file.additions}</span>
                      <span className="text-rose-400">−{file.deletions}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            {/* ── All files, stacked ── */}
            <div ref={paneRef} className="rv-scroll relative flex-1 overflow-y-auto p-4 flex flex-col gap-4">
              {files.map((file, idx) => (
                <FileDiffSection
                  key={file.path + idx}
                  file={file}
                  index={idx}
                  collapsed={collapsed[idx] ?? false}
                  onToggle={() => setCollapsed((c) => c.map((v, i) => (i === idx ? !v : v)))}
                />
              ))}
            </div>
          </>
        )}

        {/* ── Footer: keyboard hint ── */}
        <div className="shrink-0 px-5 py-2 border-t border-crimson/15 bg-black/30 text-xs text-ash/80">
          <kbd className="rounded border border-white/15 bg-white/5 px-1.5 font-mono text-ivory/80">Esc</kbd> close
        </div>
      </div>
    </div>
  );
}
