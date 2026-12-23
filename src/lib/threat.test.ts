import { describe, expect, it } from "vitest";
import { START_FEN } from "./position";
import { cp, mate } from "./test-helpers";
import { passTurn, threatOf } from "./threat";
import type { Score } from "./types";

const at = (fen: string, pv: string, score: Score = cp(0)) => threatOf(fen, { score, pv: pv ? pv.split(" ") : [], depth: 14 });

describe("passTurn: the same position with the other side to move", () => {
  it("swaps the turn and drops en passant", () => {
    expect(passTurn("rnbqkbnr/pppp1ppp/8/8/3Pp3/8/PPP2PPP/RNBQKBNR b KQkq d3 0 3")).toBe("rnbqkbnr/pppp1ppp/8/8/3Pp3/8/PPP2PPP/RNBQKBNR w KQkq - 0 4");
    expect(passTurn(START_FEN)).toBe("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1");
  });
  it("starts the fifty-move count again, so it can't end the game", () => {
    expect(passTurn("6k1/8/8/8/8/8/8/R5K1 w - - 99 80")).toBe("6k1/8/8/8/8/8/8/R5K1 b - - 0 80");
  });
  it("can't be done in check: the king would be taken", () => {
    expect(passTurn("4k3/8/8/8/8/8/8/4RK2 b - - 0 1")).toBeNull();
  });
  it("can't be done when the game is over", () => {
    expect(passTurn("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1")).toBeNull(); // stalemate
  });
});

describe("threatOf: what the side that just moved wants to do", () => {
  it("a fork, with the move to draw", () => {
    // White to move; Black's knight wants to go to c2.
    const t = at("6k1/8/8/8/3n4/8/8/R3K3 w - - 0 1", "d4c2 e1d2 c2a1");
    expect(t).toEqual({ real: true, text: "Black threatens to fork the king and rook with Nc2+.", move: { from: "d4", to: "c2" }, target: "a1" });
  });
  it("isn't something that needs a sacrifice from you first", () => {
    // Black to move could play ...Rxc3 bxc3 himself. That White then has more is no threat.
    const fen = "2r3k1/5ppp/8/8/8/2N5/PPP4P/1K6 b - - 0 20";
    expect(at(fen, "h2h4 c8c3 b2c3")?.real).toBe(false);
  });
  it("a piece it can take for nothing", () => {
    expect(at("6k1/8/8/2r5/8/2N5/8/6K1 w - - 0 1", "c5c3 g1f2")?.text).toBe("Black threatens to take the knight on c3 for free.");
  });
  it("mate", () => {
    const t = at("6k1/5ppp/8/8/8/8/8/R5K1 b - - 0 1", "a1a8", mate(1));
    expect(t).toMatchObject({ real: true, text: "White threatens checkmate with Ra8#." });
  });
  it("a longer mate", () => {
    const t = at("6k1/5ppp/8/8/8/8/1R6/R5K1 b - - 0 1", "a1a8", mate(3));
    expect(t?.text).toBe("White threatens to force mate in 3, starting with Ra8#.");
  });
  it("no threat: says what it would like to play, and draws nothing", () => {
    const t = at(START_FEN, "e7e5 g1f3");
    expect(t).toEqual({ real: false, text: "No threat here. Black isn't about to win material or force mate. With a free move, Black would play e5." });
  });
  it("a pawn in front of a rook isn't called pinned", () => {
    const t = at("r3r1k1/p4p1p/2p3pB/q2p4/8/2P3Q1/P3bPPP/R3R1K1 w - - 0 20", "c6c5 a1b1 a5a2");
    expect(t?.text).not.toContain("pinned");
  });
  it("an equal trade is no threat", () => {
    expect(at("4k3/3p4/2n5/8/4B3/8/8/4K3 b - - 0 1", "e4c6 d7c6")?.real).toBe(false);
  });
  it("being mated yourself is no threat", () => {
    expect(at("6k1/5ppp/8/8/8/8/8/R5K1 b - - 0 1", "g1f1", mate(-2))?.real).toBe(false);
  });
  it("in check, the check comes first", () => {
    expect(at("4k3/8/8/8/8/8/8/4RK2 b - - 0 1", "")).toEqual({ real: false, text: "Black is in check, so that comes first." });
  });
  it("nothing to say once the game is over", () => {
    expect(at("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1", "")).toBeNull();
  });
});
