import { describe, expect, it } from "vitest";
import { warnAbout } from "./coach";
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

  it("works for Black", () => {
    // 1. e4 e5 2. Nf3 Qg5 leaves the queen to the knight.
    const w = warnAbout("e4 e5 Nf3 Qg5".split(" "), at("e4 e5 Nf3", cp(30), "b8c6"), at("e4 e5 Nf3 Qg5", cp(800), "f3g5", "d7d6"));
    expect(w?.text).toMatch(/the bot.*queen on g5/);
  });
});
