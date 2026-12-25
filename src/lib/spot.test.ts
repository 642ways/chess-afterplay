import { describe, expect, it } from "vitest";
import { canTakeBack, readGame, startGame, yourTurn } from "./bot-game";
import { parsePgn } from "./pgn";
import { readSpot, SPOT_ID, spotLine } from "./spot";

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

  it("isn't there for the first move, a move that doesn't exist, or a game from another position", () => {
    expect(spotLine(game, 1, "1. e4")).toBeNull();
    expect(spotLine(game, 99, "")).toBeNull();
    const other = parsePgn('[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"]\n\n1. e4 Ke7 2. e5 *');
    expect(spotLine(other, 3, "2. e5")).toBeNull();
  });
});

describe("readSpot", () => {
  it("reads back what was saved", () => {
    const line = spotLine(game, 5, "3. Nd4")!;
    expect(readSpot(JSON.stringify(line))).toMatchObject([{ id: SPOT_ID, name: line.name, side: "w", sans: line.sans, own: true }]);
  });
  it("finds nothing when it is missing or damaged", () => {
    for (const raw of [null, "", "{", "null", "[]", '{"id":"x"}', '{"id":"x","name":"x","side":"w","sans":["e5"]}']) expect(readSpot(raw)).toEqual([]);
  });
});
