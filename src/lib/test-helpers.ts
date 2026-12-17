// Shared by the unit tests (src/**/*.test.ts); not used by the app.
import { terminalScore } from "./analyze";
import { reviewGame } from "./classify";
import { parsePgn } from "./pgn";
import type { EngineLine, GameReview, ParsedGame, PositionEval, Score } from "./types";

export const cp = (value: number): Score => ({ kind: "cp", value });
export const mate = (value: number): Score => ({ kind: "mate", value });

export interface FakePosition {
  score?: Score;
  best?: string; // UCI; defaults to the move actually played, so it grades "best"
  second?: { score: Score; move?: string };
}

/**
 * Positions for a game with evaluations chosen by the test. By default every
 * position is 0.00 and the engine's top move is the move played; finished
 * positions (mate, stalemate) get their result, as the real analysis does.
 */
export function fakePositions(game: ParsedGame, overrides: Record<number, FakePosition> = {}): PositionEval[] {
  const fens = [game.startFen, ...game.moves.map((m) => m.fenAfter)];
  return fens.map((fen, i) => {
    const over = terminalScore(fen);
    if (over) return { fen, lines: [], score: over };
    const o = overrides[i] ?? {};
    const score = o.score ?? cp(0);
    const best = o.best ?? game.moves[i]?.uci ?? "a1a1";
    const lines: EngineLine[] = [{ score, pv: [best], depth: 16 }];
    if (o.second) lines.push({ score: o.second.score, pv: [o.second.move ?? "a1a1"], depth: 16 });
    return { fen, lines, score };
  });
}

/** Parse a PGN and grade it against fake evaluations. Call loadOpenings() first. */
export function fakeReview(pgn: string, overrides: Record<number, FakePosition> = {}): GameReview {
  const game = parsePgn(pgn);
  return reviewGame(game, fakePositions(game, overrides), 16);
}
