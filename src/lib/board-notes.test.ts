import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { PLANS } from "@/data/plans";
import { namesIn, toggleShape, type Part } from "./board-notes";
import { setupOf } from "./plans";
import { START_FEN } from "./position";

/** The position after some moves from the start. */
const after = (...sans: string[]) => {
  const c = new Chess();
  for (const s of sans) c.move(s);
  return c.fen();
};
/** Only the names found, as "text from-to" or "text square". */
const found = (parts: Part[]) =>
  parts.flatMap((p) => (typeof p === "string" ? [] : [`${p.name} ${p.shape.from === p.shape.to ? p.shape.to : `${p.shape.from}-${p.shape.to}`}`]));
const text = (parts: Part[]) => parts.map((p) => (typeof p === "string" ? p : p.name)).join("");

describe("namesIn", () => {
  it("finds a move and where the piece comes from", () => {
    expect(namesIn("Play Nf3 now.", [START_FEN])).toEqual(["Play ", { name: "Nf3", shape: { from: "g1", to: "f3" } }, " now."]);
  });

  it("finds squares", () => {
    expect(found(namesIn("The pawns on e4 and d5 block the knight on f3.", [START_FEN]))).toEqual(["e4 e4", "d5 d5", "f3 f3"]);
  });

  it("reads a lone square as a pawn move only where a move is meant", () => {
    expect(found(namesIn("e4 was stronger.", [START_FEN]))).toEqual(["e4 e2-e4"]);
    expect(found(namesIn("White would start with e4.", [START_FEN]))).toEqual(["e4 e2-e4"]);
    expect(found(namesIn("It controls e4.", [START_FEN]))).toEqual(["e4 e4"]);
  });

  it("follows a line of moves", () => {
    const fen = after("e4", "e5", "Nf3", "Nc6");
    expect(found(namesIn("It wins a pawn: Bb5 a6 Bxc6 dxc6 Nxe5.", [fen]))).toEqual(["Bb5 f1-b5", "a6 a7-a6", "Bxc6 b5-c6", "dxc6 d7-c6", "Nxe5 f3-e5"]);
  });

  it("follows two moves by the same side", () => {
    expect(found(namesIn("The way there is Nc3 and Nd5.", [START_FEN]))).toEqual(["Nc3 b1-c3", "Nd5 c3-d5"]);
  });

  it("looks for a move of the side that isn't to move", () => {
    expect(found(namesIn("With a free move, Black would play Nf6.", [START_FEN]))).toEqual(["Nf6 g8-f6"]);
  });

  it("reads dots as a Black move", () => {
    expect(found(namesIn("It also stops ...d5 and ...Nf6.", [START_FEN]))).toEqual(["d5 d7-d5", "Nf6 g8-f6"]);
  });

  it("knows which position a move belongs to when it fits in two", () => {
    // After 1. Nf3 Nf6 2. Nc3, both "Nd5" for White next move and for Black exist.
    const before = after("Nf3", "Nf6", "Nc3", "Nc6", "a3", "a6");
    const now = after("Nf3", "Nf6", "Nc3", "Nc6", "a3", "a6", "h3");
    expect(found(namesIn("Black can answer Nd5. Nd5 was stronger.", [now]))).toEqual(["Nd5 f6-d5", "Nd5 f6-d5"]);
    expect(found(namesIn("Nd5 was stronger.", [now], { fen: before, sans: ["Nd5"] }))).toEqual(["Nd5 c3-d5"]);
  });

  it("reads castling, checks, captures and promotions", () => {
    const castle = after("e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5");
    expect(found(namesIn("O-O brings the king to safety.", [castle]))).toEqual(["O-O e1-g1"]);
    expect(found(namesIn("Bxf7+ is a check.", [castle]))).toEqual(["Bxf7+ c4-f7"]);
    expect(found(namesIn("After a8=Q the game is over.", ["7k/P7/8/8/8/8/8/K7 w - - 0 1"]))).toEqual(["a8=Q a7-a8"]);
  });

  it("points at the square when the move isn't possible here", () => {
    expect(found(namesIn("Later Nd5 is strong. O-O too.", [START_FEN]))).toEqual(["Nd5 d5"]);
  });

  it("leaves other text alone", () => {
    for (const t of ["", "The g-pawn at depth 16.", "Black wins 1-0.", "It wins 2 pawns in 3 moves.", "Player abc12 won."]) expect(namesIn(t, [START_FEN])).toEqual(t ? [t] : []);
  });

  it("never changes the words", () => {
    for (const p of PLANS) {
      const fen = setupOf(p).fen;
      for (const t of [p.ask, p.lesson, ...p.plans.map((x) => x.why)]) expect(text(namesIn(t, [fen]))).toBe(t);
    }
  });
});

describe("toggleShape", () => {
  const a = { from: "e2", to: "e4" };
  const b = { from: "d5", to: "d5" };

  it("adds arrows and marks", () => {
    expect(toggleShape(toggleShape([], a), b)).toEqual([a, b]);
  });

  it("takes one away when it is drawn again", () => {
    expect(toggleShape([a, b], { from: "e2", to: "e4" })).toEqual([b]);
  });

  it("keeps an arrow the other way apart", () => {
    expect(toggleShape([a], { from: "e4", to: "e2" })).toHaveLength(2);
  });
});
