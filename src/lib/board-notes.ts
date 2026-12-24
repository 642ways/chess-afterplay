import { Chess } from "chess.js";
import { passTurn } from "./threat";

/*
 * Things pointed out on the board: the moves and squares that a text names, and the
 * arrows and marks you draw yourself.
 */

/** An arrow, or a marked square when both ends are the same. */
export interface Shape {
  from: string;
  to: string;
}

/** A piece of a text: plain words, or a name with what it stands for on the board. */
export type Part = string | { name: string; shape: Shape };

export const isMark = (s: Shape) => s.from === s.to;
export const sameShape = (a: Shape, b: Shape) => a.from === b.from && a.to === b.to;

/** Adds a shape, or takes it away when it is already there. */
export function toggleShape(shapes: Shape[], s: Shape): Shape[] {
  const rest = shapes.filter((x) => !sameShape(x, s));
  return rest.length < shapes.length ? rest : [...shapes, s];
}

const NAME = /\b(?:O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8]|[a-h][1-8])(?:=[QRBN])?(?!\w)[+#]?/g;
const bare = (san: string) => san.replace(/[+#]$/, "");

/** "e4" is a square in "the pawn on e4" and a move in "start with e4". This is what comes before a move. */
const BEFORE_MOVE = /(?:^|[.:!?]\s+|\b(?:with|after|is|was|then|plays?|played|preferred|comes)\s+)$/i;

/**
 * Splits a text at the moves and squares it names. A move is looked up in the given
 * positions, in order, then as the next one of the line the text is following. A move
 * that fits nowhere still points at its square.
 * first: moves known to belong to a certain position, whatever else they fit.
 */
export function namesIn(text: string, fens: string[], first?: { fen: string; sans: string[] }): Part[] {
  const parts: Part[] = [];
  let end = 0; // of the last name
  let after: string | null = null; // the position after the last move named

  for (const m of text.matchAll(NAME)) {
    const name = m[0];
    const san = bare(name);
    const gap = text.slice(end, m.index);
    const dots = gap.endsWith("...");
    const next: boolean = after !== null && /^\s+$/.test(gap); // moves one after the other
    const square = /[a-h][1-8]/.exec(san.slice(-4))?.[0];
    const move = !/^[a-h][1-8]$/.test(san) || dots || next || BEFORE_MOVE.test(text.slice(0, m.index));

    let hit: { from: string; to: string; after: string } | null = null;
    if (move) {
      const known = first?.sans.some((s) => bare(s) === san) ? [first.fen] : [];
      const loose = after !== null ? [after, passTurn(after)] : [];
      const tries: (string | null)[] = [...(next ? [after] : []), ...known, ...fens, ...loose, ...fens.map(passTurn)];
      for (const fen of tries) {
        if (!fen || (dots && fen.split(" ")[1] !== "b")) continue; // "...d5" is always Black's
        hit = new Chess(fen).moves({ verbose: true }).find((x) => bare(x.san) === san) ?? null;
        if (hit) break;
      }
    }
    after = hit?.after ?? null;
    const shape = hit ? { from: hit.from, to: hit.to } : square ? { from: square, to: square } : null;
    if (!shape) continue; // castling that isn't possible: just words
    if (gap) parts.push(gap);
    parts.push({ name, shape });
    end = m.index + name.length;
  }
  if (end < text.length) parts.push(text.slice(end));
  return parts;
}
