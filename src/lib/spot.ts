import { Chess } from "chess.js";
import type { HabitGame } from "./habits";
import { START_FEN } from "./position";
import { isStartFen, readOwnLines, type TrainLine } from "./trainer";
import type { ParsedGame } from "./types";

/*
 * Playing on against a bot from a move in your own game that went wrong, or from the position on
 * the analysis board. It works like an opening line: the moves up to there are played for you, and
 * then it's your turn. The browser keeps the last one you chose of each.
 */

export const SPOT_KEY = "afterplay:play-spot";
export const SPOT_ID = "your-game";
export const BOARD_KEY = "afterplay:play-board";
export const BOARD_ID = "your-board";

/** The moves up to a position, where you play the side to move. Null for the usual start, and when the game is over there. */
function lineTo(startFen: string, sans: string[], id: string, opening: string, name: string): TrainLine | null {
  const usual = startFen === START_FEN;
  if (usual && !sans.length) return null;
  if (!isStartFen(startFen)) return null; // a PGN can begin from an impossible position
  const c = new Chess(startFen);
  for (const san of sans) c.move(san);
  if (c.isGameOver()) return null;
  return { id, opening, name, side: c.turn(), sans, notes: {}, plan: "", own: true, ...(!usual && { startFen }) };
}

/** The game up to just before this move, or null when there is nothing to play on from. */
export function spotLine(game: ParsedGame, ply: number, label: string): TrainLine | null {
  if (!game.moves[ply - 1]) return null;
  return lineTo(game.startFen, game.moves.slice(0, ply - 1).map((m) => m.san), SPOT_ID, "Your games", `Your game, before ${label}`);
}

/** One of your past games (from the habits page), up to just before a move that cost you. */
export function pastLine(g: HabitGame, { ply, san }: { ply: number; san: string }): TrainLine | null {
  const label = `${Math.ceil(ply / 2)}${ply % 2 ? "." : "..."} ${san}`; // as the habits page counts it
  return lineTo(g.startFen ?? START_FEN, g.moves.split(" ").slice(0, ply - 1), SPOT_ID, "Your games", `Your game against ${g.opponent}, before ${label}`);
}

/** The position on the analysis board, or null when there is nothing to play on from. */
export const boardLine = (startFen: string, sans: string[]) => lineTo(startFen, sans, BOARD_ID, "Analysis board", "Your position from the analysis board");

/** The saved one, as a list of at most one line. */
export function readSpot(raw: string | null, id = SPOT_ID): TrainLine[] {
  return readOwnLines(raw === null ? null : `[${raw}]`).map((l) => {
    const { plan } = JSON.parse(raw!) as { plan?: unknown }; // your middlegame's (middlegame.ts); your own lines have none
    return { ...l, id, plan: typeof plan === "string" ? plan : "" };
  });
}
