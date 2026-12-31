import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { isStyle, styleMove, taste, type BotStyle } from "./bot-style";

const like = (style: BotStyle, fen: string, san: string) => taste(style, new Chess(fen).move(san));
/** Which of two moves the style likes more. */
const over = (style: BotStyle, fen: string, a: string, b: string) => like(style, fen, a) > like(style, fen, b);

// Both sides have castled short; White's queen can trade on d8 or go to h5.
const MIDDLE = "r1bq1rk1/ppp2ppp/2n2n2/4p3/4P3/2N2N2/PPP2PPP/R1BQ1RK1 w - - 0 9";
const OPPOSITE = "r1bq1rk1/ppp2ppp/2n2n2/4p3/4P3/2N2N2/PPPQ1PPP/2KR1B1R w - - 0 9"; // White castled long

describe("taste", () => {
  it("is nothing for the balanced bot", () => {
    for (const m of new Chess(MIDDLE).moves({ verbose: true })) expect(taste("balanced", m)).toBe(0);
  });
  it("the trader takes queens, the attacker keeps them", () => {
    expect(over("trader", MIDDLE, "Qxd8", "Qe2")).toBe(true);
    expect(over("attacker", MIDDLE, "Qe2", "Qxd8")).toBe(true);
  });
  it("the attacker goes toward the king and storms it", () => {
    expect(over("attacker", MIDDLE, "Ng5", "Ne1")).toBe(true);
    expect(over("attacker", OPPOSITE, "h4", "a3")).toBe(true);
    expect(over("attacker", MIDDLE, "a3", "g4")).toBe(true); // not in front of its own king
  });
  it("the solid bot castles, protects, and leaves the pawns at its king alone", () => {
    const italian = "r1bqk2r/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQK2R w KQkq - 0 6";
    expect(over("solid", italian, "O-O", "Ng5")).toBe(true);
    expect(over("solid", MIDDLE, "a3", "g4")).toBe(true);
    expect(over("solid", MIDDLE, "Re1", "Ng5")).toBe(true);
  });
  it("the trader offers pieces of the same worth", () => {
    // Bb5 looks at a knight, a bishop for a knight; Bb1 looks at nothing.
    const fen = "r1bqkb1r/ppp2ppp/2n2n2/3pp3/8/2NBPN2/PPP2PPP/R1BQK2R w KQkq - 0 6";
    expect(over("trader", fen, "Bb5", "Bf1")).toBe(true);
  });
});

describe("styleMove", () => {
  const line = (uci: string, value: number) => ({ score: { kind: "cp" as const, value }, pv: [uci], depth: 4 });
  const lines = [line("d1e2", 30), line("d1d8", 25), line("f3g5", -20), line("c3d5", -300)];

  it("takes a move the style likes more, when it is about as good", () => {
    expect(styleMove("trader", MIDDLE, lines, "d1e2")).toBe("d1d8");
    expect(styleMove("attacker", MIDDLE, lines, "d1d8")).not.toBe("d1d8");
  });
  it("doesn't take one that is much worse, or much better than what this bot found", () => {
    expect(styleMove("attacker", MIDDLE, [line("d1e2", 30), line("f3g5", -200)], "d1e2")).toBe("d1e2");
    expect(styleMove("trader", MIDDLE, lines, "c3d5")).toBe("c3d5");
  });
  it("keeps the move without a style, or when it isn't among the lines", () => {
    expect(styleMove("balanced", MIDDLE, lines, "d1e2")).toBe("d1e2");
    expect(styleMove("trader", MIDDLE, [], "d1e2")).toBe("d1e2");
  });
});

it("knows its own names", () => {
  expect(["balanced", "attacker", "solid", "trader"].every(isStyle)).toBe(true);
  expect(isStyle("wild") || isStyle(undefined)).toBe(false);
});
