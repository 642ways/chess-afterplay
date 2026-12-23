import { Chess } from "chess.js";
import { uciToSan } from "./pgn";
import { play } from "./line";
import { ideaOf, phrase } from "./reasons";
import { colorName, other } from "./score";
import type { EngineLine } from "./types";

/*
 * What the opponent wants to do: the engine looks at the position as if the side to move
 * had passed. Whatever the other side wins then is the threat.
 */

export interface Threat {
  real: boolean; // something is lost if nothing is done about it
  text: string;
  move?: { from: string; to: string }; // the arrow, for a real threat
  target?: string; // the square of what would be lost, when it is one piece
}

/** The position with the other side to move. Null in check, and when the game is over: nobody can pass there. */
export function passTurn(fen: string): string | null {
  const c = new Chess(fen);
  if (c.isCheck() || c.moves().length === 0) return null;
  const [board, turn, castling, , , num] = fen.split(" ");
  return [board, turn === "w" ? "b" : "w", castling, "-", 0, turn === "w" ? num : Number(num) + 1].join(" ");
}

/** The threat in this position. line: the engine's best line after passTurn. Null when the game is over. */
export function threatOf(fen: string, line: EngineLine | undefined): Threat | null {
  const c = new Chess(fen);
  if (c.moves().length === 0) return null;
  const me = c.turn();
  if (c.isCheck()) return { real: false, text: `${colorName(me)} is in check, so that comes first.` };

  const them = colorName(other(me));
  const passed = passTurn(fen)!;
  const uci = line?.pv[0];
  const idea = ideaOf(passed, line);
  // A pawn some moves away is a plan, not a threat. Neither is a gain that starts with you giving something.
  const [one, two] = play(passed, line?.pv.slice(0, 2) ?? []);
  const later = idea?.kind === "later" && (idea.gain < 2 || (!one.captured && !!two?.captured));
  if (idea && uci && !later) {
    const says = phrase(idea, false);
    return {
      real: true,
      text: `${them} threatens ${idea.mateIn === 1 ? "" : "to "}${says}.`,
      move: { from: uci.slice(0, 2), to: uci.slice(2, 4) },
      target: idea.targets.find((t) => t.piece !== "k")?.square,
    };
  }
  const san = uci && uciToSan(passed, uci);
  return {
    real: false,
    text: `No threat here. ${them} isn't about to win material or force mate.${san ? ` With a free move, ${them} would play ${san}.` : ""}`,
  };
}
