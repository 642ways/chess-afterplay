import { describe, expect, it } from "vitest";
import type { Checked } from "./habits";
import type { GameSummary } from "./import-types";
import { newGames, nextToCheck, playedGames, playerId, readPlayer } from "./new-games";

const check = (id: string, playedAt?: number, who = "lichess:ann") => ({ id, playedAt, who: playedAt ? who : undefined }) as Checked;
const game = (id: string, playedAt: number) => ({ id, playedAt });

describe("readPlayer", () => {
  it("reads the saved site and username", () => {
    expect(readPlayer("chesscom:Ann_1")).toEqual({ source: "chesscom", name: "Ann_1" });
  });
  it.each([null, "", "chesscom:", "elsewhere:ann"])("is null for %j", (raw) => expect(readPlayer(raw)).toBeNull());
  it("names the player the same way whatever the capitals", () => {
    expect(playerId({ source: "lichess", name: "Ann" })).toBe("lichess:ann");
  });
});

describe("nextToCheck", () => {
  it("starts with the oldest, so the rest stays new when you stop", () => {
    const games = [game("e", 50), game("d", 40), game("c", 30), game("b", 20)];
    const [first] = nextToCheck(newGames(games, [check("b", 20)], "lichess:ann"), 2);
    expect(first.id).toBe("c");
    expect(newGames(games, [check("b", 20), check(first.id, first.playedAt)], "lichess:ann").map((g) => g.id)).toEqual(["e", "d"]);
  });
});

describe("newGames", () => {
  const games = [game("d", 40), game("c", 30), game("b", 20), game("a", 10)];

  it("has the games played after the last checked one", () => {
    expect(newGames(games, [check("b", 20)], "lichess:ann").map((g) => g.id)).toEqual(["d", "c"]);
  });
  it("leaves out older games that were never checked", () => {
    expect(newGames(games, [check("d", 40)], "lichess:ann")).toEqual([]);
  });
  it("is empty before the first check: then every game would be new", () => {
    expect(newGames(games, [], "lichess:ann")).toEqual([]);
  });
  it("ignores another player's checks", () => {
    expect(newGames(games, [check("x", 35, "lichess:bob")], "lichess:ann")).toEqual([]);
  });
  it("counts from a check that has left the list", () => {
    expect(newGames(games, [check("old", 5)], "lichess:ann")).toHaveLength(4);
  });
  it("finds the date of an old check without one in the list", () => {
    expect(newGames(games, [check("c")], "lichess:ann").map((g) => g.id)).toEqual(["d"]);
  });
});

describe("playedGames", () => {
  const summary = (over: Partial<GameSummary>) => ({ id: "g", white: "Ann", black: "Bob", playedAt: 1, pgn: '[Event "x"]\n\n1. e4 e5 *', ...over }) as GameSummary;

  it("names games as the habits page does: by the side you played", () => {
    expect(playedGames([summary({}), summary({ id: "h", white: "Bob", black: "ANN" })], "ann")).toEqual([
      { id: "g#w", playedAt: 1 },
      { id: "h#b", playedAt: 1 },
    ]);
  });
  it("leaves out games without a move, which can't be checked", () => {
    expect(playedGames([summary({ pgn: '[Event "Round 1. e4"]\n\n0-1' })], "ann")).toEqual([]);
  });
});
