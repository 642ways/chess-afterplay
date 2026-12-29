import { beforeAll, describe, expect, it } from "vitest";
import { LINES } from "@/data/training-lines";
import { boardMoves, checkGame, findings, inPeriod, lineFor, lacksReasons, mergeChecked, newestChecked, openingRows, phaseOf, phaseRows, readChecked, readGames, reasonRows, tally, toParsed, worstSlips, type Checked, type HabitGame } from "./habits";
import type { GameSummary } from "./import-types";
import { loadOpenings } from "./openings";
import type { Why } from "./reasons";
import { cp, fakeReview, mate } from "./test-helpers";

beforeAll(loadOpenings);

const summary = (o: Partial<GameSummary> = {}, headers = "", moves = "1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6"): GameSummary => ({
  id: "g1",
  url: "https://example.com/g1",
  white: "Ann",
  black: "Bob",
  result: "1-0",
  timeClass: "blitz",
  playedAt: 1,
  pgn: `[White "Ann"]\n[Black "Bob"]\n${headers}\n\n${moves} *`,
  ...o,
});

describe("readGames", () => {
  it("sees the game from your side, whatever the capitals", () => {
    expect(readGames([summary()], "bob")[0]).toMatchObject({ color: "b", result: "loss", opponent: "Ann", opening: "Sicilian Defense" });
    expect(readGames([summary()], "ANN")[0]).toMatchObject({ color: "w", result: "win", opponent: "Bob" });
    expect(readGames([summary({ result: "½-½" })], "Ann")[0].result).toBe("draw");
  });
  it("tells the two players' views of one game apart, so saved checks don't mix", () => {
    expect(readGames([summary()], "Ann")[0].id).not.toBe(readGames([summary()], "Bob")[0].id);
  });
  it("knows a loss on time on both sites, and doesn't count a win on time", () => {
    const chesscom = summary({}, '[Termination "Ann won on time"]');
    const lichess = summary({}, '[Termination "Time forfeit"]');
    expect(readGames([chesscom, lichess], "Bob").map((g) => g.lostOnTime)).toEqual([true, true]);
    expect(readGames([chesscom], "Ann")[0].lostOnTime).toBe(false);
    expect(readGames([summary({}, '[Termination "Ann won by resignation"]')], "Bob")[0].lostOnTime).toBe(false);
  });
  it("skips games it can't read, without moves, or without you", () => {
    expect(readGames([summary({ pgn: "1. e4 Ke4" }), summary({ pgn: '[White "Ann"]\n\n*' }), summary({ white: "Cy" })], "Ann")).toEqual([]);
  });
});

describe("readGames: ratings", () => {
  it("keeps your own rating, when the game has one", () => {
    const g = summary({ whiteRating: 812, blackRating: 790 });
    expect([readGames([g], "Ann")[0].rating, readGames([g], "Bob")[0].rating]).toEqual([812, 790]);
    expect(readGames([summary()], "Ann")[0]).not.toHaveProperty("rating");
  });
});

describe("toParsed", () => {
  it("gives the engine the whole game back", () => {
    const pgn = "1. e4 {[%clk 0:03:00]} 1... c5 {[%clk 0:02:59.5]} 2. Nf3! $1 (2. c3 d5) d6 3. Bb5+ Bd7 1-0";
    const [g] = readGames([summary({}, "", pgn)], "Ann");
    expect(g.moves).toBe("e4 c5 Nf3 d6 Bb5+ Bd7");
    expect(g.clocks).toEqual([180, 179.5, null, null, null, null]);
    expect(toParsed(g).moves.map((m) => m.san)).toEqual(["e4", "c5", "Nf3", "d6", "Bb5+", "Bd7"]);
    expect(toParsed(g)).toMatchObject({ white: "Ann", black: "Bob" });
  });
  it("keeps the start of a game from a set position", () => {
    const fen = "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1";
    const [g] = readGames([summary({}, `[SetUp "1"]\n[FEN "${fen}"]`, "1. e4 Kd7")], "Ann");
    expect(toParsed(g).startFen).toBe(fen);
  });
});

describe("inPeriod", () => {
  const day = 86_400_000;
  const at = (days: number) => ({ playedAt: 1000 * day - days * day }) as HabitGame;
  const list = [...Array.from({ length: 60 }, (_, i) => at(i)), at(400), at(900)];
  it("picks all games, the last year or the last fifty", () => {
    const n = (p: "all" | "year" | "last") => inPeriod(list, p, 1000 * day).length;
    expect([n("all"), n("year"), n("last")]).toEqual([62, 60, 50]);
  });
});

describe("tally", () => {
  it("counts a draw as half", () => {
    const g = (result: HabitGame["result"]) => ({ result }) as HabitGame;
    expect(tally([g("win"), g("draw"), g("loss"), g("loss")])).toEqual({ games: 4, wins: 1, draws: 1, losses: 2, score: 37.5 });
    expect(tally([]).score).toBe(0);
  });
});

describe("phaseOf", () => {
  const full = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  it("is the opening for ten moves, then the middlegame", () => {
    expect(phaseOf(full, 20)).toBe("opening");
    expect(phaseOf(full, 21)).toBe("middlegame");
  });
  it("is the endgame when six pieces or fewer are left besides kings and pawns, even early", () => {
    expect(phaseOf("r2qk2r/pppppppp/8/8/8/8/PPPPPPPP/R2QK2R w KQkq - 0 1", 15)).toBe("endgame");
    expect(phaseOf("r2qk2r/pppppppp/8/8/8/8/PPPPPPPP/R1BQK2R w KQkq - 0 1", 30)).toBe("middlegame");
  });
});

// The scores and best moves are chosen by each test; without one, the move played counts as best.
const PGN = "1. e4 e5 2. Nf3 Nc6 3. Bc4 h6 4. a3 Qg5 5. Nxg5 hxg5";

describe("checkGame", () => {
  it("counts your moves and slips only, by phase", () => {
    // 4...Qg5 (ply 8) drops the queen to 5.Nxg5.
    const review = fakeReview(PGN, { 7: { best: "g8f6" }, 8: { score: cp(900), best: "f3g5" }, 9: { score: cp(900) }, 10: { score: cp(900) } });
    const black = checkGame(review, "b", "loss", "g1");
    expect(black.phases.opening).toEqual({ moves: 5, slips: 1 });
    expect(black.slips).toEqual([expect.objectContaining({ ply: 8, san: "Qg5", phase: "opening", why: "piece" })]);
    expect(checkGame(review, "w", "win", "g1").slips).toEqual([]);
  });
  it("tells a walk into mate from a lost piece", () => {
    const review = fakeReview(PGN, { 7: { best: "g8f6" }, 8: { score: mate(3), best: "f3g5" }, 9: { score: mate(2) }, 10: { score: mate(1) } });
    expect(checkGame(review, "b", "loss", "g1").slips[0].why).toBe("mate");
  });
  it("notices a capture you didn't make", () => {
    // White plays 5.a4 instead of taking the queen.
    const review = fakeReview("1. e4 e5 2. Nf3 Nc6 3. Bc4 h6 4. a3 Qg5 5. a4 Qg6", {
      8: { score: cp(900), best: "f3g5" },
      9: { score: cp(0) },
    });
    expect(checkGame(review, "w", "draw", "g1").slips[0]).toMatchObject({ ply: 9, why: "missed-piece", best: "Nxg5" });
  });
  it("says when nothing was lost at once", () => {
    const review = fakeReview(PGN, { 6: { best: "e1g1" }, 7: { score: cp(-400) }, 8: { score: cp(-400) }, 9: { score: cp(-400) }, 10: { score: cp(-400) } });
    expect(checkGame(review, "w", "loss", "g1").slips[0]).toMatchObject({ san: "a3", why: "quiet" });
  });
  it("remembers a winning position that wasn't won", () => {
    const o = { 6: { score: cp(700) }, 7: { score: cp(700) } };
    expect(checkGame(fakeReview(PGN, o), "w", "loss", "g1").letGo).toBe(true);
    expect(checkGame(fakeReview(PGN, o), "w", "win", "g1").letGo).toBe(false);
    expect(checkGame(fakeReview(PGN, o), "b", "loss", "g1").letGo).toBe(false);
  });
});

const game = (o: Partial<HabitGame>): HabitGame => ({ ...readGames([summary()], "Bob")[0], ...o });
const many = (n: number, o: Partial<HabitGame>, tag = "x") => Array.from({ length: n }, (_, i) => game({ ...o, id: `${tag}${i}` }));
const checked = (id: string, o: Partial<Checked> = {}): Checked => ({
  id,
  accuracy: 80,
  letGo: false,
  slips: [],
  phases: { opening: { moves: 10, slips: 0 }, middlegame: { moves: 20, slips: 0 }, endgame: { moves: 0, slips: 0 } },
  ...o,
});

describe("openingRows", () => {
  it("groups by side and opening, most played first", () => {
    const rows = openingRows([...many(2, { opening: "French Defense" }), ...many(3, { opening: "Sicilian Defense", result: "win" }, "y"), game({ color: "w", opening: "French Defense" })]);
    expect(rows.map((r) => [r.color, r.opening, r.games, r.score])).toEqual([
      ["b", "Sicilian Defense", 3, 100],
      ["b", "French Defense", 2, 0],
      ["w", "French Defense", 1, 0],
    ]);
  });
});

describe("phaseRows", () => {
  it("adds the games up", () => {
    const a = checked("a", { phases: { opening: { moves: 10, slips: 1 }, middlegame: { moves: 20, slips: 4 }, endgame: { moves: 0, slips: 0 } } });
    expect(phaseRows([a, a])).toEqual([
      { phase: "opening", moves: 20, slips: 2 },
      { phase: "middlegame", moves: 40, slips: 8 },
      { phase: "endgame", moves: 0, slips: 0 },
    ]);
  });
});

describe("findings", () => {
  const ids = (games: HabitGame[], c: Checked[] = []) => findings(games, c).map((f) => f.id);

  it("says nothing from a handful of games", () => {
    expect(ids(many(3, { lostOnTime: true }), [checked("x0", { letGo: true })])).toEqual([]);
  });
  it("points out the phase where you slip most, once enough moves are checked", () => {
    const bad = { phases: { opening: { moves: 10, slips: 0 }, middlegame: { moves: 20, slips: 3 }, endgame: { moves: 5, slips: 0 } } };
    const c = Array.from({ length: 6 }, (_, i) => checked(`x${i}`, bad));
    const f = findings(many(6, { result: "draw" }), c).find((x) => x.id === "phase")!;
    expect(f.title).toContain("middlegame");
    expect(f.text).toContain("every 7 moves");
    expect(f.link?.href).toBe("/middlegame");
    expect(ids(many(4, { result: "draw" }), c.slice(0, 4))).not.toContain("phase");
  });
  it("stays quiet when the phases are about the same", () => {
    const even = { phases: { opening: { moves: 10, slips: 1 }, middlegame: { moves: 20, slips: 2 }, endgame: { moves: 10, slips: 1 } } };
    expect(ids(many(6, { result: "draw" }), Array.from({ length: 6 }, (_, i) => checked(`x${i}`, even)))).not.toContain("phase");
  });
  it("stays quiet when two parts are nearly as bad, even if the third is much better", () => {
    const two = { phases: { opening: { moves: 10, slips: 0 }, middlegame: { moves: 20, slips: 2 }, endgame: { moves: 25, slips: 3 } } };
    expect(ids(many(6, { result: "draw" }), Array.from({ length: 6 }, (_, i) => checked(`x${i}`, two)))).not.toContain("phase");
  });
  it("needs a big difference before it says you do worse with one color", () => {
    const side = (color: "w" | "b", wins: number) => [...many(wins, { color, result: "win" }, color), ...many(10 - wins, { color }, `${color}l`)];
    expect(ids([...side("w", 6), ...side("b", 4)])).not.toContain("color");
    expect(ids([...side("w", 7), ...side("b", 4)])).toContain("color");
  });
  it("names an opening that goes badly and one that goes well", () => {
    const games = [...many(5, { opening: "French Defense" }), ...many(5, { opening: "Sicilian Defense", result: "win" }, "y")];
    const f = findings(games, []);
    expect(f.find((x) => x.id === "opening-bad")?.title).toContain("French Defense");
    expect(f.find((x) => x.id === "opening-good")?.title).toContain("Sicilian Defense");
  });
  it("reports losses on time and games that slipped away", () => {
    const games = [...many(4, { lostOnTime: true }), ...many(4, { result: "win" }, "y")];
    expect(ids(games)).toContain("time");
    expect(ids(games, [0, 1, 2, 3].map((i) => checked(`x${i}`, { letGo: i < 3 })).concat(checked("y0")))).toContain("let-go");
  });
  it("counts only checked games that are among the ones shown", () => {
    const c = Array.from({ length: 8 }, (_, i) => checked(`z${i}`, { letGo: true }));
    expect(ids(many(8, { result: "draw" }), c)).toEqual([]);
  });
});

const slips = (n: number, why?: Why, kind?: "piece" | "quiet") => Array.from({ length: n }, (_, i) => ({ ply: i, san: "a3", phase: "opening" as const, why, kind, lost: 20 }));

describe("the reasons behind your mistakes", () => {
  const why = (list: Checked["slips"]) => {
    const games = many(6, { result: "draw" });
    return findings(games, games.map((g, i) => checked(g.id, { slips: i ? [] : list }))).find((x) => x.id === "why");
  };

  it("counts them, most common first and the unexplained last", () => {
    const c = [checked("a", { slips: [...slips(5, "quiet"), ...slips(1, "fork")] }), checked("b", { slips: [...slips(2, "piece"), ...slips(3)] })];
    expect(reasonRows(c)).toEqual([
      { why: "piece", count: 2 },
      { why: "fork", count: 1 },
      { why: "quiet", count: 5 },
    ]);
  });
  it("names the one that keeps coming back", () => {
    const f = why([...slips(6, "fork"), ...slips(9, "quiet")])!;
    expect(f.title).toBe("You walk into forks");
    expect(f.text).toContain("6 of your 15 mistakes");
  });
  it("adds up the different ways to miss a chance", () => {
    const f = why([...slips(2, "missed-piece"), ...slips(2, "missed-tactic"), ...slips(3, "fork"), ...slips(5, "quiet")]);
    expect(f?.title).toBe("You miss chances to win material");
  });
  it("compares with the mistakes that have a reason, but says how many there were", () => {
    const f = why([...slips(6, "fork"), ...slips(5, "piece"), ...slips(30, "quiet")])!;
    expect(f.title).toBe("You walk into forks");
    expect(f.text).toContain("6 of your 41 mistakes");
  });
  it("stays quiet without a pattern", () => {
    expect(why([...slips(4, "fork"), ...slips(4, "piece"), ...slips(4, "mate"), ...slips(4, "later")])).toBeUndefined();
    expect(why([...slips(3, "fork"), ...slips(9, "quiet")])).toBeUndefined();
  });
  it("still understands checks from before reasons were saved", () => {
    const f = why([...slips(5, undefined, "piece"), ...slips(5, undefined, "quiet")])!;
    expect(f.title).toBe("You leave pieces where they can be taken");
    expect(lacksReasons(checked("a", { slips: slips(1, undefined, "piece") }))).toBe(true);
    expect(lacksReasons(checked("a", { slips: slips(1, "quiet") }))).toBe(true); // the newer reasons may explain it
    expect(lacksReasons(checked("a", { slips: slips(1, "fork") }))).toBe(false);
    expect(lacksReasons(checked("a", { slips: slips(1, "quiet"), v: 2 }))).toBe(true); // checked before trades and development had a reason
    expect(lacksReasons(checked("a", { slips: slips(1, "quiet"), v: 3 }))).toBe(false);
    expect(lacksReasons(checked("a"))).toBe(false);
  });
});

describe("saved checks", () => {
  const at = (id: string, playedAt?: number, accuracy = 80) => checked(id, { playedAt, accuracy });
  it("puts the two places together, each game once, the quick one first", () => {
    const merged = mergeChecked([at("a", 1, 90)], [at("a", 1, 50), at("b", 2)]);
    expect(merged.map((c) => [c.id, c.accuracy])).toEqual([["a", 90], ["b", 80]]);
  });
  it("keeps the last games played for the home page, not the last ones checked", () => {
    expect(newestChecked([at("old", 1), at("undated"), at("new", 9), at("mid", 5)], 2).map((c) => c.id)).toEqual(["new", "mid"]);
  });
});

describe("findings in a long history", () => {
  it("doesn't call a few wins that got away out of hundreds a habit", () => {
    const games = many(200, { result: "win" });
    const found = (n: number) => findings(games, games.map((g, i) => checked(g.id, { letGo: i < n }))).some((f) => f.id === "let-go");
    expect([found(5), found(20)]).toEqual([false, true]);
  });
  it("doesn't call an opening from a few of many games a habit", () => {
    const list = [...many(396, { result: "win", opening: "Italian Game" }), ...many(4, { result: "loss", opening: "Grob Opening" })];
    expect(findings(list, []).find((f) => f.id === "opening-bad")).toBeUndefined();
    const often = [...many(300, { result: "win", opening: "Italian Game" }), ...many(100, { result: "loss", opening: "Grob Opening" })];
    expect(findings(often, []).find((f) => f.id === "opening-bad")?.title).toContain("Grob");
  });
});

describe("lineFor", () => {
  it("finds the trainer line closest to what you play, for your side", () => {
    expect(lineFor([game({})], LINES)?.id).toMatch(/^sicilian-/);
    expect(lineFor([game({ color: "w" })], LINES)?.id).toMatch(/^w-sic-/);
  });
  it("finds nothing for an opening the trainer doesn't have", () => {
    const odd = readGames([summary({}, "", "1. h4 a5 2. h5 a4 3. a3 h6")], "Ann");
    expect(lineFor(odd, LINES)).toBeUndefined();
  });
});

describe("worstSlips", () => {
  it("lists the costliest first, at most two from one game", () => {
    const slip = (lost: number) => ({ ply: lost, san: "a3", phase: "opening" as const, why: "quiet" as const, lost });
    const c = [checked("x0", { slips: [slip(30), slip(50), slip(40)] }), checked("x1", { slips: [slip(35)] })];
    expect(worstSlips(many(2, {}), c, 5).map((s) => [s.game.id, s.slip.lost])).toEqual([["x0", 50], ["x0", 40], ["x1", 35]]);
  });
});

describe("boardMoves", () => {
  it("gives the moves before a slip", () => {
    expect(boardMoves(game({}), 3)).toEqual(["e4", "c5"]);
  });
});

describe("readChecked", () => {
  it("reads its own data back and drops anything damaged", () => {
    const c = checked("a");
    expect(readChecked(JSON.stringify([c, { id: 3 }, null]))).toEqual([c]);
    expect(readChecked("{")).toEqual([]);
    expect(readChecked(null)).toEqual([]);
  });
});
