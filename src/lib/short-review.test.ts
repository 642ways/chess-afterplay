import { beforeAll, describe, expect, it } from "vitest";
import { loadOpenings } from "./openings";
import { shortOf } from "./short-review";
import { cp, fakeReview, mate, type FakePosition } from "./test-helpers";

beforeAll(loadOpenings);

const PGN = "1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6 6. O-O O-O 7. h3 a6 8. Bb3 Ba7 9. Re1 h6 10. Nbd2 Re8 11. Nf1 Be6 12. Bc2 d5 13. exd5 Bxd5 14. Ng3 Qd7";
/** score by ply: it stays until the next one. best: the engine's move there, when it isn't the one played. */
const review = (scores: Record<number, number>, best: Record<number, string> = {}, second: Record<number, number> = {}) => {
  const out: Record<number, FakePosition> = {};
  let now = 20;
  for (let ply = 0; ply <= 28; ply++) {
    now = scores[ply] ?? now;
    out[ply] = { score: cp(now), ...(best[ply] && { best: best[ply] }), ...(second[ply] !== undefined && { second: { score: cp(second[ply]) } }) };
  }
  return fakeReview(PGN, out);
};
const kinds = (r: ReturnType<typeof review>, side: "w" | "b") => shortOf(r, side, true).map((m) => [m.kind, m.ply]);

describe("shortOf", () => {
  it("finds where the game turned, from both sides", () => {
    // 11. Nf1 (ply 21) drops White from even to lost, for good.
    const r = review({ 21: -400 }, { 20: "a2a4" });
    const turn = (side: "w" | "b", isYou = true) => shortOf(r, side, isYou).find((m) => m.kind === "turn");
    expect(turn("w")).toMatchObject({ kind: "turn", ply: 21, title: "Here the game turned against you", retry: true });
    expect(turn("b")).toMatchObject({ kind: "turn", ply: 21, title: "Here the game turned your way", retry: false });
    expect(turn("w", false)!.title).toBe("Here the game turned against White");
  });

  it("takes the last turn when it went back and forth", () => {
    const r = review({ 15: -300, 18: 20, 21: -400 }, { 14: "a2a4", 17: "a7a5", 20: "a2a4" });
    expect(shortOf(r, "w", true).find((m) => m.kind === "turn")!.ply).toBe(21);
  });

  it("adds your most costly other move and the chance you missed", () => {
    // 8. Bb3 loses a lot, Black gives it back, 10. Nbd2 lets that go; 12. Bc2 decides.
    const r = review({ 15: -300, 18: 400, 19: 10, 23: -500 }, { 14: "a2a4", 17: "a7a5", 18: "c1h6", 22: "a2a4" });
    const got = shortOf(r, "w", true);
    expect(got.map((m) => m.ply)).toEqual([...got.map((m) => m.ply)].sort((a, b) => a - b));
    expect(new Set(got.map((m) => m.ply)).size).toBe(got.length);
    expect(got.find((m) => m.kind === "turn")!.ply).toBe(23);
    expect(got.find((m) => m.kind === "chance")).toMatchObject({ ply: 19, title: "The chance you missed" });
    expect(got.find((m) => m.kind === "cost")).toMatchObject({ ply: 15, title: "Another move that cost you" });
    expect(got.length).toBeLessThanOrEqual(4);
    // When the other side's move decided it, yours is the most costly one.
    const won = review({ 15: -300, 18: 400 }, { 14: "a2a4", 17: "a7a5" });
    expect(shortOf(won, "w", true).find((m) => m.kind === "cost")).toMatchObject({ ply: 15, title: "Your most costly mistake" });
  });

  it("always ends up with something you did well", () => {
    // 10. Nbd2 (ply 19) is the only good move there.
    const great = shortOf(review({}, {}, { 18: -500 }), "w", true);
    expect(great).toEqual([expect.objectContaining({ kind: "good", ply: 19, title: "What you did well" })]);
    // Nothing special: a long stretch without a mistake.
    const calm = shortOf(review({ 21: -400 }, { 20: "a2a4" }), "b", true).find((m) => m.kind === "good")!;
    expect(calm.text).toMatch(/moves in a row/);
  });

  it("leaves out what no longer mattered", () => {
    // Lost from 11. Nf1 on. After that White takes a pawn, and slips a little.
    const r = review({ 21: -700, 25: -900 }, { 20: "a2a4", 24: "a2a4" }, { 18: -500, 22: -1500 });
    expect(kinds(r, "w")).toEqual([["good", 19], ["turn", 21]]);
  });

  it("has nothing about a chance or a mistake when you made none", () => {
    expect(kinds(review({}), "w").map(([k]) => k)).toEqual(["good"]);
  });

  it("doesn't praise a game of two moves", () => {
    expect(shortOf(fakeReview("1. f3 e5 2. g4 Qh4#", { 1: { score: cp(-60) }, 2: { score: cp(-80), best: "e2e4" }, 3: { score: mate(-1) } }), "w", true).map((m) => m.kind)).toEqual(["turn"]);
  });
});
