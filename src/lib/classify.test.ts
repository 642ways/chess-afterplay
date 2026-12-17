import { beforeAll, describe, expect, test } from "vitest";
import { baseClass } from "./classify";
import { loadOpenings } from "./openings";
import { SAMPLE_PGN } from "./pgn";
import { cp, fakeReview, mate } from "./test-helpers";

beforeAll(() => loadOpenings());

// Out of the opening book, so grades come from the evaluations alone.
const KING_PAWN = `[SetUp "1"]
[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"]

1. Kd2 Kd7 2. Kd3 Kd6 3. Ke4 Ke6 *`;

describe("baseClass thresholds (win chance lost, in points)", () => {
  test.each([
    [0, true, "best"],
    [30, true, "best"], // the engine's own move is Best whatever the numbers say
    [0, false, "excellent"],
    [1.99, false, "excellent"],
    [2, false, "good"],
    [4.99, false, "good"],
    [5, false, "inaccuracy"],
    [9.99, false, "inaccuracy"],
    [10, false, "mistake"],
    [19.99, false, "mistake"],
    [20, false, "blunder"],
    [80, false, "blunder"],
  ] as const)("loss %d, engine's move %s -> %s", (loss, best, cls) => {
    expect(baseClass(loss, best)).toBe(cls);
  });
});

describe("reviewGame", () => {
  test("a move that throws away a won position is a blunder, and names the better move", () => {
    const r = fakeReview(KING_PAWN, {
      0: { score: cp(300), best: "e2e4" }, // White +3, wanted e4
      1: { score: cp(-300) }, // after Kd2: Black +3
    });
    expect(r.moves[0].classification).toBe("blunder");
    expect(r.moves[0].bestSan).toBe("e4");
    expect(r.moves[0].explanation).toContain("e4 was stronger");
  });

  test("handing the advantage straight back after the opponent's blunder is a miss", () => {
    const r = fakeReview(KING_PAWN, {
      0: { score: cp(300), best: "e2e4" },
      1: { score: cp(-300), best: "e8e7" }, // Black could keep +3...
      2: { score: cp(300) }, // ...but Kd7 gives it back
    });
    expect(r.moves[0].classification).toBe("blunder");
    expect(r.moves[1].classification).toBe("miss");
  });

  test("the only move that holds is Great", () => {
    const r = fakeReview(KING_PAWN, { 0: { score: cp(300), second: { score: cp(-100) } } });
    expect(r.moves[0].classification).toBe("great");
  });

  test("a recapture is never Great, however forced", () => {
    const r = fakeReview(
      `[SetUp "1"]
[FEN "3qk3/8/8/3p4/4P3/8/8/4K3 w - - 0 1"]

1. exd5 Qxd5 *`,
      { 1: { score: cp(0), second: { score: cp(400) } } },
    );
    expect(r.moves[1].classification).toBe("best");
  });

  test("checkmate is Best, not Great, even when nothing else wins", () => {
    const r = fakeReview(
      `[SetUp "1"]
[FEN "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1"]

1. Ra8# 1-0`,
      { 0: { score: mate(1), second: { score: cp(0) } } },
    );
    expect(r.moves[0].classification).toBe("best");
    expect(r.moves[0].explanation).toBe("Ra8# is checkmate. White wins.");
  });

  test("Opera Game: book moves, the opening name, and Qb8+ as Brilliant", () => {
    // 16. Qb8+ (ply 31) leaves the queen to Nxb8 and forces mate.
    const r = fakeReview(SAMPLE_PGN, { 30: { score: mate(2) }, 31: { score: mate(1) } });
    expect(r.moves[0].classification).toBe("book");
    expect(r.opening).toBe("Philidor Defense");
    expect(r.moves[30].classification).toBe("brilliant");
    expect(r.moves[32].classification).toBe("best"); // 17. Rd8# delivers mate: not Great or Brilliant
  });

  test("accuracy is 100 when every move is the engine's, and lower after a blunder", () => {
    expect(fakeReview(SAMPLE_PGN).accuracy).toEqual({ w: 100, b: 100 });
    const r = fakeReview(KING_PAWN, { 0: { score: cp(300), best: "e2e4" }, 1: { score: cp(-300) } });
    expect(r.accuracy.w).toBeLessThan(100);
    expect(r.accuracy.b).toBe(100);
  });
});
