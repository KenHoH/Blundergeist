# T_02 Commit Diff Modal — Questions and Plan

## Request

On the review page, each move card has a "Commit Diff" box. Replace that
box with a button. The button opens a popup on the same page. The popup
shows the code diff as two columns, side by side. Changed lines get a
highlight color. The popup does not open a new page or a new tab.

## Questions and Answers

**Q1: Is the diff data a unified diff patch, or something else?**
A: I checked the code. `codeSnippet` comes from the LLM judge
(`src/lib/scoring/llm-judge.ts`). It is one diff hunk, with an `@@`
header line and `+` / `-` lines. This is a standard unified diff patch.
No change to the data type (`src/types/review.ts`) is needed.

**Q2: What text goes on the new button?**
A: You picked **"View Code Diff"**.

## Plan (small change)

### Goal
Replace the inline diff box in the move card with a button. The button
opens a popup. The popup shows old code and new code side by side, with
color highlights.

### Goals
- The button replaces the current inline diff box in `best-move-card.tsx`.
- A click opens a popup on the same page. No new route. No new tab.
- The popup shows two columns: old code on the left, new code on the right.
- Removed lines get a red tint. Added lines get a green tint. Unchanged
  lines show on both sides with no tint.
- The popup closes with a close button, a click outside the popup, or
  the Escape key.

### Non-Goals
- No change to `src/types/review.ts`. `codeSnippet` stays a string.
- No new library. No new backend call. We read the diff text we already
  have.
- No change to how the LLM builds `codeSnippet`.

### Approach
This is the one sensible way for a change this size:
- Write a small function that turns the unified diff text into rows.
  Each row has an old-side value and a new-side value. One side can be
  blank.
  - A context line (no `+` or `-`) shows the same text on both sides.
  - A removed line (`-`) shows on the left side only, with a red tint.
  - An added line (`+`) shows on the right side only, with a green tint.
- Build a new popup component. Style it like the existing
  `summary-modal.tsx` (same dark overlay, same close button pattern).
- Add a button and popup state inside `best-move-card.tsx`, in the spot
  where the inline diff box is today.
- Keep the file count, the `+`/`-` line count, and the "View on GitHub"
  link next to the new button.
- If `codeSnippet` is empty, the button is disabled and shows
  "No diff available".

### Files
- **Modify:** `src/components/best-move-card.tsx`
  Remove the inline diff box. Add the "View Code Diff" button and the
  popup open/close state. Add the diff-to-rows function.
- **Create:** `src/components/commit-diff-modal.tsx`
  The popup component. Takes the raw `codeSnippet` text and shows the
  side-by-side rows.

### Ownership Check
Both files are in `src/components/`, owned by Member 3 (UI/UX). No file
in `src/types/` changes, so no cross-role sign-off is needed.

### Testing
Manual check in the dev server: open a move with a diff, press the
button, check the popup shows and closes. No automated test was
requested.

## Next Step
Approved and built. Ticket details are in
`Tickets/T02_commit-diff-modal.md`. The code changes are logged in
`change.md`. No `explanation.md` file was made, because you asked to
skip it.
