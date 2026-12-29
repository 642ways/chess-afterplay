import { beforeAll, describe, expect, it } from "vitest";
import { reviewGame } from "./classify";
import { loadOpenings } from "./openings";
import { parsePgn, SAMPLE_PGN } from "./pgn";
import { isPacked, packReview, reviewId, unpackReview } from "./review-pack";
import { cp, fakeReview, mate } from "./test-helpers";
import type { GameReview } from "./types";

beforeAll(loadOpenings);

const again = (r: GameReview): GameReview => {
  const p = JSON.parse(JSON.stringify(packReview(r)));
  expect(isPacked(p)).toBe(true);
  const { game, positions } = unpackReview(p);
  return { ...reviewGame(game, positions, p.depth), at: p.at };
};

describe("a packed review", () => {
  it("opens as the same review", () => {
    const r = { ...fakeReview(SAMPLE_PGN, { 6: { score: cp(-40), best: "f3e5", second: { score: mate(-3), move: "a2a3" } }, 30: { score: mate(2) } }), at: 5 };
    expect(again(r)).toEqual(r);
  });
  it("keeps clocks, ratings, promotions, and a game from a set position", () => {
    const pgn = '[White "Ann"]\n[Black "Bob"]\n[WhiteElo "900"]\n[SetUp "1"]\n[FEN "8/P6k/8/8/8/8/7K/8 w - - 0 40"]\n\n40. a8=Q {[%clk 0:01:02.5]} Kg7 41. Qb7+ {[%clk 0:01:00]} 1-0';
    const r = { ...fakeReview(pgn), at: 0 };
    expect(r.game.moves[0].clock).toBe(62.5);
    expect(again(r)).toEqual(r);
  });
  it("packs to the same text after it was opened, so devices don't keep sending it", () => {
    const r = { ...fakeReview(SAMPLE_PGN), at: 7 };
    expect(JSON.stringify(packReview(again(r)))).toBe(JSON.stringify(packReview(r)));
  });
  it("is much smaller", () => {
    const r = fakeReview(SAMPLE_PGN);
    expect(JSON.stringify(packReview(r)).length * 5).toBeLessThan(JSON.stringify(r).length);
  });
  it("refuses damaged ones", () => {
    const p = packReview(fakeReview("1. e4 e5 *"));
    expect(() => unpackReview({ ...p, evals: p.evals.slice(1) })).toThrow();
    expect(() => unpackReview({ ...p, game: { ...p.game, moves: "e2e4 e2e4" } })).toThrow();
    expect(() => unpackReview({ ...p, evals: ["", "0/1 a2a3", "0/1 a2a3"] })).toThrow();
    for (const v of [null, 5, {}, { ...p, evals: [1] }, { ...p, game: null }, { ...p, at: "x" }]) expect(isPacked(v)).toBe(false);
  });
});

describe("reviewId", () => {
  it("is the same for the same game, and another for other players or moves", () => {
    const id = (white: string, moves: string) => reviewId(parsePgn(`[White "${white}"]\n\n${moves}`));
    expect(id("Ann", "1. e4 e5")).toBe(id("Ann", "1. e4 e5"));
    expect(new Set([id("Ann", "1. e4 e5"), id("Bob", "1. e4 e5"), id("Ann", "1. e4 c5"), id("Ann", "1. e4")]).size).toBe(4);
  });
});
