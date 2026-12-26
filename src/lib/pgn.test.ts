import { describe, expect, it } from "vitest";
import { parsePgn } from "./pgn";

const sans = (pgn: string) => parsePgn(pgn).moves.map((m) => m.san).join(" ");

describe("PGNs as sites and people write them", () => {
  it("reads two comments in a row, and still finds the clock", () => {
    const g = parsePgn("1. e4 { [%clk 0:05:00] } e5 { [%clk 0:05:00] } 2. Qh5?? { Blunder. Nf3 was best. } { [%eval -5.0] [%clk 0:04:50] } Nc6 *");
    expect(g.moves.map((m) => m.san).join(" ")).toBe("e4 e5 Qh5 Nc6");
    expect(g.moves[2].clock).toBe(290);
  });
  it("reads a variation that begins with a comment", () => {
    expect(sans("1. e4 e5 ( { Or the } 1... c5 2. Nf3 ) 2. Nf3 *")).toBe("e4 e5 Nf3");
  });
  it("takes the first game of a file with several", () => {
    const g = parsePgn('[White "Ann"]\n[Result "1-0"]\n\n1. e4 e5 1-0\n\n[White "Bob"]\n[Result "0-1"]\n\n1. d4 d5 0-1\n');
    expect(g.white).toBe("Ann");
    expect(g.moves).toHaveLength(2);
  });
  it("takes ½-½ and the hard spaces of a web page", () => {
    expect(sans("1.\u00a0e4 e5 2.\u00a0Nf3 ½-½")).toBe("e4 e5 Nf3");
  });
  it("says that Chess960 can't be reviewed", () => {
    const pgn = '[Variant "Chess960"]\n[SetUp "1"]\n[FEN "nrkbbqrn/pppppppp/8/8/8/8/PPPPPPPP/NRKBBQRN w GBgb - 0 1"]\n\n1. e4 e5 *';
    expect(() => parsePgn(pgn)).toThrow(/Chess960/);
  });
  it("refuses a start that is impossible, before the engine sees it", () => {
    expect(() => parsePgn('[SetUp "1"]\n[FEN "4k3/4R3/8/8/8/8/4P3/4K3 w - - 0 1"]\n\n1. Kf2 *')).toThrow(/can't be reviewed/);
  });
});
