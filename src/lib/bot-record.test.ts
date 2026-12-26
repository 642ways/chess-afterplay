import { describe, expect, it } from "vitest";
import type { BotGame } from "./bot-game";
import { addGame, advice, KEEP, readRecord, tally, type PastGame } from "./bot-record";

const game = (id: number, over: Partial<BotGame> = {}): BotGame => ({
  id,
  elo: 800,
  you: "w",
  sans: "e4 e5 Nf3 Nc6 Bb5 a6".split(" "),
  resigned: true,
  coach: true,
  ...over,
});
const past = (outcomes: string, elo = 800): PastGame[] =>
  [...outcomes].map((o, i) => ({ at: 100 - i, outcome: o === "w" ? "won" : o === "l" ? "lost" : "drew", game: game(100 - i, { elo }) }));

describe("keeping games", () => {
  it("adds a finished game once, newest first", () => {
    const one = addGame([], game(1), 10);
    expect(one).toEqual([{ at: 10, outcome: "lost", game: game(1) }]);
    expect(addGame(one, game(1), 20)).toBe(one);
    expect(addGame(one, game(2), 20).map((p) => p.game.id)).toEqual([2, 1]);
  });

  it("leaves out a game that goes on, or that you gave up before it began", () => {
    expect(addGame([], game(1, { resigned: false }), 10)).toEqual([]);
    expect(addGame([], game(1, { sans: ["e4", "e5"] }), 10)).toEqual([]);
    // The moves of the opening line aren't yours.
    const from = { line: "x", name: "Ruy Lopez", plan: "", count: 5 };
    expect(addGame([], game(1, { from }), 10)).toEqual([]);
  });

  it("keeps a game from another position, and drops one whose position is damaged", () => {
    const startFen = "4k3/8/8/8/8/8/4P3/4K3 b - - 0 12";
    const from = { line: "x", name: "X", plan: "", count: 1 };
    const kings = game(1, { startFen, from, sans: "Ke7 e4 Ke6 e5 Kxe5".split(" "), resigned: false });
    const list = addGame([], kings, 10);
    expect(list).toMatchObject([{ outcome: "drew" }]);
    expect(readRecord(JSON.stringify(list))).toEqual(list);
    expect(readRecord(JSON.stringify([{ ...list[0], game: { ...kings, startFen: "8/8 w" } }]))).toEqual([]);
  });

  it("drops the oldest when there are too many", () => {
    let list: PastGame[] = [];
    for (let i = 1; i <= KEEP + 5; i++) list = addGame(list, game(i), i);
    expect(list).toHaveLength(KEEP);
    expect(list.at(-1)!.game.id).toBe(6);
  });

  it("reads what it saved and drops what is damaged", () => {
    const list = past("wl");
    expect(readRecord(JSON.stringify(list))).toEqual(list);
    expect(readRecord(null)).toEqual([]);
    expect(readRecord("{")).toEqual([]);
    expect(readRecord(JSON.stringify([...list, null, { at: 1 }, { ...list[0], outcome: "x" }, { ...list[0], game: { elo: 5 } }]))).toEqual(list);
  });
});

describe("the record", () => {
  it("counts by rating, strongest first", () => {
    expect(tally([...past("wwld"), ...past("l", 1200)])).toEqual([
      { elo: 1200, won: 0, drew: 0, lost: 1 },
      { elo: 800, won: 2, drew: 1, lost: 1 },
    ]);
  });
});

describe("advice", () => {
  it("says to move up after four wins in five, and down after four losses", () => {
    expect(advice(past("wwlww"))).toEqual({ elo: 900, text: expect.stringContaining("won 4 of your last 5 games against the 800 bot") });
    expect(advice(past("llwll"))).toEqual({ elo: 700, text: expect.stringContaining("lost 4 of your last 5") });
    expect(advice(past("wwwww"))?.text).toContain("won all of your last 5");
  });

  it("says nothing without five games at the rating you play now, or when it is even", () => {
    expect(advice(past("wwww"))).toBeNull();
    expect(advice(past("wwldd"))).toBeNull();
    expect(advice([...past("w", 900), ...past("wwwww")])).toBeNull();
  });

  it("only looks at the last five", () => {
    expect(advice(past("wwdllwwwww"))).toBeNull();
  });

  it("stays between the weakest and the strongest bot", () => {
    expect(advice(past("wwwww", 2400))).toBeNull();
    expect(advice(past("lllll", 400))).toBeNull();
  });
});
