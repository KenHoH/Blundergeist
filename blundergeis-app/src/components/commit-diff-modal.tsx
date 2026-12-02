"use client";

import React, { useEffect } from "react";

export type DiffRowKind = "context" | "change" | "addition" | "deletion";

export interface DiffRow {
  oldLine: string;
  newLine: string;
  kind: DiffRowKind;
}

/**
 * Turns one unified diff hunk into side-by-side rows. A removal paired
 * with the very next addition becomes one "change" row; an unmatched
 * removal or addition keeps the other side blank.
 */
export function parseUnifiedDiff(diffText: string): DiffRow[] {
  const rows: DiffRow[] = [];
  const pendingRemovals: string[] = [];

  const flushRemovals = () => {
    while (pendingRemovals.length > 0) {
      rows.push({ oldLine: pendingRemovals.shift()!, newLine: "", kind: "deletion" });
    }
  };

  for (const rawLine of diffText.split("\n")) {
    if (
      rawLine.startsWith("@@") ||
      rawLine.startsWith("---") ||
      rawLine.startsWith("+++") ||
      rawLine.startsWith("diff --git")
    ) {
      continue;
    }

    if (rawLine.startsWith("-")) {
      pendingRemovals.push(rawLine.slice(1));
      continue;
    }

    if (rawLine.startsWith("+")) {
      const added = rawLine.slice(1);
      if (pendingRemovals.length > 0) {
        const removed = pendingRemovals.shift()!;
        rows.push({ oldLine: removed, newLine: added, kind: "change" });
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

function cellClass(kind: DiffRowKind, side: "old" | "new"): string {
  if (kind === "context") return "text-zinc-400";
  if (side === "old") {
    return kind === "addition" ? "bg-zinc-900/40" : "text-rose-400 bg-rose-950/40";
  }
  return kind === "deletion" ? "bg-zinc-900/40" : "text-emerald-400 bg-emerald-950/40";
}

export interface CommitDiffModalProps {
  isOpen: boolean;
  onClose: () => void;
  codeSnippet?: string;
  commitSha: string;
  commitMessage: string;
}

export function CommitDiffModal({
  isOpen,
  onClose,
  codeSnippet,
  commitSha,
  commitMessage,
}: CommitDiffModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const rows = parseUnifiedDiff(codeSnippet ?? "");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Code diff for commit ${commitSha}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[85vh] rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-zinc-100 dark:border-zinc-800 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50 truncate">
              {commitMessage}
            </h2>
            <p className="text-xs font-mono text-zinc-500 truncate">{commitSha}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close code diff"
            className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 text-lg leading-none shrink-0"
          >
            ✕
          </button>
        </div>

        <div className="overflow-auto font-mono text-[11px] bg-zinc-950/90">
          {rows.length === 0 ? (
            <p className="p-5 text-xs text-zinc-500">
              No inline diff hunk available for this commit.
            </p>
          ) : (
            <div className="grid grid-cols-2">
              {rows.map((row, i) => (
                <React.Fragment key={i}>
                  <div
                    className={`px-3 py-0.5 border-r border-zinc-800 whitespace-pre-wrap break-all ${cellClass(row.kind, "old")}`}
                  >
                    {row.oldLine}
                  </div>
                  <div
                    className={`px-3 py-0.5 whitespace-pre-wrap break-all ${cellClass(row.kind, "new")}`}
                  >
                    {row.newLine}
                  </div>
                </React.Fragment>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
