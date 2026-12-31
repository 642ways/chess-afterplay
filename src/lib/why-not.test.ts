import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { START_FEN } from "./position";
import { cp, mate } from "./test-helpers";
import { terminalScore } from "./analyze";
import type { PositionEval, Score } from "./types";
import { whyNot } from "./why-not";

const at = (sans: string, start = START_FEN) => {
  const c = new Chess(start);
  for (const s of sans.split(" ").filter(Boolean)) c.move(s);
  return c.fen();
};
const next = (fen: string, uci: string) => {
  const c = new Chess(fen);
  c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  return c.fen();
};
const look = (fen: string, score: Score, ...pv: string[]): PositionEval => {
  const over = terminalScore(fen);
  return over ? { fen, score: over, lines: [] } : { fen, score, lines: [{ score, pv, depth: 18 }] };
};
/** uci tried in fen; before and after: what the engine says there. */
const ask = (fen: string, uci: string, before: [Score, ...string[]], after: [Score, ...string[]] = [cp(0)]) => whyNot(uci, look(fen, ...before), look(next(fen, uci), ...after));

describe("whyNot", () => {
  it("says what a move gives away, and shows the answer to it", () => {
    // 3. Qh5 g6: Black attacks the queen; the pawn on e5 is still there to take, but Qxe5+ is another story.
    const fen = at("e4 e5 Nf3 Nc6 Bc4 Nf6");
    const w = ask(fen, "f3g5", [cp(40), "d2d3", "f8c5"], [cp(20), "d7d5", "e4d5"]);
    expect(w).toMatchObject({ good: true });
    const bad = ask(at("e4 e5 Nf3 Nc6 Nc3 Nf6"), "f3e5", [cp(20), "d2d4", "e5d4"], [cp(-250), "c6e5", "d2d4", "e5c6"]);
    expect(bad.good).toBe(false);
    expect(bad.text).toContain("Black");
    expect(bad.text).toMatch(/knight on e5/);
    expect(bad.reply).toEqual({ from: "c6", to: "e5" });
  });

  it("says so when nothing is wrong with it", () => {
    const fen = at("e4 e5");
    expect(ask(fen, "g1f3", [cp(30), "g1f3"], [cp(30), "b8c6"])).toEqual({ better: undefined, good: true, text: "Nothing is wrong with Nf3. It is the engine's first choice." });
    expect(ask(fen, "b1c3", [cp(35), "g1f3"], [cp(25), "g8f6"])).toEqual({ better: "Nf3", good: true, text: "Nothing is wrong with Nc3. It is about as good as Nf3, the engine's choice." });
    expect(ask(fen, "f1c4", [cp(60), "g1f3"], [cp(25), "g8f6"]).text).toBe("Bc4 is fine. Nf3 is only a little better.");
  });

  it("names the better move and what it does", () => {
    // Black's queen hangs on d5: b3 leaves it there.
    const fen = "rnb1kbnr/ppp1pppp/8/3q4/8/2N5/PPPP1PPP/R1BQKBNR w KQkq - 0 3";
    const w = ask(fen, "b2b3", [cp(900), "c3d5", "e8d8"], [cp(-30), "d5e5", "f1e2"]);
    expect(w.good).toBe(false);
    expect(w.text).toContain("Nxd5 is stronger: it takes the queen on d5 for free.");
    expect(w.better).toBe("Nxd5");
    expect(w.reply).toBeUndefined(); // the arrow would point away from the reason
  });

  it("shows how it goes on when nothing falls at once", () => {
    const fen = at("e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3 d6");
    const w = ask(fen, "g1h1", [cp(120), "c2c3", "a7a6"], [cp(-60), "e8g8", "c2c3", "a7a6"]);
    expect(w.good).toBe(false);
    expect(w.text).toContain("clearly better for White");
    expect(w.text).toContain("slightly better for Black");
    expect(w.text).toContain("It could go on O-O c3 a6.");
    expect(w.text).toContain("c3 is stronger");
    expect(w.reply).toEqual({ from: "e8", to: "g8" });
  });

  it("knows a mate, for you and against you", () => {
    expect(ask(at("f3 e5"), "g2g4", [cp(-60), "e2e4"], [mate(-1), "d8h4"]).text).toMatch(/checkmate with Qh4#/);
    expect(ask(at("f3 e5 g4"), "d8h4", [mate(-1), "d8h4"])).toEqual({ good: true, text: "Nothing is wrong with Qh4#. It is checkmate." });
  });

  it("says it plainly when a mate gets away", () => {
    const w = ask(at("e4 f6 d4 g5"), "a2a3", [mate(1), "d1h5"], [cp(310), "e7e6"]);
    expect(w.text).toBe("It lets a checkmate go. Qh5# is stronger: it is checkmate.");
  });

  it("knows a move that throws a win away as a draw", () => {
    const fen = "7k/8/6K1/8/8/8/8/5Q2 w - - 0 1";
    const w = ask(fen, "f1f7", [mate(1), "f1f8"]);
    expect(w).toMatchObject({ good: false });
    expect(w.text).toContain("ends the game in a draw");
    expect(w.text).toContain("Qf8# is stronger");
  });

  it("doesn't blame a move that was never going to matter", () => {
    const w = ask(at("e4 e5"), "a2a3", [mate(-4), "g1f3"], [mate(-4), "g8f6"]);
    expect(w).toMatchObject({ good: true });
  });
});
