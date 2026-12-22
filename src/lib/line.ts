import { Chess, type Move } from "chess.js";

export const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const PIECE_NAME: Record<string, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

/** The engine's moves (UCI) played out from a position, up to the first that isn't legal. */
export function play(fen: string, pv: string[]): Move[] {
  const c = new Chess(fen);
  const out: Move[] = [];
  for (const uci of pv) {
    try {
      out.push(c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }));
    } catch {
      break;
    }
  }
  return out;
}
