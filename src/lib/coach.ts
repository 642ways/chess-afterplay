import { Chess } from "chess.js";
import { baseClass } from "./classify";
import { VALUE } from "./line";
import { ideaOf, moveReason } from "./reasons";
import { winFor } from "./score";
import { threatOf } from "./threat";
import { fenAt } from "./trainer";
import type { EngineLine, GameMove, PositionEval } from "./types";

/*
 * The coach in a game against a bot: it looks at your move before the bot answers, and speaks up
 * when the review would call it a blunder. The reasons are the review's own.
 *
 * It also knows a big moment: something can be won or lost right now. It says so while you think,
 * but not what it is, and it stops a quick move there that isn't a good one.
 */

/** Quick enough not to hold up the game, deep enough to see what a move loses. */
export const COACH = { depth: 14, multiPv: 1, maxMs: 1200 };

/** For what the bot would do with a free move: only the big things count, so a short look is enough. */
export const DANGER = { depth: 12, multiPv: 1, maxMs: 500 };

const QUICK_MS = 5000; // a move faster than this wasn't thought about much
const BIG = 2; // in pawns: more than a loose pawn
const LOST = 10; // win chance from which nothing changes much any more
const WON = 90; // the same on the good side, when even a free move for the bot leaves you there

export interface Warning {
  title: string;
  text: string;
  reply?: { from: string; to: string }; // what the other side does about it, for the arrow
}

function gameMove(sans: string[], at: number, startFen?: string): GameMove | undefined {
  if (at < 0) return undefined;
  const fenBefore = fenAt(sans, at, startFen);
  const m = new Chess(fenBefore).move(sans[at]);
  return {
    ply: at + 1,
    san: m.san,
    uci: m.lan,
    from: m.from,
    to: m.to,
    color: m.color,
    fenBefore,
    fenAfter: m.after,
    captured: m.captured,
    promotion: m.promotion,
  };
}

/** Whether you can win something here, or lose it when you don't look. threat: the position with the bot to move (passTurn), null in check. */
export function isBig(sans: string[], before: PositionEval, threat: PositionEval | null, startFen?: string): boolean {
  const c = new Chess(before.fen);
  const me = c.turn();
  if (c.moves().length < 2 || winFor(before.score, me) < LOST || (threat && winFor(threat.score, me) > WON)) return false;
  const last = gameMove(sans, sans.length - 1, startFen);
  if (last?.captured && before.lines[0]?.pv[0]?.slice(2, 4) === last.to) return false; // everyone sees taking back
  const big = (fen: string, line: EngineLine | undefined, owed = 0) => {
    const idea = ideaOf(fen, line, owed);
    return !!idea && (idea.kind === "mate" || idea.gain >= BIG);
  };
  if (big(before.fen, before.lines[0], last?.captured ? VALUE[last.captured] : 0)) return true;
  return !!threat && !!threatOf(before.fen, threat.lines[0])?.real && big(threat.fen, threat.lines[0]);
}

/** Whether the last of these moves is the best one, or close enough to it. */
export function isGood(sans: string[], before: PositionEval, after: PositionEval, startFen?: string): boolean {
  const move = gameMove(sans, sans.length - 1, startFen)!;
  if (before.lines[0]?.pv[0] === move.uci) return true;
  return ["excellent", "good"].includes(baseClass(winFor(before.score, move.color) - winFor(after.score, move.color), false));
}

/** Stops the last of these moves when it was a quick one in a big moment, and not a good one. ms: how long you thought. */
export function tooQuick(sans: string[], before: PositionEval, after: PositionEval, ms: number, startFen?: string): Warning | null {
  if (ms >= QUICK_MS || isGood(sans, before, after, startFen)) return null;
  const seconds = Math.max(1, Math.round(ms / 1000));
  return {
    title: "Wait: this is a big moment",
    text: `You moved after ${seconds} ${seconds === 1 ? "second" : "seconds"}. Something can be won or lost here. Look at every check and capture first, yours and the bot's.`,
  };
}

/** What to say about the last of these moves, or null when it is fine. before and after: the positions around it. */
export function warnAbout(sans: string[], before: PositionEval, after: PositionEval, startFen?: string): Warning | null {
  const move = gameMove(sans, sans.length - 1, startFen)!;
  const loss = winFor(before.score, move.color) - winFor(after.score, move.color);
  if (before.lines[0]?.pv[0] === move.uci || baseClass(loss, false) !== "blunder") return null;

  const reason = moveReason(move, before, after, gameMove(sans, sans.length - 2, startFen));
  // Nothing is lost at once, but a chance is. Finding it is yours to do, so this doesn't say where it is.
  if (reason.why.startsWith("missed")) {
    return {
      title: "There is something much better",
      text:
        reason.why === "missed-mate"
          ? `You can force checkmate here, and ${move.san} lets it go. Look for checks first.`
          : `You can win something here, and ${move.san} lets it go. Look at your checks and captures first.`,
    };
  }
  const uci = after.lines[0]?.pv[0];
  return {
    title: `Careful: ${move.san} is a big mistake`,
    text: reason.text?.replace(/^It lets (White|Black) /, "It lets the bot ") ?? `The bot gets a much better position${reason.reply ? ` after ${reason.reply}` : ""}.`,
    reply: uci ? { from: uci.slice(0, 2), to: uci.slice(2, 4) } : undefined,
  };
}
