import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { namesIn } from "./board-notes";
import { planIn, structureOf, type StructureId } from "./structures";

const after = (sans: string) => {
  const c = new Chess();
  for (const s of sans.split(" ")) c.move(s);
  return c.fen();
};
/** The same position with the colors reversed. */
const mirror = (fen: string) => {
  const [board, side] = fen.split(" ");
  const swap = (s: string) => [...s].map((x) => (x === x.toUpperCase() ? x.toLowerCase() : x.toUpperCase())).join("");
  return `${board.split("/").reverse().map(swap).join("/")} ${side === "w" ? "b" : "w"} - - 0 12`;
};
const id = (fen: string) => structureOf(fen)?.id ?? null;
/** Everything that can be said for one side. */
const all = (fen: string, color: "w" | "b") => planIn(structureOf(fen)!, color, "", 9);

/** A line that has the structure, and a near miss. */
const CASES: [StructureId, has: string, not: string][] = [
  ["opposite", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 O-O-O", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 Bc4"],
  ["doubled-c", "d4 Nf6 c4 e6 Nc3 Bb4 a3 Bxc3+ bxc3 c5 e3 O-O Bd3 Nc6", "d4 Nf6 c4 e6 Nc3 Bb4 Qc2 O-O a3 Bxc3+ Qxc3 b6"],
  ["backward-d", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e6 O-O Be7"],
  ["benko", "d4 Nf6 c4 c5 d5 b5 cxb5 a6 bxa6 Bxa6 Nc3 d6 e4 Bxf1 Kxf1 g6", "d4 Nf6 c4 c5 d5 b5 cxb5 a6 bxa6 Bxa6 Nc3 g6"],
  ["benoni", "d4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 e4 g6 Nf3 Bg7", "d4 Nf6 c4 c5 d5 e6 Nc3 d6 e4 g6 Nf3 Bg7"],
  ["closed-center", "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7", "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 c5 d5 e6"],
  ["chain", "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6", "e4 e6 d4 d5 e5 c5 dxc5 Nc6 Nf3 Bxc5"],
  ["stonewall", "d4 d5 e3 Nf6 Bd3 c5 c3 Nc6 f4 g6", "d4 d5 f4 Nf6 Nf3 c5"],
  ["triangle", "d4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6", "d4 Nf6 Bf4 g6 e3 Bg7 c3 d6"],
  ["carlsbad", "d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 c6 e3 Be7", "d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 Be7 e3 O-O"],
  ["hanging", "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6 cxd5 Nxd5 Bxe7 Qxe7 Nxd5 exd5 Rc1 c5 dxc5 bxc5", "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6 cxd5 Nxd5 Bxe7 Qxe7 Nxd5 exd5 Rc1 c5"],
  ["isolated", "e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 e6 Nf3 Be7 cxd5 Nxd5", "e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 e6 Nf3 Be7"],
  ["hedgehog", "c4 c5 Nf3 Nf6 Nc3 e6 g3 b6 Bg2 Bb7 O-O Be7 d4 cxd4 Qxd4 d6 e4 a6", "c4 c5 Nf3 Nf6 Nc3 e6 g3 b6 Bg2 Bb7 O-O Be7 d4 cxd4 Qxd4 d6 Rd1 a6"],
  ["maroczy", "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 c4 Bg7 Be3 Nf6 Nc3 d6", "e4 c5 Nf3 Nc6 d4 g6 c4 Bg7 d5 Nd4"],
  ["sicilian", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e6 O-O Be7", "e4 c5 Nf3 d6 Be2 Nf6 Nc3 a6 O-O e6"],
  ["closed-sicilian", "e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6 Be3 Rb8", "e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6 Be3 e5"],
  ["quiet-center", "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O", "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+"],
  ["tension", "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Bb7 d4 Re8", "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5 d4 Qc7"],
  ["big-center", "d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Nf3 c5", "d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 Nf3 Bg7"],
  ["small-center", "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6", "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7"],
  ["ruy-exchange", "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 d4 exd4 Qxd4 Qxd4 Nxd4", "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6"],
  ["majority", "e4 e6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Nf3 Ngf6 Nxf6+ Nxf6 Bd3 c5 dxc5 Bxc5", "e4 e6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Nf3 Ngf6 Nxf6+ Nxf6 Bd3 c5"],
  ["queens-gambit", "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7", "d4 d5 c4 dxc4 Nf3 Nf6 e3 e6"],
  ["open-e", "e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6 O-O O-O", "e4 e6 d4 d5 exd5 exd5 c4 Nf6 Nc3 Be7"],
  ["half-open", "e4 e5 Nf3 d6 d4 exd4 Nxd4 Nf6 Nc3 Be7", "e4 e5 Nf3 d6 d4 exd4 Nxd4 d5"],
  ["open-cd", "d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6 dxc5 Bxc5", "d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6"],
];

describe("structureOf", () => {
  it.each(CASES)("knows %s, and nothing that only looks like it", (want, has, not) => {
    expect(id(after(has))).toBe(want);
    expect(id(after(not))).not.toBe(want);
  });

  it.each(CASES)("knows %s with the colors reversed, and says the same about it", (want, has) => {
    const [fen, back] = [after(has), mirror(after(has))];
    expect(id(back)).toBe(want);
    const plain = (s: string) => s.replace(/\b([a-h])([1-8])\b/g, (_, f, r) => f + (9 - r)).replace(/White|Black|white|black/g, (c) => ({ White: "Black", Black: "White", white: "black", black: "white" })[c]!);
    expect(all(back, "b")).toBe(plain(all(fen, "w")));
    expect(all(back, "w")).toBe(plain(all(fen, "b")));
  });

  it.each(CASES)("%s: both sides get a short plan, and every square in it can be shown", (_, has) => {
    const fen = after(has);
    for (const color of ["w", "b"] as const) {
      const text = planIn(structureOf(fen)!, color);
      expect(text).toMatch(/^[A-Z].*\.$/);
      expect(text.length).toBeLessThan(330);
      const shown = namesIn(text, [fen]).flatMap((p) => (typeof p === "string" ? [] : [p.name]));
      expect(shown).toEqual(text.match(/\b[a-h][1-8]\b/g) ?? []);
    }
  });

  it("names nothing at the start, or without pawns in the middle", () => {
    expect(structureOf(new Chess().fen())).toBeNull();
    expect(structureOf("r4rk1/pp3ppp/8/8/8/8/PP3PPP/R4RK1 w - - 0 20")).toBeNull();
  });

  it("finds the pawns behind kings on opposite sides", () => {
    const fen = after(CASES[0][1]);
    expect(structureOf(fen, { race: false })?.id).toBe("sicilian");
  });
});

describe("what is said", () => {
  it("doesn't call a square safe that a second e-pawn still guards", () => {
    expect(id("r2q1rk1/pp2b1pp/2nppn2/4p3/1P2P3/2N1BN2/P3QPPP/2RR2K1 b - - 0 13")).not.toBe("backward-d");
  });

  it.each(CASES)("%s: every sentence makes sense without the ones before it", (_, has) => {
    const s = structureOf(after(has))!;
    for (const p of [...s.white.wants, ...s.black.wants]) expect(p.text).not.toMatch(/^(Until then|The other|That |This |It |They )/);
  });

  it("leaves out a push that another pawn blocks", () => {
    const french = after("e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6");
    expect(all(french, "b")).toContain("f6"); // f7-f6 is there
    expect(all(french, "b")).not.toContain("a pawn on c5 hits"); // it is on c5 already
    expect(all(after("e4 e6 d4 d5 e5 Ne7 Nf3 Nf5"), "b")).toContain("a pawn on c5 hits d4");
    const blocked = after("e4 e6 d4 d5 e5 c5 c3 f5 Nf3 Nc6");
    expect(all(blocked, "w")).not.toContain("f5");
    expect(all(blocked, "b")).not.toContain("f6");
  });

  it("only calls a square strong for a knight when no pawn attacks it and there is a knight", () => {
    const f7 = "r2q1rk1/pp3ppp/2n1pn2/8/3P4/2N2N2/PP3PPP/R2Q1RK1 w - - 0 14";
    const f6 = "r2q1rk1/pp4pp/2n1pp2/8/3P4/2N2N2/PP3PPP/R2Q1RK1 w - - 0 14";
    const none = "r2q1rk1/pp3ppp/2n1pn2/8/3P4/2B2B2/PP3PPP/R2Q1RK1 w - - 0 14";
    expect(all(f7, "w")).toContain("A knight is strong on e5");
    expect(all(f6, "w")).not.toContain("e5");
    expect(all(none, "w")).not.toContain("knight");
  });

  it("leaves out what is said already, and keeps to the length asked for", () => {
    const s = structureOf(after("e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 e6 Nf3 Be7 cxd5 Nxd5"))!;
    expect(planIn(s, "w")).toContain("d5");
    expect(planIn(s, "w", "Challenge the center d5 attacks the pawn on e6.")).not.toContain("d5");
    expect(planIn(s, "w", "", 2).match(/\./g)).toHaveLength(2);
  });
});
