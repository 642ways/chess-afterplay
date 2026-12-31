import type { BotGame } from "./bot-game";
import type { PastGame } from "./bot-record";

/*
 * The big moments of a game against a bot (coach.ts says which they are): how you handled them,
 * and how long you thought. Kept with the game, for the summary at its end and your record.
 */

export interface BigMoment {
  at: number; // how many moves were on the board when you had to choose
  ms: number; // how long you thought, the first time
  how: "first" | "later" | "missed"; // right the first time; after a hint, a warning or a step back; or not
}

/** The time for all the other moves. */
export interface Pace {
  moves: number;
  ms: number;
}

const LONGEST = 120_000; // more than that is a page left open, not thinking
const RECENT = 10; // games
const ENOUGH = 10; // moments, before a percentage says something

/** The game with this move of yours noted. The move itself may still be taken back. */
export function noteMove<G extends BotGame>(g: G, { at, ms, big, good, helped }: { at: number; ms: number; big: boolean; good: boolean; helped: boolean }): G {
  const time = Math.min(LONGEST, Math.round(ms));
  if (!big) return { ...g, pace: { moves: (g.pace?.moves ?? 0) + 1, ms: (g.pace?.ms ?? 0) + time } };
  const moments = g.moments ?? [];
  const before = moments.find((m) => m.at === at);
  if (!before) return { ...g, moments: [...moments, { at, ms: time, how: !good ? "missed" : helped ? "later" : "first" }] };
  return before.how === "missed" && good ? { ...g, moments: moments.map((m) => (m === before ? { ...m, how: "later" as const } : m)) } : g;
}

const seconds = (ms: number) => Math.max(1, Math.round(ms / 1000));
const average = (list: BigMoment[]) => seconds(list.reduce((s, m) => s + m.ms, 0) / list.length);
const secs = (n: number) => `${n} ${n === 1 ? "second" : "seconds"}`;

/** What to say at the end of a game; null when nothing big came up, or the coach was off. */
export function summaryOf(g: BotGame): { text: string; pace: string } | null {
  const list = g.moments ?? [];
  const n = list.length;
  if (!n) return null;
  const [first, later, missed] = (["first", "later", "missed"] as const).map((how) => list.filter((m) => m.how === how).length);
  const said = (k: number, verb: string, rest = "") => k > 0 && `${verb} ${n === 1 ? "it" : k === n ? (n === 2 ? "both" : `all ${n}`) : k}${rest}`;
  const parts = [said(first, "got", " right the first time"), said(later, "found", " with a second look"), said(missed, "missed")].filter((p) => p !== false);
  const text = parts.length < 2 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;

  const there = average(list);
  const other = g.pace?.moves ? seconds(g.pace.ms / g.pace.moves) : null;
  const pace = other === null ? `You thought for ${secs(there)}${n > 1 ? " on average" : ""}.` : `You thought for ${secs(there)}${n > 1 ? " on average" : ""} there, and ${other} on your other moves. ${there > other ? "That's the way: slow down when it matters." : "Give the big moments more time."}`;
  return { text: `There ${n === 1 ? "was 1 big moment" : `were ${n} big moments`}. You ${text}.`, pace };
}

/** How your last games compare with the ones before; null until there are enough moments. list: newest first. */
export function trendOf(list: PastGame[]): string | null {
  const games = list.map((p) => p.game.moments ?? []).filter((m) => m.length);
  const [now, before] = [games.slice(0, RECENT), games.slice(RECENT)].map((g) => g.flat());
  if (now.length < ENOUGH) return null;
  const right = (m: BigMoment[]) => m.filter((x) => x.how === "first").length;
  const share = (m: BigMoment[]) => Math.round((right(m) / m.length) * 100);
  const text = `In your last ${Math.min(RECENT, games.length)} games you got ${right(now)} of ${now.length} big moments right the first time (${share(now)}%), after ${secs(average(now))} on average.`;
  return before.length < ENOUGH ? text : `${text} Before that it was ${share(before)}%, after ${secs(average(before))}.`;
}
