import { Chess } from "chess.js";

/*
 * The clock in a game against a bot. The engine answers at once, so the bot is given a thinking
 * time like a person's, and that comes off its clock: short for a move that plays itself, longer
 * when there is a lot going on, and less and less as its time runs out.
 */

export const TIMES = [
  { id: "none", label: "None", base: 0, inc: 0 },
  { id: "5", label: "5 min", base: 300_000, inc: 0 },
  { id: "10", label: "10 min", base: 600_000, inc: 0 },
  { id: "15+10", label: "15 | 10", base: 900_000, inc: 10_000 },
] as const;

export type TimeId = (typeof TIMES)[number]["id"];

const MIN_MS = 500; // long enough to see your own move land
const MAX_MS = 20_000; // longer than this is only waiting
const MOVES_LEFT = 38; // the time is shared out as if this many moves were still to come

export function thinkTime({
  fen,
  takesBack,
  left,
  inc,
  random = Math.random,
}: {
  fen: string;
  takesBack: boolean; // your last move took something, and the bot can take back
  left: number; // ms on its clock
  inc: number; // ms added after a move
  random?: () => number;
}): number {
  const c = new Chess(fen);
  const moves = c.moves({ verbose: true });
  const captures = moves.filter((m) => m.captured).length;
  const effort =
    moves.length <= 1 || takesBack
      ? 0.2
      : c.moveNumber() <= 6
        ? 0.3
        : Math.min(1.7, 0.45 + moves.length / 60 + captures / 8);
  const share = left / MOVES_LEFT + inc * 0.7;
  const ms = share * effort * (0.6 + random() * 0.8);
  return Math.round(Math.min(left, Math.max(MIN_MS, Math.min(ms, MAX_MS))));
}

/** "4:05", and "0:09.4" in the last twenty seconds. */
export function clockText(ms: number): string {
  const left = Math.max(0, ms);
  const two = (n: number) => String(n).padStart(2, "0");
  if (left < LOW_MS) {
    const tenths = Math.floor(left / 100);
    return `0:${two(Math.floor(tenths / 10))}.${tenths % 10}`;
  }
  const s = Math.ceil(left / 1000);
  return `${Math.floor(s / 60)}:${two(s % 60)}`;
}

export const LOW_MS = 20_000;
