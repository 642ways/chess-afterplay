import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { adviceFor } from "./advice";
import type { Threat } from "./threat";
import type { EngineLine } from "./types";

/** Engine lines written as moves (san), with a score in pawns for the side to move. */
function lines(fen: string, ...list: [score: number, sans: string][]): EngineLine[] {
  const sign = fen.split(" ")[1] === "w" ? 1 : -1;
  return list.map(([score, sans]) => {
    const c = new Chess(fen);
    return { score: { kind: "cp", value: Math.round(score * 100) * sign }, pv: sans.split(" ").map((s) => c.move(s).lan), depth: 16 };
  });
}
const after = (sans: string) => {
  const c = new Chess();
  for (const s of sans.split(" ")) c.move(s);
  return c.fen();
};
const first = (fen: string, sans: string, threat?: Threat) => adviceFor(fen, lines(fen, [0.3, sans]), threat ?? null)!.ideas[0];

describe("adviceFor: ideas", () => {
  it("castles", () => {
    const fen = after("e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7");
    expect(first(fen, "O-O O-O")).toMatchObject({ kind: "castle", san: "O-O", move: { from: "e1", to: "g1" } });
  });
  it("develops, and names what is still at home", () => {
    const idea = first(after("e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O"), "Nc3 d6");
    expect(idea).toMatchObject({ kind: "develop", title: "Develop the knight" });
    expect(idea.text).toContain("bishop on c1");
  });
  it("puts a rook on an open file, and doubles when one is there", () => {
    const open = "3r2k1/pp3ppp/8/8/8/8/PP3PPP/R5K1 w - - 0 1";
    expect(first(open, "Rc1 h6")).toMatchObject({ kind: "file", title: "Put a rook on the open c-file" });
    const two = "6k1/pp3ppp/8/8/8/8/PP3PPP/2R1R1K1 w - - 0 1";
    expect(first(two, "Rc7 h6").kind).toBe("seventh");
    const double = "r5k1/pp3ppp/8/8/8/2R5/PP3PPP/4R1K1 w - - 0 1";
    expect(first(double, "Rec1 h6").title).toBe("Double on the open c-file");
  });
  it("only calls a square an outpost when no pawn can ever chase the knight", () => {
    const safe = "r2q1rk1/pp3ppp/3p1n2/4p3/4P3/2N5/PPP2PPP/R2Q1RK1 w - - 0 12";
    expect(first(safe, "Nd5 Nxd5 exd5")).toMatchObject({ kind: "outpost", title: "Put the knight on d5" });
    const chased = "r2q1rk1/ppp2ppp/3p1n2/4p3/4P3/2N5/PPP2PPP/R2Q1RK1 w - - 0 12";
    expect(first(chased, "Nd5 Nxd5 exd5")?.kind).not.toBe("outpost"); // ...c6
  });
  it("breaks with a pawn", () => {
    const fen = after("e4 e6 d4 d5 e5");
    expect(first(fen, "c5 c3 Nc6")).toMatchObject({ kind: "break", san: "c5" });
    expect(first(fen, "c5 c3 Nc6").text).toContain("d4");
  });
  it("goes after a pawn that no pawn can protect", () => {
    const fen = "r4rk1/pp3ppp/3p1n2/8/8/5N2/PP3PPP/R2R2K1 w - - 0 15"; // d6 stands alone
    const idea = first(fen, "Nd4 a6 Nf5 Ne4 Rd4");
    expect(["pawn", "reroute"]).toContain(idea.kind);
    expect(idea.title + idea.text).toMatch(/d6/);
  });
  it("pushes a passed pawn", () => {
    expect(first("6k1/5ppp/8/3P4/8/8/5PPP/6K1 w - - 0 30", "d6 Kf8 d7 Ke7")).toMatchObject({ kind: "passer", title: "Push the passed pawn" });
  });
  it("brings the king out only when the queens are gone", () => {
    expect(first("4k3/pp3ppp/8/8/8/8/PP3PPP/6K1 w - - 0 30", "Kf1 Ke7 Ke2 Ke6")).toMatchObject({ kind: "king" });
    expect(first("3qk3/pp3ppp/8/8/8/8/PP3PPP/3Q2K1 w - - 0 30", "Kf1 a6")?.kind).not.toBe("king");
  });
  it("counts the squares when a piece gets more room", () => {
    const idea = first("r4rk1/ppp2ppp/8/8/8/1P1PP3/P1P2PPP/R1B2RK1 w - - 0 15", "Bb2 a6");
    expect(idea.text).toBe("From c1 it reaches 3 squares, from b2 it reaches 6.");
  });
  it("sees a sacrifice that opens the king", () => {
    const idea = first(after("e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7 Nf3 c5 dxc5 Bxc5 Bd3 O-O"), "Bxh7+ Kxh7 Ng5+ Kg6 Qd3+");
    expect(idea).toMatchObject({ kind: "sacrifice", title: "Give the bishop to open the king" });
    expect(idea.text).toBe("After Bxh7+ Kxh7 the attack goes on with Ng5+.");
  });
  it("puts a piece in front of a pawn that wants to move", () => {
    const fen = "r4rk1/pp3ppp/5n2/3p4/8/4B3/PPP2PPP/R4RK1 w - - 0 15";
    expect(first(fen, "Bd4 Rfe8")).toMatchObject({ kind: "block", title: "Block the pawn on d5" });
  });
  it("opens the game for the center, not to stop something", () => {
    expect(first(new Chess().fen(), "d4 Nf6")).toMatchObject({ kind: "space", title: "Take space in the center" });
  });
  it("stops a pawn as well as a piece", () => {
    const fen = after("d4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 Nf3 g6 e4 Bg7 Be2 O-O O-O a6");
    expect(first(fen, "a4 Bg4")).toMatchObject({ kind: "stop", title: "Stop b5" });
  });
  it("trades when ahead, and not when behind", () => {
    const ahead = "3rk3/pp3ppp/8/8/8/8/PP3PPP/3R1NK1 w - - 0 25";
    expect(first(ahead, "Rxd8+ Kxd8 Ne3")).toMatchObject({ kind: "trade", title: "Trade rooks" });
    const behind = "3rkn2/pp3ppp/8/8/8/8/PP3PPP/3R2K1 w - - 0 25";
    expect(first(behind, "Rxd8+ Kxd8 Kf1")?.text ?? "").not.toContain("ahead");
  });
});

describe("adviceFor: what comes first", () => {
  it("wins material before making plans", () => {
    const fen = after("e4 e5 Nf3 Qg5");
    const a = adviceFor(fen, lines(fen, [8, "Nxg5 Nf6 Nf3"]), null)!;
    expect(a.ideas).toHaveLength(1);
    expect(a.ideas[0]).toMatchObject({ kind: "tactic", san: "Nxg5" });
    expect(a.ideas[0].text).toContain("take the queen on g5");
  });
  it("says so when the piece that takes is taken back", () => {
    const fen = after("e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5");
    const idea = adviceFor(fen, lines(fen, [4, "Nxb5 cxb5 Bxb5+ Nbd7 Bxd7+ Nxd7 Bxe7 Bxe7"]), null)!.ideas[0];
    expect(idea.title).toBe("Give up the knight, for more");
    expect(idea.text).toBe("After Nxb5 cxb5 comes Bxb5+, and White ends up with more material.");
  });
  it("doesn't call it winning when it only gets material back", () => {
    const fen = after("e4 e5 Nf3 Nc6 Bb5 a6 Bxc6"); // Black is a knight down for a moment
    expect(adviceFor(fen, lines(fen, [0, "dxc6 O-O"]), null)!.ideas[0].title).toBe("Take the bishop");
    const down = "6k1/5ppp/8/3r4/8/4B3/5PPP/6K1 w - - 0 30";
    expect(adviceFor(down, lines(down, [-1, "Bb6 h6 Bd8 Rxd8 h3"]), null)!.ideas[0].title).not.toContain("Win material");
  });
  it("mentions a real threat, and says when the move answers it", () => {
    const fen = after("e4 e5 Bc4 Nc6 Qh5"); // Qxf7 mate
    const threat: Threat = { real: true, text: "White threatens checkmate with Qxf7#.", move: { from: "h5", to: "f7" }, target: "f7" };
    const a = adviceFor(fen, lines(fen, [0.4, "g6 Qf3 Nf6"]), threat)!;
    expect(a.first).toBe("White threatens checkmate with Qxf7#.");
    expect(a.ideas[0]).toMatchObject({ kind: "defend", title: "Block the attack" });
    expect(a.notes).toEqual([]);
  });
  it("explains a move by the threat it answers, and never by something else", () => {
    const fen = "r1bqk2r/pppp1ppp/2n5/2b1p3/6n1/1PN3P1/PBPPPPBP/R2QK1NR w KQkq - 5 6"; // ...Nxf2 comes
    const threat: Threat = { real: true, text: "Black threatens to fork the queen and rook with Nxf2.", move: { from: "g4", to: "f2" }, target: "d1" };
    const a = adviceFor(fen, lines(fen, [0.5, "Nh3 Nf6"], [0.4, "a3 Nxf2"]), threat)!;
    expect(a.ideas).toEqual([{ kind: "defend", san: "Nh3", move: { from: "g1", to: "h3" }, title: "Guard f2", text: "Black wants to go to f2. Nh3 adds a guard there." }]);
    expect(adviceFor(fen, lines(fen, [0.5, "a3 Nxf2"]), threat)!.ideas[0]).toMatchObject({ kind: "only", title: "Answer the threat" });
  });
  it("blocks the line of a threat, or hits back", () => {
    const line = after("d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Bd3 b6 Qc2"); // pretend: Bxh7+
    const threat: Threat = { real: true, text: "x", move: { from: "d3", to: "h7" }, target: "h7" };
    expect(adviceFor(line, lines(line, [0, "Ne4 Bxe7"]), threat)!.ideas[0]).toMatchObject({ kind: "defend", title: "Block the attack" });
    const fried = after("e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5");
    const fork: Threat = { real: true, text: "x", move: { from: "g5", to: "f7" }, target: "d8" };
    expect(adviceFor(fried, lines(fried, [0, "d5 exd5 Na5"]), fork)!.ideas[0]).toMatchObject({ kind: "defend", title: "Hit back in the center" });
  });
  it("says when only one move is good", () => {
    const fen = "6k1/5ppp/8/8/8/8/5PPP/3q1RK1 w - - 0 1";
    const a = adviceFor(fen, lines(fen, [-5, "Rxd1 h6"], [-9, "h3 Qxf1+"]), null)!;
    expect(a.ideas[0].kind).toBe("tactic");
    const quiet = "r4rk1/pp3ppp/8/8/8/8/PP3PPP/R4RK1 w - - 0 15";
    expect(adviceFor(quiet, lines(quiet, [0, "Kh1 a6"], [-2, "h4 a6"]), null)!.ideas[0]).toMatchObject({ kind: "only", san: "Kh1" });
  });
  it("is about nothing else in check, and nothing at all when the game is over", () => {
    const check = after("e4 e5 Nf3 d6 Bb5+");
    const a = adviceFor(check, lines(check, [0, "c6 Bc4"], [-0.1, "Bd7 Bxd7+"]), null)!;
    expect(a.first).toBe("Black is in check, so that comes first.");
    expect(a.ideas).toMatchObject([{ kind: "only", san: "c6", title: "Get out of check" }]);
    expect(adviceFor(after("f3 e5 g4 Qh4#"), [], null)).toBeNull();
  });
  it("leaves out moves that are clearly worse than the best one", () => {
    const fen = after("e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7");
    const a = adviceFor(fen, lines(fen, [0.3, "O-O O-O"], [-0.6, "Nc3 O-O"]), null)!;
    expect(a.ideas.map((i) => i.kind)).toEqual(["castle"]);
    expect(adviceFor(fen, lines(fen, [0.3, "O-O O-O"], [0.2, "Nc3 O-O"]), null)!.ideas.map((i) => i.kind)).toEqual(["castle", "develop"]);
  });
});

describe("adviceFor: notes", () => {
  const notes = (fen: string, sans: string) => adviceFor(fen, lines(fen, [0, sans]), null)!.notes.join(" ");
  it("points at a weak pawn, but not at a healthy one", () => {
    expect(notes("r4rk1/pp3ppp/3p1n2/8/8/5N2/PP3PPP/R4RK1 w - - 0 15", "h3 h6")).toContain("pawn on d6");
    expect(notes("r4rk1/ppp2ppp/3p1n2/8/8/5N2/PPP2PPP/R4RK1 w - - 0 15", "h3 h6")).not.toContain("d6"); // c7 can still come to its help
  });
  it("sees a king without cover only while the queens are on", () => {
    expect(notes("r2q1rk1/pp3p2/5n2/8/8/5N2/PP3PPP/R2Q1RK1 w - - 0 18", "h3 Kh8")).toContain("Black's king");
    expect(notes("r4rk1/pp3p2/5n2/8/8/5N2/PP3PPP/R4RK1 w - - 0 18", "h3 Kh8")).not.toContain("Black's king");
  });
  it("mentions castling only when the engine wants it too", () => {
    const fen = after("d4 d5 Bf4 Nf6 e3 e6 Nf3 Bd6 Bg3 O-O Nbd2 c5 c3 Nc6 Bd3 Bxg3 hxg3 Qd6");
    expect(notes(fen, "Ne5 Nxe5 Bxh7+ Nxh7 Qh5")).not.toContain("astl");
    expect(notes(fen, "a3 a6 O-O")).toContain("castl");
  });
  it("doesn't call a bishop badly placed when the engine leaves it there", () => {
    const fen = after("e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 O-O-O");
    expect(notes(fen, "a6 Kb1 Qa5")).not.toContain("bishop on g7");
  });
  it("says at most two things", () => {
    expect(adviceFor("r2q1rk1/p4p2/3p1n2/8/P1P5/5N2/5PPP/R1BQK2R w KQ - 0 18", lines("r2q1rk1/p4p2/3p1n2/8/P1P5/5N2/5PPP/R1BQK2R w KQ - 0 18", [1, "h3 Kh8"]), null)!.notes.length).toBeLessThanOrEqual(2);
  });
});

describe("adviceFor: the bigger picture", () => {
  const qgd = after("d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 c6 e3 Be7 Bd3 O-O Qc2 Nbd7 Nf3 Re8 O-O Nf8");
  const picture = (fen: string, ...list: [number, string][]) => adviceFor(fen, lines(fen, ...list), null)!.picture;
  it("says what the pawns ask for", () => {
    const p = picture(qgd, [0.3, "Rab1 a5"])!;
    expect(p.name).toBe("Carlsbad pawns");
    expect(p.text).toContain("White often walks the b-pawn to b5.");
  });
  it("doesn't repeat what an idea says", () => {
    const iqp = "r2q1rk1/pb2bppp/1pn1pn2/8/3P4/P1N2N2/1PB2PPP/R1BQR1K1 w - - 0 13";
    expect(picture(iqp, [0.3, "Be3 h6"])!.text).toContain("d5");
    const said = adviceFor(iqp, lines(iqp, [0.3, "d5 exd5 Nxd5"]), null)!;
    expect(said.ideas[0].title + said.ideas[0].text).toContain("e6");
    expect(said.picture!.text).not.toContain("push to d5");
    expect(said.picture!.text).toContain("e5");
  });
  it("waits until the opening is over", () => {
    const early = after("e4 e6 d4 d5 e5");
    expect(picture(early, [0, "c5 c3 Nc6"])).toBeUndefined();
    expect(picture(after("e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 Be2 Nh6 Bxh6 gxh6 Qd2 Bg7 O-O O-O"), [0, "Na3 f6"])?.name).toBe("Pawn chain");
  });
  it("keeps quiet when something else comes first, in an endgame, and when the game is decided", () => {
    const threat: Threat = { real: true, text: "x", move: { from: "d6", to: "h2" }, target: "h2" };
    expect(adviceFor(qgd, lines(qgd, [0.3, "h3 a5"]), threat)!.picture).toBeUndefined();
    expect(picture(qgd, [6, "Rab1 a5"])).toBeUndefined();
    const ending = "3r2k1/pp3ppp/2p2n2/3p4/3P4/2N1P3/PP3PPP/3R2K1 w - - 0 25";
    expect(picture(ending, [0.1, "Kf1 Kf8"])).toBeUndefined();
  });
});
