import { describe, expect, it } from "vitest";
import { isBig, tooQuick, warnAbout } from "./coach";
import { cp, mate } from "./test-helpers";
import { lineMoves } from "./trainer";
import type { PositionEval, Score } from "./types";

const at = (sans: string, score: Score, ...pv: string[]): PositionEval => {
  const fen = lineMoves(sans.split(" ")).at(-1)!.fen;
  return { fen, score, lines: [{ score, pv, depth: 14 }] };
};

// 1. e4 e5 2. Nf3 Nc6 3. Nxe5 gives a knight for a pawn.
const BEFORE = at("e4 e5 Nf3 Nc6", cp(30), "f1b5", "a7a6");
const AFTER = at("e4 e5 Nf3 Nc6 Nxe5", cp(-330), "c6e5", "d2d4");

const position = (sans: string) => lineMoves(sans.split(" ")).at(-1)!.fen;
const passed = (sans: string, score: Score, ...pv: string[]): PositionEval => {
  const [board, turn, castling, , , n] = position(sans).split(" ");
  return { fen: [board, turn === "w" ? "b" : "w", castling, "-", 0, turn === "w" ? n : Number(n) + 1].join(" "), score, lines: [{ score, pv, depth: 12 }] };
};

describe("a big moment", () => {
  const quiet = "e4 e5 Nf3 Nc6";
  const calm = passed(quiet, cp(-10), "g8f6");
  const big = (sans: string, before: PositionEval, threat: PositionEval | null) => isBig(sans.split(" "), before, threat);

  it("is one where you can win a piece or mate", () => {
    expect(big("e4 e5 Nf3 Qg5", at("e4 e5 Nf3 Qg5", cp(800), "f3g5", "d7d6"), null)).toBe(true);
    expect(big("e4 e5 Qh5 Nc6 Bc4 Nf6", at("e4 e5 Qh5 Nc6 Bc4 Nf6", mate(1), "h5f7"), null)).toBe(true);
  });
  it("is one where the bot threatens that", () => {
    const sans = "e4 e5 Bc4 Nc6 Qh5 Nd4 Qd1 Nf6"; // nothing yet
    expect(big(sans, at(sans, cp(30), "g1f3"), passed(sans, cp(20), "d7d5"))).toBe(false);
    const scholar = "e4 e5 Bc4 Nc6 Qh5"; // Black to move: Qxf7 is mate
    expect(big(scholar, at(scholar, cp(0), "g7g6"), passed(scholar, mate(1), "h5f7"))).toBe(true);
  });
  it("isn't an ordinary move, or a loose pawn", () => {
    expect(big(quiet, at(quiet, cp(30), "f1b5", "a7a6"), calm)).toBe(false);
    const pawn = "e4 e5 Nf3 a6";
    expect(big(pawn, at(pawn, cp(120), "f3e5"), null)).toBe(false);
  });
  it("isn't taking back, which everyone sees", () => {
    const sans = "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nxd4";
    expect(big(sans, at(sans, cp(30), "d1d4", "d7d6"), null)).toBe(false);
    // Also when the bot gave a knight for a pawn, or takes more if you don't.
    const more = "e4 e5 Nf3 Nc6 Nxe5";
    expect(big(more, at(more, cp(-300), "c6e5", "d2d4"), null)).toBe(false);
    const hit = "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6";
    expect(big(hit, at(hit, cp(30), "d7c6", "f3e5"), passed(hit, cp(600), "c6b7", "c8b7"))).toBe(false);
    expect(big(hit, at(hit, cp(30), "d7d6"), passed(hit, cp(600), "c6b7", "g8f6", "b7a8"))).toBe(true); // the same threat without a way to take back
  });
  it("isn't when the game is decided or there is only one move", () => {
    const free = at("e4 e5 Nf3 Qg5", cp(1500), "f3g5", "d7d6");
    expect(big("e4 e5 Nf3 Qg5", free, passed("e4 e5 Nf3 Qg5", cp(1200), "d7d6"))).toBe(false); // winning without it too
    expect(big("e4 e5 Nf3 Qg5", { ...free, score: cp(-900) }, null)).toBe(false);
    const check = "8/8/8/8/8/5k2/7q/5K2 w - - 0 1"; // Ke1 is the only move
    expect(isBig([], { fen: check, score: cp(-100), lines: [{ score: cp(-100), pv: ["f1e1"], depth: 14 }] }, null, check)).toBe(false);
  });
});

describe("a quick move in a big moment", () => {
  const before = at("e4 e5 Nf3 Qg5", cp(300), "f3g5", "d7d6");
  const played = (move: string, score: Score) => [`e4 e5 Nf3 Qg5 ${move}`.split(" "), at(`e4 e5 Nf3 Qg5 ${move}`, score, "d7d6")] as const;

  it("is stopped when it isn't a good one, without saying what is", () => {
    const [sans, after] = played("h3", cp(150));
    const w = tooQuick(sans, before, after, 2100);
    expect(w?.title).toBe("Wait: this is a big moment");
    expect(w?.text).toContain("2 seconds");
    expect(w?.text).not.toContain("Nxg5");
    expect(w?.reply).toBeUndefined();
    expect(tooQuick(sans, before, after, 400)?.text).toContain("1 second.");
  });
  it("is fine when it is good, or when you took your time", () => {
    expect(tooQuick(...[played("Nxg5", cp(300))].map(([s, a]) => [s, before, a, 900] as const)[0])).toBeNull();
    expect(tooQuick(...[played("d4", cp(290))].map(([s, a]) => [s, before, a, 900] as const)[0])).toBeNull();
    const [sans, after] = played("h3", cp(150));
    expect(tooQuick(sans, before, after, 9000)).toBeNull();
  });
});

describe("the coach", () => {
  it("stops a move that loses a piece, and says how", () => {
    const w = warnAbout("e4 e5 Nf3 Nc6 Nxe5".split(" "), BEFORE, AFTER);
    expect(w?.title).toContain("Nxe5");
    expect(w?.text).toMatch(/lets the bot take the knight on e5/);
    expect(w?.reply).toEqual({ from: "c6", to: "e5" });
  });

  it("lets a good move and a small mistake pass", () => {
    const sans = "e4 e5 Nf3 Nc6 Bb5".split(" ");
    expect(warnAbout(sans, BEFORE, at(sans.join(" "), cp(30), "a7a6"))).toBeNull();
    expect(warnAbout(sans, BEFORE, at(sans.join(" "), cp(-60), "a7a6"))).toBeNull();
  });

  it("says that something better was there without giving it away", () => {
    // 1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6: 4. Qxf7 is mate, and 4. d3 misses it.
    const sans = "e4 e5 Qh5 Nc6 Bc4 Nf6 d3".split(" ");
    const w = warnAbout(sans, at("e4 e5 Qh5 Nc6 Bc4 Nf6", mate(1), "h5f7"), at(sans.join(" "), cp(-20), "g7g6", "h5f3"));
    expect(w?.text).toMatch(/checkmate/);
    expect(`${w?.title} ${w?.text}`).not.toContain("Qxf7");
    expect(w?.reply).toBeUndefined();
  });

  it("warns about being mated", () => {
    const sans = "f3 e5 g4".split(" ");
    const w = warnAbout(sans, at("f3 e5", cp(-80), "e2e4"), at("f3 e5 g4", mate(-1), "d8h4"));
    expect(w?.text).toMatch(/checkmate with Qh4#/);
    expect(w?.reply).toEqual({ from: "d8", to: "h4" });
  });

  it("works in a game from another position, also for its first move", () => {
    // Black moves first, and White's queen takes back.
    const start = "3qk3/8/8/8/8/8/3P4/3QK3 b - - 0 12";
    const before = { fen: start, score: cp(100), lines: [{ score: cp(100), pv: ["d8d5"], depth: 14 }] };
    const after = { fen: "4k3/8/8/8/8/8/3q4/3QK3 w - - 0 13", score: cp(900), lines: [{ score: cp(900), pv: ["d1d2"], depth: 14 }] };
    const w = warnAbout(["Qxd2+"], before, after, start);
    expect(w?.title).toContain("Qxd2+");
    expect(w?.reply).toEqual({ from: "d1", to: "d2" });
  });

  it("works for Black", () => {
    // 1. e4 e5 2. Nf3 Qg5 leaves the queen to the knight.
    const w = warnAbout("e4 e5 Nf3 Qg5".split(" "), at("e4 e5 Nf3", cp(30), "b8c6"), at("e4 e5 Nf3 Qg5", cp(800), "f3g5", "d7d6"));
    expect(w?.text).toMatch(/the bot.*queen on g5/);
  });
});
