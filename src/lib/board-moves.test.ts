import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { slides, taken } from "./board-moves";
import { START_FEN } from "./position";

/** The positions before and after the last of these moves. */
function around(moves: string, start = START_FEN): [string, string] {
  const c = new Chess(start);
  const all = moves.split(" ");
  for (const m of all.slice(0, -1)) c.move(m);
  const before = c.fen();
  c.move(all.at(-1)!);
  return [before, c.fen()];
}

describe("slides: which pieces glide to their new square", () => {
  it("follows a move, and the same one taken back", () => {
    const [a, b] = around("Nf3");
    expect(slides(a, b)).toEqual([{ from: "g1", to: "f3" }]);
    expect(slides(b, a)).toEqual([{ from: "f3", to: "g1" }]);
  });
  it("moves the piece that takes, not the one that is gone", () => {
    const [a, b] = around("e4 d5 exd5");
    expect(slides(a, b)).toEqual([{ from: "e4", to: "d5" }]);
    expect(slides(b, a)).toEqual([{ from: "d5", to: "e4" }]);
  });
  it("moves king and rook when castling", () => {
    const [a, b] = around("e4 e5 Nf3 Nc6 Bc4 Bc5 O-O");
    expect(slides(a, b)).toHaveLength(2);
    expect(slides(a, b)).toEqual(expect.arrayContaining([{ from: "e1", to: "g1" }, { from: "h1", to: "f1" }]));
  });
  it("lets a pawn arrive as the piece it became, and go back", () => {
    const [a, b] = around("a8=Q", "7k/P7/8/8/8/8/8/7K w - - 0 1");
    expect(slides(a, b)).toEqual([{ from: "a7", to: "a8" }]);
    expect(slides(b, a)).toEqual([{ from: "a8", to: "a7" }]);
  });
  it("follows a pawn that takes in passing", () => {
    const [a, b] = around("e4 a6 e5 d5 exd6");
    expect(slides(a, b)).toEqual([{ from: "e5", to: "d6" }]);
  });
  it("shows another move instead of this one at once", () => {
    expect(slides(around("Nf3")[1], around("Nc3")[1])).toEqual([]);
    expect(slides(around("e4")[1], around("d4")[1])).toEqual([]);
  });
  it("shows a jump through the game at once, without a swarm", () => {
    const [, b] = around("e4 e5 Nf3 Nc6");
    expect(slides(START_FEN, b)).toEqual([]);
    expect(slides(b, b)).toEqual([]);
    // Two pieces moved, but several moves apart.
    expect(slides("8/4k3/8/8/2r5/5K2/3r4/8 w - - 0 55", "8/2r1k3/8/8/8/5K2/4r3/8 w - - 4 57")).toEqual([]);
  });
});

/** Every position of a game, from the start. */
function path(moves: string, start = START_FEN): string[] {
  const c = new Chess(start);
  return [start, ...(moves ? moves.split(" ") : []).map((m) => (c.move(m), c.fen()))];
}

describe("taken: the pieces off the board and the lead in points", () => {
  it("is empty at the start", () => {
    expect(taken(path(""))).toEqual({ w: [], b: [], lead: 0 });
  });
  it("lists what each side has taken, small pieces first", () => {
    expect(taken(path("e4 d5 exd5 Qxd5 Nc3 Qxg2 Bxg2"))).toEqual({ w: ["p", "q"], b: ["p", "p"], lead: 8 });
  });
  it("knows what went between two positions further apart", () => {
    const all = path("e4 d5 exd5 Qxd5 Nc3 Qxg2 Bxg2");
    expect(taken([all[0], all.at(-1)!])).toEqual(taken(all));
  });
  it("counts from the position the game started with", () => {
    const start = "4k3/8/8/8/8/3p4/4P3/4K3 w - - 0 1";
    expect(taken([start])).toEqual({ w: [], b: [], lead: 0 });
    expect(taken(path("exd3", start))).toEqual({ w: ["p"], b: [], lead: 1 });
  });
  it("leaves the list alone when a pawn becomes a queen", () => {
    const start = "3qk3/P7/8/8/8/8/8/3QK3 w - - 0 1";
    expect(taken(path("Qxd8+ Kxd8 a8=Q+", start))).toEqual({ w: ["q"], b: ["q"], lead: 9 });
    expect(taken(path("axb8=Q", "1n2k3/P7/8/8/8/8/8/4K3 w - - 0 1"))).toEqual({ w: ["n"], b: [], lead: 9 });
  });
});
