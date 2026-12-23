import { describe, expect, it } from "vitest";
import { readChecked, type Checked, type HabitGame } from "./habits";
import { average, averageOf, change, progressPoints, spread, stampChecked, timeClasses } from "./progress";

const ME = "chesscom:ann";
const check = (id: string, o: Partial<Checked> = {}): Checked => ({
  id,
  accuracy: 80,
  letGo: false,
  slips: [],
  phases: { opening: { moves: 10, slips: 1 }, middlegame: { moves: 15, slips: 2 }, endgame: { moves: 0, slips: 0 } },
  who: ME,
  playedAt: 1000,
  timeClass: "blitz",
  ...o,
});
const game = (id: string, playedAt: number, timeClass = "blitz") => ({ id, playedAt, timeClass }) as HabitGame;

describe("stampChecked", () => {
  const old = check("a", { who: undefined, playedAt: undefined, timeClass: undefined });

  it("adds who played, when and at what speed to checks saved without them", () => {
    expect(stampChecked([old], [game("a", 5000, "rapid")], ME)).toEqual([check("a", { playedAt: 5000, timeClass: "rapid" })]);
  });
  it("leaves checks of games it doesn't see as they are", () => {
    const list = [old, check("b")];
    expect(stampChecked(list, [game("c", 1)], ME)).toBe(list);
  });
  it("survives being saved and read back", () => {
    expect(readChecked(JSON.stringify([check("a")]))).toEqual([check("a")]);
  });
});

describe("progressPoints", () => {
  it("lists your games by date, with accuracy and mistakes", () => {
    const list = [check("new", { playedAt: 3000, accuracy: 90 }), check("old", { playedAt: 2000 })];
    expect(progressPoints(list, ME)).toEqual([
      { id: "old", playedAt: 2000, timeClass: "blitz", accuracy: 80, mistakes: 3 },
      { id: "new", playedAt: 3000, timeClass: "blitz", accuracy: 90, mistakes: 3 },
    ]);
  });
  it("leaves out other players, and checks without a date", () => {
    expect(progressPoints([check("a", { who: "lichess:ann" }), check("b", { playedAt: undefined })], ME)).toEqual([]);
  });
  it("leaves out games with fewer than ten of your moves", () => {
    const moves = (n: number) => ({ phases: { opening: { moves: n, slips: 0 }, middlegame: { moves: 0, slips: 0 }, endgame: { moves: 0, slips: 0 } } });
    expect(progressPoints([check("short", moves(9)), check("ok", moves(10))], ME).map((p) => p.id)).toEqual(["ok"]);
  });
});

describe("timeClasses", () => {
  it("puts the speed with the most games first", () => {
    const list = [check("a"), check("b", { timeClass: "rapid" }), check("c", { timeClass: "rapid" })];
    expect(timeClasses(progressPoints(list, ME))).toEqual([
      { timeClass: "rapid", games: 2 },
      { timeClass: "blitz", games: 1 },
    ]);
  });
});

describe("a long history", () => {
  it("averages over more games, so the line shows more than noise", () => {
    expect([20, 300, 1000, 5000].map(averageOf)).toEqual([10, 20, 50, 250]);
    expect(average([1, 2, 3, 4, 5, 6, 7], 5).slice(-2)).toEqual([4, 5]);
  });
  it("draws a few places spread over all of them", () => {
    expect(spread(3, 5)).toEqual([0, 1, 2]);
    expect(spread(1001, 5)).toEqual([0, 250, 500, 750, 1000]);
  });
});

describe("average", () => {
  it("averages up to the last ten games, starting at the fifth", () => {
    const v = Array.from({ length: 12 }, (_, i) => i + 1);
    const a = average(v);
    expect(a.slice(0, 5)).toEqual([null, null, null, null, 3]);
    expect(a[9]).toBe(5.5);
    expect(a[11]).toBe(7.5); // 3 to 12
  });
});

describe("change", () => {
  // Swings by 8 points from game to game, like real accuracy does.
  const around = (mean: number, n: number) => Array.from({ length: n }, (_, i) => mean + (i % 2 ? 8 : -8));

  it("waits for twenty games", () => {
    expect(change(around(80, 19), "up")).toBeNull();
    expect(change(around(80, 20), "up")).not.toBeNull();
  });
  it("calls a clear rise better, and the same rise in mistakes worse", () => {
    const v = [...around(70, 20), ...around(80, 20)];
    expect(change(v, "up")).toEqual({ games: 20, before: 70, recent: 80, verdict: "better" });
    expect(change(v, "down")?.verdict).toBe("worse");
  });
  it("calls a small difference no change: games swing more than that", () => {
    expect(change([...around(78, 20), ...around(80, 20)], "up")?.verdict).toBe("same");
  });
  it("compares the last twenty games with the twenty before, not with all of them", () => {
    expect(change([...around(40, 60), ...around(80, 20), ...around(80, 20)], "up")).toMatchObject({ before: 80, recent: 80, verdict: "same" });
  });
  it("compares halves when there are fewer than forty", () => {
    expect(change([...around(70, 13), ...around(90, 12)], "up")?.games).toBe(12);
  });
  it("doesn't trip over games that are all alike", () => {
    expect(change(new Array(20).fill(0), "down")?.verdict).toBe("same");
  });
});
