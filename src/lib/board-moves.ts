/*
 * What changes on the board from one position to the next, for the pieces that glide there,
 * and what is missing from it, for the pieces taken.
 */

const FILES = "abcdefgh";

/** The pieces by square, as in a FEN: "e1" -> "K". */
function squares(fen: string): Map<string, string> {
  const out = new Map<string, string>();
  fen.split(" ")[0].split("/").forEach((row, i) => {
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) f += Number(ch);
      else out.set(`${FILES[f++]}${8 - i}`, ch);
    }
  });
  return out;
}

export interface Slide {
  from: string;
  to: string;
}

/** How many moves were played, by the counter in the FEN. */
const ply = (fen: string) => {
  const parts = fen.split(" ");
  return Number(parts[5]) * 2 + (parts[1] === "b" ? 1 : 0);
};
const isPawn = (p: string) => p.toLowerCase() === "p";
const isWhite = (p: string) => p === p.toUpperCase();

/**
 * The pieces that moved between two positions a move apart, or two when nothing was taken. Empty for anything
 * else, like a jump through the game: that is shown at once.
 */
export function slides(before: string, after: string): Slide[] {
  if (Math.abs(ply(after) - ply(before)) > 2) return [];
  const [a, b] = [squares(before), squares(after)];
  const left = [...a].filter(([sq, p]) => b.get(sq) !== p);
  const came = [...b].filter(([sq, p]) => a.get(sq) !== p);
  // Castling is the most a move changes: two squares left and two reached.
  if (left.length > 2 || came.length > 2) return [];
  const out: Slide[] = [];
  for (const [to, piece] of came) {
    // A pawn that became another piece, or that piece turning back into the pawn.
    const other = ([, p]: [string, string]) => isWhite(p) === isWhite(piece) && (isPawn(p) || isPawn(piece));
    const from = left.find(([, p]) => p === piece) ?? left.find(other);
    if (from) out.push({ from: from[0], to });
  }
  // One piece to two squares: these are two different moves in the same position.
  return new Set(out.map((s) => s.from)).size < out.length ? [] : out;
}

const POINTS = { p: 1, n: 3, b: 3, r: 5, q: 9 };
export type Taken = keyof typeof POINTS;
const KINDS = Object.keys(POINTS) as Taken[]; // small pieces first

/**
 * The pieces White (w) and Black (b) have taken, and White's lead in points (negative: Black's).
 * It takes every position from the start: the last one alone can't tell a queen that was never taken from a new one.
 */
export function taken(path: string[]): { w: Taken[]; b: Taken[]; lead: number } {
  const counts = path.map((fen) => {
    const board = fen.split(" ")[0];
    return (color: "w" | "b", k: Taken) => board.split(color === "w" ? k.toUpperCase() : k).length - 1;
  });
  const lost = (color: "w" | "b") => {
    const total = { p: 0, n: 0, b: 0, r: 0, q: 0 };
    for (let i = 1; i < counts.length; i++) {
      let promoted = 0;
      for (const k of ["q", "r", "b", "n", "p"] as const) {
        const gone = counts[i - 1](color, k) - counts[i](color, k);
        if (k === "p") total.p += Math.max(0, gone - promoted);
        else if (gone > 0) total[k] += gone;
        else promoted -= gone;
      }
    }
    return KINDS.flatMap((k) => Array<Taken>(total[k]).fill(k));
  };
  const now = counts[counts.length - 1];
  const lead = KINDS.reduce((sum, k) => sum + (now("w", k) - now("b", k)) * POINTS[k], 0);
  return { w: lost("b"), b: lost("w"), lead };
}
