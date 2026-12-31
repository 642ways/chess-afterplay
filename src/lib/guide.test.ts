import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { guideOf } from "./guide";
import { lineMoves } from "./trainer";
import { START_FEN } from "./position";

const fens = (sans: string, start = START_FEN) => [start, ...lineMoves(sans.split(" ").filter(Boolean), start).map((m) => m.fen)];
/** What it says at each of your turns, "" for nothing new. */
const heard = (sans: string, you: "w" | "b", start?: string) => {
  const all = fens(sans, start);
  return all.flatMap((fen, i) => {
    if (new Chess(fen).turn() !== you) return [];
    const g = guideOf(all.slice(0, i + 1), you);
    return g?.fresh ? [g.title] : [];
  });
};

// An exchange Queen's Gambit: by move 8 the pawns have their shape and most pieces are out.
const CARLSBAD = "d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 c6 e3 Be7 Bd3 Nbd7 Nf3 O-O O-O Re8 Qc2 Nf8 Rae1 Be6 h3 a6 a3 Rc8 Kh1 Kh8";

describe("guideOf", () => {
  it("says nothing in the opening", () => {
    expect(guideOf(fens("e4 e5 Nf3 Nc6"), "w")).toBeNull();
    expect(guideOf(fens("d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 c6 e3 Be7"), "w")).toBeNull();
  });

  it("names the position once the opening is over, and says what to aim for", () => {
    const g = guideOf(fens("d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 c6 e3 Be7 Bd3 Nbd7"), "w")!;
    expect(g).toMatchObject({ title: "Carlsbad pawns", fresh: true });
    expect(g.text).toMatch(/b4|b5|minority/);
  });

  it("speaks once, and keeps the text for later", () => {
    expect(heard(CARLSBAD, "w")).toEqual(["Carlsbad pawns"]);
    const later = guideOf(fens(CARLSBAD), "w");
    expect(later).toMatchObject({ title: "Carlsbad pawns", fresh: false });
  });

  it("tells each side its own aim", () => {
    const all = fens("d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 c6 e3 Be7 Bd3 Nbd7 Nf3 O-O O-O");
    expect(guideOf(all, "b")!.text).not.toBe(guideOf(all, "w")!.text);
  });

  it("speaks up again when the queens come off", () => {
    const start = "r1bq1rk1/pp2bppp/2n1pn2/3p4/3P4/2NB1N2/PP3PPP/R1BQ1RK1 w - - 0 10";
    const said = heard("a3 b6 Bg5 Bb7 Re1 Nd4 Nxd4 h6 Bh4 a6 Qe2 Nd7 Bxe7 Qxe7 Qxe6 Qxe6 Rxe6 fxe6", "w", start);
    expect(said.length).toBeGreaterThan(1);
  });

  it("notices when you are a piece ahead, but not in the middle of a trade", () => {
    const start = "r2q1rk1/ppp2ppp/2nbbn2/3p4/3P4/2NBBN2/PPP2PPP/R2Q1RK1 w - - 0 10";
    // White gives a bishop for nothing. A plain trade changes nothing.
    const gift = "h3 h6 a3 a6 Bg6 fxg6 b3 b6 Rb1 Rb8 Ra1 Ra8 Rb1 Rb8";
    expect(heard(gift, "w", start).at(-1)).toBe("You are behind");
    expect(heard(gift, "b", start).at(-1)).toBe("You are ahead");
    const trade = "h3 h6 Bf5 Bxf5";
    expect(guideOf(fens(trade, start), "w")!.title).not.toBe("You are behind");
  });

  it("tells you what changes in an endgame, and whether you are ahead there", () => {
    const start = "4r1k1/5ppp/p7/1p6/8/P4N2/1P3PPP/4R1K1 w - - 0 30";
    const g = guideOf(fens("", start), "w")!;
    expect(g).toMatchObject({ title: "An endgame, and you are ahead", fresh: true });
    expect(g.text).toContain("king");
    expect(guideOf(fens("Kf1 Kf8", start), "w")!.fresh).toBe(false);
    const even = guideOf(fens("", "4r1k1/5ppp/p7/1p6/8/P7/1P3PPP/4R1K1 w - - 0 30"), "w")!;
    expect(even.title).toBe("An endgame");
  });

  it("keeps the king at home while there are queens", () => {
    const g = guideOf(fens("", "3q2k1/5ppp/p7/1p6/8/P7/1P3PPP/3Q2K1 w - - 0 30"), "w")!;
    expect(g.text).not.toMatch(/king to the middle/);
  });

  it("doesn't repeat itself when a position comes back", () => {
    const start = "4r1k1/5ppp/p7/1p6/8/P7/1P3PPP/4R1K1 w - - 0 30";
    expect(heard("Kf1 Kf8 Rc1 Re7 Rc8+ Re8 Rc1 Re7", "w", start)).toEqual(["An endgame"]);
  });

  it("starts quietly when the plan for the first position is already on the screen", () => {
    const all = fens("d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 c6 e3 Be7 Bd3 Nbd7 Nf3 O-O O-O Re8 h3 Nf8");
    expect(guideOf(all, "w", { from: 16, told: true })).toMatchObject({ fresh: false });
    expect(guideOf(all.slice(0, 17), "w", { from: 16 })).toMatchObject({ fresh: true });
  });

  it("doesn't announce that there is nothing to say", () => {
    // The Carlsbad pawns dissolve; what is left has no name.
    const said = heard(`${CARLSBAD} Na4 Kg8 Nc5 Bxc5 dxc5 b6 cxb6 axb6 e4 dxe4 Bxe4 Kh8 Kg1 Kg8 Kh1 Kh8`, "w");
    expect(said[0]).toBe("Carlsbad pawns");
    expect(said).not.toContain("No set plan here");
  });

  describe("when the pawns have no shape it knows", () => {
    const plain = (fen: string, you: "w" | "b") => guideOf(fens("", fen), you)!;
    // A Stafford: Black hasn't castled, and has no d-pawn.
    const STAFFORD = "r3k2r/ppp1qppp/2p1bn2/2b3B1/4P3/3P4/PPP1BPPP/RN1QK2R b KQkq - 7 8";

    it("starts with what is still undone at home", () => {
      expect(plain(STAFFORD, "b")).toMatchObject({ title: "Finish your setup first", first: true });
      expect(plain(STAFFORD, "b").text).toBe("Castle: your king is still in the middle. You have no pawn on the d-file, so a rook belongs there.");
      const white = plain(STAFFORD.replace(" b ", " w "), "w");
      expect(white.text).toContain("Castle");
      expect(white.text).toContain("Bring out the knight on b1.");
    });
    it("then looks for a file and a better square", () => {
      const g = plain("3r1rk1/ppp1qppp/2p1bn2/2b3B1/4P3/2NP4/PPP1BPPP/R2Q1RK1 b - - 7 9", "b");
      expect(g.title).toBe("No set plan here");
      expect(g.text).not.toContain("Castle");
      expect(g.text).not.toContain("d-file"); // the rook is there already
      expect(g.text).toContain("worst piece");
    });
    it("prefers a file without any pawns", () => {
      expect(plain("r1bq1rk1/1p3ppp/2n2n2/p7/7P/2N2N2/PP4P1/R1BQ1RK1 w - - 0 14", "w").text).toContain("There are no pawns on the d-file, so a rook belongs there.");
    });
  });

  it("knows its first word from a later one", () => {
    expect(guideOf(fens("d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 c6 e3 Be7 Bd3 Nbd7"), "w")!.first).toBe(true);
    const start = "r2q1rk1/ppp2ppp/2nbbn2/3p4/3P4/2NBBN2/PPP2PPP/R2Q1RK1 w - - 0 10";
    expect(guideOf(fens("h3 h6 a3 a6 Bg6 fxg6 b3 b6 Rb1 Rb8 Ra1 Ra8", start), "w")).toMatchObject({ title: "You are behind", first: false });
  });
});
