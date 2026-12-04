# Readability theme: color, type, and commit diff — design

## Intent
Users struggle to read BlunderGeist. Text is too small (9–11px is common), the
fonts don't fit the Halloween/gothic theme, and the near-black background
blends into the many dark reds. The diff popup is also hard to read. Goal: keep
the gothic Halloween identity and make everything easy to read.

## Scope
In: landing page (`app/page.tsx`, `landing-sections`, `hero-preview`,
`pr-input-form`, `gothic-backdrop`), review page (`review/.../page.tsx`,
`review-client-view`, `best-move-card`, `move-list`, `chess-board-panel`,
`eval-bar`, `eval-sparkline`), diff popup (`commit-diff-modal`), and summary
popup (`summary-modal`).
Out: loading screen, pumpkin intro, Halloween decoration art. These don't use
the shared theme colors, so changing the theme doesn't affect them.

## Goals / non-goals / anti-goals
- Goal: all body text reaches WCAG AA contrast (4.5:1); large text and UI
  parts reach 3:1.
- Goal: minimum sizes: body 16px, diff code 14px, nothing under 12px.
- Goal: one small, named color set and one type scale, used everywhere in
  scope.
- Non-goal: changing layout, copy, features, or the chess/analysis logic.
- Anti-goal: losing the gothic/vampire feel by turning it into a generic grey
  dashboard. Anti-goal: reds that look nearly the same on the background.

## Approaches (chosen: A)
- **A. Rebuild the shared theme in `globals.css`, then move the 4 pages onto
  it.** Chosen: it fixes the cause (40+ ad-hoc color variants) and keeps future
  edits consistent.
- B. Lift the black and enlarge the text in place. Faster, but the color sprawl
  stays.
- C. A separate theme wrapped around only the 4 pages. Not needed: the
  out-of-scope screens don't use the theme.

## Color set (replaces all one-off hexes and crimson/4…/85 variants)
| Token | Value | Use | Contrast |
|---|---|---|---|
| `bg` | `#141317` | Page background (charcoal, slightly cool) | — |
| `surface` | `#1c1b21` | Cards, panels, popups | — |
| `raised` | `#26242c` | Headers, hover, inputs | — |
| `line` | `#3a3742` | Neutral borders and dividers | — |
| `blood` | `#c91624` | Bright red **fills**: primary buttons, badges, active states (white text on it: 5.8:1) | — |
| `blood-text` | `#f45b67` | Red **text**, icons, and focus rings on dark | 5.8 on `bg`, 5.3 on `surface`, 4.8 on `raised` |
| `wine` | `#5e1219` | Deep red surface; always paired with a `blood` border or ivory text, never alone on `bg` | — |
| `ivory` | `#f3eeea` | Main text | 16:1 |
| `ash` | `#b9b3b0` | Secondary text | 8.9:1 |

The rule that fixes the blend: dark red is never the only thing separating an
element from the background. Panels use the neutral `surface`/`raised` steps.
Red is kept for meaning (actions, blunders, highlights). A few opacity steps
(e.g. `blood/15` for tinted rows) are allowed when named in the theme, not
invented per component.

Color count: today ~250 distinct values across `src/` (71 hex, 68 rgba, 38
theme+opacity variants, 75 Tailwind built-ins). After: **17 named colors** on
the in-scope pages (9 above + 4 diff + 4 status), plus at most 3 named
opacity steps defined once in the theme.

Move-grade colors (added during planning): the six chess grades keep distinct
hues and reuse the status hues where they can. Brilliant = cyan `#5ad4e6`,
Best = green, Good = blue, Inaccuracy = amber, Mistake = orange `#ff9a4d`,
Blunder = `blood-text`. That adds 2 tokens (cyan, orange), so the total is
**19**. The allowed opacity steps are `/10`, `/30`, and `/60`.

Diff and status colors (separate from the brand reds):
- Removed line: bg `#3d171c`, text `#ffc2c7` (10.3:1)
- Added line: bg `#13301f`, text `#b5f2c6` (11.2:1)
- Status badges: Added = green, Deleted = red, Renamed = amber, Modified =
  blue. Each is a solid tint with text that passes AA.

## Type
- Fonts:
  - Display/headings: **Cinzel** (engraved gothic serif caps, still readable).
    Used for the landing hero and section titles, review page headings, and
    popup titles.
  - Body/UI: **Geist**.
  - Code: **Geist Mono**.
  - Crimson Pro is removed.
- Scale (tokens in `@theme`): 12 (labels only), 14 (secondary/code), 16 (body),
  18, 20, 24, 32, 48, and the hero sizes. Every `text-[9px]`, `[10px]`, and
  `[11px]` is replaced.
- Small uppercase labels: 12px minimum, tracking about 0.08em, `ash` color.

## Diff popup (redesign of `commit-diff-modal.tsx`)
- Header: commit title and total +/−, as now, at the new sizes.
- Under the header: a compact file list (status badge, path, +/−). Clicking a
  file scrolls to it.
- Body: **every changed file stacked**, GitHub "Files changed" style. Each file
  has a **sticky header** with status badge, full path (old → new for
  renames), +/−, and a collapse toggle.
- Each file shows **Before/After side by side**:
  - old line numbers | old code | new line numbers | new code
  - Removed lines are red on the left, added lines are green on the right.
  - The empty side of an add or delete gets a plain neutral fill. It is not
    dimmed to 40%.
- Hunk headers (`@@ … @@`) are shown as a full-width `raised` row in `ash`.
  Context lines are `ivory` at full strength.
- Long lines scroll horizontally inside each file, so the headers stay put.
- Keep: the `parseDiffByFile` parser and its tests, Esc to close, and the
  truncation warning.

## Left to the builder
- Exact mapping of each old class to its new token.
- Line-number parsing from the hunk headers.
- Whether files start expanded. Default: all expanded; large files (>400 lines)
  start collapsed.
- Check the results in the browser at 1440px and 768px.

## Update (after review): colors reverted
At the user's request the color changes were reverted to the original palette
(`ink`, `ivory`, `ash`, `crimson*`, `ember`, plus the Tailwind hues). The type
scale, Cinzel headings, and diff popup layout stay. The diff popup uses the
original palette's colors (rose/emerald rows, crimson borders). The theme guard
now only enforces the 12px text floor.
