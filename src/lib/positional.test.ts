import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { moveReason, type Reason } from "./reasons";
import { cp, mate } from "./test-helpers";
import type { GameMove, PositionEval, Score } from "./types";

/** A move with the engine's lines around it, all in SAN. Scores are White's, in hundredths. */
function why(fen: string, san: string, best: string, reply: string, from: number | Score, to: number | Score): Reason {
  const c = new Chess(fen);
  const m = c.move(san);
  const uci = (start: string, line: string) => {
    const g = new Chess(start);
    return line.split(" ").map((s) => g.move(s).lan);
  };
  const at = (f: string, line: string, v: number | Score): PositionEval => {
    const score = typeof v === "number" ? cp(v) : v;
    return { fen: f, score, lines: [{ score, pv: uci(f, line), depth: 12 }] };
  };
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

// From games between bots of 800 to 1600, with the engine's lines at depth 14.
describe("more reasons that aren't about winning material", () => {
  it("an attack that ends in mate, too far away to count as walking into it", () => {
    const fen = "rq3b1r/5k2/1p3P2/pNp5/PP6/2p4p/2P1RPP1/3R1K2 w - - 2 28";
    const best = "Rd7+ Kg6 Kg1 Qf4 Re1 h2+ Kh1 Qxf2";
    const reply = "hxg2+ Kxg2 Qh2+ Kf3 Qh3+ Ke4 Re8+";
    expect(why(fen, "Rd5", best, reply, -680, mate(-7))).toMatchObject({ why: "king", text: "It lets Black go after the king, starting with hxg2+, and that ends in mate." });
    // The mate was there before the move too.
    expect(why(fen, "Rd5", best, reply, mate(-12), mate(-7)).text).toBeUndefined();
  });
  it("checks that chase the king without queens, three of them or more", () => {
    const fen = "8/1k4pr/2R1R1Np/2p3bP/2n3P1/P2r1p1K/5P2/8 b - - 2 35";
    const best = "Rd5 Ra6 Bd8 Ra4 Nb6 Ra5 Bc7";
    expect(why(fen, "Nxa3", best, "Rb6+ Ka7 Ra6+ Kb7 Reb6+ Kc8 Nf8", -230, 120)).toMatchObject({ why: "king", text: "It lets White chase the king with checks, starting with Rb6+." });
    expect(why(fen, "Nxa3", best, "Rb6+ Ka7 Ra6+ Kb7 Nf8 Nc4", -230, 120).why).toBe("quiet");
  });
  it("a pawn taken with an attack on a piece", () => {
    const fen = "r3kb1r/pp1q2p1/2np1n1p/2P1pp2/4P2P/2N2N2/PBPP1PP1/R2Q1RK1 b kq - 0 10";
    const played = "d3 dxc5 exf5 Qxf5 Nd2 Be7";
    expect(why(fen, "O-O-O", "fxe4 Nh2 d5 Ba3 Be7 d3 O-O dxe4 d4", played, -180, 0)).toMatchObject({ why: "chased", better: "it takes the pawn on e4 and attacks the knight on f3" });
    // The knight didn't have to move.
    expect(why(fen, "O-O-O", "fxe4 Ba3 exf3 Re1 fxg2", played, -180, 0).why).not.toBe("chased");
    const theirs = why("4kbr1/p1q2p2/1r1p1Bpp/1bp1p3/4P3/P2P2PB/1P2NPKP/2Q4R w - - 0 21", "a4", "Nc3 Bc6 b4 Be7 Bxe7 Qxe7 Qxh6 cxb4 axb4", "Bxd3 Nc3 Be7 Qd2 Bc4 Bxe7 Qxe7 Qxh6", -80, -320);
    expect(theirs).toMatchObject({ why: "chased", text: "It lets Black take the pawn on d3 and attack the knight on e2 with Bxd3." });
  });
  it("a piece that is chased once a trade is over", () => {
    const fen = "r2qk2r/pppb1ppp/2np4/4p3/B2PP1n1/2P1bN2/PP1N1PPP/R1BQ1RK1 b kq - 0 10";
    const best = "Bf4 Re1 O-O Nf1 Bxc1 Rxc1";
    expect(why(fen, "Bh6", best, "h3 Bxd2 Bxd2 Nf6 Re1 O-O", 80, 140)).toMatchObject({ why: "chased", text: "It lets White gain time by attacking the knight on g4 with h3." });
    expect(why(fen, "Bh6", best, "h3 Bxd2 Bxd2 O-O Re1 Nf6", 80, 140).why).not.toBe("chased");
  });
  it("a passed pawn decides an endgame, however much is at stake", () => {
    const fen = "6r1/2R4p/3pk1p1/1P3p2/P3p3/8/5P2/3K4 b - - 1 41";
    const best = "Ra8 Kd2 Rxa4 Kc3 Ra8 b6 Rb8";
    expect(why(fen, "h5", best, "b6 h4 a5 h3 Kd2 Rb8", -290, 10)).toMatchObject({ why: "passer", text: "It lets White push the passed pawn to b6." });
    expect(why(fen, "h5", best, "Kd2 h4 a5 h3", -290, 10).why).not.toBe("passer");
  });
  it("a pawn that attacks theirs in the center", () => {
    const fen = "rnbqkb1r/pppn1ppp/4p3/3pP3/3P4/2N5/PPPB1PPP/R2QKBNR b KQkq - 2 5";
    const reply = "Nf3 O-O Bd3 a6 O-O Re8";
    expect(why(fen, "Be7", "c5 Be3 cxd4 Bxd4 Nc6 Nf3", reply, -70, 60)).toMatchObject({ why: "space", better: "it attacks the pawn on d4 in the center" });
    expect(why(fen, "Be7", "c5 Be3 cxd4 Bxd4 Nc6 Nf3", reply, -70, 200).why).toBe("quiet"); // too much for a bit of space
    expect(why(fen, "Be7", "a5 Be3 c5 Nf3", reply, -70, 60).why).toBe("quiet");
    const be2 = (best: string) => why("rnbqk2r/pp1nbpp1/2p1p2p/3pP3/3P4/2N3N1/PPPB1PPP/R2QKB1R w KQkq - 0 8", "Be2", best, "c5 dxc5 Nxe5 b4 O-O O-O", 90, -50);
    expect(be2("Bd3 g6 Nce2 c5 Nf4 Nf8").why).toBe("quiet"); // it comes after the better move too
    expect(be2("Bd3 g6 Nce2 Nf8 Nf4 Bd7")).toMatchObject({ why: "space", text: "It lets Black attack the pawn on d4 in the center with c5." });
  });
  it("a trade that takes a pawn away from the king", () => {
    const fen = "r2qkbr1/pppb1p1p/3p1np1/8/3PPpn1/1PN2N2/PBP1B1PP/1R1Q1RK1 w q - 1 11";
    const best = "Bc1 g5 b4 Qe7 Bd3 O-O-O a4 Bg7";
    expect(why(fen, "g3", best, "fxg3 hxg3 Bh6 Qd3 Qe7 Nh2", 60, -170)).toMatchObject({ why: "king", text: "It lets Black play fxg3, and after hxg3 White's king has no pawn on the h-file." });
    const missed = why("2kr4/p3b1pr/1pn4p/2pqp2P/5pP1/2PP1N2/PB2QP2/R3R1K1 b - g3 0 18", "Bd6", "fxg3 fxg3 Qxd3 Qg2 e4 Nh2 Rhh8 Rxe4 Rhf8 Rae1", "d4 Qe6 Nh4 e4 Nf5 g6 Qxe4 Qxe4 Nxd6+ Rxd6", -250, -40);
    expect(missed).toMatchObject({ why: "king", better: "after fxg3 White's king has no pawn on the f-file" });
    // Another pawn still stands on the file.
    expect(why(fen.replace("PBP1B1PP", "PBP1B1PP").replace("1PN2N2", "1PN2N1P"), "g3", best, "fxg3 hxg3 Bh6 Qd3 Qe7 Nh2", 60, -170).why).toBe("quiet");
  });
  it("a king that has to move, and can't castle anymore", () => {
    const fen = "rnbqkb1r/pppn1ppp/4p3/3pP3/3P4/2N5/PPPB1PPP/R2QKBNR b KQkq - 2 5";
    const reply = "Qg4 Kf8 h4 a6 Nf3 Nc6 Qf4 h6 O-O-O";
    expect(why(fen, "Be7", "b6 Be3 a6 Bd3 Nc6 Nf3", reply, -70, 60)).toMatchObject({ why: "king", text: "It lets White play Qg4, and after Kf8 Black can't castle anymore." });
    expect(why(fen, "Be7", "b6 Be3 a6 Bd3 Nc6 Nf3", "Qg4 O-O h4 a6", -70, 60).why).toBe("quiet");
    expect(why(fen, "Be7", "Ke7 Be3 a6 Bd3 Nc6 Nf3", reply, -70, 60).why).toBe("quiet"); // the better move gives it up too
    expect(why(fen, "Be7", "b6 Be3 a6 Bd3 Nc6 Nf3", reply, -70, 260).why).toBe("quiet");
  });
  it("an even trade for the side that is ahead", () => {
    const fen = "r1b5/pp3kp1/2pbpn2/1q4Q1/4pP2/1R6/PPPB2P1/3RK3 b - - 1 23";
    const best = "Qxg5 fxg5 Ne8 Ke2 e5 Rh1";
    const reply = "Bb4 Qxg5 fxg5 Bxb4+ Rxb4 a5";
    expect(why(fen, "Qd5", best, reply, -490, -310)).toMatchObject({ why: "trade", better: "it trades queens, which usually helps the side with more material" });
    // The better move doesn't trade.
    expect(why(fen, "Qd5", "Qc5 Rh3 Bd7 Bc3", reply, -490, -310).why).toBe("quiet");
    const theirs = why("r1b5/p4kp1/1ppbpn2/2q3Q1/4pP2/PR6/1PP3P1/2BRK3 w - - 0 26", "Be3", "Rxd6 Qxd6 Rg3 Ne8 f5 exf5", "Qxg5 fxg5 Ne8 c4 Be7 Rc3", -330, -450);
    expect(theirs).toMatchObject({ why: "trade", text: "It lets Black trade queens with Qxg5, which usually helps the side with more material." });
    // White has as much as Black here, so the trade isn't the point.
    const even = "r1b5/pp3kp1/2p2n2/1q4Q1/5P2/1R6/PPP3P1/3RK3 b - - 1 23";
    expect(why(even, "Qd5", "Qxg5 fxg5 Ne8 Ke2 Bf5 Rh1", "Rh3 Bd7 Rh8", -200, -30).why).not.toBe("trade");
  });
  it("a knight or bishop still at home in the opening", () => {
    const fen = "rnbqkbnr/pp2pppp/8/3p4/3P4/3B4/PPP2PPP/RNBQK1NR b KQkq - 1 4";
    const reply = "Nf3 g6 O-O Nf6 Ne5 Bg7";
    expect(why(fen, "b6", "Nc6 c3 e6 Bf4 Bd6", reply, 10, 70)).toMatchObject({ why: "develop", better: "it brings the knight into the game" });
    expect(why(fen, "Nf6", "Nc6 c3 e6 Bf4 Bd6", "Bf4 Nc6 c3", 10, 70).why).toBe("quiet"); // that one brings out a piece too
    expect(why(fen, "b6", "Nc6 c3 e6 Bf4 Bd6", reply, 10, 270).why).toBe("quiet"); // too much for one move of development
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
