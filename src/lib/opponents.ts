import { Chess } from "chess.js";
import { sansOf, type HabitGame } from "./habits";
import type { Color } from "./types";

/*
 * A bot that opens like the people you really play: the replies they chose in your own games, from
 * the ones the habits page read. When your games run out, the bot goes on by itself.
 */

export interface Reply {
  san: string;
  games: number;
}

const ENOUGH = 3; // games that got to a position, before their moves say what people do there
const DEEPEST = 40; // moves of both sides together; games that are still the same by then are copies

/** Your games with this color from the usual start. */
export const gamesAs = (games: HabitGame[], you: Color): HabitGame[] => games.filter((g) => g.color === you && !g.startFen);

/** The moves of each side, whatever their order: nearly always the same position. */
export function keyOf(sans: string[]): string {
  const side = (n: number) => sans.filter((_, i) => i % 2 === n).map((s) => s.replace(/[+#]$/, "")).sort().join(" ");
  return `${side(0)}|${side(1)}`;
}

/** What your opponents played after these moves, the most common first. */
export function repliesTo(games: HabitGame[], you: Color, sans: string[]): Reply[] {
  const n = sans.length;
  if (n > DEEPEST) return [];
  const key = keyOf(sans);
  const counts = new Map<string, number>();
  for (const g of gamesAs(games, you)) {
    const moves = sansOf(g);
    if (moves.length > n && keyOf(moves.slice(0, n)) === key) counts.set(moves[n], (counts.get(moves[n]) ?? 0) + 1);
  }
  if (!counts.size) return [];
  const c = new Chess();
  for (const san of sans) c.move(san);
  const legal = new Set(c.moves());
  return [...counts]
    .filter(([san]) => legal.has(san))
    .map(([san, games]) => ({ san, games }))
    .sort((a, b) => b.games - a.games);
}

const total = (replies: Reply[]) => replies.reduce((sum, r) => sum + r.games, 0);

/** One of them, the common ones more often; null when too few games got here. */
export function pickReply(replies: Reply[], random: () => number = Math.random): string | null {
  if (total(replies) < ENOUGH) return null;
  let left = random() * total(replies);
  return (replies.find((r) => (left -= r.games) < 0) ?? replies[0]).san;
}

/**
 * About the bot's last move: how many of your games went that way, or that they end here. Empty when there is nothing to say.
 * foe: whose games these are, when the bot opens like one opponent (asFoe in scout.ts).
 */
export function noteOf(games: HabitGame[], you: Color, sans: string[], foe?: string): string {
  const replies = repliesTo(games, you, sans.slice(0, -1));
  const all = total(replies);
  if (all >= ENOUGH) {
    const same = replies.find((r) => r.san === sans.at(-1))?.games ?? 0;
    if (!same) return "";
    if (foe) return `${foe} played this in ${same === all ? `all ${all}` : `${same} of ${all}`} games.`;
    return same === all ? `All ${all} of your games went this way.` : `${same} of your ${all} games went this way.`;
  }
  const before = sans.length >= 3 ? total(repliesTo(games, you, sans.slice(0, -3))) : 0;
  return before >= ENOUGH ? `${foe ? `${foe}'s` : "Your"} games end here: from now on the bot plays its own moves.` : "";
}
