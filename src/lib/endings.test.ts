import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { ENDINGS, GROUPS } from "@/data/endings";
import { HOLD_MOVES, place, searchFen, sideOf, verdict, type Ending } from "./endings";
import type { Score } from "./types";

const ending = (fen: string, goal: Ending["goal"], until?: Ending["until"]): Ending => ({
  id: "x", group: "x", name: "x", fen: `${fen} - - 0 1`, goal, until, task: "", how: [], lesson: "",
});
const cp = (value: number): Score => ({ kind: "cp", value });
const line = (score: Score, ...pv: string[]) => ({ score, pv });

describe("place", () => {
  const rook = ending("7k/8/6K1/8/8/8/8/R7 w", "win", "mate");

  it("knows whose turn it is and the last move", () => {
    expect(place(rook, [])).toMatchObject({ mine: true, last: undefined, over: undefined });
    expect(place(rook, ["Ra7"])).toMatchObject({ mine: false, last: { from: "a1", to: "a7" } });
  });
  it("is won with checkmate", () => {
    expect(place(rook, ["Ra8#"]).over).toEqual({ ok: true, text: "Checkmate." });
  });
  it("is a failed win when it ends in stalemate", () => {
    const queen = ending("7k/8/6K1/8/8/8/8/5Q2 w", "win", "mate");
    const over = place(queen, ["Qf7"]).over!;
    expect(over.ok).toBe(false);
    expect(over.text).toContain("Stalemate");
  });
  it("is a success for the side that wants a draw", () => {
    const corner = ending("8/8/8/8/6K1/1Q6/2p5/1k6 b", "hold");
    expect(sideOf(corner)).toBe("b");
    expect(place(corner, ["Ka1", "Qxc2"]).over).toMatchObject({ ok: true });
  });
  it("notices the same position three times", () => {
    const back = ["Ra2", "Kg8", "Ra1", "Kh8", "Ra2", "Kg8", "Ra1", "Kh8"];
    expect(place(rook, back.slice(0, -1)).over).toBeUndefined();
    expect(place(rook, back).over).toMatchObject({ ok: false, text: expect.stringContaining("three times") });
  });
  it("is lost when you are checkmated", () => {
    const e = ending("7k/8/5K2/8/8/8/8/R7 b", "hold");
    expect(place(e, ["Kg8", "Kg6", "Kh8", "Ra8#"]).over).toMatchObject({ ok: false });
  });
});

describe("verdict", () => {
  it("lets you go on while it is still won, and stops you when it isn't", () => {
    const e = ending("4k3/8/8/8/8/8/4P3/4K3 w", "win", "queen");
    expect(verdict(e, ["Kd2"], line(cp(580), "e8d7"))).toEqual({ kind: "go" });
    expect(verdict(e, ["Kd1"], line(cp(20), "e8d7"))).toMatchObject({ kind: "slip", text: expect.stringContaining("draw") });
    expect(verdict(e, ["Kd1"], line(cp(-600), "e8d7"))).toMatchObject({ kind: "slip", text: expect.stringContaining("Black") });
  });
  it("reads the score from your side", () => {
    const e = ending("8/8/4k3/8/3KP3/8/8/8 b", "hold");
    expect(verdict(e, ["Kd6"], line(cp(10), "e4e5"))).toEqual({ kind: "go" });
    expect(verdict(e, ["Ke7"], line(cp(650), "d4d5"))).toMatchObject({ kind: "slip", text: expect.stringContaining("White") });
    expect(verdict(e, ["Ke7"], line({ kind: "mate", value: 20 }, "d4d5")).kind).toBe("slip");
  });
  it("is done when the new queen can't be taken", () => {
    const e = ending("8/1P6/8/8/8/k7/8/2K5 w", "win", "queen");
    expect(verdict(e, ["b8=Q"], line(cp(900), "a3a4")).kind).toBe("done");
    expect(verdict(ending("r7/1P6/8/8/8/k7/8/2K5 w", "win", "queen"), ["b8=Q"], line(cp(900), "a8b8")).kind).toBe("go");
  });
  it("is done when their last pawn is gone", () => {
    const e = ending("8/8/8/8/8/2Q5/3pk3/7K w", "win", "pawn");
    expect(verdict(e, ["Qxd2+"], line(cp(0), "e2d2")).kind).toBe("slip"); // the king takes back
    const safe = ending("8/8/8/8/8/2Q5/3p1k2/7K w", "win", "pawn");
    expect(verdict(safe, ["Qxd2+"], line(cp(900), "f2f3")).kind).toBe("done");
  });
  it("is done once you have held long enough, or their pawns are gone", () => {
    const e = ending("4k3/8/8/4K3/4P3/8/8/8 b", "hold");
    const sans: string[] = [];
    const c = new Chess(e.fen);
    const walk = ["Ke7", "Kd5", "Kd7", "Ke5"];
    for (let i = 0; i < 2 * HOLD_MOVES - 1; i++) sans.push(c.move(walk[i % 4]).san);
    expect(verdict(e, sans.slice(0, 5), line(cp(0), "e5d5")).kind).toBe("go");
    expect(verdict(e, sans, line(cp(0), "e5d5")).kind).toBe("done");
    expect(verdict(ending("8/8/8/8/3k4/4P3/8/K7 b", "hold"), ["Kxe3"], line(cp(0), "a1b1")).kind).toBe("done");
  });
});

describe("when it's over early", () => {
  it("is done when they only have a king and you have a rook or queen", () => {
    const e = ending("1r6/1P6/K7/8/8/8/k7/2R5 w", "win", "queen");
    expect(verdict(e, ["Rc8", "Rxc8", "bxc8=R"], line(cp(900), "a2b3")).kind).toBe("done");
    const taken = ending("1rk5/8/K7/8/8/8/P7/1R6 w", "win", "queen");
    expect(verdict(taken, ["Rxb8+"], line(cp(900), "c8c7"))).toEqual({ kind: "done", text: "They only have a king left. The rest is a basic checkmate." });
    expect(verdict(ending("4k3/8/8/8/8/8/4P3/4K3 w", "win", "queen"), ["Kd2"], line(cp(900), "e8d7")).kind).toBe("go");
    expect(verdict(ending("8/8/8/3k4/8/8/8/R3K3 w", "win", "mate"), ["Ra4"], line(cp(900), "d5c5")).kind).toBe("go");
  });
  it("goes on while they have a queen and you don't", () => {
    const e = ending("8/8/8/8/6K1/1Q6/2p5/1k6 b", "hold");
    expect(verdict(e, ["Ka1"], line(cp(0), "b3c3")).kind).toBe("go");
  });
  it("is a draw when both have a new queen", () => {
    const e = ending("8/2P5/8/8/8/8/k6p/7K w", "hold");
    expect(verdict(e, ["c8=Q"], line(cp(0), "a2b1")).kind).toBe("go");
    const both = ending("8/2P5/3K4/8/8/k7/8/7q w", "hold");
    expect(verdict(both, ["c8=Q"], line(cp(0), "h1h6"))).toEqual({ kind: "done", text: "You both have a queen now, and nobody can win." });
  });
});

describe("searchFen", () => {
  it("leaves the 50-move count to the rules, not to the engine", () => {
    expect(searchFen("8/8/8/3k4/8/8/8/R3K3 w - - 77 40")).toBe("8/8/8/3k4/8/8/8/R3K3 w - - 0 1");
  });
});

describe("the endings", () => {
  it("have their own id, a known group, and a reachable goal", () => {
    expect(new Set(ENDINGS.map((e) => e.id)).size).toBe(ENDINGS.length);
    expect(new Set(ENDINGS.map((e) => e.fen)).size).toBe(ENDINGS.length);
    for (const e of ENDINGS) {
      const c = new Chess(e.fen);
      expect(c.isGameOver(), e.id).toBe(false);
      expect(GROUPS.some((g) => g.id === e.group), e.id).toBe(true);
      expect(!!e.until, e.id).toBe(e.goal === "win");
      expect(e.how.length, e.id).toBeGreaterThan(0);
      expect(e.task.startsWith("You"), e.id).toBe(true);
    }
    for (const g of GROUPS) expect(ENDINGS.some((e) => e.group === g.id), g.id).toBe(true);
  });
});
