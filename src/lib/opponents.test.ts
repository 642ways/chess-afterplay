import { describe, expect, it } from "vitest";
import { again, readGame, readPlaySettings, startGame } from "./bot-game";
import type { HabitGame } from "./habits";
import { gamesAs, noteOf, pickReply, repliesTo } from "./opponents";

const game = (moves: string, color: "w" | "b" = "b", rest: Partial<HabitGame> = {}) => ({ id: moves, color, moves, ...rest }) as HabitGame;
const times = (n: number, moves: string, color?: "w" | "b") => Array.from({ length: n }, () => game(moves, color));
const s = (moves: string) => moves.split(" ").filter(Boolean);

// You play the Stafford as Black.
const GAMES = [
  ...times(5, "e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6 d3 Bc5"),
  ...times(3, "e4 e5 Nf3 Nf6 Nxe5 Nc6 Nf3 Bc5"),
  ...times(1, "e4 e5 Nf3 Nf6 Nc3 Nc6"),
  ...times(2, "d4 Nf6 c4 e5"),
  ...times(4, "e4 c5 Nf3", "w"),
  game("e4 e5 Qh5", "b", { startFen: "4k3/8/8/8/8/8/8/4K3 w - - 0 1" }),
];

describe("repliesTo", () => {
  it("counts what people played against you, the most common first", () => {
    expect(repliesTo(GAMES, "b", [])).toEqual([{ san: "e4", games: 9 }, { san: "d4", games: 2 }]);
    expect(repliesTo(GAMES, "b", s("e4 e5"))).toEqual([{ san: "Nf3", games: 9 }]);
    expect(repliesTo(GAMES, "b", s("e4 e5 Nf3 Nf6 Nxe5 Nc6"))).toEqual([{ san: "Nxc6", games: 5 }, { san: "Nf3", games: 3 }]);
  });
  it("finds the same position by another order of moves", () => {
    const list = times(3, "d4 d5 c4 e6 Nc3 Nf6 Bg5", "b");
    expect(repliesTo(list, "b", s("c4 e6 d4 d5 Nc3 Nf6"))).toEqual([{ san: "Bg5", games: 3 }]);
  });
  it("leaves out a move that can't be played here", () => {
    // The same moves in another order, but here the pawn on d5 is gone.
    const list = times(3, "e4 d5 exd5 Qxd5 Nc3 Qa5 Nf3", "b");
    expect(repliesTo([...list, ...times(3, "e4 e5 O-O", "b")], "b", s("e4 e5"))).toEqual([]);
  });
  it("only looks at games where you had this color", () => {
    expect(repliesTo(GAMES, "w", s("e4"))).toEqual([{ san: "c5", games: 4 }]);
    expect(gamesAs(GAMES, "b")).toHaveLength(11);
  });
});

describe("pickReply", () => {
  const replies = [{ san: "Nxc6", games: 5 }, { san: "Nf3", games: 3 }];
  it("plays the common ones more often", () => {
    expect(pickReply(replies, () => 0)).toBe("Nxc6");
    expect(pickReply(replies, () => 0.62)).toBe("Nxc6");
    expect(pickReply(replies, () => 0.63)).toBe("Nf3");
    expect(pickReply(replies, () => 0.999)).toBe("Nf3");
  });
  it("needs a few games", () => {
    expect(pickReply([{ san: "e4", games: 2 }])).toBeNull();
    expect(pickReply([])).toBeNull();
  });
});

describe("noteOf", () => {
  it("says how many people played the bot's move against you", () => {
    expect(noteOf(GAMES, "b", s("e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6"))).toBe("5 of your 8 games went this way.");
    expect(noteOf(GAMES, "b", s("e4 e5 Nf3"))).toBe("All 9 of your games went this way.");
  });
  it("says once that the bot is on its own now", () => {
    const sans = "e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6 d3 Bc5";
    expect(noteOf(GAMES, "b", s(`${sans} Be2`))).toBe("Your games end here: from now on the bot plays its own moves.");
    expect(noteOf(GAMES, "b", s(`${sans} Be2 h5 O-O`))).toBe("");
  });
  it("is quiet when the bot was never in your games", () => {
    expect(noteOf(GAMES, "b", s("a3"))).toBe("");
    expect(noteOf([], "b", s("e4"))).toBe("");
  });
});

describe("in a game", () => {
  it("is kept with the game and with your choices", () => {
    const g = startGame({ elo: 1200, you: "b", real: true }, 1);
    expect(g.real).toBe(true);
    expect(readGame(JSON.stringify(g))!.real).toBe(true);
    expect(again(g, "b", 2).real).toBe(true);
    expect(startGame({ elo: 1200, you: "b" }, 1)).not.toHaveProperty("real");
    expect(readGame(JSON.stringify({ ...g, real: "yes" }))).toBeNull();
    expect(readPlaySettings('{"real":true}').real).toBe(true);
    expect(readPlaySettings(null).real).toBe(false);
  });
});
