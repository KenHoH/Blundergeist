# White-Only Commit Moves — Design

## Problem

Today each commit is mapped to the next half-move (ply) of a library game, so
commits alternate between White and Black moves (`pgnToSequence` takes the last
N plies). The intended metaphor is different:

- **White pieces = the PR's attempts.** Every commit is exactly one White move.
- **Black pieces = the codebase.** Black only replies. A Black move is never
  linked to a commit and never carries a grade.

Example of the bug, PR vercel/next.js#62005 (8 commits): commit 1 was shown as
Black's `1… a6`, and commits 3, 5 and 7 were Black moves too.

## Already done

Commit `48a60a0` ("chore(chess): added more games") rebuilt
`src/lib/chess/games.json` with `scripts/generate-games.mts`. A game in bucket
`moveCount = N` has exactly N White moves for the commits:

| Outcome | Last ply | Plies |
|---|---|---|
| `white_win` | White's Nth move is checkmate | 2N − 1 |
| `black_mate` | Black's reply to White's Nth move is checkmate | 2N |
| `draw` | Black's reply to White's Nth move makes threefold repetition | 2N (8 for N = 3: one setup pair `1. Xx Yy` comes first) |

`src/lib/chess/games.test.ts` enforces this (strict chess.js replay; no early
end, check or capture before the last ply).

## Decisions

1. **Mapping.** Commit *i* (of N) is the *i*-th of the game's last N White
   moves. The ply right after it (if any) is Black's reply and belongs to that
   commit's step. The board starts at the position before the first of those
   White moves (`startFen`).
2. **Black's reply is cosmetic.** No label, no eval, no explanation. A
   `Blunder` label still overrides the *commit's* sound to `blunder`; the
   reply's sound always comes from the move itself (`move`/`capture`/`check`/`mate`).
3. **Playback: one step per commit.**
   - Stepping forward (next, auto-play, replay) shows the commit's White move
     with its sound, then plays Black's reply automatically after
     **600 ms** (`REPLY_DELAY_MS`), with the reply's sound.
   - Every other navigation (previous, first, last, clicking a commit in the
     list or the graph) lands directly on the settled position: the reply is
     already on the board and only the commit's sound plays.
   - Any navigation cancels a pending reply.
   - Auto-play interval stays 1600 ms.
4. **Highlights.** The commit's White move keeps the existing strong
   last-move highlight. When the reply is on the board, its from/to squares
   get a weaker highlight. The commit's highlight wins when squares overlap.
5. **Notation.** Each commit shows its move pair, e.g. `5. h4 Bb7`; a commit
   whose White move ends the game shows only `8. Qh5#`. The grade badge stays
   on the commit.
6. **Data contract.** `ReviewMove` keeps `fen`, `san`, `fromSquare`,
   `toSquare`, `soundType` for the commit's White move and gains an optional
   `reply?: BoardReply`. The field is optional so a payload without it still
   renders. (Approved by the project owner; `src/types/review.ts` is a shared
   contract.)
7. **Cache.** Bump the review payload key from `review:v6:` to `review:v7:` so
   cached alternating-colour boards are not served.
8. **Demo data matches.** The review page's fallback mock
   (`src/mocks/sample-review.json`) and the landing-page sample
   (`src/components/hero-preview.tsx`) currently show commits as Black moves;
   both are rebuilt with White moves only.
   *Follow-up:* `HeroPreview` turned out to be unused (removed from the
   landing page in `5f2457a`), so it was deleted. The mock now tells one
   story: `outcome: "black_mate"`, `ciSignal: "failing"`, game
   `black-mate-08-1`, so the Blunder at commit 8 (merge without CI) is
   answered by Black's `Qh4#`.

## Unchanged

GitHub fetching, commit grouping (3–10 moves), heuristic scoring, labels,
outcome rules, verdict, accuracy, eval bar and graph (one point per commit),
`/api/explain`.
