import { START_FEN } from "./position";
import { readOwnLines, type TrainLine } from "./trainer";
import type { ParsedGame } from "./types";

/*
 * Playing on against a bot from a move in your own game that went wrong. It works like an opening
 * line: the moves before the mistake are played for you, and then it's your turn. The browser keeps
 * the last one you chose.
 */

export const SPOT_KEY = "afterplay:play-spot";
export const SPOT_ID = "your-game";

/** The game up to just before this move, or null when there is nothing to play for you or it began from another position. */
export function spotLine(game: ParsedGame, ply: number, label: string): TrainLine | null {
  const move = game.moves[ply - 1];
  if (!move || ply < 2 || game.startFen !== START_FEN) return null;
  const sans = game.moves.slice(0, ply - 1).map((m) => m.san);
  return { id: SPOT_ID, opening: "Your games", name: `Your game, before ${label}`, side: move.color, sans, notes: {}, plan: "", own: true };
}

/** The saved one, as a list of at most one line. */
export const readSpot = (raw: string | null): TrainLine[] => readOwnLines(raw === null ? null : `[${raw}]`).map((l) => ({ ...l, id: SPOT_ID }));
