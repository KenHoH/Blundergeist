# Readability Theme Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace about 250 ad-hoc colors and 9–11px text with 19 named
colors, a minimum type scale, and Cinzel/Geist fonts on the landing page,
review page, diff popup, and summary popup. Also rebuild the diff popup as
stacked per-file Before/After sections.

**Architecture:**
- All colors and fonts live as Tailwind v4 `@theme` tokens in
  `src/app/globals.css`.
- A guard test (`src/app/theme-guard.test.ts`) scans each in-scope file and
  fails on hex/rgba literals, legacy tokens, built-in Tailwind palette colors,
  disallowed opacity steps, and text under 12px. Each migration task turns its
  files green.
- The legacy tokens (`ink`, `ember`, `crimson*`) stay as aliases until the
  last task removes them, so the app renders correctly between tasks.

**Tech Stack:** Next.js 16, React 19, Tailwind CSS 4.3, next/font/google, Vitest 5 (+ jsdom for component tests).

**Spec:** `blundergeis-app/docs/superpowers/specs/2026-12-04-readability-theme-design.md`

## Global Constraints

All commands run from `blundergeis-app/`.

- **Color tokens** (exact values; the class name is the part after
  `--color-`):
  - Neutrals: `night #141317`, `surface #1c1b21`, `raised #26242c`,
    `line #3a3742`.
  - Reds: `blood #c91624`, `blood-text #f45b67`, `wine #5e1219`.
  - Text: `ivory #f3eeea`, `ash #b9b3b0`.
  - Diff: `del-bg #3d171c`, `del-fg #ffc2c7`, `add-bg #13301f`,
    `add-fg #b5f2c6`.
  - Hues: `green #5fd68a`, `blue #7cb4ff`, `amber #f2c14e`, `cyan #5ad4e6`,
    `orange #ff9a4d`.
  - Note: the spec's `bg` token is named `base` here, giving the class
    `bg-base`. **Ruling during Task 2:** renamed to `night` (`bg-night`),
    because `--color-base` collides with Tailwind's `text-base` font size.
    Read every color mention of `base` below as `night`.
- **Opacity:** a token may only be used with `/10`, `/30`, or `/60`. The
  exception is `ivory/…` and `ash/…`, which are banned entirely.
- **Red rules:**
  - Red text uses `blood-text`, never `blood`.
  - `blood` is for fills (white text on it is 5.8:1).
  - `wine` is never on `base` without a `blood` border or ivory text on top.
  - Panels are separated from the page by `surface`/`raised`/`line`, not by
    red.
- **Text sizes:**
  - Paragraphs and body copy: `text-base` (16px) or larger.
  - `text-sm` (14px): secondary meta and code only.
  - `text-xs` (12px): badges, uppercase labels, and `kbd` only.
  - No arbitrary `text-[Npx]` below 12px.
- **Fonts:**
  - `font-display` = Cinzel (`--font-cinzel`). Use it for headings and popup
    titles.
  - `font-sans` = Geist; `font-mono` = Geist Mono.
  - Crimson Pro is removed.
- **Out of scope; leave untouched:** `analysis-loading-screen.tsx`,
  `pumpkin-intro*.tsx`, `vampire-spinner.tsx`, `halloween-decorations.tsx` and
  its `.hw-*` CSS, and the chessboard square colors in `chess-board.tsx`.
- **Allowed changes:** no layout, copy, or feature changes beyond the diff
  popup redesign. No new npm dependencies.

## Review Focus

- **Renamed file in the diff popup:** the header must show
  `old/path → new/path`, and both sides must still number correctly. Pin:
  Task 6 test `renamed file header shows previous path`.
- **Diff with only additions (new file) or only deletions (deleted file):**
  the empty side shows a plain `surface` cell and is not dimmed. Line numbers
  appear only on the side that exists. Pin: Task 6 `numberDiffRows` tests for
  addition-only and deletion-only hunks.
- **Very large commit (truncated, >400-line file):** the file starts collapsed,
  the truncation warning still shows, and the other files stay reachable from
  the file list. Pin: Task 6 tests `defaultCollapsed` and
  `jump list renders one link per file`.
- **Hunk header that doesn't parse** (`@@ bogus @@`): numbering must not
  produce `NaN`; it continues from the previous counters. Pin: Task 6
  `numberDiffRows` malformed-header test.
- **Disabled and focus states on the new palette:** disabled buttons must stay
  readable (ash text on `raised`), and the focus ring must be visible on
  `base` (`blood-text`). Pin: Task 1 contrast test pairs include
  `ash`/`raised` and `blood-text`/`base`.

---

### Task 1: Theme tokens, fonts, shared component classes

**Files:**
- Modify: `src/app/globals.css`
  - `:root`/`@theme` block (lines 6–31)
  - `.lp-card`/`.lp-inset`/`.lp-band` (~361–399)
  - `@layer components` `.rv-*` (~401–470)
- Modify: `src/app/layout.tsx`
- Create: `src/app/theme.test.ts`

**Interfaces:**
- Produces:
  - The CSS tokens listed in Global Constraints.
  - Legacy aliases `--color-ink: var(--color-base)`,
    `--color-ember: var(--color-wine)`, `--color-crimson: var(--color-blood)`,
    `--color-crimson-hover: var(--color-blood)`, and
    `--color-crimson-active: var(--color-wine)`. These are removed in Task 7.
  - Classes `.lp-card`, `.lp-inset`, `.lp-band`, `.rv-panel`, `.rv-inset`,
    `.rv-btn`, `.rv-btn-ghost`, `.rv-scroll` (same names, new colors).

- [ ] **Step 1: Write `src/app/theme.test.ts`.** It reads `globals.css` with
  `fs` and parses `--color-*: #hex` pairs with a regex. It also contains a
  `contrast(a: string, b: string): number` helper (WCAG relative luminance).
  Tests:
  - `defines every token with the exact value`: all 18 hex tokens from Global
    Constraints.
  - `text pairs pass AA`: each of these is ≥ 4.5:
    - `ivory` and `ash` on `base`, `surface`, `raised`
    - `blood-text` on `base`, `surface`, `raised`
    - `#ffffff` on `blood`
    - `del-fg` on `del-bg`; `add-fg` on `add-bg`
    - each of `green blue amber cyan orange` on `surface` and `raised`
  - `display font is Cinzel`: `--font-display` contains `var(--font-cinzel)`.
  - `component classes use tokens`: the CSS text between `.lp-card {` and the
    end of the `@layer components` block contains no `rgba(201, 22, 36` /
    `rgba(201,22,36` and no `#5a0d14` / `#8a111b`.
- [ ] **Step 2:** Run `npx vitest run src/app/theme.test.ts`. Expected: FAIL
  (missing tokens).
- [ ] **Step 3: Update `globals.css`.**
  - Add the tokens and legacy aliases.
  - Set `--font-display: var(--font-cinzel), Georgia, serif`.
  - Set `:root` `--background: #141317; --foreground: #f3eeea` in both the
    light and dark blocks.
  - Rewrite the `.lp-*`/`.rv-*` rules with `var(--color-…)` and
    `color-mix(in srgb, var(--color-x) N%, transparent)` for N ∈ {10,30,60}:
    - Cards and panels: `surface` background, 1px `line` border. Hover border
      `blood` at 60%.
    - `.rv-inset`: `base` background with a `line` border.
    - `.lp-band`: `surface` background with `line` borders.
    - `.rv-btn`: `blood` background, `#fff` text. Hover:
      `filter: brightness(1.12)`. Active: `wine`. Disabled: `raised`
      background, `ash` text.
    - `.rv-btn-ghost`: `raised` background, `line` border, `ivory` text.
      Hover border: `blood`.
    - Focus ring: `2px solid var(--color-blood-text)`.
    - Scrollbar thumb: `line`; hover thumb: `ash`.
- [ ] **Step 4: Update `layout.tsx`.** Swap `Crimson_Pro` for
  `Cinzel({ subsets: ["latin"], weight: ["400","600","700"], variable: "--font-cinzel" })`
  and put that variable on `<html>`.
- [ ] **Step 5:** Run `npx vitest run src/app/theme.test.ts && npm run build`.
  Expected: PASS, and the build succeeds.
- [ ] **Step 6: Commit.** `git commit -am "feat(theme): readable token palette, Cinzel display font"`
  (with `git add` for the new test).

### Task 2: Guard test for in-scope files

**Files:**
- Create: `src/app/theme-guard.test.ts`

**Interfaces:**
- Produces: the `SCOPE` map (file path → rule set). Later tasks only need the
  failing cases for their files to turn green; they do not edit this file.

- [ ] **Step 1: Write the test.**
  - For each file, there is one `describe(file)` with one `it` per rule. Each
    failure message lists the offending matches.
  - Rules:
    - `no tiny text`: no `text-\[(\d+(?:\.\d+)?)px\]` with value < 12.
    - `no hex`: no `#[0-9a-fA-F]{3,8}\b` inside string or JSX literals. Skip
      `//` comment lines and `&#…;` entities.
    - `no rgba`: no `rgba?\(`.
    - `no legacy tokens`: no `\b(ink|ember|crimson(-hover|-active)?)\b` used
      as a class or `var(--color-…)`.
    - `no built-in palette`: no
      `\b(bg|text|border|from|via|to|ring|fill|stroke|shadow|outline|divide|decoration)-(red|rose|pink|emerald|green|teal|cyan|sky|amber|yellow|orange|blue|indigo|violet|purple|zinc|neutral|stone|gray|slate|white|black)\b`
      (with optional `-NNN` and `/NN`).
    - `opacity steps`: every `\b(base|surface|raised|line|blood|blood-text|wine|green|blue|amber|cyan|orange|add-bg|add-fg|del-bg|del-fg)\/(\d+)`
      has a step in {10,30,60}. No `(ivory|ash)\/\d+` at all.
  - `SCOPE` lists these paths, all with every rule:
    - `src/app/page.tsx`
    - `src/app/review/[owner]/[repo]/[pr]/page.tsx`
    - `src/app/review/[owner]/[repo]/[pr]/review-client-view.tsx`
    - `src/components/landing-sections.tsx`
    - `src/components/hero-preview.tsx`
    - `src/components/pr-input-form.tsx`
    - `src/components/gothic-backdrop.tsx`
    - `src/components/best-move-card.tsx`
    - `src/components/move-list.tsx`
    - `src/components/chess-board-panel.tsx`
    - `src/components/eval-bar.tsx`
    - `src/components/eval-sparkline.tsx`
    - `src/components/summary-modal.tsx`
    - `src/components/commit-diff-modal.tsx`
    - `src/components/commit-diff-file.tsx` (skip it if it doesn't exist yet)
  - `src/components/chess-board.tsx` gets only the `no tiny text` rule
    (its square colors are out of scope).
- [ ] **Step 2:** Run `npx vitest run src/app/theme-guard.test.ts`.
  Expected: FAIL for the files with violations; `page.tsx` files pass. Record
  the failing count in the commit message.
- [ ] **Step 3: Commit.** Mark the test `.skip`-free and add it to the vitest
  `exclude` list in `vitest.config.ts` so `npm test` stays green.
  `git commit -m "test(theme): guard for in-scope color/size rules (N failing)"`.
  (Task 7 removes the exclude.)

### Task 3: Landing page migration

**Files:**
- Modify: `src/components/landing-sections.tsx`, `hero-preview.tsx`,
  `pr-input-form.tsx`, `gothic-backdrop.tsx`, `src/app/page.tsx`

**Interfaces:**
- Consumes: the Task 1 tokens and classes and the Task 2 guard.

- [ ] **Step 1:** Run `npx vitest run src/app/theme-guard.test.ts -t "landing-sections|hero-preview|pr-input-form|gothic-backdrop|app/page"`.
  Expected: FAIL.
- [ ] **Step 2: Migrate each file.**
  - Map classes to tokens per Global Constraints: `text-crimson` →
    `text-blood-text`; `bg-crimson` → `bg-blood`; near-black → `base`/`surface`;
    `ivory/80`-style → `ivory` or `ash`.
  - Built-in hues map to `green/blue/amber/cyan/orange`.
  - Raise sizes: body copy and descriptions to `text-base`, hero tagline at
    least `text-lg`, labels at least `text-xs`.
  - Section headings and the hero name use `font-display`.
  - In `gothic-backdrop.tsx`, SVG `fill`/`stop-color` use
    `var(--color-base|surface|wine|blood)`. Gradient opacity goes through
    `stopOpacity`, not rgba.
- [ ] **Step 3:** Run the same command. Expected: PASS. Then run
  `npx vitest run src/components/pr-input-form.test.tsx`. Expected: PASS.
- [ ] **Step 4: Commit.** `git commit -am "feat(landing): migrate to readable palette and type scale"`

### Task 4: Review page migration

**Files:**
- Modify:
  - `src/app/review/[owner]/[repo]/[pr]/review-client-view.tsx`, `page.tsx`
  - `src/components/best-move-card.tsx` (incl. `labelStyle` lines ~60–107)
  - `src/components/move-list.tsx`, `chess-board-panel.tsx`, `eval-bar.tsx`,
    `eval-sparkline.tsx`
  - `src/components/chess-board.tsx` (sizes only)

**Interfaces:**
- Consumes: the Task 1 tokens.
- Produces: `labelStyle(label)` keeps its return shape
  `{ bg; text; border; icon }`.

- [ ] **Step 1:** Run the guard with `-t` for these files. Expected: FAIL.
- [ ] **Step 2: Migrate.**
  - `labelStyle` grade mapping: Brilliant→`cyan`, Best→`green`, Good→`blue`,
    Inaccuracy→`amber`, Mistake→`orange`, Blunder→`blood-text`. Each uses
    `bg-<hue>/10`, `text-<hue>`, `border-<hue>/30`.
  - +/− counts: `text-green` / `text-blood-text`.
  - `eval-bar`/`eval-sparkline`: white side `ivory`, dark side `base`, lines
    and stroke `blood-text`, via `var(--color-…)`.
  - Headings use `font-display`; card body text is `text-base`; meta is
    `text-sm`.
- [ ] **Step 3:** Run the guard for these files and then the full
  `commit-diff-modal.test.ts` (it imports `getDiffStats` from
  `best-move-card`). Expected: PASS.
- [ ] **Step 4: Commit.** `git commit -am "feat(review): migrate review page to readable palette and type scale"`

### Task 5: Summary popup migration

**Files:**
- Modify: `src/components/summary-modal.tsx`

- [ ] **Step 1:** Run the guard `-t summary-modal`. Expected: FAIL.
- [ ] **Step 2: Migrate.**
  - Popup panel: `surface` with a `line` border and backdrop `base/60`.
  - Title: `font-display text-2xl`.
  - Body: `text-base`.
  - Grade colors use the same mapping as Task 4.
- [ ] **Step 3:** Run the guard `-t summary-modal`. Expected: PASS.
- [ ] **Step 4: Commit.** `git commit -am "feat(summary): migrate summary popup"`

### Task 6: Diff popup — stacked files, side-by-side, line numbers

**Files:**
- Modify:
  - `src/components/commit-diff-modal.tsx`: keep `parseDiffByFile` and
    `parseUnifiedDiff` unchanged.
  - Rewrite the `CommitDiffModal` body and delete `FileListItem`,
    `cellClass`, and the ↑↓ file navigation.
- Create: `src/components/commit-diff-file.tsx`
- Test: `src/components/commit-diff-modal.test.ts` (append), and create
  `src/components/commit-diff-file.test.tsx` (jsdom, same harness as
  `pr-input-form.test.tsx`)

**Interfaces:**
- Produces (exported from `commit-diff-modal.tsx`):
  - `type NumberedDiffRow = DiffRow & { oldNo: number | null; newNo: number | null }`
  - `numberDiffRows(rows: DiffRow[]): NumberedDiffRow[]`
  - `defaultCollapsed(file: FileDiff): boolean`: true when
    `file.additions + file.deletions > 400`.
- Produces (exported from `commit-diff-file.tsx`):
  - `fileAnchorId(index: number): string`, which returns `diff-file-${index}`.
  - `FileDiffSection(props: { file: FileDiff; index: number; collapsed: boolean; onToggle: () => void }): JSX.Element`
- `CommitDiffModal` props are unchanged, so `best-move-card.tsx` needs no
  edit.

- [ ] **Step 1: Write the failing tests.**
  - In `commit-diff-modal.test.ts`, for `numberDiffRows`:
    - Hunk `@@ -10,3 +10,4 @@`:
      - context row → `{oldNo:10,newNo:10}`
      - change → `{11,11}`
      - addition → `{null,12}`
      - the hunk-header row → `{null,null}`
    - Deletion-only `@@ -5,2 +4,0 @@`: two rows → `{5,null}` and `{6,null}`.
    - Addition-only `@@ -0,0 +1,2 @@`: two rows → `{null,1}` and `{null,2}`.
    - A second hunk `@@ -40,1 +41,1 @@` resets numbering to 40/41.
    - Rows before any header start at 1/1.
    - A malformed `@@ bogus @@` keeps counting from the previous counters
      with no `NaN`. Assert `Number.isNaN` is false for every number.
  - For `defaultCollapsed`: 401 total lines → true; 400 → false.
  - In `commit-diff-file.test.tsx`:
    - `renamed file header shows previous path`: the header text contains
      `old/a.ts → new/a.ts`.
    - `collapsed hides rows`: no `[data-diff-row]` when `collapsed`.
    - `toggle calls onToggle`.
    - `side-by-side cells`: a change row renders 4 cells (old no, old code,
      new no, new code). The old code cell has class `bg-del-bg`, the new code
      cell has class `bg-add-bg`, and an addition row's old cell has
      `bg-surface`.
    - `jump list renders one link per file`: render `CommitDiffModal` with a
      two-file `codeSnippet`. Expect 2 `a[href^="#diff-file-"]` and 2
      `section[id^="diff-file-"]`.
- [ ] **Step 2:** Run
  `npx vitest run src/components/commit-diff-modal.test.ts src/components/commit-diff-file.test.tsx`.
  Expected: FAIL (not exported).
- [ ] **Step 3: Implement `numberDiffRows`.** Parse
  `/^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/`. Context and change rows
  increment both counters. Additions increment only new; deletions only old.
- [ ] **Step 4: Implement `FileDiffSection`.**
  - It is a `<section id={fileAnchorId(index)}>`.
  - Sticky header (`sticky top-0 bg-raised border-b border-line`) contains:
    - a status badge with the full word (Added/Modified/Deleted/Renamed),
      using the hue token `/10` bg + text: green/blue/blood-text/amber
    - the full path in `font-mono text-sm text-ivory` (renames show
      `previousPath → path`)
    - +N in `text-green` and −N in `text-blood-text`
    - a collapse `<button aria-expanded>`
  - Body is a grid
    `grid-cols-[3.5rem_minmax(0,1fr)_3.5rem_minmax(0,1fr)]` in
    `font-mono text-sm leading-6`.
  - Line numbers: `text-ash text-right pr-3 select-none`.
  - Cell colors:
    - Removed code: `bg-del-bg text-del-fg`.
    - Added code: `bg-add-bg text-add-fg`.
    - The empty side: `bg-surface`.
    - Context: `text-ivory`.
  - Hunk headers: one `col-span-4` row in `bg-raised text-ash`.
  - Code cells use `whitespace-pre` inside a per-file
    `overflow-x-auto rv-scroll` wrapper.
  - Each row has a `data-diff-row` attribute.
- [ ] **Step 5: Rewrite the `CommitDiffModal` body.**
  - The header keeps the title (`font-display text-xl`) and the total +/−.
  - The truncation warning moves to `bg-amber/10 text-amber`.
  - The jump list is a wrapped row of links, one per file, at `text-sm`,
    with an `href` to each `#diff-file-N`. Clicking one calls
    `scrollIntoView` inside the scroll pane.
  - All files are stacked in one `rv-scroll overflow-y-auto` pane, with
    `collapsed` state seeded from `defaultCollapsed`.
  - Esc closes as before.
  - The footer shows only `Esc close` at `text-xs`.
  - Popup colors: `surface` panel, `line` borders, backdrop `base/60`.
- [ ] **Step 6:** Run `npx vitest run src/components/` and the guard
  `-t "commit-diff"`. Expected: all PASS.
- [ ] **Step 7: Commit.** `git commit -am "feat(diff): stacked per-file side-by-side diff with line numbers"`
  (with `git add` for the new files).

### Task 7: Remove legacy tokens, enable the guard, verify in browser

**Files:**
- Modify: `src/app/globals.css` (delete the 5 legacy aliases),
  `vitest.config.ts` (remove the guard exclude from Task 2)
- Modify: `src/app/theme.test.ts` (add test
  `legacy tokens are gone`, which asserts `--color-ink`, `--color-ember`, and
  `--color-crimson` are absent)

- [ ] **Step 1:** Add the test, then run `npx vitest run src/app/theme.test.ts`.
  Expected: FAIL.
- [ ] **Step 2:** Delete the aliases. Run
  `grep -rnE "\b(ink|ember|crimson)" src --include=*.tsx`. Expected: matches
  only in out-of-scope files. If any match, map them to the new tokens.
- [ ] **Step 3:** Run `npm test && npm run lint && npm run build`. Expected:
  all pass, including the guard.
- [ ] **Step 4:** Run `npm run dev`. Use Chrome DevTools to open `/` and a
  review URL, open the diff popup and the summary popup, and take screenshots
  at 1440×900 and 768×1024. Check:
  - no text renders under 12px (computed `font-size` sweep over
    `document.querySelectorAll('body *')`)
  - headings are Cinzel
  - panels are clearly separated from the page
  - red text is readable
  - diff rows are readable on both sides
  - the sticky file headers work
  Fix anything found before committing.
- [ ] **Step 5: Commit.** `git commit -am "chore(theme): drop legacy tokens, enforce theme guard"`
