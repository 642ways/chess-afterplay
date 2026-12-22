import { Chess, type Color as ChessColor, type Move, type Square } from "chess.js";
import { PIECE_NAME, play, VALUE } from "./line";
import { colorName, other } from "./score";
import type { GameMove, PositionEval } from "./types";

/*
 * Reasons that aren't about material: a piece chased away, a king without cover, the
 * center, a passed pawn. Each needs the engine's own next moves to show it,
 * and the better move to avoid it. Otherwise nothing is said.
 */

export type PositionalWhy = "king" | "chased" | "space" | "passer";

export interface Positional {
  why: PositionalWhy;
  text?: string; // what the move allows, as a sentence
  better?: string; // what the better move does, to follow "d4 was stronger: "
}

const SMALL = 1.5; // pawns: the most that a bit of space can explain

/** Why the move was worse, when nothing is won or lost. drop: pawns of evaluation lost. */
export function positionalReason(move: GameMove, before: PositionEval, after: PositionEval, drop: number): Positional | null {
  const best = play(before.fen, before.lines[0]?.pv ?? []);
  const reply = play(after.fen, after.lines[0]?.pv ?? []);
  if (!best[0] || !reply[0]) return null;
  const them = colorName(other(move.color));
  // Blamed only for what the better move avoids, and missed only if it can't simply be played next.
  const avoided = best[1]?.lan !== reply[0].lan;
  const gone = reply[1]?.lan !== best[0].lan;

  if (drop <= 8) {
    const cover = coverOf(move);
    if (cover && checks(reply) >= 1 && checks(best.slice(1)) === 0) {
      return { why: "king", text: `It weakens the pawns in front of the king, and ${them} can use that: ${upToCheck(reply)}.` };
    }
    if (avoided && checks(reply) >= 2 && checks(best.slice(1)) === 0 && queens(after.fen)) {
      return { why: "king", text: `It lets ${them} go after the king, starting with ${reply[0].san}.` };
    }
    if (checks(best) >= 2 && checks(reply.slice(1)) === 0 && queens(before.fen)) return { why: "king", better: "it goes after the king" };
  }
  if (drop <= 4) {
    const chased = avoided ? chase(reply) : null;
    if (chased) {
      return {
        why: "chased",
        text:
          chased.square === move.to
            ? `The ${PIECE_NAME[chased.type]} can't stay on ${move.to}: ${them} attacks it with ${reply[0].san}.`
            : `It lets ${them} gain time by attacking the ${PIECE_NAME[chased.type]} on ${chased.square} with ${reply[0].san}.`,
      };
    }
  }
  if (drop > 2.5) return null;

  if (givesUpCastling(move) && queens(after.fen)) return { why: "king", text: "It gives up castling, so the king stays in the middle." };
  if (gone && best[0].san.startsWith("O-O") && queens(before.fen)) return { why: "king", better: "it brings the king to safety" };
  if (avoided) {
    if (passer(reply)) return { why: "passer", text: `It lets ${them} push the passed pawn to ${reply[0].to}.` };
    if (drop <= SMALL && center(reply[0])) return { why: "space", text: `It lets ${them} take space in the center with ${reply[0].san}.` };
  }
  if (gone) {
    const hit = chase(best);
    if (hit) return { why: "chased", better: `it gains time by attacking the ${PIECE_NAME[hit.type]} on ${hit.square}` };
    if (passer(best)) return { why: "passer", better: "it pushes the passed pawn" };
    if (drop <= SMALL && center(best[0])) return { why: "space", better: "it takes space in the center" };
  }
  return null;
}

/** A check by the side that starts the line. One that takes a piece is about the piece. */
const isCheck = (m: Move, i: number) => i % 2 === 0 && /[+#]$/.test(m.san) && VALUE[m.captured ?? "p"] < 3;
/** How many of its first three moves are checks. */
const checks = (moves: Move[]) => moves.slice(0, 5).filter(isCheck).length;
const upToCheck = (moves: Move[]) => moves.slice(0, moves.findIndex(isCheck) + 1).map((m) => m.san).join(" ");
const queens = (fen: string) => /q/.test(fen.split(" ")[0]) && /Q/.test(fen.split(" ")[0]);

const kingOf = (c: Chess, color: ChessColor) => c.findPiece({ type: "k", color })[0];

/** A pawn moved away from in front of its own castled king. */
function coverOf(move: GameMove): boolean {
  const c = new Chess(move.fenBefore);
  if (c.get(move.from as Square)?.type !== "p" || !queens(move.fenBefore)) return false;
  const king = kingOf(c, move.color);
  const home = move.color === "w" ? "1" : "8";
  if (king[1] !== home || "de".includes(king[0])) return false;
  return Math.abs(king.charCodeAt(0) - move.from.charCodeAt(0)) <= 1 && Math.abs(+move.from[1] - +home) <= 2;
}

function givesUpCastling(move: GameMove): boolean {
  if (move.san.startsWith("O-O")) return false;
  const rights = (fen: string) => fen.split(" ")[2].replace(move.color === "w" ? /[^KQ]/g : /[^kq]/g, "").length;
  return rights(move.fenBefore) > 0 && rights(move.fenAfter) === 0;
}

/** The piece the first move attacks, when the second move has to take it away. */
function chase(moves: Move[]): { type: string; square: string } | null {
  const [hit, away] = moves;
  if (!away || away.captured || hit.captured || away.piece === "k" || away.piece === "p" || /[+#]/.test(hit.san)) return null;
  const c = new Chess(hit.after);
  const square = away.from;
  if (!c.attackers(square, hit.color).includes(hit.to)) return null;
  const threatened = (d: Chess) => {
    const by = d.attackers(square, hit.color);
    if (!by.length) return false;
    return d.attackers(square, away.color).length === 0 || by.some((s) => VALUE[d.get(s)!.type] < VALUE[away.piece] && d.get(s)!.type !== "k");
  };
  return threatened(c) && !threatened(new Chess(hit.before)) ? { type: away.piece, square } : null;
}

/** A pawn move to the four middle squares while the opening is still on. */
function center(m: Move): boolean {
  return m.piece === "p" && !m.captured && ["d4", "e4", "d5", "e5"].includes(m.to) && +m.before.split(" ")[5] <= 20 && queens(m.before);
}

/** A passed pawn stepping to its fifth rank or further, and not taken there. */
function passer([m, next]: Move[]): boolean {
  if (next?.to === m.to) return false;
  if (m.piece !== "p" || m.captured || m.promotion) return false;
  const [f, r] = [m.to.charCodeAt(0), +m.to[1]];
  const up = m.color === "w" ? 1 : -1;
  if ((m.color === "w" ? r : 9 - r) < 5) return false;
  return new Chess(m.after)
    .board()
    .flat()
    .every((p) => !p || p.type !== "p" || p.color === m.color || Math.abs(p.square.charCodeAt(0) - f) > 1 || (+p.square[1] - r) * up <= 0);
}
