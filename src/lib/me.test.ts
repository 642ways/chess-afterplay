import { afterEach, describe, expect, it, vi } from "vitest";
import { dayName, fromYourSide, ME_KEY, myNames, readMe, yourColor } from "./me";
import type { GameSummary } from "./import-types";

const game = (g: Partial<GameSummary>): GameSummary => ({ id: "1", url: "u", white: "Ann", black: "Bob", result: "1-0", timeClass: "blitz", playedAt: 0, pgn: "", ...g });

describe("readMe", () => {
  it("knows you from your last search, and otherwise from the habits page", () => {
    expect(readMe("lichess:ann", "chesscom:bob")).toEqual({ source: "lichess", name: "ann" });
    expect(readMe(null, "chesscom:bob")).toEqual({ source: "chesscom", name: "bob" });
    expect(readMe("nonsense", null)).toBeNull();
  });
});

describe("myNames", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("has the name you were looked up by, and the one in games against a bot", () => {
    vi.stubGlobal("localStorage", { getItem: (k: string) => (k === ME_KEY ? "lichess:ann" : null) });
    expect(myNames()).toEqual(["You", "ann"]);
  });
  it("still knows you in a bot game when storage is blocked", () => {
    expect(yourColor({ white: "Bot (900)", black: "You" }, myNames())).toBe("b");
  });
});

describe("yourColor", () => {
  it("finds your side whatever the capitals", () => {
    expect(yourColor({ white: "Ann", black: "Bob" }, ["bob"])).toBe("b");
    expect(yourColor({ white: "ANN", black: "Bob" }, ["ann"])).toBe("w");
  });
  it("doesn't guess", () => {
    expect(yourColor({ white: "Ann", black: "Bob" }, ["cleo"])).toBeNull();
    expect(yourColor({ white: "Ann", black: "Bob" }, [])).toBeNull();
    expect(yourColor({ white: "Ann", black: "Bob" }, ["ann", "bob"])).toBeNull();
  });
});

describe("fromYourSide", () => {
  it("says who you played and how it went", () => {
    expect(fromYourSide(game({ whiteRating: 1200 }), "bob")).toEqual({ color: "b", opponent: "Ann", rating: 1200, outcome: "Lost" });
    expect(fromYourSide(game({ blackRating: 900 }), "Ann")).toEqual({ color: "w", opponent: "Bob", rating: 900, outcome: "Won" });
    expect(fromYourSide(game({ result: "0-1" }), "bob")?.outcome).toBe("Won");
    expect(fromYourSide(game({ result: "½-½" }), "bob")?.outcome).toBe("Drew");
    expect(fromYourSide(game({ result: "1/2-1/2" }), "ann")?.outcome).toBe("Drew");
    expect(fromYourSide(game({ result: "*" }), "ann")?.outcome).toBe("Unfinished");
  });
  it("is null for a game that isn't yours", () => {
    expect(fromYourSide(game({}), "cleo")).toBeNull();
  });
});

describe("dayName", () => {
  const now = new Date(2026, 11, 23, 9).getTime();
  it("uses words for the last two days and leaves out this year", () => {
    expect(dayName(new Date(2026, 11, 23, 1).getTime(), now)).toBe("Today");
    expect(dayName(new Date(2026, 11, 22, 23).getTime(), now)).toBe("Yesterday");
    expect(dayName(new Date(2026, 11, 20).getTime(), now)).toBe("20 Dec");
    expect(dayName(new Date(2025, 11, 20).getTime(), now)).toBe("20 Dec 2025");
  });
});
