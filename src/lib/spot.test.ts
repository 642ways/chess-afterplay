import { describe, expect, it } from "vitest";
import { canTakeBack, readGame, startGame, yourTurn } from "./bot-game";
import type { HabitGame } from "./habits";
import { parsePgn } from "./pgn";
import { START_FEN } from "./position";
import { BOARD_ID, boardLine, pastLine, readSpot, SPOT_ID, spotLine } from "./spot";

const game = parsePgn("1. e4 e5 2. Nf3 Nc6 3. Nd4 Nxd4 4. c3 Nc6");

describe("spotLine", () => {
  it("stops just before the mistake, with you to move", () => {
    const white = spotLine(game, 5, "3. Nd4")!;
    expect(white).toMatchObject({ side: "w", name: "Your game, before 3. Nd4", sans: ["e4", "e5", "Nf3", "Nc6"] });
    const black = spotLine(game, 4, "2... Nc6")!;
    expect(black).toMatchObject({ side: "b", sans: ["e4", "e5", "Nf3"] });
    for (const line of [white, black]) expect(yourTurn(startGame({ elo: 800, you: "w", line }, 1))).toBe(true);
  });

  it("starts a game that can be saved, and can't be taken back past that point", () => {
    const g = startGame({ elo: 800, you: "b", line: spotLine(game, 5, "3. Nd4")! }, 1);
    expect(readGame(JSON.stringify(g))).toEqual(g);
    expect(g.from).toMatchObject({ line: SPOT_ID, name: "Your game, before 3. Nd4", count: 4 });
    expect(canTakeBack(g)).toBe(false);
  });

  it("isn't there for the first move, or a move that doesn't exist", () => {
    expect(spotLine(game, 1, "1. e4")).toBeNull();
    expect(spotLine(game, 99, "")).toBeNull();
  });

  it("works for a game from another position, also from its first move", () => {
    const startFen = "4k3/8/8/8/8/8/4P3/4K3 b - - 0 12";
    const other = parsePgn(`[SetUp "1"]\n[FEN "${startFen}"]\n\n12... Ke7 13. e4 Kd6 *`);
    expect(spotLine(other, 2, "13. e4")).toMatchObject({ side: "w", sans: ["Ke7"], startFen });
    expect(spotLine(other, 1, "12... Ke7")).toMatchObject({ side: "b", sans: [], startFen });
    expect(spotLine(game, 5, "3. Nd4")).not.toHaveProperty("startFen");
  });
});

describe("boardLine", () => {
  const ENDING = "4k3/8/8/8/8/8/4P3/4K3 b - - 0 12";

  it("is the position on the board, with the side to move for you", () => {
    expect(boardLine(ENDING, [])).toMatchObject({ id: BOARD_ID, side: "b", sans: [], startFen: ENDING });
    expect(boardLine(ENDING, ["Ke7"])).toMatchObject({ side: "w", sans: ["Ke7"], startFen: ENDING });
    const usual = boardLine(START_FEN, ["e4"])!;
    expect(usual).toMatchObject({ side: "b", sans: ["e4"] });
    expect(usual).not.toHaveProperty("startFen");
  });

  it("starts a game that can be saved, on your turn", () => {
    for (const line of [boardLine(ENDING, []), boardLine(ENDING, ["Ke7"]), boardLine(START_FEN, ["e4"])]) {
      const g = startGame({ elo: 800, you: "w", line: line! }, 1);
      expect(yourTurn(g)).toBe(true);
      expect(canTakeBack(g)).toBe(false);
      expect(readGame(JSON.stringify(g))).toEqual(g);
    }
  });

  it("isn't there for the usual start, a game that is over, or an impossible position", () => {
    expect(boardLine(START_FEN, [])).toBeNull();
    expect(boardLine(START_FEN, ["f3", "e5", "g4", "Qh4#"])).toBeNull();
    expect(boardLine("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1", [])).toBeNull(); // stalemate
    expect(boardLine("4k3/8/8/8/8/8/8/4K3 w - - 0 1", [])).toBeNull(); // only kings
    expect(boardLine(ENDING.replace(" 0 12", " 100 80"), [])).toBeNull(); // fifty moves
    expect(boardLine(START_FEN, "Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8".split(" "))).toBeNull(); // three times
    expect(boardLine("8/8/8/8/8/8/8/8 w - - 0 1", [])).toBeNull();
  });
});

describe("readSpot", () => {
  it("reads the board's position too", () => {
    const line = boardLine("4k3/8/8/8/8/8/4P3/4K3 w - - 0 1", [])!;
    expect(readSpot(JSON.stringify(line), BOARD_ID)).toEqual([line]);
  });
  it("reads back what was saved", () => {
    const line = spotLine(game, 5, "3. Nd4")!;
    expect(readSpot(JSON.stringify(line))).toMatchObject([{ id: SPOT_ID, name: line.name, side: "w", sans: line.sans, own: true }]);
  });
  it("keeps the plan of a middlegame", () => {
    const line = { ...spotLine(game, 5, "3. Nd4")!, plan: "Open the center." };
    expect(readSpot(JSON.stringify(line))[0].plan).toBe("Open the center.");
    expect(readSpot(JSON.stringify({ ...line, plan: 5 }))[0].plan).toBe("");
  });
  it("finds nothing when it is missing or damaged", () => {
    for (const raw of [null, "", "{", "null", "[]", '{"id":"x"}', '{"id":"x","name":"x","side":"w","sans":["e5"]}']) expect(readSpot(raw)).toEqual([]);
  });
});

describe("pastLine", () => {
  const past = { id: "1#b", color: "b", me: "Ann", opponent: "Bob", result: "loss", moves: "e4 e5 Nf3 Nc6 Nd4 Nxd4 c3 Nc6" } as HabitGame;
  it("starts from just before a move in one of your games", () => {
    expect(pastLine(past, { ply: 6, san: "Nxd4" })).toMatchObject({ id: SPOT_ID, side: "b", name: "Your game against Bob, before 3... Nxd4", sans: ["e4", "e5", "Nf3", "Nc6", "Nd4"] });
  });
  it("keeps another start position", () => {
    const startFen = "8/8/4k3/8/4P3/4K3/8/8 w - - 0 1";
    const end = { ...past, color: "w", moves: "Kd4 Kd6 e5+ Ke6", startFen } as HabitGame;
    expect(pastLine(end, { ply: 3, san: "e5+" })).toMatchObject({ startFen, side: "w", sans: ["Kd4", "Kd6"] });
  });
});
