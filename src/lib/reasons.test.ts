import { describe, expect, it } from "vitest";
import { ideaOf, moveReason, phrase, type Idea } from "./reasons";
import { cp, mate } from "./test-helpers";
import type { GameMove, PositionEval, Score } from "./types";
import { Chess } from "chess.js";

const idea = (fen: string, pv: string, score: Score = cp(0)) => ideaOf(fen, { score, pv: pv.split(" "), depth: 16 });
const names = (i: Idea | null) => i?.targets.map((t) => t.piece + t.square);

describe("ideaOf: what the engine's line wins, and how", () => {
  it("a piece nobody protects", () => {
    const i = idea("4k3/8/8/2n5/8/8/8/2R1K3 w - - 0 1", "c1c5 e8d7");
    expect(i).toMatchObject({ kind: "take", gain: 3, free: true, san: "Rxc5" });
    expect(names(i)).toEqual(["nc5"]);
  });
  it("a protected piece worth more than the one that takes it", () => {
    const i = idea("4k3/3p4/2r5/8/4B3/8/8/4K3 w - - 0 1", "e4c6 d7c6");
    expect(i).toMatchObject({ kind: "take", gain: 2, free: false });
  });
  it("nothing in an equal trade", () => {
    expect(idea("4k3/3p4/2n5/8/4B3/8/8/4K3 w - - 0 1", "e4c6 d7c6")).toBeNull();
  });
  it("nothing when the line stops before the trade is over", () => {
    expect(idea("4k3/3p4/2n5/8/4B3/8/8/4K3 w - - 0 1", "e4c6")).toBeNull();
  });
  it("a fork", () => {
    const i = idea("r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1", "b5c7 e8d7 c7a8");
    expect(i).toMatchObject({ kind: "fork", san: "Nc7+", gain: 5 });
    expect(names(i)).toEqual(["ke8", "ra8"]);
  });
  it("an attack through one piece at the one behind it", () => {
    const i = idea("4q3/8/8/4k3/8/8/8/R5K1 w - - 0 1", "a1e1 e5d6 e1e8");
    expect(i).toMatchObject({ kind: "skewer", gain: 9 });
    expect(names(i)).toEqual(["ke5", "qe8"]);
  });
  it("an attack uncovered by moving a piece away", () => {
    const i = idea("3q3k/7p/8/8/8/3B4/8/3R2K1 w - - 0 1", "d3h7 h8h7 d1d8");
    expect(i).toMatchObject({ kind: "discovered" });
    expect(names(i)).toEqual(["qd8"]);
  });
  it("a pinned piece, with what stands behind it", () => {
    const i = idea("3qk3/8/5n2/6B1/4P3/8/8/4K3 w - - 0 1", "e4e5 d8d5 e5f6");
    expect(i).toMatchObject({ kind: "pin" });
    expect(names(i)).toEqual(["nf6", "qd8"]);
  });
  it("a trapped piece, even when it takes a pawn on its way out", () => {
    const i = idea("6k1/8/1p6/b7/8/P7/1P6/4K3 w - - 0 1", "b2b4 a5b4 a3b4");
    expect(i).toMatchObject({ kind: "trap", gain: 2 });
    expect(names(i)).toEqual(["ba5"]);
  });
  it("a longer line that wins material, with its moves", () => {
    // Nothing on c5 yet: the rook has to give a check first.
    const i = idea("6k1/8/8/2n5/8/8/8/R5K1 w - - 0 1", "a1a8 g8g7 a8c8 g7f6 c8c5");
    expect(i).toMatchObject({ kind: "later", gain: 3, line: ["Ra8+", "Kg7", "Rc8", "Kf6", "Rxc5"] });
  });
  it("a new queen", () => {
    expect(idea("8/P6k/8/8/8/8/8/K7 w - - 0 1", "a7a8q h7g6")).toMatchObject({ kind: "promote" });
  });
  it("mate, for the side to move only", () => {
    const fen = "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1";
    expect(idea(fen, "a1a8", mate(1))).toMatchObject({ kind: "mate", mateIn: 1, san: "Ra8#" });
    expect(idea(fen, "g1f1 g8f8", mate(-3))).toBeNull();
  });
  it("no mate that is too far away to see", () => {
    expect(idea("6k1/8/8/8/8/8/8/R5K1 w - - 0 1", "a1a7", mate(9))).toBeNull();
  });
  it("the move that wins the piece, when it falls in the middle of a trade", () => {
    // From a real game: 18. Ne4 Bc6 19. Nxd6 Kg7 20. Nxc8 wins queen for knight, whatever comes after.
    const fen = "r1q2rk1/5p2/2bp2p1/2p4p/p1B1NPn1/2PQ4/PP4PP/R4RK1 w - - 4 19";
    const i = idea(fen, "e4d6 g8g7 d6c8 a8c8 a1d1 f7f5");
    expect(i).toMatchObject({ kind: "later", line: ["Nxd6", "Kg7", "Nxc8"] });
    expect(names(i)).toEqual(["qc8"]);
  });
  it("not a trade on the way there", () => {
    // From a real game: after 19...Bxe4 the queens come off, and then the knight on g4 falls.
    const pv = "d3e4 c8f5 e4f5 g6f5 h3g4 h5g4".split(" ");
    const i = ideaOf("r1q2rk1/p4p2/3p2p1/2p4p/2B1bPn1/2PQ3P/PP4P1/R4RK1 w - - 0 20", { score: cp(450), pv, depth: 16 }, 3);
    expect(names(i)).toEqual(["ng4"]);
    expect(i?.line).toEqual(["Qxe4", "Qf5", "Qxf5", "gxf5", "hxg4"]);
  });
  it("nothing from a damaged or empty line", () => {
    expect(idea("6k1/8/8/8/8/8/8/R5K1 w - - 0 1", "a1b7")).toBeNull();
    expect(ideaOf("6k1/8/8/8/8/8/8/R5K1 w - - 0 1", undefined)).toBeNull();
  });
});

describe("phrase: what a longer line wins", () => {
  it("names both sides of an uneven trade", () => {
    const i = idea("r3k3/1b6/8/1N6/8/8/8/4K3 w - - 0 1", "e1f2 e8d7 b5c7 d7c6 c7a8 b7a8 f2e3")!;
    expect(i).toMatchObject({ kind: "later", gain: 2 });
    expect(phrase(i, false)).toBe("win a rook for a knight: Kf2 Kd7 Nc7 Kc6 Nxa8");
  });
  it("says material when more was traded than that", () => {
    const i = idea("r3k3/1b5p/8/1N6/8/8/8/4K2R w - - 0 1", "e1f2 e8d7 b5c7 d7c6 c7a8 b7a8 h1h7")!;
    expect(i.gain).toBe(3); // a rook and a pawn for a knight
    expect(phrase(i, false)).toBe("win material: Kf2 Kd7 Nc7 Kc6 Nxa8");
  });
  it("counts what is left after the even trades", () => {
    // From a game between two bots: bishop for knight, then the other knight for the rook in the corner.
    const i = idea("r2qkb1r/pb3p1p/1p1ppnp1/1Np3B1/2PnP3/3P2PB/PP3P1P/R2Q1KNR w kq - 0 10", "g5f6 d8f6 b5c7 e8e7 c7a8 b7a8 h3g2 f8g7 h2h4 a8c6")!;
    expect(phrase(i, true)).toBe("wins a rook for a bishop: Bxf6 Qxf6 Nc7+ Ke7 Nxa8");
  });
});

describe("moveReason: why a move was bad, and what the better one does", () => {
  function setup(fen: string, uci: string, best: string, reply: string, scores: [Score, Score] = [cp(0), cp(0)]) {
    const m = new Chess(fen).move(uci);
    const move = { ply: 1, san: m.san, uci, from: m.from, to: m.to, color: m.color, fenBefore: fen, fenAfter: m.after, captured: m.captured } as GameMove;
    const pos = (f: string, pv: string, score: Score): PositionEval => ({ fen: f, score, lines: [{ score, pv: pv.split(" "), depth: 16 }] });
    return moveReason(move, pos(fen, best, scores[0]), pos(m.after, reply, scores[1]));
  }

  it("says how the opponent wins a piece", () => {
    const r = setup("4k3/8/8/2r5/8/8/1P6/2N1K3 w - - 0 1", "e1f2", "e1d2 e8e7", "c5c1 f2e3");
    expect(r.why).toBe("piece");
    expect(r.text).toBe("It lets Black take the knight on c1 for free.");
  });
  it("doesn't blame the move for a piece that was lost anyway", () => {
    const r = setup("4k3/8/8/2r5/8/8/1P6/2N1K3 w - - 0 1", "e1f2", "b2b4 c5c1", "c5c1 f2e3");
    expect(r.why).toBe("quiet");
    expect(r.text).toBeUndefined();
    expect(r.reply).toBe("Rxc1");
  });
  it("counts what the move itself took: an equal trade is no reason", () => {
    const r = setup("4k3/3p4/2n5/8/4B3/8/8/4K3 w - - 0 1", "e4c6", "e4d3 e8e7", "d7c6 e1e2");
    expect(r.why).toBe("quiet");
  });
  it("names the fork you missed", () => {
    const r = setup("r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1", "e1e2", "b5c7 e8d7 c7a8", "e8d7 e2e3");
    expect(r.why).toBe("missed-tactic");
    expect(r.text).toBeUndefined();
    expect(r.better).toBe("it forks the king and rook");
  });
  it("doesn't blame a lost pawn for a lost game", () => {
    const fen = "4k3/8/8/2r5/8/8/2P5/4K3 w - - 0 1";
    expect(setup(fen, "e1f2", "e1d2 e8e7", "c5c2 f2e3", [cp(0), cp(-150)])).toMatchObject({ why: "pawn" });
    expect(setup(fen, "e1f2", "e1d2 e8e7", "c5c2 f2e3", [cp(300), cp(-300)])).toMatchObject({ why: "quiet", reply: "Rxc2+" });
  });
  it("says that a lost pawn is only part of a bigger loss", () => {
    // From games between two bots.
    const fen = "r1bqkbnr/pp2pppp/3p1n2/2p5/3PP1P1/N4N2/PPP2P1P/R1BQKB1R b KQkq - 2 5";
    const r = setup(fen, "b7b5", "c8g4 h1g1 a7a6 d4c5 g4h5 c5d6 f6e4 d6d7 d8d7 d1d7 e8d7 a3c4", "f1b5 c8d7 d4c5 a8c8 c5d6 e7d6 d1e2 f6g4 c1d2 g8f6 e1c1 f8e7 b5d7 d8d7", [cp(-50), cp(310)]);
    expect(r).toMatchObject({ why: "pawn", text: "It lets White take the pawn on b5 for free. That is only part of the damage." });
    const small = "4k3/8/8/2r5/8/8/2P5/4K3 w - - 0 1";
    expect(setup(small, "e1f2", "e1d2 e8e7", "c5c2 f2e3", [cp(100), cp(-250)]).text).toBe("It lets Black take the pawn on c2 for free. That is only part of the damage.");
    expect(setup(small, "e1f2", "e1d1 c5c2", "c5c2 f2e3", [cp(100), cp(-250)]).text).toBeUndefined(); // lost anyway
    expect(setup("4k3/8/8/2p5/8/8/8/2R1K3 w - - 0 1", "e1f2", "c1c5 e8d7", "c5c4 c1c4", [cp(400), cp(50)]).better).toBeUndefined(); // it can still be taken
    expect(setup("4k3/8/8/2p5/8/8/8/2R1K3 w - - 0 1", "e1f2", "c1c5 e8d7", "e8d7 f2e3", [cp(400), cp(50)]).better).toBe("it takes the pawn on c5 for free, and that is only part of the difference");
  });
  it("doesn't say 'for free' when you got something for it", () => {
    const r = setup("4k3/5p2/8/8/2B5/8/8/4K3 w - - 0 1", "c4f7", "c4d3 e8e7", "e8f7 e1e2", [cp(200), cp(0)]);
    expect(r.why).toBe("piece");
    expect(r.text).toBe("It lets Black take the bishop on f7 with Kxf7.");
  });
  it("names only the first move when the way is long", () => {
    const r = setup("6k1/8/8/2n5/8/8/8/R5K1 b - - 0 1", "g8h8", "c5e6 g1f2", "a1a8 h8g7 a8a7 g7f6 a7a8 f6g5 a8c8 g5g4 c8c5", [cp(0), cp(400)]);
    expect(r.why).toBe("later");
    expect(r.text).toBe("It lets White win the knight on c5 in a few moves, starting with Ra8+.");
  });
  it("doesn't say you missed a piece that you took another way", () => {
    // Both the knight and the queen can take on e7; the queen leaves a pawn behind, but still wins the bishop.
    const fen = "6k1/4B3/2n2q2/p7/8/8/8/R5K1 b - - 0 1";
    const r = setup(fen, "f6e7", "c6e7 g1f1", "a1a5 g8g7", [cp(-700), cp(-500)]);
    expect(r).toMatchObject({ why: "quiet", reply: "Rxa5" });
    expect(r.better).toBeUndefined();
  });
  it("a fork that wins a piece explains a big loss, even when some of it comes back", () => {
    // From a game between two bots: ...Qe7+ wins the knight on d6, and White gets a few pawns for it later.
    const fen = "r1bq1k1r/pp1n1pp1/3N1b2/3p2Bp/3p3P/5NP1/PPB2P2/R2QK2R w KQ - 0 15";
    const best = "d6c8 a8c8 e1g1 d7c5 c2b3 g7g6 a1c1";
    const reply = "d8e7 g5e3 e7d6 e3d4 d7b6 e1g1 c8g4 d4b6 a7b6 d1d5 d6d5 b3d5";
    expect(setup(fen, "c2b3", best, reply, [cp(580), cp(-20)])).toMatchObject({ why: "fork", text: "It lets Black fork the king and knight with Qe7+." });
    // The better move allows the same fork.
    expect(setup(fen, "c2b3", "d1e2 d8e7 g5e3 e7d6", reply, [cp(580), cp(-20)]).why).not.toBe("fork");
  });
  it("so does a pinned piece that falls", () => {
    const fen = "rnb1k2r/1pqpbppp/2Pnp3/p7/2P2B2/1P4P1/P3PPBP/RN1QK1NR b KQkq - 0 9";
    const r = setup(fen, "d7c6", "g7g5 c6d7 c8d7 f4e5 f7f6 e5b2 d7c6 g1f3 b8a6 e1g1", "c4c5 c7d8 f4d6 b8d7 b1d2 d7c5 d6e7 d8e7 a1c1 e6e5", [cp(50), cp(530)]);
    expect(r).toMatchObject({ why: "line", text: "It lets White win the knight on d6 with c5, because it is pinned to the queen." });
  });
  it("but not a pinned rook that costs a bishop", () => {
    const fen = "1r5k/2pr4/p7/1pP2p2/5b2/P1R3P1/5PBp/1Q5K w - - 6 48";
    const r = setup(fen, "b1a1", "g3f4 b8f8 c3h3 h8g7 c5c6 d7d2 h3a3", "f4e5 a1e1 e5c3 e1c3 h8g8 h1h2 d7h7 g2h3 b8f8 h2g2", [cp(890), cp(630)]);
    expect(r).toMatchObject({ why: "missed-piece", better: "it takes the bishop on f4 for free" });
    expect(r.text).toBeUndefined();
  });
  it("a trapped piece that falls a few moves later", () => {
    const fen = "1r2k2r/pppb1ppp/2np1q1b/4p3/B2PP1n1/1PP2N2/P2N1PPP/R1BQR1K1 w k - 1 13";
    const best = "a4c6 d7c6 h2h3 h6d2 d1d2 h7h5 c1b2 f6g6";
    const reply = "b7b5 d4e5 d6e5 h2h3 h6c1 d1c1 g4h6 a4b5 b8b5 f1e3";
    expect(setup(fen, "d2f1", best, reply, [cp(240), cp(-260)])).toMatchObject({ why: "trap", text: "It lets Black trap the bishop on a4 with b5." });
    // With b3 free, the bishop has a way out.
    const out = setup(fen.replace("1PP2N2", "2P2N2").replace("P2N1PPP", "P1PN1PPP").replace("2P2N2/P1PN1PPP", "2P2N2/P2N1PPP"), "d2f1", best, "b7b5 d4e5 d6e5 h2h3 h6c1 d1c1 g4h6 a4b5 b8b5 f1e3", [cp(240), cp(-260)]);
    expect(out.why).not.toBe("trap");
  });
  it("a trapped piece is the reason, not the even trade that comes in between", () => {
    const fen = "1r2k2r/pppb1ppp/2np1q1b/4p3/B2PP1n1/1PP2N2/P2N1PPP/R1BQR1K1 w k - 1 13";
    const reply = "b7b5 h2h3 h6c1 a4b5 b8b5 a1c1 g4h6 b3b4";
    const best = "a4c6 d7c6 h2h3 h6d2 d1d2 h7h5 c3c4 b8a8";
    expect(setup(fen, "d2f1", best, reply, [cp(260), cp(-220)])).toMatchObject({ why: "trap", text: "It lets Black trap the bishop on a4 with b5." });
  });
  it("a new queen is worth naming when mate is too far away to see", () => {
    const fen = "4n1k1/2r5/2p1b3/p7/P7/4B3/3p2P1/6K1 b - - 1 48";
    const r = setup(fen, "c7f7", "d2d1q g1f2 c7f7 e3f4 f7f4 f2g3 d1d2 g3h2", "e3d2 e8f6 g1f2 f6e4 f2e3 e4d2 e3d2", [mate(-6), cp(-730)]);
    expect(r).toMatchObject({ why: "missed-tactic", better: "it gets a new queen" });
  });
  it("puts mate first, on either side", () => {
    const back = "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1";
    const missed = setup(back, "g1f1", "a1a8", "g8f8 f1e1", [mate(1), cp(300)]);
    expect(missed.why).toBe("missed-mate");
    expect(missed.better).toBe("it is checkmate");
    const allowed = setup("r5k1/8/8/8/8/8/R4PPP/6K1 w - - 0 1", "a2e2", "a2a8", "a8a1 e2e1 a1e1", [cp(500), mate(-2)]);
    expect(allowed.why).toBe("mate");
    expect(allowed.text).toBe("It lets Black force mate in 2, starting with Ra1+.");
  });
});
