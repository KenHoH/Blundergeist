import type { GameReviewPayload, MoveLabel, ReviewMove } from "@/types/review";

// Plain-language reading of a review, shared by the header, the PR summary
// card and the Game Report, so the score, its colour, the one-line reason
// and the verdict always agree with each other and with the commit list.

export type Tone = "good" | "warn" | "bad";

export const LABEL_ORDER: readonly MoveLabel[] = [
  "Brilliant",
  "Best",
  "Good",
  "Inaccuracy",
  "Mistake",
  "Blunder",
];

export const ISSUE_LABELS: ReadonlySet<MoveLabel> = new Set(["Inaccuracy", "Mistake", "Blunder"]);

/** Text colour for each tone, from the same families as the move badges. */
export const TONE_TEXT: Record<Tone, string> = {
  good: "text-emerald-300",
  warn: "text-amber-300",
  bad: "text-rose-400",
};

export const TONE_BADGE: Record<Tone, string> = {
  good: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  warn: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  bad: "bg-rose-500/15 text-rose-300 border-rose-500/40",
};

/** High (85+), medium (60–84) or low (under 60). */
export function scoreTone(score: number): Tone {
  if (score >= 85) return "good";
  if (score >= 60) return "warn";
  return "bad";
}

export function countLabels(moves: readonly ReviewMove[]): Record<MoveLabel, number> {
  const counts = Object.fromEntries(LABEL_ORDER.map((l) => [l, 0])) as Record<MoveLabel, number>;
  for (const m of moves) counts[m.label] += 1;
  return counts;
}

export function countIssues(moves: readonly ReviewMove[]): number {
  return moves.filter((m) => ISSUE_LABELS.has(m.label)).length;
}

const LABEL_NOUN: Record<MoveLabel, [one: string, many: string]> = {
  Brilliant: ["Brilliant move", "Brilliant moves"],
  Best: ["Best move", "Best moves"],
  Good: ["Good move", "Good moves"],
  Inaccuracy: ["Inaccuracy", "Inaccuracies"],
  Mistake: ["Mistake", "Mistakes"],
  Blunder: ["Blunder", "Blunders"],
};

/** What the score is made of, e.g. "1 Good move. No issues found." */
export function scoreExplanation(moves: readonly ReviewMove[]): string {
  const counts = countLabels(moves);
  const grades = LABEL_ORDER.filter((l) => counts[l] > 0)
    .map((l) => `${counts[l]} ${LABEL_NOUN[l][counts[l] === 1 ? 0 : 1]}`)
    .join(", ");
  const issues = countIssues(moves);
  const found = issues === 0 ? "No issues found." : `${issues} ${issues === 1 ? "issue" : "issues"} found.`;
  return grades ? `${grades}. ${found}` : found;
}

export interface Verdict {
  /** What to do with the PR, in code-review words. */
  label: string;
  /** Why, in one sentence. */
  detail: string;
  tone: Tone;
  /** The same result in chess words, shown next to the plain one. */
  chess: string;
}

/**
 * The PR's verdict. CI on the latest commit decides the game's ending
 * (payload.outcome); flagged commits can still make a passing PR risky.
 */
export function reviewVerdict(
  payload: Pick<GameReviewPayload, "outcome" | "moves" | "ciSignal" | "prState">
): Verdict {
  const serious = payload.moves.filter((m) => m.label === "Mistake" || m.label === "Blunder").length;
  switch (payload.outcome) {
    case "black_mate":
      return {
        label: "Needs changes",
        detail: "CI is failing on the latest commit.",
        tone: "bad",
        chess: "Black wins by checkmate",
      };
    case "draw":
      return {
        label: "Checks pending",
        detail: "The latest commit has no finished CI result yet.",
        tone: "warn",
        chess: "Draw",
      };
    case "white_win":
    case "recovery_win":
      if (serious > 0) {
        return {
          label: "Risky",
          detail: `CI passes, but ${serious} ${serious === 1 ? "commit was" : "commits were"} graded Mistake or Blunder.`,
          tone: "warn",
          chess: "White wins by checkmate",
        };
      }
      // Merged with no CI result on the latest commit: say so, don't claim CI passed.
      if (payload.ciSignal === "unresolved") {
        return {
          label: payload.prState === "merged" ? "Merged" : "Ready to merge",
          detail: "No issues flagged. The latest commit has no CI result.",
          tone: "good",
          chess: "White wins by checkmate",
        };
      }
      return {
        label: payload.prState === "merged" ? "Merged" : "Ready to merge",
        detail:
          payload.outcome === "recovery_win"
            ? "Earlier problems were fixed by later commits, and CI passes."
            : "CI passes on the latest commit.",
        tone: "good",
        chess: "White wins by checkmate",
      };
  }
}
