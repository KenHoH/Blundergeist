import type { ReviewMove } from "@/types/review";

/**
 * A board move with its chess move number, read from the position after it:
 * "3. Qh5#" for White, "2… f6" for Black. Makes clear which move of the game
 * a commit played, since a PR's first commit needn't be the game's move 1.
 */
export function moveNotation(fenAfter: string, san: string): string {
  const [, sideToMove, , , , fullmove] = fenAfter.split(" ");
  const number = Number(fullmove);
  if (!Number.isFinite(number) || number < 1) return san;
  // After White moves it's Black's turn in the same full move.
  return sideToMove === "b" ? `${number}. ${san}` : `${number - 1}… ${san}`;
}

/**
 * The commit's board move as one pair: White's move with Black's reply
 * appended ("5. h4 Bb7"), or just the White move when the game ends with
 * it ("3. Qh5#").
 */
export function commitNotation(move: Pick<ReviewMove, "fen" | "san" | "reply">): string {
  const white = moveNotation(move.fen, move.san);
  return move.reply ? `${white} ${move.reply.san}` : white;
}
