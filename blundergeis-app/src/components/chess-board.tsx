"use client";

/* eslint-disable @next/next/no-img-element */
import React, { useState, useSyncExternalStore } from "react";
import { Chessboard } from "react-chessboard";

const emptySubscribe = () => () => {};

type CustomPieceProps = { squareWidth: number };

type PieceType =
  | "wP"
  | "wN"
  | "wB"
  | "wR"
  | "wQ"
  | "wK"
  | "bP"
  | "bN"
  | "bB"
  | "bR"
  | "bQ"
  | "bK";

const ghostPieceStyle = (squareWidth: number): React.CSSProperties => ({
  width: squareWidth,
  height: squareWidth,
  filter: "drop-shadow(0 0 2px rgba(255, 255, 255, 0.5)) drop-shadow(0 2px 3px rgba(0, 0, 0, 0.55))",
});

const ghostPieces: Record<PieceType, (props: CustomPieceProps) => React.JSX.Element> = {
  wP: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/Ghosts/wP.png" style={ghostPieceStyle(squareWidth)} alt="White Pawn" />
  ),
  wN: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/Ghosts/wN.png" style={ghostPieceStyle(squareWidth)} alt="White Knight" />
  ),
  wB: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/Ghosts/wB.png" style={ghostPieceStyle(squareWidth)} alt="White Bishop" />
  ),
  wR: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/Ghosts/wR.png" style={ghostPieceStyle(squareWidth)} alt="White Rook" />
  ),
  wQ: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/Ghosts/wQ.png" style={ghostPieceStyle(squareWidth)} alt="White Queen" />
  ),
  wK: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/Ghosts/wK.png" style={ghostPieceStyle(squareWidth)} alt="White King" />
  ),
  bP: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/Ghosts/bP.png" style={ghostPieceStyle(squareWidth)} alt="Black Pawn" />
  ),
  bN: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/Ghosts/bN.png" style={ghostPieceStyle(squareWidth)} alt="Black Knight" />
  ),
  bB: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/Ghosts/bB.png" style={ghostPieceStyle(squareWidth)} alt="Black Bishop" />
  ),
  bR: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/Ghosts/bR.png" style={ghostPieceStyle(squareWidth)} alt="Black Rook" />
  ),
  bQ: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/Ghosts/bQ.png" style={ghostPieceStyle(squareWidth)} alt="Black Queen" />
  ),
  bK: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/Ghosts/bK.png" style={ghostPieceStyle(squareWidth)} alt="Black King" />
  ),
};

/** The ghost set's image files, so a page can have them decoded before it shows the board. */
export const GHOST_PIECE_SRCS = (Object.keys(ghostPieces) as PieceType[]).map(
  (piece) => `/img/pieces/Ghosts/${piece}.png`
);

const standardPieces: Record<PieceType, (props: CustomPieceProps) => React.JSX.Element> = {
  wP: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/wP.png" style={{ width: squareWidth, height: squareWidth }} alt="White Pawn" />
  ),
  wN: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/wN.png" style={{ width: squareWidth, height: squareWidth }} alt="White Knight" />
  ),
  wB: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/wB.png" style={{ width: squareWidth, height: squareWidth }} alt="White Bishop" />
  ),
  wR: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/wR.png" style={{ width: squareWidth, height: squareWidth }} alt="White Rook" />
  ),
  wQ: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/wQ.png" style={{ width: squareWidth, height: squareWidth }} alt="White Queen" />
  ),
  wK: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/wK.png" style={{ width: squareWidth, height: squareWidth }} alt="White King" />
  ),
  bP: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/bP.png" style={{ width: squareWidth, height: squareWidth }} alt="Black Pawn" />
  ),
  bN: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/bN.png" style={{ width: squareWidth, height: squareWidth }} alt="Black Knight" />
  ),
  bB: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/bB.png" style={{ width: squareWidth, height: squareWidth }} alt="Black Bishop" />
  ),
  bR: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/bR.png" style={{ width: squareWidth, height: squareWidth }} alt="Black Rook" />
  ),
  bQ: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/bQ.png" style={{ width: squareWidth, height: squareWidth }} alt="Black Queen" />
  ),
  bK: ({ squareWidth }: CustomPieceProps) => (
    <img src="/img/pieces/bK.png" style={{ width: squareWidth, height: squareWidth }} alt="Black King" />
  ),
};

export type PieceTheme = "ghost" | "standard" | "classic";

export interface ChessBoardProps {
  position: string;
  onPieceDrop: (sourceSquare: string, targetSquare: string) => boolean;
  boardWidth?: number;
  theme?: PieceTheme;
  animationDuration?: number;
  lastMove?: { from: string; to: string } | null;
  /** Black's reply squares: painted weaker, and before the commit's lastMove. */
  replyMove?: { from: string; to: string } | null;
  getPossibleMoves?: (square: string) => string[];
  darkSquareColor?: string;
  lightSquareColor?: string;
  highlightColor?: string;
}

export function ChessBoard({
  position,
  onPieceDrop,
  boardWidth = 500,
  theme = "ghost",
  animationDuration = 350,
  lastMove,
  replyMove,
  getPossibleMoves,
  darkSquareColor,
  lightSquareColor,
  highlightColor,
}: ChessBoardProps) {
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [possibleMoves, setPossibleMoves] = useState<string[]>([]);

  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!isMounted) {
    return (
      <div
        style={{ width: boardWidth, height: boardWidth }}
        className="flex items-center justify-center bg-crimson/7 rounded-lg animate-pulse"
      >
        <span className="text-sm text-ash">Loading board…</span>
      </div>
    );
  }

  const resolvedPieces =
    theme === "ghost"
      ? ghostPieces
      : theme === "standard"
        ? standardPieces
        : undefined;

  const handleSquareClick = (square: string) => {
    // If clicking a valid target square, make the move (triggers smooth sliding animation)
    if (selectedSquare) {
      if (possibleMoves.includes(square)) {
        onPieceDrop(selectedSquare, square);
        setSelectedSquare(null);
        setPossibleMoves([]);
        return;
      }
      if (selectedSquare === square) {
        setSelectedSquare(null);
        setPossibleMoves([]);
        return;
      }
    }

    // Select a square if it has legal moves
    if (getPossibleMoves) {
      const moves = getPossibleMoves(square);
      if (moves.length > 0) {
        setSelectedSquare(square);
        setPossibleMoves(moves);
        return;
      }
    }

    setSelectedSquare(null);
    setPossibleMoves([]);
  };

  // Build highlights for selected square, destination dots, and last move.
  // The reply is painted first (weaker), so the commit's lastMove squares win
  // on overlap.
  const customSquareStyles: Record<string, React.CSSProperties> = {};

  if (replyMove) {
    const fromOverlay = highlightColor
      ? `color-mix(in srgb, ${highlightColor} 18%, transparent)`
      : "rgba(250, 204, 21, 0.18)";
    const toOverlay = highlightColor
      ? `color-mix(in srgb, ${highlightColor} 26%, transparent)`
      : "rgba(250, 204, 21, 0.26)";
    const ringColor = highlightColor || "#facc15";

    customSquareStyles[replyMove.from] = {
      backgroundImage: `linear-gradient(${fromOverlay}, ${fromOverlay})`,
      boxShadow: `inset 0 0 0 1px ${ringColor}`,
    };
    customSquareStyles[replyMove.to] = {
      backgroundImage: `linear-gradient(${toOverlay}, ${toOverlay})`,
      boxShadow: `inset 0 0 0 1px ${ringColor}`,
    };
  }

  if (lastMove) {
    const fromOverlay = highlightColor
      ? `color-mix(in srgb, ${highlightColor} 40%, transparent)`
      : "rgba(250, 204, 21, 0.35)";
    const toOverlay = highlightColor
      ? `color-mix(in srgb, ${highlightColor} 58%, transparent)`
      : "rgba(250, 204, 21, 0.5)";
    const ringColor = highlightColor || "#facc15";

    customSquareStyles[lastMove.from] = {
      backgroundImage: `linear-gradient(${fromOverlay}, ${fromOverlay})`,
      boxShadow: `inset 0 0 0 2px ${ringColor}`,
    };
    customSquareStyles[lastMove.to] = {
      backgroundImage: `linear-gradient(${toOverlay}, ${toOverlay})`,
      boxShadow: `inset 0 0 0 3px ${ringColor}`,
    };
  }

  if (selectedSquare) {
    customSquareStyles[selectedSquare] = {
      backgroundImage: "linear-gradient(rgba(16, 185, 129, 0.45), rgba(16, 185, 129, 0.45))",
      boxShadow: "inset 0 0 0 2px #10b981",
    };
    for (const moveSq of possibleMoves) {
      customSquareStyles[moveSq] = {
        background: "radial-gradient(circle, rgba(16, 185, 129, 0.55) 24%, transparent 25%)",
        borderRadius: "50%",
      };
    }
  }

  return (
    <div className="overflow-hidden rounded-lg border border-crimson/25 shadow-[0_0_30px_-10px_rgba(201,22,36,0.45)]">
      <Chessboard
        id="blundergeist-board"
        position={position}
        onPieceDrop={(source, target) => {
          setSelectedSquare(null);
          setPossibleMoves([]);
          return onPieceDrop(source, target);
        }}
        onSquareClick={handleSquareClick}
        boardWidth={boardWidth}
        customPieces={resolvedPieces}
        animationDuration={animationDuration}
        customSquareStyles={customSquareStyles}
        customNotationStyle={{ fontSize: "12px", fontWeight: 700 }}
        customDarkSquareStyle={
          darkSquareColor ? { backgroundColor: darkSquareColor } : undefined
        }
        customLightSquareStyle={
          lightSquareColor ? { backgroundColor: lightSquareColor } : undefined
        }
      />
    </div>
  );
}
