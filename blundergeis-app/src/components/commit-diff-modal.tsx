"use client";

import React, { useEffect, useState, useRef } from "react";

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
// Helpers
// ---------------------------------------------------------------------------

function cellClass(kind: DiffRowKind, side: "old" | "new"): string {
  if (kind === "hunk-header") return "text-ash/70 bg-crimson/5 italic";
  if (kind === "context") return "text-ash";
  if (side === "old") {
    return kind === "addition" ? "bg-white/2 text-ash/40" : "text-rose-300 bg-rose-950/40";
  }
  return kind === "deletion" ? "bg-white/2 text-ash/40" : "text-emerald-300 bg-emerald-950/40";
}

function statusBadge(status: FileStatus): { label: string; className: string } {
  switch (status) {
    case "added":    return { label: "A", className: "bg-emerald-900/60 text-emerald-400 border-emerald-700/50" };
    case "removed":  return { label: "D", className: "bg-rose-900/60 text-rose-400 border-rose-700/50" };
    case "renamed":  return { label: "R", className: "bg-amber-900/60 text-amber-400 border-amber-700/50" };
    default:         return { label: "M", className: "bg-blue-900/60 text-blue-400 border-blue-700/50" };
  }
}

function basename(path: string): string {
  return path.split("/").pop() ?? path;
}

// ---------------------------------------------------------------------------
// FileListItem
// ---------------------------------------------------------------------------

function FileListItem({
  file,
  isSelected,
  onClick,
}: {
  file: FileDiff;
  isSelected: boolean;
  onClick: () => void;
}) {
  const badge = statusBadge(file.status);
  return (
    <button
      type="button"
      onClick={onClick}
      title={file.path}
      className={`w-full text-left flex items-center gap-2 px-3 py-1.5 text-[11px] font-mono transition-colors rounded
        ${isSelected
          ? "bg-crimson/15 text-ivory ring-1 ring-inset ring-crimson/40"
          : "text-ash hover:bg-crimson/8 hover:text-ivory"
        }`}
    >
      <span
        className={`shrink-0 inline-flex items-center justify-center w-4 h-4 rounded text-[9px] font-bold border ${badge.className}`}
      >
        {badge.label}
      </span>
      <span className="truncate flex-1">{basename(file.path)}</span>
      <span className="shrink-0 text-[10px] flex items-center gap-0.5">
        {file.additions > 0 && (
          <span className="text-emerald-500">+{file.additions}</span>
        )}
        {file.additions > 0 && file.deletions > 0 && (
          <span className="text-ash/50 mx-0.5">·</span>
        )}
        {file.deletions > 0 && (
          <span className="text-rose-500">−{file.deletions}</span>
        )}
      </span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// CommitDiffModal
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
  const [selectedIndex, setSelectedIndex] = useState(0);
  const diffPaneRef = useRef<HTMLDivElement>(null);

  // Parse the concatenated diff into per-file sections once
  const files = parseDiffByFile(codeSnippet ?? "");

  // Reset selection when the modal opens or the snippet changes
  useEffect(() => {
    if (isOpen) setSelectedIndex(0);
  }, [isOpen, codeSnippet]);

  // Scroll diff pane to top when switching files
  useEffect(() => {
    if (diffPaneRef.current) diffPaneRef.current.scrollTop = 0;
  }, [selectedIndex]);

  // Keyboard: Escape closes, arrow keys navigate files
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") { onClose(); return; }
      if (e.key === "ArrowDown") setSelectedIndex((i) => Math.min(i + 1, files.length - 1));
      if (e.key === "ArrowUp")   setSelectedIndex((i) => Math.max(i - 1, 0));
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, onClose, files.length]);

  if (!isOpen) return null;

  const selectedFile = files[selectedIndex] ?? null;
  const rows = selectedFile ? parseUnifiedDiff(selectedFile.patch) : [];
  const totalAdditions = files.reduce((s, f) => s + f.additions, 0);
  const totalDeletions = files.reduce((s, f) => s + f.deletions, 0);
  const isTruncated = filesOmitted > 0 || linesTruncated > 0;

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
        className="w-full max-w-6xl h-[88vh] rounded-2xl bg-[#0a0405] border border-crimson/25 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9),0_0_40px_-18px_rgba(201,22,36,0.5)] flex flex-col overflow-hidden"
      >
        {/* ── Top bar ── */}
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-crimson/15 shrink-0 bg-[linear-gradient(180deg,rgba(201,22,36,0.08),rgba(201,22,36,0.02))]">
          <div className="min-w-0 flex items-center gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-ivory truncate leading-tight">
                {commitMessage}
              </h2>
              <p className="text-[11px] font-mono text-ash truncate mt-0.5">
                {commitSha}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {files.length > 0 && (
              <span className="text-[11px] font-mono text-ash hidden sm:block">
                {files.length} {files.length === 1 ? "file" : "files"}&nbsp;·&nbsp;
                <span className="text-emerald-400">+{totalAdditions}</span>
                &nbsp;
                <span className="text-rose-400">−{totalDeletions}</span>
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close code diff"
              className="flex h-8 w-8 items-center justify-center rounded-md text-ash hover:bg-crimson/15 hover:text-ivory text-lg leading-none transition"
            >
              ✕
            </button>
          </div>
        </div>

        {/* ── Truncation warning ── */}
        {isTruncated && (
          <div className="shrink-0 flex items-center gap-2 px-4 py-2 bg-amber-950/60 border-b border-amber-800/50 text-[11px] text-amber-300">
            <span>⚠</span>
            <span>
              Diff is partial —
              {filesOmitted > 0 && ` ${filesOmitted} ${filesOmitted === 1 ? "file" : "files"} omitted (denylist/budget)`}
              {filesOmitted > 0 && linesTruncated > 0 && ";"}
              {linesTruncated > 0 && ` ${linesTruncated} chars truncated to fit the 6 000-char cap`}.
            </span>
          </div>
        )}

        {/* ── Body: file list + diff pane ── */}
        {files.length === 0 ? (
          <div className="flex-1 flex items-center justify-center">
            <p className="text-sm text-ash">No diff available for this move.</p>
          </div>
        ) : (
          <div className="flex-1 flex overflow-hidden min-h-0">

            {/* Left: file list */}
            <div className="w-56 shrink-0 flex flex-col border-r border-crimson/15 bg-black/30 overflow-hidden">
              <div className="px-3 py-2 border-b border-crimson/15 shrink-0">
                <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ash">
                  Files · {files.length}
                </span>
              </div>
              <div className="rv-scroll flex-1 overflow-y-auto py-1 px-1 space-y-0.5">
                {files.map((file, idx) => (
                  <FileListItem
                    key={file.path + idx}
                    file={file}
                    isSelected={idx === selectedIndex}
                    onClick={() => setSelectedIndex(idx)}
                  />
                ))}
              </div>
            </div>

            {/* Right: diff pane */}
            <div className="flex-1 flex flex-col overflow-hidden min-w-0">

              {/* File header */}
              {selectedFile && (
                <div className="shrink-0 flex items-center gap-3 px-4 py-2 border-b border-crimson/15 bg-crimson/4 font-mono text-[11px]">
                  {(() => {
                    const badge = statusBadge(selectedFile.status);
                    return (
                      <span
                        className={`inline-flex items-center justify-center w-4 h-4 rounded text-[9px] font-bold border ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    );
                  })()}
                  <span className="text-ivory/90 truncate flex-1" title={selectedFile.path}>
                    {selectedFile.previousPath
                      ? `${selectedFile.previousPath} → ${selectedFile.path}`
                      : selectedFile.path}
                  </span>
                  <span className="shrink-0 flex items-center gap-1.5 text-[11px]">
                    <span className="text-emerald-400">+{selectedFile.additions}</span>
                    <span className="text-rose-400">−{selectedFile.deletions}</span>
                  </span>
                  <span className="shrink-0 text-ash/60 capitalize hidden sm:inline">
                    {selectedFile.status}
                  </span>
                </div>
              )}

              {/* Column headers */}
              <div className="shrink-0 grid grid-cols-2 border-b border-crimson/15 bg-black/30 font-mono text-[10px] uppercase tracking-wider text-ash/70">
                <div className="px-3 py-1 border-r border-crimson/15">Before</div>
                <div className="px-3 py-1">After</div>
              </div>

              {/* Diff rows */}
              <div
                ref={diffPaneRef}
                className="rv-scroll flex-1 overflow-auto font-mono text-[11px] bg-black/40"
              >
                {rows.length === 0 ? (
                  <p className="p-5 text-xs text-ash">No inline diff available for this file.</p>
                ) : (
                  <div className="grid grid-cols-2">
                    {rows.map((row, i) => (
                      row.kind === "hunk-header" ? (
                        // Hunk header spans both columns
                        <div
                          key={i}
                          className="col-span-2 px-3 py-0.5 bg-crimson/6 text-ash/80 italic border-y border-crimson/12 text-[10px]"
                        >
                          {row.oldLine}
                        </div>
                      ) : (
                        <React.Fragment key={i}>
                          <div
                            className={`px-3 py-0.5 border-r border-crimson/12 whitespace-pre-wrap break-all ${cellClass(row.kind, "old")}`}
                          >
                            {row.oldLine}
                          </div>
                          <div
                            className={`px-3 py-0.5 whitespace-pre-wrap break-all ${cellClass(row.kind, "new")}`}
                          >
                            {row.newLine}
                          </div>
                        </React.Fragment>
                      )
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── Footer: keyboard hint ── */}
        <div className="shrink-0 flex items-center gap-4 px-5 py-2 border-t border-crimson/15 bg-black/30 text-[10px] text-ash/70">
          <span><kbd className="rounded border border-white/15 bg-white/5 px-1 font-mono text-ivory/80">↑↓</kbd> navigate files</span>
          <span><kbd className="rounded border border-white/15 bg-white/5 px-1 font-mono text-ivory/80">Esc</kbd> close</span>
        </div>
      </div>
    </div>
  );
}
