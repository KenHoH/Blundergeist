import type { MoveLabel } from "@/types/review";

/**
 * The landing page's sample review: four of the 8 demo commits, played on
 * the library game `black-mate-08-1`. Each step shows one commit's White
 * move, with the board already settled on Black's reply to it (the Blunder
 * at commit 8 is answered by Black's mate).
 */
export interface PreviewStep {
  commitNumber: number;
  sha: string;
  message: string;
  label: MoveLabel;
  evalScore: number;
  fen: string;
  from: string;
  to: string;
  note: string;
}

export const TOTAL_COMMITS = 8;

export const PREVIEW_GAME_PGN =
  "1. c3 e5 2. b3 a6 3. a3 b6 4. Ra2 c6 5. c4 h6 6. b4 a5 7. f3 b5 8. g4 Qh4#";

export const PREVIEW_STEPS: PreviewStep[] = [
  {
    commitNumber: 1,
    sha: "e4a1b02",
    message: "feat: setup auth middleware & schemas",
    label: "Best",
    evalScore: 0.4,
    fen: "rnbqkbnr/pppp1ppp/8/4p3/8/2P5/PP1PPPPP/RNBQKBNR w KQkq - 0 2",
    from: "c2",
    to: "c3",
    note: "Isolated middleware, fully tested",
  },
  {
    commitNumber: 5,
    sha: "c7d2e8b",
    message: "perf: multi-tenant redis session cache",
    label: "Brilliant",
    evalScore: 2.4,
    fen: "rnbqkbnr/3p1pp1/ppp4p/4p3/2P5/PP6/R2PPPPP/1NBQKBNR w Kkq - 0 6",
    from: "c3",
    to: "c4",
    note: "85% lower lookup latency",
  },
  {
    commitNumber: 6,
    sha: "1e8f3b4",
    message: "chore: add bypass header for local tests",
    label: "Inaccuracy",
    evalScore: 1.2,
    fen: "rnbqkbnr/3p1pp1/1pp4p/p3p3/1PP5/P7/R2PPPPP/1NBQKBNR w Kkq - 0 7",
    from: "b3",
    to: "b4",
    note: "Bypass header lacks a NODE_ENV check",
  },
  {
    commitNumber: 8,
    sha: "5d2a1f0",
    message: "merge: skip smoke test CI on main",
    label: "Blunder",
    evalScore: -2.5,
    fen: "rnb1kbnr/3p1pp1/2p4p/pp2p3/1PP3Pq/P4P2/R2PP2P/1NBQKBNR w Kkq - 1 9",
    from: "g2",
    to: "g4",
    note: "Skipped CI lets a broken build reach main",
  },
];
