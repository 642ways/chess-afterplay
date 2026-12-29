import type { Why } from "./reasons";

export type Color = "w" | "b";

/** Engine score, always from White's point of view. */
export type Score =
  | { kind: "cp"; value: number }
  | { kind: "mate"; value: number } // signed: >0 White mates, <0 Black mates
  | { kind: "over"; result: "1-0" | "0-1" | "1/2-1/2" }; // game already ended on the board

export interface EngineLine {
  score: Score;
  pv: string[]; // UCI moves
  depth: number;
}

export interface PositionEval {
  fen: string;
  lines: EngineLine[]; // best first; empty when the game is over
  score: Score; // top line, or the result when over
}

export interface GameMove {
  ply: number; // 1-based
  san: string;
  uci: string;
  from: string;
  to: string;
  color: Color;
  fenBefore: string;
  fenAfter: string;
  captured?: string;
  promotion?: string;
  clock?: number; // seconds left after the move, when the PGN says so
}

export interface ParsedGame {
  headers: Record<string, string>;
  startFen: string;
  moves: GameMove[];
  white: string;
  black: string;
  whiteElo?: string;
  blackElo?: string;
  result: string;
}

export type Classification =
  | "brilliant"
  | "great"
  | "best"
  | "excellent"
  | "good"
  | "book"
  | "inaccuracy"
  | "mistake"
  | "miss"
  | "blunder";

export interface MoveReview {
  ply: number;
  classification: Classification;
  accuracy: number; // 0..100
  winBefore: number; // mover's win chance before the move, 0..100
  winAfter: number; // mover's win chance after the move, 0..100
  bestUci?: string;
  bestSan?: string;
  explanation: string;
  why?: Why; // the reason behind an inaccuracy, mistake, miss or blunder
}

export interface GameReview {
  game: ParsedGame;
  positions: PositionEval[]; // index = ply (0 = start position)
  moves: MoveReview[]; // index = ply - 1
  accuracy: { w: number; b: number };
  opening?: string;
  depth: number;
  at?: number; // when it was made
}
