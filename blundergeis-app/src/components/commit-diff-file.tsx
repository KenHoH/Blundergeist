"use client";

import React from "react";
import {
  numberDiffRows,
  parseUnifiedDiff,
  type DiffRowKind,
  type FileDiff,
  type FileStatus,
} from "./commit-diff-modal";

/** DOM id of the n-th file section, used by the popup's jump list. */
export function fileAnchorId(index: number): string {
  return `diff-file-${index}`;
}

/** Display name for a file. Reviews cached before diffs carried file headers have no path. */
export function fileLabel(file: FileDiff, index: number): string {
  if (!file.path) return `File ${index + 1} (name unavailable)`;
  return file.previousPath ? `${file.previousPath} → ${file.path}` : file.path;
}

const STATUS: Record<FileStatus, { label: string; className: string }> = {
  added: { label: "Added", className: "bg-emerald-900/60 text-emerald-300 border-emerald-700/50" },
  modified: { label: "Modified", className: "bg-blue-900/60 text-blue-300 border-blue-700/50" },
  removed: { label: "Deleted", className: "bg-rose-900/60 text-rose-300 border-rose-700/50" },
  renamed: { label: "Renamed", className: "bg-amber-900/60 text-amber-300 border-amber-700/50" },
};

const NUM = "select-none px-3 text-right text-ash/70 tabular-nums";
const CODE = "px-3 whitespace-pre-wrap [overflow-wrap:anywhere]";

/** Colours for one side of a row. The side a line doesn't exist on is a plain, faint fill. */
function sideClass(kind: DiffRowKind, side: "old" | "new"): string {
  if (kind === "context") return "text-ivory/85";
  if (side === "old") return kind === "addition" ? "bg-white/2" : "bg-rose-950/40 text-rose-300";
  return kind === "deletion" ? "bg-white/2" : "bg-emerald-950/40 text-emerald-300";
}

/** Line-number gutter tint, matching the code cell next to it. */
function numClass(kind: DiffRowKind, side: "old" | "new"): string {
  if (kind === "change" || kind === (side === "old" ? "deletion" : "addition")) {
    return side === "old" ? "bg-rose-950/40" : "bg-emerald-950/40";
  }
  return "";
}

export function FileDiffSection({
  file,
  index,
  collapsed,
  onToggle,
}: {
  file: FileDiff;
  index: number;
  collapsed: boolean;
  onToggle: () => void;
}) {
  const status = STATUS[file.status];
  const bodyId = `${fileAnchorId(index)}-body`;
  const rows = collapsed ? [] : numberDiffRows(parseUnifiedDiff(file.patch));
  const label = fileLabel(file, index);

  return (
    <section id={fileAnchorId(index)} aria-label={label} className="rounded-lg border border-crimson/15 bg-black/40">
      <header
        className={`sticky -top-4 z-10 flex items-center gap-3 bg-[#120809] px-3 py-2 ${
          collapsed ? "rounded-lg" : "rounded-t-lg border-b border-crimson/15"
        }`}
      >
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!collapsed}
          aria-controls={bodyId}
          aria-label={collapsed ? `Expand ${label}` : `Collapse ${label}`}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ash hover:bg-crimson/15 hover:text-ivory focus-visible:outline-2 focus-visible:outline-crimson"
        >
          <svg
            viewBox="0 0 24 24"
            className={`h-4 w-4 transition-transform ${collapsed ? "-rotate-90" : ""}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold ${status.className}`}>
          {status.label}
        </span>
        <span className="min-w-0 flex-1 truncate font-mono text-sm text-ivory/90" title={label}>
          {label}
        </span>
        <span className="shrink-0 font-mono text-sm">
          <span className="text-emerald-400">+{file.additions}</span>{" "}
          <span className="text-rose-400">−{file.deletions}</span>
        </span>
      </header>

      {!collapsed && (
        <div id={bodyId}>
          {rows.length === 0 ? (
            <p className="px-4 py-3 text-sm text-ash">No line changes to show for this file.</p>
          ) : (
            <>
              <div className="grid grid-cols-[3.5rem_minmax(0,1fr)_3.5rem_minmax(0,1fr)] border-b border-crimson/15 bg-black/30 text-xs font-semibold uppercase tracking-wider text-ash/80">
                <span className="col-span-2 border-r border-crimson/15 px-3 py-1.5">Before</span>
                <span className="col-span-2 px-3 py-1.5">After</span>
              </div>
              <div className="grid grid-cols-[3.5rem_minmax(0,1fr)_3.5rem_minmax(0,1fr)] font-mono text-sm leading-6">
                {rows.map((row, i) =>
                  row.kind === "hunk-header" ? (
                    <div key={i} data-diff-row={row.kind} className="col-span-4 grid grid-cols-subgrid">
                      <span className="col-span-4 border-y border-crimson/12 bg-crimson/6 px-3 py-1 text-ash italic">{row.oldLine}</span>
                    </div>
                  ) : (
                    <div key={i} data-diff-row={row.kind} className="col-span-4 grid grid-cols-subgrid">
                      <span className={`${NUM} ${numClass(row.kind, "old")}`}>{row.oldNo ?? ""}</span>
                      <span className={`${CODE} border-r border-crimson/12 ${sideClass(row.kind, "old")}`}>{row.oldLine}</span>
                      <span className={`${NUM} ${numClass(row.kind, "new")}`}>{row.newNo ?? ""}</span>
                      <span className={`${CODE} ${sideClass(row.kind, "new")}`}>{row.newLine}</span>
                    </div>
                  ),
                )}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
