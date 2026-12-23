import { PHASES, type Checked, type HabitGame } from "./habits";

/*
 * Progress over time, from the engine checks saved by the habits page.
 * Plain data in, plain data out; the screen is ProgressChart.tsx.
 */

export interface ProgressPoint {
  id: string;
  playedAt: number;
  timeClass: string;
  accuracy: number;
  mistakes: number;
}

const MIN_MOVES = 10; // a game that ends sooner says little about how you play

/**
 * Add who played, when and at what speed to checks that miss it, from the games now loaded.
 * A check outlives the list of recent games, so it has to carry these itself.
 */
export function stampChecked(checked: Checked[], games: HabitGame[], who: string): Checked[] {
  const byId = new Map(games.map((g) => [g.id, g]));
  let changed = false;
  const next = checked.map((c) => {
    const g = c.who ? undefined : byId.get(c.id);
    if (!g) return c;
    changed = true;
    return { ...c, who, playedAt: g.playedAt, timeClass: g.timeClass };
  });
  return changed ? next : checked;
}

/** One player's checked games, oldest first. */
export function progressPoints(checked: Checked[], who: string): ProgressPoint[] {
  return checked
    .flatMap((c) => {
      if (c.who !== who || !c.playedAt || !c.timeClass) return [];
      const sum = (k: "moves" | "slips") => PHASES.reduce((s, p) => s + c.phases[p][k], 0);
      if (sum("moves") < MIN_MOVES) return [];
      return [{ id: c.id, playedAt: c.playedAt, timeClass: c.timeClass, accuracy: c.accuracy, mistakes: sum("slips") }];
    })
    .sort((a, b) => a.playedAt - b.playedAt);
}

/** The speeds played, most games first. They are never mixed: less time means more mistakes. */
export function timeClasses(points: ProgressPoint[]): { timeClass: string; games: number }[] {
  const n = new Map<string, number>();
  for (const p of points) n.set(p.timeClass, (n.get(p.timeClass) ?? 0) + 1);
  return [...n].map(([timeClass, games]) => ({ timeClass, games })).sort((a, b) => b.games - a.games);
}

export const AVERAGE_OF = 10;
export const MIN_GAMES = 5; // for a first average, so for a chart at all

const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;

/** How many games to average: ten, or more in a long history, where ten would only show the noise. */
export const averageOf = (games: number) => Math.max(AVERAGE_OF, Math.round(games / 200) * 10);

/** For each game, the average of the last ones up to it; null until there are five. */
export function average(values: number[], of = AVERAGE_OF): (number | null)[] {
  let sum = 0;
  return values.map((v, i) => {
    sum += v - (i >= of ? values[i - of] : 0);
    return i + 1 < MIN_GAMES ? null : sum / Math.min(i + 1, of);
  });
}

/** At most `max` places spread evenly over a list, the last one included. */
export const spread = (length: number, max: number): number[] =>
  length <= max ? Array.from({ length }, (_, i) => i) : Array.from({ length: max }, (_, i) => Math.round((i * (length - 1)) / (max - 1)));

export interface Change {
  games: number; // in each of the two groups
  before: number;
  recent: number;
  verdict: "better" | "worse" | "same";
}

export const COMPARE_FROM = 20; // games needed to compare
const GROUP = 20;

/**
 * The newest games (up to twenty) against as many before them. It is only better or
 * worse when the gap is more than twice its standard error: single games swing a lot,
 * and a lucky week shouldn't read as progress.
 */
export function change(values: number[], good: "up" | "down"): Change | null {
  if (values.length < COMPARE_FROM) return null;
  const games = Math.min(GROUP, Math.floor(values.length / 2));
  const a = values.slice(-2 * games, -games);
  const b = values.slice(-games);
  const before = mean(a);
  const recent = mean(b);
  const variance = (v: number[], m: number) => v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1);
  const error = Math.sqrt((variance(a, before) + variance(b, recent)) / games);
  const clear = Math.abs(recent - before) > 2 * error;
  return { games, before, recent, verdict: !clear ? "same" : recent > before === (good === "up") ? "better" : "worse" };
}
