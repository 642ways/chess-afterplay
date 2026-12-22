import { Chess } from "chess.js";
import type { GameMove, ParsedGame } from "./types";

export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export class PgnError extends Error {}

export function parsePgn(text: string): ParsedGame {
  const trimmed = text.trim();
  if (!trimmed) throw new PgnError("Paste a PGN first.");
  const chess = new Chess();
  try {
    chess.loadPgn(trimmed);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new PgnError(`This PGN could not be read. ${msg}`);
  }
  const headers = chess.getHeaders();
  const verbose = chess.history({ verbose: true });
  if (verbose.length === 0) throw new PgnError("This PGN has no moves to review.");

  // chess.com and Lichess write the time left in a comment after each move: {[%clk 0:02:58.1]}
  const clocks = new Map<string, number>();
  for (const { fen, comment } of chess.getComments()) {
    const m = /\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]/.exec(comment ?? "");
    if (m) clocks.set(fen, Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]));
  }

  const moves: GameMove[] = verbose.map((m, i) => ({
    ply: i + 1,
    san: m.san,
    uci: m.from + m.to + (m.promotion ?? ""),
    from: m.from,
    to: m.to,
    color: m.color,
    fenBefore: m.before,
    fenAfter: m.after,
    captured: m.captured,
    promotion: m.promotion,
    clock: clocks.get(m.after),
  }));

  return {
    headers,
    startFen: verbose[0].before,
    moves,
    white: clean(headers.White) ?? "White",
    black: clean(headers.Black) ?? "Black",
    whiteElo: clean(headers.WhiteElo),
    blackElo: clean(headers.BlackElo),
    result: clean(headers.Result) ?? "*",
  };
}

function clean(v: string | undefined): string | undefined {
  if (!v || v === "?" || v === "-") return undefined;
  return v;
}

export interface LineMove {
  san: string;
  label: string; // "13." before a White move, "13..." before a Black move that starts a line
  fen: string; // position after the move
  from: string;
  to: string;
}

/** An engine line (UCI moves) as numbered SAN moves with the position after each. */
export function pvToLine(fen: string, pv: string[], max = 8): LineMove[] {
  const c = new Chess(fen);
  const out: LineMove[] = [];
  for (const uci of pv.slice(0, max)) {
    const num = c.moveNumber();
    const white = c.turn() === "w";
    let m;
    try {
      m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    } catch {
      break;
    }
    out.push({ san: m.san, label: white ? `${num}.` : out.length === 0 ? `${num}...` : "", fen: c.fen(), from: m.from, to: m.to });
  }
  return out;
}

export function uciToSan(fen: string, uci: string): string | undefined {
  try {
    const c = new Chess(fen);
    const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    return m.san;
  } catch {
    return undefined;
  }
}

/** The Opera Game (Morphy vs Duke Karl / Count Isouard, Paris 1858). Public domain. */
export const SAMPLE_PGN = `[Event "Paris Opera"]
[Site "Paris FRA"]
[Date "1858.11.02"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7
8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8
13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;
