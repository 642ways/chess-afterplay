import { Chess, DEFAULT_POSITION, validateFen, type Square } from "chess.js";

/*
 * Positions for the analysis board: checking a pasted FEN, building one from the
 * piece editor, and the PGN of a line played on the board.
 *
 * Stockfish can crash or hang on an impossible position (no king, the side that just
 * moved still in check), so nothing reaches the engine without passing checkPosition.
 */

export const START_FEN = DEFAULT_POSITION;
export const EMPTY_PLACEMENT = "8/8/8/8/8/8/8/8";
const FILES = "abcdefgh";

/** Square -> piece, as "wK", "bP" and so on. */
export type Placement = Record<string, string>;

export interface Castling {
  K: boolean; // White, king side
  Q: boolean;
  k: boolean; // Black
  q: boolean;
}

export interface Setup {
  placement: Placement;
  turn: "w" | "b";
  castling: Castling;
}

export type Checked = { ok: true; fen: string } | { ok: false; error: string };

const FRIENDLY: [RegExp, string][] = [
  [/missing white king/, "White needs a king."],
  [/missing black king/, "Black needs a king."],
  [/too many white kings/, "White can only have one king."],
  [/too many black kings/, "Black can only have one king."],
  [/pawns are on the edge rows/, "Pawns can't stand on the first or last rank."],
  [/side-to-move/, "The side to move must be w (White) or b (Black)."],
  [/castling/, "The castling part should be - or some of KQkq."],
  [/en-passant/, "The en passant square isn't valid."],
];

/**
 * Reads a FEN as typed or pasted, fills in missing trailing fields, and checks that
 * the position could happen. Castling rights that the pieces no longer allow are
 * dropped rather than refused, as other boards do.
 */
export function checkPosition(input: string): Checked {
  const parts = input.trim().split(/\s+/);
  if (!parts[0]) return { ok: false, error: "Paste a FEN first." };
  const [placement, turn = "w", castling = "-", ep = "-", half = "0", full = "1"] = parts;
  if (parts.length > 6) return { ok: false, error: "A FEN has at most six parts separated by spaces." };

  const v = validateFen([placement, turn, castling, ep, half, full].join(" "));
  if (!v.ok) {
    const nice = FRIENDLY.find(([re]) => re.test(v.error ?? ""));
    return { ok: false, error: nice ? nice[1] : "This isn't a valid FEN. It should look like the one shown under the board." };
  }

  const board = readPlacement(placement);
  for (const color of ["w", "b"] as const) {
    const pieces = Object.values(board).filter((p) => p[0] === color);
    const who = color === "w" ? "White" : "Black";
    if (pieces.length > 16) return { ok: false, error: `${who} has more than 16 pieces.` };
    if (pieces.filter((p) => p === color + "P").length > 8) return { ok: false, error: `${who} has more than 8 pawns.` };
  }

  const allowed = allowedCastling(board);
  const rights = [...(castling === "-" ? "" : castling)].filter((ch) => allowed[ch as keyof Castling]).join("") || "-";
  const fen = [placement, turn, rights, ep, half, full].join(" ");

  const c = new Chess(fen, { skipValidation: true });
  const waiting = turn === "w" ? "b" : "w";
  const king = Object.keys(board).find((sq) => board[sq] === waiting + "K") as Square;
  if (c.isAttacked(king, turn as "w" | "b")) {
    const who = waiting === "w" ? "White" : "Black";
    return { ok: false, error: `${who} is in check, but it's not ${who}'s turn. Change the side to move or the pieces.` };
  }
  return { ok: true, fen: c.fen() };
}

export function readPlacement(placement: string): Placement {
  const out: Placement = {};
  placement.split("/").forEach((row, i) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) f += Number(ch);
      else {
        out[`${FILES[f]}${8 - i}`] = (ch === ch.toUpperCase() ? "w" : "b") + ch.toUpperCase();
        f++;
      }
    }
  });
  return out;
}

export function writePlacement(board: Placement): string {
  const rows: string[] = [];
  for (let rank = 8; rank >= 1; rank--) {
    let row = "";
    let empty = 0;
    for (const file of FILES) {
      const p = board[`${file}${rank}`];
      if (!p) {
        empty++;
        continue;
      }
      if (empty) row += empty;
      empty = 0;
      row += p[0] === "w" ? p[1] : p[1].toLowerCase();
    }
    rows.push(row + (empty ? empty : ""));
  }
  return rows.join("/");
}

/** Which castling rights the pieces allow: king and rook still on their first squares. */
export function allowedCastling(board: Placement): Castling {
  return {
    K: board.e1 === "wK" && board.h1 === "wR",
    Q: board.e1 === "wK" && board.a1 === "wR",
    k: board.e8 === "bK" && board.h8 === "bR",
    q: board.e8 === "bK" && board.a8 === "bR",
  };
}

export function setupFromFen(fen: string): Setup {
  const [placement, turn, castling] = fen.split(" ");
  const has = (ch: string) => castling?.includes(ch) ?? false;
  return {
    placement: readPlacement(placement),
    turn: turn === "b" ? "b" : "w",
    castling: { K: has("K"), Q: has("Q"), k: has("k"), q: has("q") },
  };
}

/** The FEN for the editor's position (not yet checked). Rights the pieces don't allow are left out. */
export function setupToFen(s: Setup): string {
  const allowed = allowedCastling(s.placement);
  const rights = (["K", "Q", "k", "q"] as const).filter((r) => s.castling[r] && allowed[r]).join("") || "-";
  return `${writePlacement(s.placement)} ${s.turn} ${rights} - 0 1`;
}

/** A PGN of moves (SAN) played from a position, with the FEN header when it isn't the usual start. */
export function linePgn(startFen: string, sans: string[]): string {
  const c = new Chess(startFen);
  for (const san of sans) c.move(san);
  c.setHeader("White", "White");
  c.setHeader("Black", "Black");
  c.setHeader("Event", "Analysis board");
  return c.pgn();
}
