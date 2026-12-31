import { describe, expect, it } from "vitest";
import type { Checked, HabitGame } from "./habits";
import { noteOf, repliesTo } from "./opponents";
import { against, asFoe, eloFor, expectText, isFoe, phaseText, readFoe, scoutOf, weakText } from "./scout";

let id = 0;
const times = (n: number, moves: string, color: "w" | "b", result: HabitGame["result"], opening = "A", more: Partial<HabitGame> = {}) =>
  Array.from({ length: n }, () => ({ id: `${id++}`, me: "erik", opponent: "x", color, result, moves, opening, timeClass: "blitz", rating: 1530, playedAt: 1, lostOnTime: false, ...more }) as HabitGame);

const GAMES = [
  ...times(12, "e4 c5 Nf3", "w", "win", "Sicilian Defense"),
  ...times(8, "e4 e5 Nf3", "w", "loss", "Petrov", { lostOnTime: true }),
  ...times(4, "d4 d5 c4", "w", "win", "Queen's Gambit"),
  ...times(1, "b4 e5", "w", "win"),
  ...times(9, "e4 c6 d4", "b", "loss", "Caro-Kann Defense"),
  ...times(6, "e4 e5 Nf3", "b", "win", "King's Pawn", { timeClass: "rapid", rating: 1700 }),
  ...times(5, "d4 Nf6 c4", "b", "win", "Indian"),
];

describe("scoutOf", () => {
  const s = scoutOf(GAMES);
  it("says what they open with", () => {
    expect(s.white.map((c) => [c.san, c.games])).toEqual([["e4", 20], ["d4", 4]]); // 1. b4 once is too rare
    expect(s.black.map((b) => [b.to, b.choices.map((c) => c.san)])).toEqual([["e4", ["c6", "e5"]], ["d4", ["Nf6"]]]);
    expect(expectText(s, "b")).toBe("They start with e4 (80%) or d4 (16%).");
    expect(expectText(s, "w")).toBe("Against e4 they answer c6 (60%) or e5 (40%). Against d4 they answer Nf6 (100%).");
  });
  it("finds where they score badly", () => {
    expect(s.weak.map((w) => [w.color, w.opening])).toEqual([["w", "Petrov"], ["b", "Caro-Kann Defense"]]);
    expect(weakText(s.weak[1])).toBe("They score 0% as Black in 9 games.");
  });
  it("knows their rating at the speed they play most, and whether they lose on time", () => {
    expect(s).toMatchObject({ rating: 1530, speed: "blitz" });
    expect(s.onTime).toBeCloseTo(47, 0);
  });
  it("copes with no games", () => {
    expect(scoutOf([])).toMatchObject({ games: 0, white: [], black: [], weak: [] });
    expect(expectText(scoutOf([]), "w")).toBe("");
  });
});

describe("phaseText", () => {
  const check = (opening: number[], middlegame: number[], endgame: number[]) => {
    const [o, m, e] = [opening, middlegame, endgame].map(([moves, slips]) => ({ moves, slips }));
    return [{ id: "x", phases: { opening: o, middlegame: m, endgame: e }, slips: [] } as unknown as Checked];
  };
  it("names the part where they slip most, not one with a handful of moves", () => {
    expect(phaseText(check([80, 2], [100, 10], [5, 2]))).toBe("They slip most in the middlegame: about once every 10 moves.");
  });
  it("says so when there is nothing to say", () => {
    expect(phaseText(check([80, 0], [100, 0], [0, 0]))).toBe("The engine found no serious mistakes in these games.");
    expect(phaseText(check([10, 1], [0, 0], [0, 0]))).toBe("There are too few moves here to say where they slip most.");
  });
});

describe("asFoe", () => {
  it("turns their games into replies for a bot", () => {
    const mine = asFoe(GAMES);
    expect(repliesTo(mine, "w", ["e4"])).toEqual([{ san: "c6", games: 9 }, { san: "e5", games: 6 }]);
    expect(repliesTo(mine, "b", [])[0]).toEqual({ san: "e4", games: 20 });
    expect(mine[0].result).toBe("loss");
    expect(noteOf(mine, "w", ["e4", "c6"], "erik")).toBe("erik played this in 9 of 15 games.");
    expect(noteOf(mine, "b", ["e4"], "erik")).toBe("erik played this in 20 of 25 games.");
  });
});

describe("the chosen opponent", () => {
  it("comes back as saved, and nothing else does", () => {
    const foe = { who: "chesscom:erik", name: "erik", rating: 1530 };
    expect(readFoe(JSON.stringify(foe))).toEqual(foe);
    for (const bad of [null, "{", "[]", '{"who":"x:erik","name":"erik"}', '{"who":"chesscom:erik","name":"a\\"]"}']) expect(readFoe(bad)).toBeNull();
    expect(isFoe({ who: "lichess:ann", name: "ann" })).toBe(true);
  });
  it("has a rating the bots know", () => {
    expect([90, 1530, 1560, 3100].map(eloFor)).toEqual([400, 1500, 1600, 2400]);
  });
});

it("finds your games against them, whatever the capitals", () => {
  expect(against([...times(2, "e4", "w", "win", "A", { opponent: "Erik" }), ...times(1, "e4", "w", "win")], "erik")).toHaveLength(2);
});
