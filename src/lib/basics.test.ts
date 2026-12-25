import { Chess } from "chess.js";
import { beforeAll, describe, expect, test } from "vitest";
import { terminalScore } from "./analyze";
import { parseInfo } from "./engine";
import { isBookPosition, loadOpenings, openingName } from "./openings";
import { parsePgn, PgnError, pvToLine, SAMPLE_PGN, uciToSan } from "./pgn";
import { cpToWin, describeScore, formatScore, winFor } from "./score";

const fenAfter = (sans: string) => {
  const c = new Chess();
  for (const s of sans.split(" ")) c.move(s);
  return c.fen();
};

describe("score", () => {
  test("win chance curve: even at 0, symmetric, capped at ±10 pawns", () => {
    expect(cpToWin(0)).toBe(50);
    expect(cpToWin(300) + cpToWin(-300)).toBeCloseTo(100);
    expect(cpToWin(300)).toBeGreaterThan(70);
    expect(cpToWin(5000)).toBe(cpToWin(1000));
  });

  test("winFor flips for Black, mates count as 0 or 100", () => {
    expect(winFor({ kind: "cp", value: 300 }, "b")).toBeCloseTo(100 - cpToWin(300));
    expect(winFor({ kind: "mate", value: -2 }, "b")).toBe(100);
    expect(winFor({ kind: "over", result: "1/2-1/2" }, "w")).toBe(50);
  });

  test.each([
    [{ kind: "cp", value: 140 }, "+1.4"],
    [{ kind: "cp", value: -1400 }, "−14"],
    [{ kind: "cp", value: 3 }, "0.0"],
    [{ kind: "mate", value: 3 }, "M3"],
    [{ kind: "mate", value: -3 }, "−M3"],
    [{ kind: "over", result: "1-0" }, "1-0"],
    [{ kind: "over", result: "1/2-1/2" }, "½-½"],
  ] as const)("formatScore(%o) = %s", (score, text) => {
    expect(formatScore(score)).toBe(text);
  });

  test("describeScore speaks from the mover's side", () => {
    expect(describeScore({ kind: "cp", value: 10 }, "w")).toBe("about equal");
    expect(describeScore({ kind: "cp", value: 300 }, "b")).toBe("winning for White");
    expect(describeScore({ kind: "mate", value: -2 }, "w")).toBe("mate in 2 for Black");
  });
});

describe("pgn", () => {
  test("reads the Opera Game", () => {
    const g = parsePgn(SAMPLE_PGN);
    expect(g.moves).toHaveLength(33);
    expect([g.white, g.result]).toEqual(["Paul Morphy", "1-0"]);
    expect(g.moves[32]).toMatchObject({ san: "Rd8#", uci: "d1d8", color: "w", ply: 33 });
  });

  test("explains what's wrong with a bad PGN", () => {
    expect(() => parsePgn("  ")).toThrow("Paste a PGN first.");
    expect(() => parsePgn("1. e4 e5 2. Ke3 Qh4 3. Qxf7??")).toThrow(PgnError);
    expect(() => parsePgn('[White "x"]\n\n*')).toThrow("no moves");
  });

  test("engine lines get move numbers, starting with Black's '...'", () => {
    const fen = fenAfter("e4");
    const line = pvToLine(fen, ["e7e5", "g1f3", "b8c6"]);
    expect(line.map((m) => [m.label, m.san])).toEqual([
      ["1...", "e5"],
      ["2.", "Nf3"],
      ["", "Nc6"],
    ]);
    expect(pvToLine(fen, ["e7e5", "e1e8", "b8c6"])).toHaveLength(1); // stops at an illegal move
  });

  test("uciToSan, including promotion and nonsense", () => {
    expect(uciToSan("8/P6k/8/8/8/8/8/K7 w - - 0 1", "a7a8q")).toBe("a8=Q");
    expect(uciToSan("7k/P7/8/8/8/8/8/K7 w - - 0 1", "a7a8q")).toBe("a8=Q+"); // checks along the 8th rank
    expect(uciToSan(new Chess().fen(), "e2e5")).toBeUndefined();
  });
});

describe("terminalScore", () => {
  test("mate, stalemate, and play on", () => {
    expect(terminalScore(fenAfter("f3 e5 g4 Qh4#"))).toEqual({ kind: "over", result: "0-1" });
    expect(terminalScore("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1")).toEqual({ kind: "over", result: "1/2-1/2" });
    expect(terminalScore(new Chess().fen())).toBeNull();
  });
});

describe("engine output", () => {
  test("scores come back from White's side", () => {
    const line = "info depth 18 seldepth 24 multipv 2 score cp 35 nodes 123 nps 1 time 9 pv e7e5 g1f3";
    expect(parseInfo(line, true)).toEqual({ multipv: 2, line: { score: { kind: "cp", value: -35 }, pv: ["e7e5", "g1f3"], depth: 18 } });
    expect(parseInfo("info depth 9 score mate 3 pv d1h5", false)?.line.score).toEqual({ kind: "mate", value: 3 });
  });

  test("partial and empty results are skipped", () => {
    expect(parseInfo("info depth 12 score cp 40 lowerbound pv e2e4", false)).toBeNull();
    expect(parseInfo("info depth 0 score mate 0", true)).toBeNull();
    expect(parseInfo("info string NNUE enabled", false)).toBeNull();
  });
});

describe("opening book (Lichess list)", () => {
  beforeAll(() => loadOpenings());

  test("names openings, deep into the main lines", () => {
    expect(isBookPosition(fenAfter("e4"))).toBe(true);
    expect(openingName(fenAfter("e4 c5"))).toBe("Sicilian Defense");
    expect(openingName(fenAfter("e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3"))).toBe("Sicilian Defense: Najdorf Variation, English Attack");
  });

  test("matches positions, so transpositions count", () => {
    expect(openingName(fenAfter("Nf3 d5 d4"))).toBe(openingName(fenAfter("d4 d5 Nf3")));
    expect(isBookPosition(fenAfter("Nf3 d5 d4"))).toBe(true);
  });

  test("leaves book when the game does", () => {
    expect(isBookPosition(fenAfter("e4 e5 Ke2 Ke7 Ke3 Ke6"))).toBe(false);
  });
});

describe("a PGN that can't be read", () => {
  const message = (text: string) => {
    try {
      parsePgn(text);
    } catch (e) {
      return (e as Error).message;
    }
    return null;
  };

  test("says in plain words what a PGN looks like", () => {
    expect(message("not a game")).toBe("That isn't a PGN. Copy the whole game from chess.com or Lichess. It has moves like 1. e4 e5 2. Nf3.");
  });

  test("names the move that can't be played", () => {
    expect(message("1. e4 e5 2. Nf6")).toBe("Nf6 can't be played there. Check the moves before it, or copy the game again.");
  });
});
