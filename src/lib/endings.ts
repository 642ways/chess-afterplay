import { Chess } from "chess.js";
import { colorName, other } from "./score";
import type { Color, Score } from "./types";

/*
 * Endgame trainer: a won or drawn position to play out against the engine.
 * The positions are in src/data/endings.ts; the screen is EndgameTrainer.tsx.
 */

export interface Ending {
  id: string;
  group: string;
  name: string;
  /** The side to move is yours. */
  fen: string;
  goal: "win" | "hold";
  /** A win is played until mate, until a safe new queen, or until they only have a king. */
  until?: "mate" | "queen" | "pawn";
  task: string;
  how: string[]; // the method, step by step
  lesson: string;
}

export interface EndingGroup {
  id: string;
  name: string;
  tip: string;
}

/**
 * Where a win stops being a win, in centipawns. In these endings the engine's score is far above
 * this when the win is there and far below when it isn't: at depth 14 it told 1,200 random
 * king-and-pawn endings apart without a mistake (wins from 326, draws up to 128).
 */
const CUT = 200;
/** A draw held for this many of your moves counts as held. */
export const HOLD_MOVES = 12;

/** Where the browser keeps your results: ending id -> done without a slip or a hint. */
export const ENDINGS_KEY = "afterplay:endgames";

export const sideOf = (e: Ending): Color => new Chess(e.fen).turn();

export interface Over {
  ok: boolean;
  text: string;
}

export interface Place {
  fen: string;
  mine: boolean; // your turn
  last?: { from: string; to: string };
  over?: Over; // ended by the rules of chess
}

function play(e: Ending, sans: string[]): Chess {
  const c = new Chess(e.fen);
  for (const san of sans) c.move(san);
  return c;
}

/**
 * The position for the engine, without the count of moves since the last capture. With it, a mate
 * that takes a bit too long looks like a draw many moves before it is one.
 */
export const searchFen = (fen: string) => `${fen.split(" ").slice(0, 4).join(" ")} 0 1`;

/** The position after these moves. It needs all of them: a position that comes up three times is a draw. */
export function place(e: Ending, sans: string[]): Place {
  const c = play(e, sans);
  const last = c.history({ verbose: true }).at(-1);
  return {
    fen: c.fen(),
    mine: c.turn() === sideOf(e),
    last: last && { from: last.from, to: last.to },
    over: overOf(c, e),
  };
}

function overOf(c: Chess, e: Ending): Over | undefined {
  if (c.isCheckmate()) return c.turn() === sideOf(e) ? { ok: false, text: "That's checkmate against you." } : { ok: true, text: "Checkmate." };
  const why = c.isStalemate()
    ? `Stalemate: ${colorName(c.turn())} isn't in check but has no move.`
    : c.isInsufficientMaterial()
      ? "There aren't enough pieces left to give mate."
      : c.isThreefoldRepetition()
        ? "The same position came up three times."
        : c.isDrawByFiftyMoves()
          ? "Fifty moves went by without a capture or a pawn move."
          : null;
  if (!why) return undefined;
  return { ok: e.goal === "hold", text: `${why} That's a draw.` };
}

export type Verdict = { kind: "go" } | { kind: "slip"; text: string } | { kind: "done"; text: string };

/** What the engine's answer says about your last move. line: its search of the position after it. */
export function verdict(e: Ending, sans: string[], line: { score: Score; pv: string[] }): Verdict {
  const me = sideOf(e);
  const value = valueFor(line.score, me);
  if (value <= -CUT) return { kind: "slip", text: `After that, ${colorName(other(me))} wins.` };
  if (e.goal === "win" && value < CUT) return { kind: "slip", text: "After that it's only a draw, if the other side plays well." };

  const c = play(e, sans);
  const has = (color: Color, types: string) => c.board().flat().some((p) => p && p.color === color && types.includes(p.type));
  const them = other(me);
  if (e.goal === "hold") {
    if (!has(them, "p") && has(them, "q") && has(me, "q")) return { kind: "done", text: "You both have a queen now, and nobody can win." };
    if (!has(them, "pq")) return { kind: "done", text: "Their last pawn is gone, and they can't win without it." };
    if (sans.length >= 2 * HOLD_MOVES - 1) return { kind: "done", text: `You held it for ${HOLD_MOVES} moves. They can't make progress.` };
    return { kind: "go" };
  }
  const last = c.history({ verbose: true }).at(-1);
  if (e.until === "queen" && last?.promotion && line.pv[0]?.slice(2, 4) !== last.to) {
    return { kind: "done", text: `The pawn became a ${last.promotion === "q" ? "queen" : "new piece"}, and it's safe.` };
  }
  if (e.until !== "mate" && !has(them, "qrbnp") && has(me, "qr")) return { kind: "done", text: "They only have a king left. The rest is a basic checkmate." };
  return { kind: "go" };
}

/** The score in centipawns from one side, with a mate as a very big number. */
function valueFor(s: Score, side: Color): number {
  const white = s.kind === "cp" ? s.value : s.kind === "mate" ? Math.sign(s.value) * 10000 : s.result === "1-0" ? 10000 : s.result === "0-1" ? -10000 : 0;
  return side === "w" ? white : -white;
}
