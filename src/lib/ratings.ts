import type { HabitGame } from "./habits";

/*
 * Your rating over time, from the rating both sites put in every game. No engine needed.
 * Plain data in, plain data out; the screen is RatingChart.tsx.
 */

export interface RatingPoint {
  at: number;
  rating: number;
}

export interface RatingLine {
  timeClass: string;
  slot: number; // 0 to 2: its color, the same whatever else is shown
  points: RatingPoint[]; // every rated game, oldest first
  now: number; // in the latest game
  change: number | null; // against three months ago; null when you didn't play then, or haven't since
  highest: RatingPoint | null;
}

const LINES = 3; // more lines cross too much, and three colors is what everyone can tell apart
const MIN_GAMES = 5;
export const SETTLE = 10; // a new player starts far from the right rating: not a real best
const THREE_MONTHS = 91 * 86_400_000;
const SLOTS = ["blitz", "rapid", "bullet"]; // the other speeds take a slot that is free

/** The speeds you play most, with their ratings. Games come newest first. */
export function ratingLines(games: HabitGame[], now: number): RatingLine[] {
  const speeds = new Map<string, RatingPoint[]>();
  for (let i = games.length - 1; i >= 0; i--) {
    const { timeClass, playedAt: at, rating } = games[i];
    if (!rating) continue;
    const list = speeds.get(timeClass);
    if (list) list.push({ at, rating });
    else speeds.set(timeClass, [{ at, rating }]);
  }
  const shown = [...speeds]
    .filter(([, points]) => points.length >= MIN_GAMES)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, LINES);
  const free = [0, 1, 2].filter((s) => !shown.some(([timeClass]) => timeClass === SLOTS[s]));

  return shown.map(([timeClass, points]) => {
    const last = points[points.length - 1];
    const then = points.findLast((p) => p.at <= now - THREE_MONTHS);
    const settled = points.slice(SETTLE);
    return {
      timeClass,
      slot: SLOTS.includes(timeClass) ? SLOTS.indexOf(timeClass) : free.shift()!,
      points,
      now: last.rating,
      change: then && then !== last ? last.rating - then.rating : null,
      highest: settled.length ? settled.reduce((a, b) => (b.rating > a.rating ? b : a)) : null,
    };
  });
}

export interface RatingGrid {
  lines: RatingLine[]; // the ones played since the start of the chart
  times: number[]; // evenly spread, from the first game to the last
  values: (number | null)[][]; // for each line, its rating at each time; null before its first and after its last game
  low: number;
  high: number;
}

const STEP = 50;

/** All the lines on one time line that starts at `from`. A rating stays what it was until the next game. */
export function ratingChart(all: RatingLine[], from: number, steps = 200): RatingGrid | null {
  const lines = all.filter((l) => l.points[l.points.length - 1].at >= from);
  const played = lines.map((l) => l.points.filter((p) => p.at >= from));
  const start = Math.min(...played.map((p) => p[0].at));
  const end = Math.max(...played.map((p) => p[p.length - 1].at));
  if (!(end > start)) return null;

  const times = Array.from({ length: steps + 1 }, (_, i) => (i === steps ? end : start + ((end - start) * i) / steps));
  const values = played.map((points) => {
    let next = 0;
    return times.map((t) => {
      if (next === points.length) return null; // its last game is already in the line
      while (next < points.length && points[next].at <= t) next++;
      return next ? points[next - 1].rating : null;
    });
  });

  const seen = values.flat().filter((v) => v !== null);
  let low = Math.floor(Math.min(...seen) / STEP) * STEP;
  let high = Math.ceil(Math.max(...seen) / STEP) * STEP;
  if (high === low) low -= STEP;
  if (high - low < 2 * STEP) high += STEP;
  return { lines, times, values, low, high };
}

/** The last rating of every month with a game since `from`, newest first, in the order of the lines. */
export function byMonth(lines: RatingLine[], from: number): { at: number; ratings: (number | null)[] }[] {
  const months = new Map<number, (number | null)[]>();
  lines.forEach((l, i) => {
    for (const p of l.points) {
      if (p.at < from) continue;
      const day = new Date(p.at);
      const at = new Date(day.getFullYear(), day.getMonth()).getTime();
      if (!months.has(at)) months.set(at, lines.map(() => null));
      months.get(at)![i] = p.rating;
    }
  });
  return [...months].map(([at, ratings]) => ({ at, ratings })).sort((a, b) => b.at - a.at);
}
