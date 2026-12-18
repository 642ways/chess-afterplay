import { describe, expect, test } from "vitest";
import { formatGames, shares, summarize, upstreamUrl } from "./explorer";
import { START_FEN } from "./position";

// Shaped like Lichess's documented response (OpeningExplorerMasters).
const MASTERS_START = {
  white: 1000,
  draws: 1300,
  black: 700,
  opening: null,
  moves: [
    { uci: "e2e4", san: "e4", averageRating: 2400, white: 500, draws: 600, black: 300, game: null, opening: null },
    { uci: "d2d4", san: "d4", averageRating: 2410, white: 450, draws: 650, black: 350, game: null, opening: null },
    { uci: "e2e5", san: "e5", averageRating: 2400, white: 1, draws: 0, black: 0, game: null, opening: null }, // illegal: dropped
  ],
  topGames: [
    { uci: "e2e4", id: "AbCd1234", winner: "white", white: { name: "Kasparov, G.", rating: 2805 }, black: { name: "Karpov, A.", rating: 2750 }, year: 1990, month: "1990-10" },
    { uci: "d2d4", id: "bad id", winner: null, white: { name: "X" }, black: { name: "Y" }, year: 2000 }, // malformed id: dropped
  ],
};

describe("summarize", () => {
  test("keeps moves, counts and the best games", () => {
    const r = summarize(MASTERS_START, START_FEN);
    expect(r.games).toBe(3000);
    expect(r.moves.map((m) => [m.san, m.uci, m.games])).toEqual([
      ["e4", "e2e4", 1400],
      ["d4", "d2d4", 1450],
    ]);
    expect(r.topGames).toEqual([
      { id: "AbCd1234", white: "Kasparov, G.", black: "Karpov, A.", whiteRating: 2805, blackRating: 2750, winner: "white", year: 1990, san: "e4" },
    ]);
    expect(r.opening).toBeUndefined();
  });

  test("castling written king-takes-rook becomes a move the board plays", () => {
    const fen = "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4";
    const r = summarize({ white: 1, draws: 0, black: 0, moves: [{ uci: "e1h1", san: "O-O", white: 1, draws: 0, black: 0 }] }, fen);
    expect(r.moves[0]).toMatchObject({ san: "O-O", uci: "e1g1" });
  });

  test("the opening name comes through; junk in, nothing out", () => {
    const r = summarize({ white: 1, draws: 1, black: 1, opening: { eco: "B20", name: "Sicilian Defense" }, moves: [] }, START_FEN);
    expect(r.opening).toEqual({ eco: "B20", name: "Sicilian Defense" });
    expect(summarize(null, START_FEN)).toEqual({ games: 0, white: 0, draws: 0, black: 0, opening: undefined, moves: [], topGames: [] });
    expect(summarize({ white: -5, draws: "x", moves: "no" }, START_FEN).games).toBe(0);
  });
});

describe("upstreamUrl", () => {
  test("masters asks for top games; lichess filters by speed and rating", () => {
    const m = new URL(upstreamUrl("masters", START_FEN));
    expect(m.origin + m.pathname).toBe("https://explorer.lichess.org/masters");
    expect(m.searchParams.get("fen")).toBe(START_FEN);
    expect(m.searchParams.get("topGames")).toBe("4");
    const l = new URL(upstreamUrl("lichess", START_FEN));
    expect(l.pathname).toBe("/lichess");
    expect(l.searchParams.get("speeds")).toBe("blitz,rapid,classical");
    expect(l.searchParams.get("ratings")).toBe("1600,1800,2000,2200,2500");
  });
});

describe("shares", () => {
  test.each([
    [[1, 1, 1], [34, 33, 33]],
    [[500, 600, 300], [36, 43, 21]],
    [[0, 0, 0], [0, 0, 0]],
    [[7, 0, 0], [100, 0, 0]],
    [[2, 1, 0], [67, 33, 0]],
  ])("%j -> %j, always adding up to 100", (input, out) => {
    const s = shares(input[0], input[1], input[2]);
    expect(s).toEqual(out);
    if (input.some((x) => x > 0)) expect(s[0] + s[1] + s[2]).toBe(100);
  });
});

describe("formatGames", () => {
  test.each([
    [0, "0"],
    [950, "950"],
    [1000, "1k"],
    [1250, "1.3k"],
    [12_400, "12k"],
    [999_000, "999k"],
    [1_200_000, "1.2M"],
    [43_000_000, "43M"],
  ])("%d -> %s", (x, s) => {
    expect(formatGames(x)).toBe(s);
  });
});
