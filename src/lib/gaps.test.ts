import { describe, expect, it } from "vitest";
import { LINES } from "@/data/training-lines";
import { answerLine, gapsIn, gapTitle } from "./gaps";
import type { HabitGame } from "./habits";
import { readOwnLines, type TrainLine } from "./trainer";

let id = 0;
const times = (n: number, moves: string, result: HabitGame["result"] = "loss", color: "w" | "b" = "b") =>
  Array.from({ length: n }, () => ({ id: `${id++}`, color, result, moves, opponent: "x" }) as HabitGame);
const line = (lid: string, moves: string, side: "w" | "b" = "b"): TrainLine => ({ id: lid, opening: "Petrov", name: lid, side, sans: moves.split(" "), notes: {}, plan: "" });

const STAFFORD = line("stafford", "e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6 d3 Bc5");
const VIENNA = line("vienna", "e4 e5 Nc3 Nf6 f4 d5");
const GAMES = [
  ...times(4, "e4 e5 Nf3 Nf6 Nxe5 Nc6 Nf3 Bc5 d4 Bb6"),
  ...times(2, "e4 e5 Nf3 Nf6 Nxe5 Nc6 Nf3 d5 exd5 Nxd5", "win"),
  ...times(5, "e4 e5 Nc3 Nf6"),
  ...times(9, "e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6 d3 Bc5", "win"), // the line itself
  ...times(8, "e4 c5 Nf3 d6"), // you left it, not they
  ...times(2, "e4 e5 Nf3 Nf6 d4 Nxe4"), // too rare
  ...times(9, "e4 e5 Bc4 Nf6", "loss", "w"), // the other color
];

describe("gapsIn", () => {
  const found = gapsIn(GAMES, "b", [STAFFORD], [STAFFORD, VIENNA]);
  it("finds the moves your opponents play that your lines don't have, the most common first", () => {
    expect(found.map((g) => [g.sans.join(" "), g.games])).toEqual([
      ["e4 e5 Nf3 Nf6 Nxe5 Nc6 Nf3", 6],
      ["e4 e5 Nc3", 5],
    ]);
    expect(found[0]).toMatchObject({ usual: "Nxc6", line: STAFFORD });
    expect(gapTitle(found[0])).toBe("4. Nf3 instead of 4. Nxc6");
  });
  it("knows what you answered, and how that went", () => {
    expect(found[0].score).toBeCloseTo(33.3, 0);
    expect(found[0].yours).toEqual([{ san: "Bc5", games: 4, score: 0 }, { san: "d5", games: 2, score: 100 }]);
  });
  it("offers a line of the trainer that has an answer", () => {
    expect(found[0].known).toBeUndefined();
    expect(found[1].known).toBe(VIENNA);
  });
  it("sees that another order of moves is still your line", () => {
    const queens = line("qgd", "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7");
    expect(gapsIn(times(5, "c4 e6 d4 d5 Nc3 Nf6 Bg5 Be7"), "b", [queens, line("english", "c4 e6 Nc3 d5")], []).map((g) => g.sans.join(" "))).toEqual(["c4 e6 d4"]);
  });
  it("uses all the lines when you haven't practiced any", () => {
    const all = gapsIn(times(5, "e4 e5 Nf3 Nf6 Nxe5 Nc6 a3 Nxe5"), "b", [], [STAFFORD]);
    expect(all).toHaveLength(1);
    expect(gapsIn(GAMES, "w", [], [])).toEqual([]);
  });
  it("is quick with the real lines and thousands of games", () => {
    const many = Array.from({ length: 300 }, () => GAMES).flat();
    const t = performance.now();
    gapsIn(many, "b", LINES.filter((l) => l.side === "b"), LINES);
    expect(performance.now() - t).toBeLessThan(1500);
  });
});

describe("answerLine", () => {
  const [gap] = gapsIn(GAMES, "b", [STAFFORD], [STAFFORD]);
  it("makes a line of your own that ends on your move", () => {
    const l = answerLine(gap, ["f8c5", "d2d4", "c5b6", "c1g5"], "own-1")!;
    expect(l).toMatchObject({ id: "own-1", side: "b", own: true, name: "When they play 4. Nf3 instead of 4. Nxc6" });
    expect(l.sans.slice(7)).toEqual(["Bc5", "d4", "Bb6"]);
    expect(readOwnLines(JSON.stringify([l]))).toEqual([l]);
  });
  it("is then no gap any more", () => {
    const l = answerLine(gap, ["f8c5"], "own-1")!;
    expect(gapsIn(GAMES, "b", [STAFFORD, l], [STAFFORD]).map((g) => g.sans.at(-1))).toEqual(["Nc3"]);
  });
  it("needs an answer", () => expect(answerLine(gap, [], "own-1")).toBeNull());
});
