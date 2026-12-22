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

describe("the text under a move", () => {
  const PGN = "1. e4 e5 2. Nf3 Nc6 3. Bc4 h6 4. a3 Qg5 5. Nxg5 hxg5";

  test("says why a move was bad and what was better", () => {
    const r = fakeReview(PGN, { 7: { best: "g8f6" }, 8: { score: cp(900), best: "f3g5" } });
    expect(r.moves[7].why).toBe("piece");
    expect(r.moves[7].explanation).toBe("It lets White take the queen on g5 with Nxg5. Nf6 was stronger.");
  });
  test("says what the better move would have won", () => {
    const r = fakeReview("1. e4 e5 2. Nf3 Nc6 3. Bc4 h6 4. a3 Qg5 5. a4 Qg6", { 7: { best: "g8f6" }, 8: { score: cp(900), best: "f3g5" }, 9: { score: cp(0) } });
    expect(r.moves[8].classification).toBe("miss");
    expect(r.moves[8].explanation).toBe("Black had just made an error, and a4 lets the chance go. Nxg5 was stronger: it takes the queen on g5.");
  });
  test("shows the best reply when there is no clear reason", () => {
    const r = fakeReview(KING_PAWN, { 0: { score: cp(300), best: "e2e4" }, 1: { score: cp(0), best: "e8d7" } });
    expect(r.moves[0].why).toBe("quiet");
    expect(r.moves[0].explanation).toBe("The position was winning for White and is now about equal. Black's best reply is Kd7. e4 was stronger.");
  });
  test("says what a good move wins", () => {
    const r = fakeReview(PGN, { 7: { best: "g8f6" }, 8: { score: cp(900), best: "f3g5" }, 9: { score: cp(900) } });
    expect(r.moves[8].classification).toBe("best");
    expect(r.moves[8].explanation).toContain("It takes the queen on g5.");
  });
});

describe("game accuracy", () => {
  // Real games with Lichess's evaluations (centipawns, or # and moves to mate) and the accuracy it
  // shows for them, rounded to whole numbers.
  const LICHESS = [
    {
      moves: "e4 c5 b4 b6 Nf3 Bb7 bxc5 Bxe4 Nc3 Nf6 Nxe4 Nxe4 cxb6 Qxb6 Ba3 Qxf2#",
      evals: "18 32 -34 14 -14 0 7 1 9 56 18 26 9 10 #-1 #0",
      accuracy: { w: 44, b: 92 },
    },
    {
      moves: "f4 d5 Nf3 c5 e3 Nc6 b3 Nf6 Bb2 Bf5 Ba3 e6 Bb5 a6 Bxc6+ bxc6 Ne5 Ne4 O-O Qh4 Nxc6 Bd6 d3 Nf6 Bb2 Ng4 h3 Nxe3 Qe1 Nxf1 Qxh4",
      evals: "-23 -17 -24 -19 -28 -12 -22 0 -5 15 -64 -41 -47 24 23 23 -12 58 51 222 107 143 147 161 -638 -649 -632 -632 -655 682 721",
      accuracy: { w: 61, b: 39 },
    },
  ];

  test.each(LICHESS)("matches Lichess when the evaluations are the same: $accuracy.w and $accuracy.b", ({ moves, evals, accuracy }) => {
    const scores = ["15", ...evals.split(" ")].map((e) => (e.startsWith("#") ? mate(Number(e.slice(1))) : cp(Number(e))));
    // "a1a1": the engine's choice is never the move played, so only the evaluations count.
    const r = fakeReview(moves, Object.fromEntries(scores.map((score, i) => [i, { score, best: "a1a1" }])));
    expect(Math.abs(r.accuracy.w - accuracy.w)).toBeLessThanOrEqual(0.55);
    expect(Math.abs(r.accuracy.b - accuracy.b)).toBeLessThanOrEqual(0.55);
  });
});
