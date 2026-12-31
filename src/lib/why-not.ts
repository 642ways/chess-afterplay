import { Chess } from "chess.js";
import { baseClass } from "./classify";
import { play } from "./line";
import { uciToSan } from "./pgn";
import { materialOf, moveReason } from "./reasons";
import { colorName, describeScore, other, winFor } from "./score";
import type { GameMove, PositionEval } from "./types";

/*
 * "Why not?" about a move you try on the board: what goes wrong with it, with the reasons of a
 * review, or that nothing does.
 */

export interface WhyNot {
  good: boolean; // there is nothing wrong with it
  text: string;
  better?: string; // the engine's choice, when the text names it
  reply?: { from: string; to: string }; // the other side's answer, for the arrow; missing when the point is another move of yours
}

const FINE = ["best", "excellent", "good"];
const GOES_ON = 3; // moves of the engine's answer to show when nothing falls at once

/** The move as in a game's list, or undefined when it can't be played. */
export function moveIn(fen: string, uci: string): GameMove | undefined {
  try {
    const m = new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    return { ply: 1, san: m.san, uci: m.lan, from: m.from, to: m.to, color: m.color, fenBefore: fen, fenAfter: m.after, captured: m.captured, promotion: m.promotion };
  } catch {
    return undefined;
  }
}

/** before and after: the positions around the move. prev: the move just before it, when there is one. */
export function whyNot(uci: string, before: PositionEval, after: PositionEval, prev?: GameMove): WhyNot {
  const move = moveIn(before.fen, uci)!;
  const { san, color } = move;
  const best = before.lines[0]?.pv[0];
  const bestSan = best && best !== uci ? uciToSan(before.fen, best) : undefined;
  const nothing = `Nothing is wrong with ${san}.`;
  if (san.endsWith("#")) return { good: true, text: `${nothing} It is checkmate.` };
  if (!bestSan) return { good: true, text: `${nothing} It is the engine's first choice.` };

  const cls = baseClass(Math.max(0, winFor(before.score, color) - winFor(after.score, color)), false);
  if (cls === "excellent") return { good: true, better: bestSan, text: `${nothing} It is about as good as ${bestSan}, the engine's choice.` };
  if (FINE.includes(cls)) return { good: true, better: bestSan, text: `${san} is fine. ${bestSan} is only a little better.` };

  const reason = moveReason(move, before, after, prev);
  const stronger = ` ${bestSan} is stronger${reason.better ? `: ${reason.better}` : ""}.`;
  if (after.score.kind === "over") return { good: false, better: bestSan, text: `${san} ends the game in a draw.${stronger}` };

  const pv = after.lines[0]?.pv ?? [];
  const reply = pv[0] ? { from: pv[0].slice(0, 2), to: pv[0].slice(2, 4) } : undefined;
  if (reason.text) return { good: false, better: bestSan, text: `${reason.text}${stronger}`, reply };
  const [was, is] = [before, after].map((p) => describeScore(p.score, color));
  const change = was === is ? `The position gets worse for ${colorName(color)}.` : `The position was ${was} and is then ${is}.`;
  if (reason.why === "missed-mate") return { good: false, better: bestSan, text: `It lets a checkmate go.${stronger}` };
  if (reason.better) return { good: false, better: bestSan, text: `${change}${stronger}` };
  const line = play(after.fen, pv.slice(0, GOES_ON)).map((m) => m.san);
  const goes = line.length ? ` It could go on ${line.join(" ")}.` : ` ${colorName(other(color))} gets the better game.`;
  const calm = materialOf(after.fen, after.lines[0]) < 1 ? "Nothing is lost at once. " : "";
  return { good: false, better: bestSan, text: `${calm}${change}${goes}${stronger}`, reply };
}
