import { describe, expect, it } from "vitest";
import { quizAt, quizSummary, wrongAt, type Asked } from "./quiz";
import { lineMoves } from "./trainer";

const steps = (moves: string, startFen?: string) => {
  const sans = moves.split(" ").filter(Boolean);
  const out = lineMoves(sans, startFen);
  if (out.length !== sans.length) throw new Error(`can't play ${sans[out.length]}`);
  return out;
};
const ITALIAN = "e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 O-O d6 c3 O-O";

describe("quizAt", () => {
  it("asks about a piece that can be taken now, and was safe before", () => {
    expect(quizAt(steps(`${ITALIAN} h3 b5`), "w", [])).toMatchObject({ kind: "danger", right: ["c4"], marks: [{ square: "c4", mine: true }], answer: "The bot can take the bishop on c4 with the pawn on b5. Move it, protect it, or do something bigger." });
  });
  it("asks what you can win, but not whether you see that you can take back", () => {
    expect(quizAt(steps(`${ITALIAN} Re1 Nd4`), "w", [])).toMatchObject({ kind: "free", right: ["d4"], nothing: "Nothing", answer: "You can take the knight on d4 with the pawn on c3. Before you do, look at what the bot plays next." });
    expect(quizAt(steps(`${ITALIAN} Nbd2 Ng4 h3 Nxf2`), "w", [])?.right ?? []).not.toEqual(["f2"]);
  });
  it("asks where the mate is, before anything else", () => {
    const startFen = "1r4k1/5ppp/8/8/8/8/5PPP/5RK1 w - - 0 20";
    expect(quizAt(steps("Ra1 Rd8 Ra5 h6", startFen), "w", [], { startFen })).toMatchObject({ kind: "mate", right: ["d1"], arrow: { from: "d8", to: "d1" } });
  });
  it("waits: for the opening to end, for the moves played for you, and between two questions", () => {
    expect(quizAt(steps("e4 e5 Nf3 Nc6 Bc4 Nd4"), "w", [])).toBeNull();
    const t = steps(`${ITALIAN} Re1 Nd4`);
    expect(quizAt(t, "w", [], { from: 14 })).toBeNull();
    const asked = (at: number): Asked[] => [{ at, kind: "idle", how: "right" }];
    expect(quizAt(t, "w", asked(10))).toBeNull();
    expect(quizAt(t, "w", asked(14))).toBeNull();
    expect(quizAt(t, "w", asked(6))).not.toBeNull();
  });
  it("says nothing on the bot's turn or in check", () => {
    expect(quizAt(steps(`${ITALIAN} Re1`), "w", [])).toBeNull();
    expect(quizAt(steps(`${ITALIAN} d4 Bxd4 cxd4 Nxd4 Nxd4 exd4 Qxd4 Qe7 Bg5 Qxe4 Qxe4 Nxe4 f3 h6 fxe4 hxg5 Rxf7 Rxf7 Bxf7+`), "b", [])).toBeNull();
  });
  it("sometimes asks when there is nothing to find", () => {
    const s = steps(`${ITALIAN} Re1 a6`);
    expect(quizAt(s, "w", [])).toBeNull(); // too soon
    expect(quizAt(s, "w", [{ at: 2, kind: "danger", how: "right" }])).toMatchObject({ kind: "free", right: [], nothing: "Nothing" });
  });
  it("asks for the piece that does the least when all is quiet", () => {
    const startFen = "r2q1rk1/ppp2ppp/2np1n2/2b1p3/2B1P1b1/2NP1N2/PPPBQPPP/R4RK1 w - - 0 9".replace("PPPBQPPP", "PPPB1PPP").replace("2NP1N2", "3P1N2").replace("R4RK1", "RN1Q1RK1");
    const q = quizAt(steps("h3 Bh5 Kh1 h6", startFen), "w", [{ at: -10, kind: "danger", how: "right" }], { startFen });
    expect(q).toMatchObject({ kind: "idle", right: ["b1"] });
    expect(q!.answer).toContain("The knight on b1 has only");
  });
});

describe("wrongAt", () => {
  const s = steps(`${ITALIAN} Re1 Nd4`);
  const fen = s.at(-1)!.fen;
  const q = quizAt(s, "w", [])!;
  it("says why it isn't that one", () => {
    expect(wrongAt(q, fen, "w", "e5")).toBe("The pawn on e5 is attacked, but protected well enough.");
    expect(wrongAt(q, fen, "w", "c8")).toBe("You don't attack the bishop on c8.");
  });
  it("ignores a tap that is no answer", () => {
    expect(wrongAt(q, fen, "w", "e3")).toBeNull();
    expect(wrongAt(q, fen, "w", "f3")).toBeNull();
    expect(wrongAt(q, fen, "w", "g8")).toBeNull();
  });
});

describe("quizSummary", () => {
  it("counts what you got right the first time, and says what to look at", () => {
    expect(quizSummary([])).toBeNull();
    expect(quizSummary([{ at: 12, kind: "free", how: "skipped" }])).toBeNull();
    expect(quizSummary([{ at: 12, kind: "free", how: "right" }])).toBe("The coach asked you one question, and you got it right.");
    expect(
      quizSummary([
        { at: 12, kind: "free", how: "right" },
        { at: 20, kind: "danger", how: "shown" },
        { at: 30, kind: "danger", how: "later" },
      ]),
    ).toBe("The coach asked you 3 questions, and you got 1 right the first time. After each move of the bot, ask yourself what it attacks now.");
  });
});
