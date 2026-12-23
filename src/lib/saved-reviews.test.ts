import { describe, expect, it } from "vitest";
import { parsePgn } from "./pgn";
import { addReview, findReview, gameStamp, KEEP, LAST_KEY, loadReviews, REVIEWS_KEY, storeReviews } from "./saved-reviews";
import type { GameReview } from "./types";

const review = (moves: string, depth = 16, white = "Ann"): GameReview => ({
  game: parsePgn(`[White "${white}"]\n[Black "Bob"]\n\n${moves}`),
  positions: [],
  moves: [],
  accuracy: { w: 90, b: 80 },
  depth,
});

/** Storage that holds a limited number of characters, like the browser's. */
function storage(limit = Infinity, start: Record<string, string> = {}) {
  const data = new Map(Object.entries(start));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      const others = [...data].reduce((n, [key, x]) => (key === k ? n : n + x.length), 0);
      if (others + v.length > limit) throw new Error("full");
      data.set(k, v);
    },
    removeItem: (k: string) => void data.delete(k),
  };
}

describe("saved reviews", () => {
  it("puts the newest first and keeps each game once", () => {
    const a = review("1. e4 e5");
    const b = review("1. d4 d5");
    const again = review("1. e4 e5", 20);
    expect(addReview(addReview([a], b), again)).toEqual([again, b]);
  });
  it("tells apart the same moves by other players", () => {
    expect(addReview([review("1. e4 e5")], review("1. e4 e5", 16, "Cleo"))).toHaveLength(2);
  });
  it("keeps a limited number", () => {
    let list: GameReview[] = [];
    for (let i = 0; i < KEEP + 3; i++) list = addReview(list, review("1. e4 e5", 16, `P${i}`));
    expect(list).toHaveLength(KEEP);
    expect(list[0].game.white).toBe(`P${KEEP + 2}`);
  });
  it("finds a review of the game, but not one that looked less deep than you ask", () => {
    const a = review("1. e4 e5", 16);
    expect(findReview([a], parsePgn('[White "Ann"]\n[Black "Bob"]\n\n1. e4 e5'), 12)).toBe(a);
    expect(findReview([a], a.game, 20)).toBeUndefined();
    expect(findReview([a], review("1. e4 c5").game, 12)).toBeUndefined();
  });
  it("recognizes a game in a list by its players and starting time, since chess.com's two addresses differ", () => {
    const pgn = (time: string, link: string) =>
      `[White "Ann"]\n[Black "Bob"]\n[UTCDate "2026.12.15"]\n[UTCTime "${time}"]\n[Link "${link}"]\n\n1. e4 e5`;
    const stamp = gameStamp(pgn("18:10:25", "https://www.chess.com/game/daily/cce2"));
    expect(gameStamp(parsePgn(pgn("18:10:25", "https://www.chess.com/game/daily/109")).headers)).toBe(stamp);
    expect(gameStamp(pgn("18:10:26", "x"))).not.toBe(stamp);
    expect(gameStamp('[White "Ann"]\n[Black "Bob"]\n\n1. e4')).toBeNull();
  });
  it("still opens the one review saved by older versions", () => {
    const a = review("1. e4 e5");
    expect(loadReviews(storage(Infinity, { [LAST_KEY]: JSON.stringify(a) }))).toEqual([a]);
  });
  it("survives damaged storage", () => {
    for (const bad of ["{", "3", "null", '[{"game":1}]']) expect(loadReviews(storage(Infinity, { [REVIEWS_KEY]: bad }))).toEqual([]);
  });
  it("drops the oldest when the browser is full", () => {
    const list = ["A", "B", "C"].map((n) => review("1. e4 e5", 16, n));
    const s = storage(JSON.stringify(list.slice(0, 2)).length + 5);
    expect(storeReviews(s, list)).toEqual(list.slice(0, 2));
    expect(loadReviews(s)).toEqual(list.slice(0, 2));
  });
});
