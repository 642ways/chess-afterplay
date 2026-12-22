import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { moveReason, type Reason } from "./reasons";
import { cp } from "./test-helpers";
import type { GameMove, PositionEval } from "./types";

/** A move with the engine's lines around it, all in SAN. Scores are White's, in hundredths. */
function why(fen: string, san: string, best: string, reply: string, from: number, to: number): Reason {
  const c = new Chess(fen);
  const m = c.move(san);
  const uci = (start: string, line: string) => {
    const g = new Chess(start);
    return line.split(" ").map((s) => g.move(s).lan);
  };
  const at = (f: string, line: string, v: number): PositionEval => ({ fen: f, score: cp(v), lines: [{ score: cp(v), pv: uci(f, line), depth: 12 }] });
  const move: GameMove = { ply: 1, san: m.san, uci: m.lan, from: m.from, to: m.to, color: m.color, fenBefore: fen, fenAfter: c.fen(), captured: m.captured, promotion: m.promotion };
  return moveReason(move, at(fen, best, from), at(c.fen(), reply, to));
}

// All from real amateur games, with the engine's lines at depth 12.
describe("reasons that aren't about winning material", () => {
  it("the piece you moved gets chased away", () => {
    const r = why("rn2k2r/1p3ppp/p2qpn2/8/2NP2b1/5N2/PP2BPPP/R2Q1RK1 b kq - 0 11", "Qb4", "Qc7 Qb3 Nc6 Rfc1", "a3 Qf8 Nb6 Ra7", 40, 390);
    expect(r).toMatchObject({ why: "chased", text: "The queen can't stay on b4: White attacks it with a3." });
  });
  it("another piece of yours gets chased", () => {
    const r = why("r3k2r/pp3ppp/4p3/3pn3/8/4K2P/PPP1BPP1/R6R b kq - 1 15", "O-O", "Rc8 Kd2 Ke7 a4", "f4 Nc6 g4 Rac8", -300, -190);
    expect(r).toMatchObject({ why: "chased", text: "It lets White gain time by attacking the knight on e5 with f4." });
  });
  it("you could have chased one of theirs", () => {
    const r = why("r1bqk2r/pppp1ppp/2n2n2/8/1bBPPp2/2N2N2/PPP3PP/R1BQK2R w KQkq - 1 7", "Bxf4", "d5 Na5 Bd3 O-O", "Nxe4 Qe2", 110, -50);
    expect(r).toMatchObject({ why: "chased", better: "it gains time by attacking the knight on c6" });
  });
  it("pawns moved from in front of the king, when a check follows", () => {
    const r = why("2rqr1k1/1p3ppp/p1nbpn2/6B1/3P4/2PQ1N2/PPB2PPP/R3K2R b KQ - 1 15", "h6", "e5 dxe5 Nxe5 Nxe5", "Bxf6 Qxf6 Qh7+ Kf8", 120, 270);
    expect(r).toMatchObject({ why: "king", text: "It weakens the pawns in front of the king, and White can use that: Bxf6 Qxf6 Qh7+." });
  });
  it("the same pawn move is not blamed when no check follows", () => {
    const r = why("2rqr1k1/1p3ppp/p1nbpn2/6B1/3P4/2PQ1N2/PPB2PPP/R3K2R b KQ - 1 15", "h6", "e5 dxe5 Nxe5 Nxe5", "Bxf6 Qxf6 O-O Rcd8", 120, 270);
    expect(r.why).toBe("quiet");
  });
  it("a missed attack on the king", () => {
    const r = why("r1q2rk1/p2b1p2/3p2p1/2p4p/2B2Pn1/2PQ4/PP1N2PP/R4RK1 w - - 2 18", "Ne4", "Qxg6+ Kh8 Qxh5+ Kg7 Qg5+ Kh8", "Bf5 Rae1 Bxe4 Qxe4 Kg7 f5", 680, 110);
    expect(r).toMatchObject({ why: "king", better: "it goes after the king" });
  });
  it("a check that takes a piece is a trade, not an attack on the king", () => {
    const r = why("r1b1k2r/pppp1ppp/5b2/3P4/8/1P2BB1q/P1PPQP1P/1R2K2R w Kkq - 6 15", "Bf4+", "Bd4+ Kd8 Bxf6+ gxf6 d6", "Kd8 d6 cxd6 Bg4", 90, 30);
    expect(r.why).not.toBe("king");
  });
  it("giving up castling, with queens on the board", () => {
    const fen = "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4";
    expect(why(fen, "Kf1", "c3 Nf6", "Nf6 d3", 30, -60)).toMatchObject({ why: "king", text: "It gives up castling, so the king stays in the middle." });
  });
  it("castling was the move", () => {
    const fen = "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQK2R w KQkq - 0 6";
    expect(why(fen, "Nbd2", "O-O d6", "d6 a4", 60, 0)).toMatchObject({ why: "king", better: "it brings the king to safety" });
    // Not missed when you can still do it next.
    expect(why(fen, "Nbd2", "O-O d6", "d6 O-O", 60, 0).why).toBe("quiet");
  });
  it("the center: taken by them, or not taken by you", () => {
    const fen = "r1bqk1nr/pp1pppbp/2n3p1/2p5/2B1PP2/2P2N2/PP1P2PP/RNBQK2R b KQkq - 0 5";
    expect(why(fen, "h6", "e6 Be2 Nge7", "d4 cxd4 cxd4", 0, 70)).toMatchObject({ why: "space", text: "It lets White take space in the center with d4." });
    const f4 = "rnbqk1nr/ppppppbp/6p1/8/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq - 2 3";
    expect(why(f4, "f4", "d4 d6 Nc3", "e6 e5 c5", 40, -30)).toMatchObject({ why: "space", better: "it takes space in the center" });
  });
  it("the center doesn't explain a big swing", () => {
    const fen = "r1bqk1nr/pp1pppbp/2n3p1/2p5/2B1PP2/2P2N2/PP1P2PP/RNBQK2R b KQkq - 0 5";
    expect(why(fen, "h6", "e6 Be2 Nge7", "d4 cxd4 cxd4", 0, 250).why).toBe("quiet");
  });
  it("nor when the better move allows it just the same", () => {
    const fen = "r1bqk1nr/pp1pppbp/2n3p1/2p5/2B1PP2/2P2N2/PP1P2PP/RNBQK2R b KQkq - 0 5";
    expect(why(fen, "h6", "e6 d4 cxd4", "d4 cxd4 cxd4", 0, 70).why).toBe("quiet");
  });
  it("a passed pawn that runs", () => {
    const r = why("8/4r2p/R3B3/3K2k1/P4p2/8/8/8 w - - 0 50", "Bh3", "Kd6 Rg7 Ra5+ Kh4", "f3 Re6 Ra7 Re4", 370, 180);
    expect(r).toMatchObject({ why: "passer", text: "It lets Black push the passed pawn to f3." });
  });
  it("but not one that is taken at once", () => {
    const r = why("1R6/p3p2p/3k1bp1/2p1p3/2P1B1P1/2r4P/2P3K1/8 w - - 8 42", "Bd3", "Rd8+ Kc7 Ra8 Ra3", "e4 Bxe4 Rxc4 Bd3", -160, -270);
    expect(r.why).not.toBe("passer");
  });
});

describe("a pawn that falls a few moves later", () => {
  it("is named, with the moves", () => {
    const r = why("r1b2rk1/pp3ppp/2n1pn2/3p4/3P4/2N1PN2/PP3PPP/R1B2RK1 w - - 0 12", "h3", "a3 a6 b4 b5", "Nb4 a3 Nc2 Ra2 Nxe3 Bxe3", 20, -60);
    expect(r.why).toBe("quiet"); // the pawn cost a knight: nothing was won
  });
  it("is the reason for a small loss, not for a big one", () => {
    // Black's rook goes to a8 and takes on a2.
    const fen = "5rk1/5ppp/8/8/8/6P1/P4P1P/1R4K1 w - - 0 30";
    const small = why(fen, "Rb7", "a4 Ra8 Ra1 g6", "Ra8 Kg2 Rxa2 h4", 100, 0);
    expect(small).toMatchObject({ why: "later", text: "It lets Black win a pawn: Ra8 Kg2 Rxa2." });
    expect(why(fen, "Rb7", "a4 Ra8 Ra1 g6", "Ra8 Kg2 Rxa2 h4", 400, 0).text).toBeUndefined();
  });
});

it("a piece lost for a pawn explains a lost game", () => {
  const r = why("B3k2r/p4p1p/1p2bpp1/2p1b3/8/N1P1R3/P4K2/7R b k - 3 23", "Bxc3", "O-O Bf3 h5 Nb5", "Rxc3 O-O Bf3 Rd8 Nb1", -40, 540);
  expect(r).toMatchObject({ why: "piece", text: "It lets White take the bishop on c3 with Rxc3." });
});
