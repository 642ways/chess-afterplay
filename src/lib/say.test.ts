import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { playedBetween, spoken, voiceFrom } from "./say";

describe("spoken", () => {
  it("says a move the way people do", () => {
    const says: Record<string, string> = {
      e4: "E4",
      Nf3: "knight F3",
      Nxe5: "knight takes E5",
      exd5: "E takes D5",
      Nbd2: "knight B to D2",
      R1e2: "rook 1 to E2",
      Qh4xe1: "queen H4 takes E1",
      Rfxe1: "rook F takes E1",
      "O-O": "castles kingside",
      "O-O-O+": "castles queenside, check",
      "e8=Q+": "E8, promotes to a queen, check",
      "bxa1=N#": "B takes A1, promotes to a knight, checkmate",
      "Bxf7+": "bishop takes F7, check",
    };
    for (const [san, text] of Object.entries(says)) expect(spoken(san)).toBe(text);
  });
});

describe("playedBetween", () => {
  const after = (moves: string) => {
    const c = new Chess();
    for (const m of moves.split(" ").filter(Boolean)) c.move(m);
    return c.fen();
  };
  it("finds the move that was played", () => {
    expect(playedBetween(after("e4 e5"), after("e4 e5 Nf3"))).toBe("Nf3");
    expect(playedBetween(after("e4 e5 Nf3 Nc6 Bc4 Bc5"), after("e4 e5 Nf3 Nc6 Bc4 Bc5 O-O"))).toBe("O-O");
    expect(playedBetween("8/P7/8/8/8/8/8/k1K5 w - - 0 1", "R7/8/8/8/8/8/8/k1K5 b - - 0 1")).toBe("a8=R#");
  });
  it("is silent for a step back, a jump, or a position that isn't from a game", () => {
    expect(playedBetween(after("e4 e5"), after("e4"))).toBeNull();
    expect(playedBetween(after(""), after("e4 e5"))).toBeNull();
    expect(playedBetween(after("e4"), after("e4"))).toBeNull();
    expect(playedBetween("8/8/8/8/8/8/8/8 w - - 0 1", after("e4"))).toBeNull();
  });
});

describe("voiceFrom", () => {
  const [us, gb, id] = ["en-US", "en_GB", "id-ID"].map((lang) => ({ lang }));
  it("asks for an English voice when the device has no American one", () => {
    expect(voiceFrom([id, gb])).toBe(gb);
    expect(voiceFrom([id, gb, us])).toBeUndefined();
    expect(voiceFrom([id])).toBeUndefined();
  });
});
