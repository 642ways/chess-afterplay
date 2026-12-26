import { Chess } from "chess.js";
import { checkPosition } from "./position";
import type { GameMove, ParsedGame } from "./types";

export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export class PgnError extends Error {}

/**
 * What chess.js can't read, but sites and people write: comments in a row, a variation that
 * begins with a comment, ½-½, the hard spaces of a web page, and more games after the first.
 */
const tidy = (pgn: string) =>
  pgn
    .replace(/\u00a0/g, " ")
    .replace(/½-½/g, "1/2-1/2")
    .replace(/\}\s*\{/g, " ")
    .replace(/\(\s*\{[^}]*\}/g, "(")
    .replace(/((?:1-0|0-1|1\/2-1\/2|\*)\s*\n)\s*\[\w+\s+"[\s\S]*$/, "$1");

export function parsePgn(text: string): ParsedGame {
  const trimmed = text.trim();
  if (!trimmed) throw new PgnError("Paste a PGN first.");
  const chess = new Chess();
  try {
    chess.loadPgn(tidy(trimmed));
  } catch (e) {
    if (/\[Variant "(?:Chess ?960|Fischer)/i.test(trimmed)) throw new PgnError("This is a Chess960 game. Only games of standard chess can be reviewed here.");
    const move = /Invalid move in PGN: (\S+)/.exec(e instanceof Error ? e.message : "")?.[1];
    throw new PgnError(
      move
        ? `${move} can't be played there. Check the moves before it, or copy the game again.`
        : "That isn't a PGN. Copy the whole game from chess.com or Lichess. It has moves like 1. e4 e5 2. Nf3.",
    );
  }
  const headers = chess.getHeaders();
  const verbose = chess.history({ verbose: true });
  if (verbose.length === 0) throw new PgnError("This PGN has no moves to review.");
  const start = checkPosition(verbose[0].before);
  if (!start.ok) throw new PgnError(`This game can't be reviewed: ${start.error}`);

  const clocks = new Map<string, number>();
  for (const { fen, comment } of chess.getComments()) {
    const left = clockIn(comment);
    if (left !== undefined) clocks.set(fen, left);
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

export interface QuickGame {
  headers: Record<string, string>;
  sans: string[];
  clocks: (number | null)[]; // seconds left after each move
}

/**
 * The moves and clocks of a PGN from chess.com or Lichess without playing them through:
 * much faster than parsePgn, but illegal moves aren't noticed. For reading thousands of games.
 */
export function readPgn(text: string): QuickGame {
  const headers: Record<string, string> = {};
  const body = text.replace(/^[ \t]*\[(\w+)[ \t]+"(.*)"\][ \t]*\r?$/gm, (_, name: string, value: string) => {
    headers[name] = value;
    return "";
  });
  const sans: string[] = [];
  const clocks: (number | null)[] = [];
  let depth = 0; // inside a (variation)
  for (const [token] of body.matchAll(/\{[^}]*\}|[()]|[^\s{}()]+/g)) {
    if (token === "(") depth++;
    else if (token === ")") depth--;
    else if (depth > 0) continue;
    else if (token[0] === "{") {
      const left = clockIn(token);
      if (left !== undefined && sans.length > 0) clocks[sans.length - 1] = left;
    } else {
      const san = /^(?:\d+\.+)?([KQRBNa-hO][^!?]+)/.exec(token)?.[1];
      if (san) {
        sans.push(san);
        clocks.push(null);
      }
    }
  }
  return { headers, sans, clocks };
}

/** chess.com and Lichess write the time left in a comment after each move: {[%clk 0:02:58.1]} */
function clockIn(comment: string | undefined): number | undefined {
  const m = /\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]/.exec(comment ?? "");
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : undefined;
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
