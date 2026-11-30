# Change Log

## 2026-12-01 — T02 — Developer — Commit Diff popup
- Added a "View Code Diff" button on each move card. It replaces the old
  inline "Commit Diff" list.
- The button opens a popup on the same page (no new route, no new tab).
  The popup shows old code and new code side by side. Removed lines are
  red. Added lines are green.
- New file: `blundergeis-app/src/components/commit-diff-modal.tsx`
  (parser + popup component).
- Changed file: `blundergeis-app/src/components/best-move-card.tsx`
  (button + popup wiring; inline diff list removed).
- No change to `src/types/review.ts`. No new dependency.
- Not run: the new test file and the dev server, per the user's request
  to change code only. See `Tickets/T02_commit-diff-modal.md` for the
  manual test steps to run later.
