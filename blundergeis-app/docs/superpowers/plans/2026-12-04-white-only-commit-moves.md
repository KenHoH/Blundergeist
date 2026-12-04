# White-Only Commit Moves Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every commit exactly one White move on the review board, with Black's reply played after it as a cosmetic response from the codebase.

**Architecture:** `pgnToSequence` maps commits onto the game's last N White moves and attaches the following Black ply as an optional `reply`. The API passes `reply` through (new cache key). The player hook shows the White move, then reveals the reply after 600 ms when stepping forward, and the UI shows move pairs and a weaker highlight for the reply. Demo data (mock and landing sample) is rebuilt the same way.

**Tech Stack:** Next.js 16, React 19, TypeScript, chess.js 1.4, react-chessboard 4, Vitest 5 (jsdom for hook/component tests).

**Spec:** `blundergeis-app/docs/superpowers/specs/2026-12-04-white-only-commit-moves-design.md`

## Global Constraints

- All commands run from `blundergeis-app/`. Branch: `feat/white-only-commits` (already created, based on commit `48a60a0` which holds the new `games.json`).
- Do **not** change `games.json` or `scripts/generate-games.mts`; `src/lib/chess/games.test.ts` must stay green.
- Import boundaries (`.kiro/steering/structure.md` §Step 4): `src/lib/chess/*` may import only `src/types/*` and `src/lib/utils.ts`. Components/hooks must not import `src/lib/github`, `src/lib/cache`, `src/lib/scoring`. Components already import `@/lib/chess/notation`; do not import `pgn-to-moves` or `chess.js` into components (keeps chess.js out of the client bundle). Tests may import anything.
- `REPLY_DELAY_MS = 600`. Auto-play interval stays `1600`.
- Cache key prefix becomes exactly `review:v7:`.
- No arbitrary text size under 12px in UI files (`src/app/theme-guard.test.ts`).
- Copy style: plain, short sentences; no em-dash-heavy marketing copy.
- Run the whole suite at the end of every task: `npx vitest run` (baseline 166 passing before Task 1, plus the new tests).
- Commit after each task with a Conventional Commit message.

## Review Focus

1. **Fast navigation while a reply is pending** (holding → or auto-play): the old commit's reply must never appear on top of the new commit. Pinned in Task 5 ("navigating before the reply plays cancels it").
2. **Payload without `reply`** (older cached data, or a commit whose White move ends the game): UI must render the White move alone, no crash, no stray "undefined". Pinned in Task 4 (`commitNotation` without reply) and Task 5 (commit without reply).
3. **Jumping straight to the last commit of a `black_mate` game**: the board must show Black's mate already played. Pinned in Task 5 (`goToMove` / `lastMove` settle on the reply).
4. **3-commit draw** (game starts with one setup pair): `startFen` is not the initial position and every commit is still White. Pinned in Task 1 (replay test covers every outcome and N = 1..10).
5. **API failure fallback** (review page shows the mock): mock must also be White-only and end in its outcome. Pinned in Task 7 (`sample-review.test.ts`).

---

### Task 1: Data contract and White-only mapping in `pgnToSequence`

**Files:**
- Modify: `src/types/review.ts` (add `BoardReply`, `ReviewMove.reply`)
- Modify: `src/lib/chess/pgn-to-moves.ts` (rewrite mapping)
- Test: `src/lib/chess/pgn-to-moves.test.ts` (already written, uncommitted, currently RED)
- Modify: `src/lib/chess/match-game.test.ts` (delete one superseded test)

**Interfaces:**
- Produces, in `src/types/review.ts`:
  ```ts
  /** Black's reply on the board after a commit's White move. Cosmetic: never graded. */
  export interface BoardReply {
    fen: string;        // board after the reply
    san: string;
    fromSquare: string;
    toSquare: string;
    soundType: "move" | "capture" | "check" | "mate";
  }
  // ReviewMove gains (Show Layer section):
  reply?: BoardReply;   // absent when the commit's White move ends the game
  ```
  Update the Show Layer comments in `ReviewMove` to say `fen`/`san`/`fromSquare`/`toSquare`/`soundType` describe the commit's White move.
- Produces, in `src/lib/chess/pgn-to-moves.ts`: `ChessMove` gains `reply?: BoardReply`. Signatures unchanged: `pgnToSequence(pgn: string, labels: MoveLabel[]): ChessSequence`, `pgnToMoves(pgn, labels): ChessMove[]`.

- [ ] **Step 1: Confirm the failing tests exist**

`src/lib/chess/pgn-to-moves.test.ts` is already in the working tree. If missing, recreate it with these tests (helper `goods(n)` = n × `"Good"`; `turn(fen)` = FEN field 2):
  - `maps every commit to a White move, for every outcome and commit count` — for each outcome and n = 3..10, `pgnToSequence(matchGame(n, outcome, 5), goods(n)).moves` has length n and every `turn(m.fen) === "b"`.
  - `plays the last N White moves, each followed by Black's reply` — pgn `"1. e4 f6 2. d3 g5 3. Qh5#"`, 2 labels: `startFen` equals the FEN after `e4 f6`; sans `["d3", "Qh5#"]`; `moves[0].reply.san === "g5"`; `moves[1].reply === undefined`.
  - `replays legally from startFen through every White move and reply, to the game's real end` — each outcome, n = 1..10, seed 3: from `new Chess(startFen)` play each White move by from/to (`color "w"`, same san, same fen), then the reply if present (`color "b"`, same san, same fen); final FEN equals the full PGN's final FEN.
  - `white_win: the last commit is White's checkmate and has no reply` (n = 6, seed 1): last san ends with `#`, `soundType "mate"`, no reply.
  - `black_mate: Black's reply to the last commit is checkmate`: last `reply.san` ends with `#`, `reply.soundType "mate"`.
  - `draw: Black's reply to the last commit makes threefold repetition`: last reply defined and `reply.fen` equals the final FEN of the full game, which `isThreefoldRepetition()`.
  - `a Blunder label changes the commit's sound, never the reply's`: labels `["Blunder","Good","Good"]` on `matchGame(3, "black_mate", 0)`: `moves[0].soundType "blunder"`, `moves[0].reply.soundType !== "blunder"`.
  - `throws when the game has fewer White moves than commits`: `pgnToSequence("1. e4 f6 2. d3 g5 3. Qh5#", goods(4))` throws matching `/White moves/`.

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/lib/chess/pgn-to-moves.test.ts`
Expected: 6 failed, 2 passed (e.g. `white_win 3: expected 'w' to be 'b'`).

- [ ] **Step 3: Add `BoardReply` and `reply?` to `src/types/review.ts`** (exact shape above).

- [ ] **Step 4: Rewrite the mapping in `pgnToSequence`**

Approach: from `chess.history({ verbose: true })`, collect the indices of White plies. If fewer than `labels.length`, throw `[pgn-to-moves] PGN has X White moves but N commits were requested…` (message must contain "White moves"). Replay up to the first of the last N White plies → `startFen`. For each label i: play White ply → `ChessMove` (sound: existing `labelToSoundOverride(label) ?? moveSoundType(...)`); if the next ply exists, play it → `reply` with `soundType = moveSoundType(...)` (never the label override). `labels.length === 0` returns `{ startFen: <final fen>, moves: [] }`. Update the file's header comment to describe White-only mapping.

- [ ] **Step 5: Delete the superseded test in `src/lib/chess/match-game.test.ts`**

Remove `it("plays consecutive legal plies from startFen and ends on the game's real result", …)` inside `describe("pgnToSequence")` (it replays commits without replies, which is no longer valid; the new file covers it). Keep `a one-commit PR plays only the final ply, from the position before it`.

- [ ] **Step 6: Run tests**

Run: `npx vitest run`
Expected: all pass (pgn-to-moves: 8/8). `npx tsc --noEmit -p .` clean. Note `src/app/api/review/route.ts` compiles unchanged (it doesn't read `reply` yet).

- [ ] **Step 7: Commit**

```bash
git add src/types/review.ts src/lib/chess/pgn-to-moves.ts src/lib/chess/pgn-to-moves.test.ts src/lib/chess/match-game.test.ts
git commit -m "feat(chess): map each commit to one White move with Black's reply"
```

---

### Task 2: Game matching by White-move count

**Files:**
- Modify: `src/lib/chess/match-game.ts`
- Modify: `src/app/api/review/route.ts` (one call site + message)
- Test: `src/lib/chess/match-game.test.ts`

**Interfaces:**
- Produces, in `match-game.ts`:
  - `export interface GameEntry` (existing shape, now exported).
  - `export function pickGame(library: GameEntry[], commitCount: number, outcome: GameReviewPayload["outcome"], prNumber: number): GameEntry` — the selection logic; `matchGame(commitCount, outcome, prNumber): string` becomes `pickGame(gamesData.games, …).pgn`.
  - `export function maxMovesForOutcome(outcome): number | null` replaces `maxPliesForOutcome` (max `moveCount` for that outcome).
- Rule change: fallback passes compare **`moveCount`** (White moves for commits), not `plies`. Pass 1: exact bucket (`moveCount === n`, outcome match). Pass 2: same outcome, `moveCount >= n`, smallest `moveCount - n`. Pass 3: any outcome, same rule. Pass 4: largest `moveCount`. Pick `pool[prNumber % pool.length]` as today. `hasGameFor` checks `outcome` and `moveCount === n` only.

- [ ] **Step 1: Write the failing tests** (new `describe("pickGame")` in `match-game.test.ts`)

```ts
const g = (id: string, moveCount: number, plies: number, outcome = "white_win") =>
  ({ id, moveCount, plies, outcome, description: id, pgn: id });

it("falls back to a game with enough White moves, not just enough plies", () => {
  // No exact 4-move game. The old ply rule would pick "few-white-moves"
  // (6 plies, closest to 4) although it has only 3 White moves.
  const lib = [g("few-white-moves", 3, 6), g("five-moves", 5, 9)];
  expect(pickGame(lib, 4, "white_win", 0).id).toBe("five-moves");
});

it("relaxes the outcome only when no game of that outcome has enough White moves", () => {
  const lib = [g("short-win", 3, 5), g("long-draw", 6, 12, "draw")];
  expect(pickGame(lib, 5, "white_win", 0).id).toBe("long-draw");
});

it("maxMovesForOutcome returns the largest moveCount", () => {
  expect(maxMovesForOutcome("white_win")).toBe(10);
  expect(maxMovesForOutcome("draw")).toBe(10);
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run src/lib/chess/match-game.test.ts`
Expected: FAIL — `pickGame` / `maxMovesForOutcome` not exported.

- [ ] **Step 3: Implement** as described in Interfaces. Update `route.ts` import and the 422 message to: `` `No chess game in the library can represent this PR: ${moveCount} commits need ${moveCount} White moves, but the longest game has ${longest}. …add a longer game with npm run games:generate.` `` (keep the remaining sentence about grouping).

- [ ] **Step 4: Run tests** — `npx vitest run` all pass; `npx tsc --noEmit -p .` clean.

- [ ] **Step 5: Commit**

```bash
git add src/lib/chess/match-game.ts src/lib/chess/match-game.test.ts src/app/api/review/route.ts
git commit -m "fix(chess): match games by White-move count"
```

---

### Task 3: API passes the reply through, new cache key

**Files:**
- Modify: `src/app/api/review/route.ts`
- Test: `src/app/api/review/route.test.ts`

**Interfaces:**
- Consumes: `ChessMove.reply` (Task 1).
- Produces: each `ReviewMove` in the `/api/review` JSON has `reply` when the board has one; cache key `review:v7:${owner}:${repo}:${pr}:${headSha}`.

- [ ] **Step 1: Write the failing tests**
  - Change both `"review:v6:acme:app:7:head123"` expectations to `"review:v7:acme:app:7:head123"`.
  - Add:

```ts
it("makes every commit a White move with Black's reply, ending on White's mate for a passing PR", async () => {
  const { POST } = await import("./route");
  const body = await (await POST(reviewRequest())).json();

  expect(body.outcome).toBe("white_win");
  body.moves.forEach((m: { fen: string }) => expect(m.fen.split(" ")[1]).toBe("b"));
  expect(body.moves[0].reply).toMatchObject({ san: expect.any(String), fen: expect.any(String) });
  expect(body.moves[1].reply).toBeDefined();
  const last = body.moves[body.moves.length - 1];
  expect(last.san.endsWith("#")).toBe(true);
  expect(last.reply).toBeUndefined();
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run src/app/api/review/route.test.ts`
Expected: FAIL — key is still `v6`, `reply` undefined.

- [ ] **Step 3: Implement** — in the `reviewMoves` map add `reply: chess.reply` (Show Layer block); change `payloadKey` to `review:v7:` and update its comment (`// v7: each commit is one White move; ReviewMove.reply holds Black's reply.`).

- [ ] **Step 4: Run tests** — `npx vitest run` all pass.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/review/route.ts src/app/api/review/route.test.ts
git commit -m "feat(api): include Black's reply per commit and bump review cache to v7"
```

---

### Task 4: Move-pair notation

**Files:**
- Modify: `src/lib/chess/notation.ts`
- Test: `src/lib/chess/notation.test.ts` (create)

**Interfaces:**
- Produces: `export function commitNotation(move: Pick<ReviewMove, "fen" | "san" | "reply">): string` — `moveNotation(move.fen, move.san)` followed by `" " + move.reply.san` when a reply exists. `moveNotation` stays unchanged.

- [ ] **Step 1: Write the failing tests**

```ts
// White's 5th move h4 (Black to move, fullmove 5), reply Bb7.
const afterH4 = "rn1qkbnr/1bpppppp/pp6/8/7P/PP2P3/2PP1PP1/RNBQKBNR b KQkq - 0 5";
it("shows the commit's White move and Black's reply as one pair", () => {
  expect(commitNotation({ fen: afterH4, san: "h4", reply: { san: "Bb7", fen: "x", fromSquare: "c8", toSquare: "b7", soundType: "move" } }))
    .toBe("5. h4 Bb7");
});
it("shows only the White move when there is no reply", () => {
  const afterMate = "rnbqkbnr/ppppp2p/5p2/6pQ/4P3/3P4/PPP2PPP/RNB1KBNR b KQkq - 1 3";
  expect(commitNotation({ fen: afterMate, san: "Qh5#" })).toBe("3. Qh5#");
});
```

(Only FEN fields 2 and 6 matter to `moveNotation`; board fields need not be exact.)

- [ ] **Step 2: Run to verify failure** — `npx vitest run src/lib/chess/notation.test.ts` → FAIL, `commitNotation` not exported.
- [ ] **Step 3: Implement `commitNotation`** (import `ReviewMove` type from `@/types/review`).
- [ ] **Step 4: Run tests** — pass.
- [ ] **Step 5: Commit**

```bash
git add src/lib/chess/notation.ts src/lib/chess/notation.test.ts
git commit -m "feat(chess): add commitNotation for White move plus reply"
```

---

### Task 5: Player hook reveals the reply

**Files:**
- Modify: `src/hooks/use-review-player.ts`
- Test: `src/hooks/use-review-player.test.tsx` (create; `// @vitest-environment jsdom`, same `act`/`createRoot` harness style as `src/components/explain-meter.test.tsx`, `vi.useFakeTimers()`)

**Interfaces:**
- Produces from `useReviewPlayer(moves, autoPlayIntervalMs = 1600, startFen)`:
  - existing fields unchanged in name; `lastBoardMove` = current commit's White move `{ from, to }` (or null at index 0).
  - new `replyShown: boolean` — true when the current commit's reply is on the board.
  - new `replyBoardMove: { from: string; to: string } | null` — reply squares when `replyShown`, else null.
  - `currentFen` = `startFen` at index 0; else `reply.fen` when `replyShown`, else `move.fen`.
  - `export const REPLY_DELAY_MS = 600`.
- Behaviour (spec decision 3): `nextMove`, auto-play advance and `replay` animate (White move, then reply after `REPLY_DELAY_MS` with `playSound(reply.soundType)`); `prevMove`, `firstMove`, `lastMove`, `goToMove(index)` settle (reply shown at once, only the commit's sound). Implement the reveal as an effect keyed on the current index + `replyShown` so its cleanup cancels a pending reply on any navigation.

- [ ] **Step 1: Write the failing tests**

Fixture (fake FEN strings are fine; the hook never parses them):
```ts
const mv = (i: number, reply: boolean): ReviewMove => ({
  index: i, commitSha: `sha${i}`, commitMessage: `c${i}`, label: "Good", evalScore: 0, reason: "",
  filesOmitted: 0, linesTruncated: 0,
  fen: `w${i}`, san: `W${i}`, fromSquare: "a2", toSquare: "a3", soundType: "move",
  reply: reply ? { fen: `r${i}`, san: `B${i}`, fromSquare: "h7", toSquare: "h6", soundType: "move" } : undefined,
});
const moves = [mv(1, true), mv(2, true), mv(3, false)];
```
Tests (harness exposes the hook's return value; `start = "start"` passed as `startFen`):
  - `nextMove shows the White move first, then Black's reply after REPLY_DELAY_MS`: after `nextMove()` → `currentFen "w1"`, `replyShown false`, `replyBoardMove null`, `lastBoardMove {from:"a2",to:"a3"}`; advance 599 ms → still `"w1"`; advance 1 ms → `"r1"`, `replyBoardMove {from:"h7",to:"h6"}`, `lastBoardMove` unchanged.
  - `prevMove lands on the earlier commit with its reply already played`: next, run timers, next, run timers, `prevMove()` → `"r1"` immediately.
  - `goToMove jumps straight to the settled position`: `goToMove(2)` → `"r2"` with no timer advance.
  - `lastMove on a commit without a reply shows its White move`: `lastMove()` → `"w3"`, `replyBoardMove null`; after `vi.runAllTimers()` still `"w3"`.
  - `navigating before the reply plays cancels it`: `nextMove()`, advance 300, `nextMove()` → `"w2"`; advance 300 → still `"w2"` (no `"r1"`); advance 300 → `"r2"`.

- [ ] **Step 2: Run to verify failure** — `npx vitest run src/hooks/use-review-player.test.tsx` → FAIL (`REPLY_DELAY_MS` not exported / `currentFen` never `r1`).
- [ ] **Step 3: Implement** per Interfaces.
- [ ] **Step 4: Run tests** — `npx vitest run` all pass.
- [ ] **Step 5: Commit**

```bash
git add src/hooks/use-review-player.ts src/hooks/use-review-player.test.tsx
git commit -m "feat(player): play Black's reply after each commit's White move"
```

---

### Task 6: Board highlight and review UI

**Files:**
- Modify: `src/components/chess-board.tsx` (new prop `replyMove`)
- Modify: `src/components/chess-board-panel.tsx` (pass `replyMove`)
- Modify: `src/app/review/[owner]/[repo]/[pr]/review-client-view.tsx` (pass `replyBoardMove` → `replyMove`)
- Modify: `src/components/move-list.tsx`, `src/components/best-move-card.tsx`, `src/components/eval-sparkline.tsx` (use `commitNotation`)

**Interfaces:**
- Consumes: `replyBoardMove` (Task 5), `commitNotation` (Task 4).
- Produces: `ChessBoardProps.replyMove?: { from: string; to: string } | null` and the same prop on `ChessBoardPanelProps`.

- [ ] **Step 1: `chess-board.tsx`** — add `replyMove`. Paint it **before** `lastMove` (so the commit's squares win on overlap) with a weaker style: overlay mix 18% (from) / 26% (to) of `highlightColor` (fallback `rgba(250, 204, 21, 0.18)` / `0.26`), `inset 0 0 0 1px` ring.
- [ ] **Step 2: Wire it** — `ChessBoardPanel` forwards `replyMove`; `review-client-view.tsx` destructures `replyBoardMove` from `useReviewPlayer` and passes `replyMove={replyBoardMove}`.
- [ ] **Step 3: Notation** — replace `moveNotation(m.fen, m.san)` with `commitNotation(m)` in `move-list.tsx` (line ~387), `best-move-card.tsx` (line ~363) and `eval-sparkline.tsx` (line ~38). Change the `title="Board move for this commit"` attributes to `title="This commit's White move and Black's reply"`.
- [ ] **Step 4: Verify** — `npx vitest run` all pass; `npx tsc --noEmit -p .` and `npx eslint src` clean.
- [ ] **Step 5: Browser check** — `npm run dev`, open `http://localhost:3000/review/vercel/next.js/62005` (needs `.env` keys; if the API fails the page falls back to the mock, which is fixed in Task 7). Press → once: White's move appears, Black's reply follows ~0.6 s later with a weaker highlight; the commit list shows pairs like `1. e3 Nc6`; ← lands on the previous commit with its reply shown.
- [ ] **Step 6: Commit**

```bash
git add src/components/chess-board.tsx src/components/chess-board-panel.tsx "src/app/review/[owner]/[repo]/[pr]/review-client-view.tsx" src/components/move-list.tsx src/components/best-move-card.tsx src/components/eval-sparkline.tsx
git commit -m "feat(ui): show each commit as a White move with Black's reply"
```

---

### Task 7: Demo data — fallback mock and landing sample

**Files:**
- Modify: `src/mocks/sample-review.json`
- Test: `src/mocks/sample-review.test.ts` (create)
- Create: `src/components/hero-preview-steps.ts` (data moved out of `hero-preview.tsx`)
- Modify: `src/components/hero-preview.tsx` (import the data; render)
- Test: `src/components/hero-preview-steps.test.ts` (create)

**Interfaces:**
- Produces, in `hero-preview-steps.ts`: `export interface PreviewStep` (existing fields: `commitNumber, sha, message, label, evalScore, fen, from, to, note`), `export const PREVIEW_STEPS: PreviewStep[]`, `export const TOTAL_COMMITS = 8`, `export const PREVIEW_GAME_PGN = "1. c3 e5 2. b3 a6 3. a3 b6 4. Ra2 c6 5. c4 h6 6. b4 a5 7. f3 b5 8. g4 Qh4#"` (library game `black-mate-08-1`: the Blunder at commit 8 is answered by Black's mate).
- Each step: `from`/`to` = that commit's White move; `fen` = board **after Black's reply** to it (the settled position). Keep the four steps' `commitNumber`, `sha`, `message`, `label`, `evalScore`, `note` exactly as today.
- Mock: keep every Truth-Layer field (`commitSha`, `commitMessage`, `label`, `evalScore`, `reason`, `bestMove`, `codeSnippet`, …) and `outcome: "recovery_win"`. Replace Show-Layer fields (`fen, san, fromSquare, toSquare, soundType, reply`) and add `startFen` with the output of `pgnToSequence(<white-win-08-1 pgn>, <the mock's 8 labels>)`. `white-win-08-1` = `"1. e4 c6 2. d3 b6 3. c3 a6 4. b3 h6 5. a3 c5 6. h3 f6 7. a4 g5 8. Qh5#"`. Generate once with a throwaway script (do not commit the script).

- [ ] **Step 1: Write the failing tests**

`src/mocks/sample-review.test.ts`:
```ts
it("every mock commit is a White move, replayable from startFen, ending in White's mate", () => {
  const board = new Chess(data.startFen);
  for (const m of data.moves) {
    expect(board.move({ from: m.fromSquare, to: m.toSquare }).color).toBe("w");
    expect(board.fen()).toBe(m.fen);
    if (m.reply) {
      expect(board.move({ from: m.reply.fromSquare, to: m.reply.toSquare }).color).toBe("b");
      expect(board.fen()).toBe(m.reply.fen);
    }
  }
  expect(board.isCheckmate()).toBe(true);
  expect(board.turn()).toBe("b");
});
```
`src/components/hero-preview-steps.test.ts`:
```ts
it("each sample step is that commit's White move, shown after Black's reply", () => {
  const history = (() => { const c = new Chess(); c.loadPgn(PREVIEW_GAME_PGN); return c.history({ verbose: true }); })();
  const whites = history.filter((m) => m.color === "w");
  expect(whites).toHaveLength(TOTAL_COMMITS);
  for (const step of PREVIEW_STEPS) {
    const white = whites[step.commitNumber - 1];
    expect([step.from, step.to]).toEqual([white.from, white.to]);
    const replyIdx = history.indexOf(white) + 1;
    expect(step.fen).toBe((history[replyIdx] ?? white).after);
  }
});
```

- [ ] **Step 2: Run to verify failure** — both new files FAIL (mock has no `startFen`/alternates colours; `hero-preview-steps.ts` doesn't exist).
- [ ] **Step 3: Implement** — move the data to `hero-preview-steps.ts` with the new `fen`/`from`/`to` values; `hero-preview.tsx` imports `PREVIEW_STEPS`, `TOTAL_COMMITS`, `PreviewStep`. Regenerate the mock's Show-Layer fields as described.
- [ ] **Step 4: Run tests** — `npx vitest run` all pass; tsc and eslint clean.
- [ ] **Step 5: Browser check** — landing page `http://localhost:3000`: the sample's highlighted moves are White moves (`c3`, `c4`, `b4`, `g4`); the last step shows Black's queen on h4 mating.
- [ ] **Step 6: Commit**

```bash
git add src/mocks/sample-review.json src/mocks/sample-review.test.ts src/components/hero-preview.tsx src/components/hero-preview-steps.ts src/components/hero-preview-steps.test.ts
git commit -m "feat(demo): rebuild mock review and landing sample with White-only commits"
```

---

### Task 8: Docs and final verification

**Files:**
- Modify: `.kiro/steering/structure.md` §3 (add `BoardReply` and `reply?` to the `ReviewMove` snippet; note White = commit)
- Modify: `.kiro/steering/product.md` § Chess Game Generation (add: "Each commit is one White move; Black replies as the codebase and is never graded.")

- [ ] **Step 1: Update both docs** (paths are at the repo root, one level above `blundergeis-app/`).
- [ ] **Step 2: Full verification**

Run: `npx vitest run && npx tsc --noEmit -p . && npx eslint src scripts`
Expected: all tests pass, no type or lint errors.

- [ ] **Step 3: End-to-end check on real PRs** (`npm run dev`):
  - `/review/vercel/next.js/62005` → 8 commits, all White; ends `8. Qh5#`, Game Report says "White wins by checkmate".
  - `/review/LSPosed/LSPosed/2786` → 6 commits; last pair ends with Black's knight repeating the position; Game Report says "Draw".
  - Any PR with failing CI → last commit's reply is `Qh4#`; Game Report says "Black wins by checkmate".
- [ ] **Step 4: Commit**

```bash
git add ../.kiro/steering/structure.md ../.kiro/steering/product.md
git commit -m "docs: describe White-only commit moves"
```
