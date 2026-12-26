import { Chess } from "chess.js";
import { baseClass } from "./classify";
import { moveReason } from "./reasons";
import { winFor } from "./score";
import { fenAt } from "./trainer";
import type { GameMove, PositionEval } from "./types";

/*
 * The coach in a game against a bot: it looks at your move before the bot answers, and speaks up
 * when the review would call it a blunder. The reasons are the review's own.
 */

/** Quick enough not to hold up the game, deep enough to see what a move loses. */
export const COACH = { depth: 14, multiPv: 1, maxMs: 1200 };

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
