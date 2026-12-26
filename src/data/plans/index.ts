import type { Plan, Theme } from "@/lib/plans";
import { ATTACK } from "./attack";
import { CENTER } from "./center";
import { PAWNS } from "./pawns";
import { PIECES } from "./pieces";
import { STOP } from "./stop";
import { TRADES } from "./trades";

/*
 * The middlegame trainer's positions, one file for each theme. The first plan in each is the best one.
 * Every plan was scored with Stockfish (depth 16 and 17): the best is the engine's first choice,
 * close to it, or wins just as surely, and each of the others came out at least a third of a pawn worse.
 * Ids are the keys of saved results: don't change them.
 */

export const THEMES: Theme[] = [
  { id: "attack", name: "Attack the king", tip: "Attack when you have more pieces near the king than your opponent has defenders." },
  { id: "center", name: "Break in the center", tip: "Look for the pawn push that opens the game for your pieces." },
  { id: "pieces", name: "Improve your pieces", tip: "Not sure what to do? Find your worst piece and give it a better square." },
  { id: "pawns", name: "Weak pawns", tip: "A pawn that no other pawn can protect is a target. Attack theirs, look after yours." },
  { id: "trades", name: "Make the right trades", tip: "Before you trade, ask who is happier once both pieces are gone." },
  { id: "stop", name: "Stop their plan", tip: "Every move, ask what your opponent wants to do next." },
];

export const PLANS: Plan[] = [...ATTACK, ...CENTER, ...PIECES, ...PAWNS, ...TRADES, ...STOP];
