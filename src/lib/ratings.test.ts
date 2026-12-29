import { describe, expect, it } from "vitest";
import type { HabitGame } from "./habits";
import { byMonth, ratingChart, ratingLines, SETTLE } from "./ratings";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 29, 12);
const ago = (days: number) => NOW - days * DAY;
/** Games at one speed, oldest first: one a day, the last one `end` days ago. */
const run = (timeClass: string, ratings: (number | undefined)[], end = 0) =>
  ratings.map((rating, i) => ({ timeClass, rating, playedAt: ago(end + ratings.length - 1 - i) }) as HabitGame);
const newestFirst = (...lists: HabitGame[][]) => lists.flat().sort((a, b) => b.playedAt - a.playedAt);
const flat = (n: number, rating: number) => Array.from({ length: n }, () => rating);

describe("ratingLines", () => {
  it("gives your rating in the latest game of each speed", () => {
    const lines = ratingLines(newestFirst(run("blitz", [790, 800, 810, 805, 820, 815]), run("rapid", [900, 910, 920, 930, 940], 3)), NOW);
    expect(lines.map((l) => [l.timeClass, l.now])).toEqual([["blitz", 815], ["rapid", 940]]);
  });
  it("shows the three speeds you play most, and leaves out one you hardly play", () => {
    const list = newestFirst(run("daily", flat(6, 700)), run("blitz", flat(9, 700)), run("bullet", flat(7, 700)), run("rapid", flat(8, 700)), run("classical", flat(4, 700)));
    expect(ratingLines(list, NOW).map((l) => l.timeClass)).toEqual(["blitz", "rapid", "bullet"]);
    expect(ratingLines(newestFirst(run("blitz", flat(4, 700))), NOW)).toEqual([]);
  });
  it("gives a speed the same color whatever else you play, and never one color twice", () => {
    const slots = (...speeds: string[]) =>
      Object.fromEntries(ratingLines(newestFirst(...speeds.map((s, i) => run(s, flat(9 - i, 700)))), NOW).map((l) => [l.timeClass, l.slot]));
    expect(slots("rapid")).toEqual({ rapid: slots("blitz", "rapid", "bullet").rapid });
    const odd = slots("daily", "classical", "rapid");
    expect(new Set(Object.values(odd)).size).toBe(3);
    expect(odd.rapid).toBe(slots("rapid").rapid);
  });
  it("skips games without a rating", () => {
    expect(ratingLines(newestFirst(run("blitz", [undefined, 800, 0, 810, 820, 830, 840, undefined])), NOW)[0]).toMatchObject({ now: 840, points: { length: 5 } });
  });
  it("compares with your rating three months ago", () => {
    const change = (...lists: HabitGame[][]) => ratingLines(newestFirst(...lists), NOW)[0].change;
    expect(change(run("blitz", flat(5, 800), 100), run("blitz", [830, 845]))).toBe(45);
    expect(change(run("blitz", flat(5, 800), 100), run("blitz", [790]))).toBe(-10);
    expect(change(run("blitz", [700, 710, 720, 730, 740]))).toBeNull(); // you only just started
    expect(change(run("blitz", flat(5, 800), 100))).toBeNull(); // you stopped
  });
  it("leaves the first games out of your highest rating, while it settles", () => {
    const start = [1200, 1100, 1000, ...flat(SETTLE - 3, 800)];
    expect(ratingLines(newestFirst(run("blitz", [...start, 805, 830, 810])), NOW)[0].highest).toEqual({ at: ago(1), rating: 830 });
    expect(ratingLines(newestFirst(run("blitz", start)), NOW)[0].highest).toBeNull();
  });
});

describe("ratingChart", () => {
  const lines = ratingLines(newestFirst(run("blitz", [800, 810, 820, 830, 840, 850]), run("rapid", [900, 905, 910, 915, 920], 1)), NOW);

  it("puts every speed on one time line, from its first game to its last", () => {
    const c = ratingChart(lines, 0, 5)!;
    expect(c.times).toEqual([5, 4, 3, 2, 1, 0].map(ago));
    expect(c.values).toEqual([
      [800, 810, 820, 830, 840, 850],
      [900, 905, 910, 915, 920, null],
    ]);
  });
  it("keeps the last rating between games, and always ends on the real one", () => {
    const [blitz] = ratingChart(lines, 0, 2)!.values;
    expect(blitz).toEqual([800, 820, 850]);
    expect(ratingChart(lines, 0, 200)!.values[1].filter((v) => v !== null).at(-1)).toBe(920);
  });
  it("starts at the chosen date and drops a speed not played since", () => {
    const old = ratingLines(newestFirst(run("blitz", [800, 810, 820, 830, 840]), run("rapid", flat(5, 900), 50)), NOW);
    const c = ratingChart(old, ago(2), 2)!;
    expect(c.lines.map((l) => l.timeClass)).toEqual(["blitz"]);
    expect(c.values).toEqual([[820, 830, 840]]);
  });
  it("has round numbers around all the ratings on its axis", () => {
    expect(ratingChart(lines, 0)).toMatchObject({ low: 800, high: 950 });
    const same = ratingLines(newestFirst(run("blitz", flat(5, 800))), NOW);
    const c = ratingChart(same, 0)!;
    expect(c.low < 800 || c.high > 800).toBe(true);
    expect(c.high - c.low).toBeGreaterThanOrEqual(100);
  });
  it("needs two moments to draw a line", () => {
    expect(ratingChart(lines, NOW)).toBeNull();
    expect(ratingChart([], 0)).toBeNull();
  });
});

describe("byMonth", () => {
  it("lists the last rating of each month, newest first", () => {
    const noon = (y: number, m: number, d: number) => new Date(y, m, d, 12).getTime();
    const g = (timeClass: string, playedAt: number, rating: number) => ({ timeClass, playedAt, rating }) as HabitGame;
    const list = [
      ...[1, 2, 3].map((d) => g("blitz", noon(2026, 9, d), 800 + d)),
      ...[1, 9].map((d) => g("blitz", noon(2026, 11, d), 850 + d)),
      ...[1, 2, 3, 4, 5].map((d) => g("rapid", noon(2026, 11, d), 900 + d)),
    ];
    const rows = byMonth(ratingLines(newestFirst(list), NOW), 0);
    expect(rows.map((r) => [new Date(r.at).getMonth(), ...r.ratings])).toEqual([[11, 859, 905], [9, 803, null]]);
  });
});
