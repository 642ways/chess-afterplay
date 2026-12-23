import { START_FEN } from "./pgn";
import type { Color } from "./types";

/*
 * Plays through the moves of a finished game, about fifty times faster than chess.js, to
 * look at thousands of games at once. It trusts the moves to be legal: only for games from
 * chess.com and Lichess. A test compares it with chess.js.
 */

export interface PlayedMove {
  ply: number; // 1-based
  san: string;
  color: Color;
  piece: string; // "p", "n", "b", "r", "q", "k"
  from: number; // a1 = 0, b1 = 1, h8 = 63
  to: number;
  captured?: string;
  promotion?: string;
}

/** 64 squares from a1: "P" a white pawn, "p" a black one, "" empty. The same array changes with every move. */
export type Squares = string[];

const SAN = /^([KQRBN])?([a-h])?([1-8])?x?([a-h])([1-8])(?:=?([QRBN]))?/;

export function readBoard(fen: string): Squares {
  const board: Squares = new Array(64).fill("");
  fen
    .split(" ")[0]
    .split("/")
    .forEach((row, r) => {
      let file = 0;
      for (const c of row) {
        if (c >= "1" && c <= "8") file += Number(c);
        else board[(7 - r) * 8 + file++] = c;
      }
    });
  return board;
}

export function replay(sans: string[], startFen: string | undefined, visit: (move: PlayedMove, board: Squares) => void): void {
  const fen = startFen ?? START_FEN;
  const board = readBoard(fen);
  let white = fen.split(" ")[1] !== "b";

  sans.forEach((san, i) => {
    const color: Color = white ? "w" : "b";
    const own = (p: string) => (white ? p.toUpperCase() : p);
    let move: PlayedMove;

    if (san.startsWith("O-O")) {
      const row = white ? 0 : 56;
      const long = san.startsWith("O-O-O");
      const [to, rookFrom, rookTo] = long ? [row + 2, row, row + 3] : [row + 6, row + 7, row + 5];
      board[row + 4] = board[rookFrom] = "";
      board[to] = own("k");
      board[rookTo] = own("r");
      move = { ply: i + 1, san, color, piece: "k", from: row + 4, to };
    } else {
      const m = SAN.exec(san);
      if (!m) throw new Error(`Not a move: ${san}`);
      const piece = (m[1] ?? "p").toLowerCase();
      const to = FILES.indexOf(m[4]) + 8 * (Number(m[5]) - 1);
      const file = m[2] ? FILES.indexOf(m[2]) : -1;
      const rank = m[3] ? Number(m[3]) - 1 : -1;
      const from = piece === "p" ? pawnFrom(board, to, file, white) : pieceFrom(board, own(piece), to, file, rank);
      if (from < 0) throw new Error(`Nothing can play ${san}`);
      let captured = board[to].toLowerCase() || undefined;
      if (piece === "p" && !captured && (from - to) % 8 !== 0) {
        captured = "p"; // en passant
        board[white ? to - 8 : to + 8] = "";
      }
      const promotion = piece === "p" ? m[6]?.toLowerCase() : undefined;
      board[from] = "";
      board[to] = own(promotion ?? piece);
      move = { ply: i + 1, san, color, piece, from, to, captured, promotion };
    }
    white = !white;
    visit(move, board);
  });
}

const FILES = "abcdefgh";

function pawnFrom(board: Squares, to: number, file: number, white: boolean): number {
  const back = white ? -8 : 8;
  const pawn = white ? "P" : "p";
  if (file >= 0 && file !== to % 8) {
    const from = to + back + file - (to % 8);
    return board[from] === pawn ? from : -1;
  }
  if (board[to + back] === pawn) return to + back;
  return board[to + back] === "" && board[to + 2 * back] === pawn ? to + 2 * back : -1;
}

function pieceFrom(board: Squares, piece: string, to: number, file: number, rank: number): number {
  const found: number[] = [];
  for (let sq = 0; sq < 64; sq++) {
    if (board[sq] !== piece || sq === to) continue;
    if ((file >= 0 && sq % 8 !== file) || (rank >= 0 && sq >> 3 !== rank)) continue;
    if (reaches(board, sq, to)) found.push(sq);
  }
  if (found.length < 2) return found[0] ?? -1;
  // Two could go there and the notation doesn't say which: the other one is pinned.
  return found.find((from) => !exposesKing(board, from, to)) ?? -1;
}

/** Whether the piece on `from` attacks `to`. */
function reaches(board: Squares, from: number, to: number): boolean {
  const df = (to % 8) - (from % 8);
  const dr = (to >> 3) - (from >> 3);
  const [af, ar] = [Math.abs(df), Math.abs(dr)];
  switch (board[from].toLowerCase()) {
    case "n":
      return af * ar === 2;
    case "k":
      return Math.max(af, ar) === 1;
    case "p":
      return af === 1 && dr === (board[from] === "P" ? 1 : -1);
    case "b":
      if (af !== ar) return false;
      break;
    case "r":
      if (df !== 0 && dr !== 0) return false;
      break;
    default:
      if (af !== ar && df !== 0 && dr !== 0) return false;
  }
  const step = Math.sign(df) + 8 * Math.sign(dr);
  for (let sq = from + step; sq !== to; sq += step) if (board[sq]) return false;
  return true;
}

function exposesKing(board: Squares, from: number, to: number): boolean {
  const after = [...board];
  after[to] = after[from];
  after[from] = "";
  const white = board[from] === board[from].toUpperCase();
  const king = after.indexOf(white ? "K" : "k");
  return after.some((p, sq) => p !== "" && (p === p.toUpperCase()) !== white && reaches(after, sq, king));
}
