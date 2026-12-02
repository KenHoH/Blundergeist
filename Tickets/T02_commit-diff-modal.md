# T02 Commit Diff Modal

## Status
Code changed. Not tested and not run, because the user asked for code changes only.

## Goal
In the move card, replace the inline "Commit Diff" list with a button. The button is named "View Code Diff". A click opens a popup on the same page. The popup shows old code and new code side by side. Changed lines have a color highlight.

## Questions and Answers
- **Q: What is in `codeSnippet`?**
  A: One unified diff hunk from the LLM judge (`src/lib/scoring/llm-judge.ts`). It has an `@@` line, `+` lines, `-` lines, and context lines. No data change is necessary.
- **Q: What is the button name?**
  A: "View Code Diff". The user gave this name in the last instruction. This replaces "See Commit Different".

## Non-Goals
- No new route. No new browser tab.
- No change to `src/types/review.ts`.
- No new library. No new API call.
- No change to how the LLM makes `codeSnippet`.

## What Changed
- **Created:** `blundergeis-app/src/components/commit-diff-modal.tsx`
  - `parseUnifiedDiff(diffText)` changes the hunk into rows. Each row has an old side and a new side.
  - A removed line and the next added line go in one row. This row is a "change".
  - A removed line with no match shows on the left only. An added line with no match shows on the right only.
  - Context lines show on both sides with no highlight.
  - `CommitDiffModal` shows the rows in two columns. Removed text is red. Added text is green.
  - The popup closes with the ✕ button, a click on the dark area, or the Escape key.
- **Changed:** `blundergeis-app/src/components/best-move-card.tsx`
  - Removed the inline diff list.
  - Kept the "Commit Diff" title, the file count, the `+`/`-` counts, and "View on GitHub".
  - Added the "View Code Diff" button and the popup state.
  - If there is no diff, the button is disabled. Its text is "No diff available".

## Ownership
All changed files are in `src/components/`. Member 3 owns this folder. No shared type changed.

## How to Test Later
1. In `blundergeis-app/`, run `npm test -- src/components/commit-diff-modal.test.ts`.
2. Run `npm run dev` and open a review.
3. Select a move with a diff. Click "View Code Diff".
4. Make sure that the popup opens on the same page.
5. Make sure that removed lines are red on the left and added lines are green on the right.
6. Close the popup with ✕, a click outside, and Escape.
7. Select a move with no diff. Make sure that the button is disabled.

## Note
`npm install` failed because of a peer version conflict. `npm install --legacy-peer-deps` worked. No dependency version changed.
