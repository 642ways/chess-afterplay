import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { botMove, chooseMove, describeBot, ELO_STEP, MAX_ELO, MIN_ELO } from "./bots";
import type { Engine } from "./engine";
import type { EngineLine } from "./types";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
// White's queen on d1 can take a free knight on d5, or walk into the pawn on e6.
const FREE_KNIGHT = "4k3/5p2/4p3/3n4/8/8/8/3QK3 w - - 0 30";
const MATE_IN_ONE = "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 30";

/** A small seeded generator, so every run picks the same moves. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const cp = (uci: string, value: number): EngineLine => ({ score: { kind: "cp", value }, pv: [uci], depth: 3 });
const mate = (uci: string, value: number): EngineLine => ({ score: { kind: "mate", value }, pv: [uci], depth: 3 });
const allLevels = Array.from({ length: (MAX_ELO - MIN_ELO) / ELO_STEP + 1 }, (_, i) => MIN_ELO + i * ELO_STEP);

/** How often each move is picked in 150 tries, 0..1. */
function shares(lines: EngineLine[], fen: string, elo: number): Record<string, number> {
  const random = seeded(7);
  const out: Record<string, number> = {};
  for (let i = 0; i < 150; i++) {
    const uci = chooseMove(lines, fen, elo, random);
    out[uci] = (out[uci] ?? 0) + 1 / 150;
  }
  return out;
}

describe("chooseMove", () => {
  const opening = [cp("e2e4", 35), cp("d2d4", 30), cp("g1f3", 28), cp("a2a4", -10), cp("e1e2", -60)];

  it("gives the same move for the same random numbers", () => {
    const pick = () => Array.from({ length: 20 }, ((r) => () => chooseMove(opening, START, 800, r))(seeded(3)));
    expect(pick()).toEqual(pick());
  });

  it("varies the opening at every level it is used for", () => {
    for (const elo of [400, 800, 1300]) expect(Object.keys(shares(opening, START, elo)).length).toBeGreaterThan(2);
  });

  it("only plays legal moves, whatever the lines say", () => {
    const lines = [cp("e2e5", 900), cp("e2e4", 30)];
    for (const elo of allLevels) expect(chooseMove(lines, START, elo, seeded(elo))).toBe("e2e4");
  });

  it("still finds a legal move without any line", () => {
    for (const r of [0, 0.5, 0.999999]) {
      const uci = chooseMove([], START, 400, () => r);
      expect(new Chess(START).moves({ verbose: true }).map((m) => m.from + m.to)).toContain(uci);
    }
  });

  it("handles the ends of the random range", () => {
    for (const r of [0, 0.999999, 1]) expect(opening.map((l) => l.pv[0])).toContain(chooseMove(opening, START, 400, () => r));
  });

  it("throws when the game is over", () => {
    expect(() => chooseMove([], "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1", 800)).toThrow("The game is over.");
  });

  it("takes a free piece most of the time, and more surely as the rating rises", () => {
    // Many quiet moves next to the one capture, as in a real position.
    const quiet = new Chess(FREE_KNIGHT).moves({ verbose: true }).map((m) => m.from + m.to).filter((u) => u !== "d1d5");
    const lines = [cp("d1d5", 700), ...quiet.map((u) => cp(u, 340))];
    const took = [400, 700, 1000, 1300].map((elo) => shares(lines, FREE_KNIGHT, elo).d1d5);
    expect(took[0]).toBeGreaterThan(0.6);
    expect(took[2]).toBeGreaterThan(0.85);
    for (let i = 1; i < took.length; i++) expect(took[i]).toBeGreaterThan(took[i - 1]);
  });

  it("takes back most of the time, even among the weakest", () => {
    // Every move but taking back leaves White a knight down.
    const quiet = new Chess(FREE_KNIGHT).moves({ verbose: true }).map((m) => m.from + m.to).filter((u) => u !== "d1d5");
    const lines = [cp("d1d5", 0), ...quiet.map((u) => cp(u, -320))];
    expect(shares(lines, FREE_KNIGHT, 400).d1d5).toBeGreaterThan(0.6);
  });

  it("walks the king in an endgame, also when a set-up position says it is move 1", () => {
    const fen = "8/5k2/8/8/8/8/5PK1/R7 w - - 0 1";
    const lines = [cp("g2f3", 500), cp("a1b1", 500)];
    expect(shares(lines, fen, 800).g2f3).toBeGreaterThan(0.4);
  });
  it("brings pieces out in the opening rather than walking the king", () => {
    const share = shares([cp("g1f3", 0), cp("a2a4", 0), cp("e2e4", 0)], START, 400);
    expect(share.g1f3).toBeGreaterThan(share.a2a4 * 2);
    const king = shares([cp("g1f3", 0), cp("e1e2", 0)], "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2", 400);
    expect(king.g1f3).toBeGreaterThan(0.8);
  });

  it("almost never throws the queen away at 1000", () => {
    const lines = [cp("d1d2", 0), cp("e1e2", -5), cp("d1d4", -900)];
    const quiet = "4k3/8/8/4p3/8/8/8/3QK3 w - - 0 30";
    expect(shares(lines, quiet, 1000).d1d4 ?? 0).toBeLessThan(0.02);
    expect(shares(lines, quiet, 400).d1d4 ?? 0).toBeLessThan(0.2);
  });

  it("plays Black's side of the score", () => {
    const fen = "4k3/8/8/8/3Nq3/8/8/4K3 b - - 0 30";
    const lines = [cp("e4d4", -900), cp("e8e7", -500), cp("e4e2", 300)];
    expect(shares(lines, fen, 1300).e4d4).toBeGreaterThan(0.95);
  });

  it("still picks well above the ratings it is made for", () => {
    const lines = [cp("e2e4", 400), cp("a2a4", -300)];
    expect(shares(lines, START, 2200).e2e4).toBeGreaterThan(0.95);
  });

  it("sees a mate in one more surely as the rating rises", () => {
    const lines = [mate("a1a8", 1), cp("a1a7", 500), cp("a1a6", 480), cp("a1a5", 470)];
    const [low, high] = [400, 1300].map((elo) => shares(lines, MATE_IN_ONE, elo).a1a8);
    expect(low).toBeGreaterThan(0.8);
    expect(high).toBeGreaterThan(0.99);
  });
});

describe("botMove", () => {
  function fakeEngine(limited: string) {
    const calls: string[] = [];
    const engine = {
      newGame: async () => void calls.push("newGame"),
      limitedMove: async (_fen: string, o: { elo: number }) => (calls.push(`limited ${o.elo}`), limited),
      analyze: async () => (calls.push("analyze"), [cp("e2e4", 30)]),
    } as unknown as Engine;
    return { engine, calls };
  }

  it("uses the engine's own limit for the higher ratings only", async () => {
    const high = fakeEngine("d2d4");
    expect(await botMove(high.engine, START, 2000)).toBe("d2d4");
    expect(high.calls).toEqual(["newGame", "limited 2000"]);
    const low = fakeEngine("d2d4");
    expect(await botMove(low.engine, START, 800)).toBe("e2e4");
    expect(low.calls).toEqual(["newGame", "analyze"]);
  });

  it("keeps the rating within the range", async () => {
    const { engine, calls } = fakeEngine("d2d4");
    await botMove(engine, START, 9000);
    expect(calls).toContain("limited 2400");
  });

  it("plays won endings with more care, for either colour", async () => {
    const white = fakeEngine("a1a8");
    await botMove(white.engine, MATE_IN_ONE, 1500);
    expect(white.calls).toContain("limited 2100");
    const black = fakeEngine("a1a8");
    await botMove(black.engine, "r5k1/8/8/8/8/8/5PPP/6K1 b - - 0 30", 2200);
    expect(black.calls).toContain("limited 2400");
    const behind = fakeEngine("g1f1");
    await botMove(behind.engine, "r5k1/8/8/8/8/8/5PPP/6K1 w - - 0 30", 1500);
    expect(behind.calls).toContain("limited 1500");
  });

  it("falls back to a legal move when the engine gives none", async () => {
    expect(await botMove(fakeEngine("(none)").engine, START, 2000)).toBe("e2e4");
  });

  it("throws when the game is over", async () => {
    const { engine } = fakeEngine("(none)");
    for (const elo of [400, 2000]) await expect(botMove(engine, "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1", elo)).rejects.toThrow("The game is over.");
  });
});

describe("describeBot", () => {
  it("has a plain name and sentence for every level", () => {
    for (const elo of allLevels) {
      const { name, about } = describeBot(elo);
      expect(name).not.toBe("");
      expect(about).toMatch(/^[A-Z][^—]*\.$/);
    }
    expect(new Set(allLevels.map((e) => describeBot(e).name)).size).toBeGreaterThan(4);
  });
});
