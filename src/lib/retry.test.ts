import { beforeAll, describe, expect, test } from "vitest";
import type { LiveEval } from "./live-eval";
import { loadOpenings } from "./openings";
import { judgeAttempt, retryPlies, nextMistake } from "./retry";
import { cp, fakeReview } from "./test-helpers";

beforeAll(() => loadOpenings());

const GAME = `[SetUp "1"]
[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"]

1. Kd2 Kd7 2. Kd3 Kd6 *`;

// White blunders on move 1 (Kd2 instead of e4); the engine's second choice was Kf2.
const review = () =>
  fakeReview(GAME, {
    0: { score: cp(300), best: "e2e4", second: { score: cp(250), move: "e1f2" } },
    1: { score: cp(-300) },
  });

const live = (fen: string, score: number, depth: number, done = false): LiveEval => ({
  fen,
  score: cp(score),
  pv: [],
  lines: [{ score: cp(score), pv: [] }],
  depth,
  done,
});

describe("retryPlies", () => {
  test("lists one player's mistakes, blunders and misses only", () => {
    const r = review();
    expect(r.moves[0].classification).toBe("blunder");
    expect(retryPlies(r, "w")).toEqual([1]);
    expect(retryPlies(r, "b")).toEqual([]);
  });
});

describe("judgeAttempt", () => {
  test("the engine's move passes at once", () => {
    expect(judgeAttempt(review(), 1, "e2e4", null)).toEqual({ cls: "best", pass: true, gameMove: false });
  });

  test("the game's own move fails, with its original grade", () => {
    expect(judgeAttempt(review(), 1, "e1d2", null)).toEqual({ cls: "blunder", pass: false, gameMove: true });
  });

  test("the engine's second choice is graded from the review, without waiting", () => {
    // +3.00 -> +2.50 for White: under 5 points lost, so Good enough.
    const v = judgeAttempt(review(), 1, "e1f2", null);
    expect(v?.pass).toBe(true);
    expect(["excellent", "good"]).toContain(v?.cls);
  });

  test("any other move waits for a deep enough live search", () => {
    const fen = "4k3/8/8/8/8/4P3/8/4K3 b - - 0 1"; // after e3
    expect(judgeAttempt(review(), 1, "e2e3", null)).toBeNull();
    expect(judgeAttempt(review(), 1, "e2e3", live(fen, 290, 10))).toBeNull(); // still shallow
    expect(judgeAttempt(review(), 1, "e2e3", live(fen, 290, 14))?.pass).toBe(true);
    expect(judgeAttempt(review(), 1, "e2e3", live(fen, 0, 9, true))).toEqual({ cls: "blunder", pass: false, gameMove: false });
  });
});

describe("nextMistake", () => {
  const moves = (["best", "blunder", "inaccuracy", "miss", "mistake"] as const).map((classification, i) => ({ ply: i + 1, classification }));
  test("goes to the next mistake, miss or blunder after the move on show", () => {
    expect(nextMistake(moves, 0)).toBe(2);
    expect(nextMistake(moves, 2)).toBe(4);
    expect(nextMistake(moves, 5)).toBeNull();
  });
  test("can look at one player's moves only", () => {
    const colors = ["w", "b", "w", "b", "w"] as const;
    expect(nextMistake(moves, 0, (i) => colors[i] === "w")).toBe(5);
  });
});
