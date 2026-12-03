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
