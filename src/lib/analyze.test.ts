import { describe, expect, it } from "vitest";
import { analyzeGame, analyzeGames, type GameEngine, type Progress } from "./analyze";
import { parsePgn } from "./pgn";
import type { EngineLine, GameReview } from "./types";

const RUY = parsePgn("1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O *"); // 17 positions
const MATE = parsePgn("1. f3 e5 2. g4 Qh4# 0-1"); // 5 positions, the last one mate

const never = new AbortController().signal;

/**
 * An engine whose score depends only on the position. It logs its work.
 * `ready` holds its searches back until it returns true, to play a slow engine without a clock.
 */
class FakeEngine implements GameEngine {
  log: string[] = [];
  lines = new Set<number>();
  constructor(private ready = () => true) {}
  async newGame() {
    this.log.push("new");
  }
  async analyze(fen: string, opts: { multiPv: number }): Promise<EngineLine[]> {
    this.log.push(fen);
    this.lines.add(opts.multiPv);
    do await new Promise((r) => setTimeout(r, 0));
    while (!this.ready());
    const value = [...fen].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 997, 7) - 498;
    return [{ score: { kind: "cp", value }, pv: ["a1a1"], depth: 12 }];
  }
  get searched() {
    return this.log.filter((x) => x !== "new");
  }
}

const fensOf = (g: typeof RUY) => [g.startFen, ...g.moves.map((m) => m.fenAfter)];

describe("sharing work between engines", () => {
  it("gives a free engine the next block instead of a fixed share", async () => {
    const quick = new FakeEngine();
    const slow = new FakeEngine(() => quick.searched.length === 13);
    await analyzeGame(RUY, "fast", [slow, quick], () => undefined, never);
    expect(slow.searched).toHaveLength(4); // one block, while the other engine did the rest
    expect(quick.searched).toHaveLength(13);
  });

  it("clears the engine before every block of four, so results don't depend on who ran it", async () => {
    const e = new FakeEngine();
    await analyzeGame(RUY, "fast", [e], () => undefined, never);
    const f = fensOf(RUY);
    expect(e.log).toEqual(["new", ...f.slice(0, 4), "new", ...f.slice(4, 8), "new", ...f.slice(8, 12), "new", ...f.slice(12, 16), "new", f[16]]);
  });

  it("gives the same review with one engine as with five", async () => {
    const one = await analyzeGame(RUY, "fast", [new FakeEngine()], () => undefined, never);
    const five = await analyzeGame(RUY, "fast", [1, 2, 3, 4, 5].map(() => new FakeEngine()), () => undefined, never);
    expect(five).toEqual(one);
  });

  it("starts the next game while the last block of this one is still running", async () => {
    const finished: number[] = [];
    const quick = new FakeEngine();
    const slow = new FakeEngine(() => finished.length > 0);
    await analyzeGames([RUY, MATE], { preset: "fast", lines: 1 }, [slow, quick], { onGame: (i) => finished.push(i) }, never);
    expect(quick.searched).toContain(MATE.moves[0].fenAfter);
    expect(finished).toEqual([1, 0]);
  });

  it("reviews each of several games as it would alone", async () => {
    const got: GameReview[] = [];
    await analyzeGames([RUY, MATE], { preset: "fast", lines: 2 }, [new FakeEngine(), new FakeEngine()], { onGame: (i, r) => (got[i] = r) }, never);
    expect(got[0]).toEqual(await analyzeGame(RUY, "fast", [new FakeEngine()], () => undefined, never));
    expect(got[1]).toEqual(await analyzeGame(MATE, "fast", [new FakeEngine()], () => undefined, never));
  });

  it("asks for as many lines as it's told: two for a review", async () => {
    const a = new FakeEngine();
    await analyzeGames([MATE], { preset: "fast", lines: 1 }, [a], {}, never);
    expect([...a.lines]).toEqual([1]);
    const b = new FakeEngine();
    await analyzeGame(MATE, "fast", [b], () => undefined, never);
    expect([...b.lines]).toEqual([2]);
  });

  it("stops when cancelled", async () => {
    const abort = new AbortController();
    const e = new FakeEngine();
    const run = analyzeGame(RUY, "fast", [e], (p) => p.done === 3 && abort.abort(), abort.signal);
    await expect(run).rejects.toThrow("cancelled");
    expect(e.searched).toHaveLength(3);
  });
});

describe("engines that stop", () => {
  class Breaks extends FakeEngine {
    constructor(private after: number) {
      super();
    }
    async analyze(fen: string, opts: { multiPv: number }) {
      if (this.searched.length >= this.after) throw new Error("out of memory");
      return super.analyze(fen, opts);
    }
  }

  it("leaves the work to the others, with the same review", async () => {
    const one = await analyzeGame(RUY, "fast", [new FakeEngine()], () => undefined, never);
    for (const after of [0, 2, 5]) {
      const seen: Progress[] = [];
      expect(await analyzeGame(RUY, "fast", [new Breaks(after), new FakeEngine()], (p) => seen.push(p), never)).toEqual(one);
      expect(seen.at(-1)).toMatchObject({ done: 17, total: 17 });
    }
  });

  it("gives up when none is left", async () => {
    await expect(analyzeGame(RUY, "fast", [new Breaks(0), new Breaks(2)], () => undefined, never)).rejects.toThrow("out of memory");
  });
});

describe("a game drawn by its last move", () => {
  const seesaw = "1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8";
  it("counts a third repetition as a draw, whatever the engine thinks of the position", async () => {
    const r = await analyzeGame(parsePgn(`[Result "1/2-1/2"]\n\n${seesaw} 1/2-1/2`), "fast", [new FakeEngine()], () => undefined, never);
    expect(r.positions.at(-1)!.score).toEqual({ kind: "over", result: "1/2-1/2" });
    expect(r.positions[4].score.kind).toBe("cp"); // only at the end
  });
  it("leaves the end alone when the game went on, or was given up", async () => {
    const r = await analyzeGame(parsePgn(`${seesaw} *`), "fast", [new FakeEngine()], () => undefined, never);
    expect(r.positions.at(-1)!.score.kind).toBe("cp");
  });
});

describe("progress", () => {
  it("counts every position, over all the games", async () => {
    const seen: Progress[] = [];
    await analyzeGames([RUY, MATE], { preset: "fast", lines: 1 }, [new FakeEngine(), new FakeEngine()], { onProgress: (p) => seen.push(p) }, never);
    expect(seen.map((p) => p.done)).toEqual(Array.from({ length: 22 }, (_, i) => i + 1));
    expect(seen.every((p) => p.total === 22)).toBe(true);
  });

  it("carries the grades so far, and they never change later", async () => {
    const seen: Progress[] = [];
    const quick = new FakeEngine();
    const slow = new FakeEngine(() => quick.searched.length > 5);
    const final = await analyzeGame(RUY, "fast", [slow, quick], (p) => seen.push(p), never);
    for (const { review } of seen) {
      expect(review.game).toBe(RUY);
      expect(review.moves).toEqual(final.moves.slice(0, review.moves.length));
      expect(review.moves.length).toBe(Math.max(0, review.positions.length - 1));
    }
    // The second block was done first; its grades wait for the first block.
    expect(seen.some((p) => p.done >= 4 && p.review.moves.length === 0)).toBe(true);
    expect(seen.at(-1)!.review).toEqual(final);
  });
});
