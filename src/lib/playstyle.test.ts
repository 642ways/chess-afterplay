import { describe, expect, it } from "vitest";
import { LINES } from "@/data/training-lines";
import type { HabitGame } from "./habits";
import { axesOf, playstyle, splitsOf, styleFacts, type StyleFacts } from "./playstyle";

const game = (moves: string, o: Partial<HabitGame> = {}): HabitGame => ({
  id: "g", url: "", color: "w", result: "win", me: "Ann", opponent: "Bob", timeClass: "blitz", playedAt: 1,
  opening: "Italian Game", lostOnTime: false, moves, clocks: [], timeControl: "180", ...o,
});
/** Rooks going back and forth, to make a game long enough. */
const wait = (moves: number) => Array.from({ length: moves }, (_, i) => ["Rb1 Rb8", "Ra1 Ra8"][i % 2]).join(" ");

const QUIET = `e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3 d6 Nc3 a6 a3 Be6 Bxe6 fxe6 ${wait(14)}`;

describe("styleFacts", () => {
  it("sees who castled when, from your side", () => {
    expect(styleFacts(game(QUIET)).castled).toEqual([4, 20]); // Black never did
    expect(styleFacts(game(QUIET, { color: "b" })).castled).toEqual([20, 4]);
  });
  it("counts who starts a trade, not who takes back", () => {
    expect(styleFacts(game(QUIET)).trades).toEqual([1, 0]);
  });
  it("counts moves near the enemy king", () => {
    const [you, them] = styleFacts(game(QUIET)).attack!;
    expect(you).toBeCloseTo(1 / 17); // only Bxe6, two squares from the king on e8
    expect(them).toBe(0);
    expect(styleFacts(game(`e4 e5 Nf3 Nc6 Nc3 h6 Bc4 a6 a3 b6 Bd5 d6 ${wait(14)}`)).attack).toEqual([0, 0]); // forward, but far from the king
  });
  it("sees a gambit, but not a pawn that is taken back at once", () => {
    const gambit = `e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2 Nc6 Nc3 h6 ${wait(14)}`;
    expect(styleFacts(game(gambit)).pawns).toEqual([1, 0]);
    expect(styleFacts(game(gambit, { color: "b" })).pawns).toEqual([0, 1]);
    const trade = `e4 e5 Nf3 Nc6 Nc3 h6 h3 a6 a3 Nf6 d4 exd4 Nxd4 d6 ${wait(14)}`;
    expect(styleFacts(game(trade)).pawns).toEqual([0, 0]);
  });
  it("sees the lead after a piece is really lost, and not in the middle of a trade", () => {
    expect(styleFacts(game(QUIET)).lead).toBeUndefined();
    expect(styleFacts(game("e4 e5 Nf3 Qg5 Nxg5 a6 a3 b6 b3 c6")).lead).toBe("you");
    expect(styleFacts(game("e4 e5 Nf3 Qg5 Nxg5 a6 a3 b6 b3 c6", { color: "b" })).lead).toBe("them");
  });
  it("tells open from closed centers", () => {
    const locked = `e4 e6 d4 d5 e5 c5 c3 c4 Nf3 Nc6 Be2 Nge7 O-O a6 a3 b6 ${wait(10)}`;
    expect(styleFacts(game(locked)).center).toBe("closed");
    const open = `e4 e5 d4 exd4 Qxd4 d5 exd5 Qxd5 Qxd5 Nf6 Qb3 a6 a3 h6 ${wait(10)}`;
    expect(styleFacts(game(open)).center).toBe("open");
  });
  it("needs a long enough game to compare openings", () => {
    const short = styleFacts(game("e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#"));
    expect(short).toEqual({ score: 1, end: "before" });
  });
  it("compares the clocks after twenty moves", () => {
    const clocks = Array.from({ length: 44 }, (_, i) => (i % 2 ? 90 : 126));
    expect(styleFacts(game(QUIET, { clocks })).clock).toEqual([0.7, 0.5]);
  });
});

/** Won and lost in pairs, unless a test says otherwise. */
const times = (n: number, o: (i: number) => Partial<StyleFacts>) =>
  Array.from({ length: n }, (_, i): StyleFacts => ({ score: (i >> 1) % 2, end: "before", ...o(i) }));

describe("axesOf", () => {
  it("names a steady difference, and not a random one", () => {
    const steady = axesOf(times(50, (i) => ({ attack: [0.1 + (i % 5) / 100, 0.08] })))[0];
    expect(steady).toMatchObject({ id: "attack", clear: true });
    expect(steady.value).toBeGreaterThan(0.5);
    const noise = axesOf(times(50, (i) => ({ attack: i % 2 ? [0.6, 0.2] : [0.18, 0.6] })))[0];
    expect(noise.clear).toBe(false);
  });
  it("doesn't take winning a lot for attacking: the winner is always further forward", () => {
    const strong = times(200, (i) => (i % 5 ? { score: 1, attack: [0.34 + (i % 3) / 100, 0.26] } : { score: 0, attack: [0.26 + (i % 3) / 100, 0.34] }));
    expect(axesOf(strong)[0].clear).toBe(false);
  });
  it("needs both wins and losses", () => {
    expect(axesOf(times(100, (i) => ({ score: i < 95 ? 1 : 0, attack: [0.4, 0.3] })))).toEqual([]);
  });
  it("doesn't make a style out of a tiny difference in many games", () => {
    expect(axesOf(times(5000, (i) => ({ attack: [0.085 + (i % 2) / 100, 0.085] })))[0].clear).toBe(false);
  });
  it("says nothing about what it has seen too little of", () => {
    expect(axesOf(times(50, (i) => (i < 10 ? { clock: [0.5, 0.4] } : {})))).toEqual([]);
  });
});

describe("splitsOf", () => {
  it("marks the weaker kind of game when it's clear", () => {
    const facts = [...times(60, (i) => ({ center: "open", score: i % 10 < 7 ? 1 : 0 })), ...times(60, (i) => ({ center: "closed", score: i % 10 < 3 ? 1 : 0 }))];
    expect(splitsOf(facts).find((s) => s.id === "center")).toMatchObject({ weak: 1, sides: [{ games: 60 }, { games: 60 }] });
    expect(splitsOf(facts.filter((_, i) => i % 60 < 12)).find((s) => s.id === "center")?.weak).toBeUndefined();
  });
  it("compares your leads with your opponents' leads", () => {
    const facts = [...times(50, (i) => ({ lead: "you", score: i % 2 })), ...times(50, (i) => ({ lead: "them", score: i % 10 ? 0 : 1 }))];
    const lead = splitsOf(facts).find((s) => s.id === "lead")!;
    expect(lead.sides.map((s) => Math.round(s.score))).toEqual([50, 90]);
    expect(lead.weak).toBe(0);
  });
});

describe("playstyle", () => {
  const facts = [
    ...times(60, (i) => ({ attack: [0.4 + (i % 3) / 100, 0.3], center: "open", score: i % 10 < 7 ? 1 : 0 })),
    ...times(60, (i) => ({ attack: [0.4 + (i % 3) / 100, 0.3], center: "closed", score: i % 10 < 3 ? 1 : 0 })),
  ];
  const games = facts.map(() => game("e4"));

  it("puts it in words, with one thing to work on", () => {
    const p = playstyle(games, facts, LINES)!;
    expect(p.title).toBe("You're an attacking player");
    expect(p.focus?.title).toBe("Closed positions");
    expect(p.focus?.text).toContain("30% in 60");
  });
  it("names risk and care when the attack doesn't stand out", () => {
    const pawns = (you: number, them: number) => times(100, (i) => ({ attack: [0.08, 0.08 + (i % 2) / 100], pawns: [you + (i % 3) / 100, them] }));
    expect(playstyle(games, pawns(0.2, 0.08), LINES)).toMatchObject({
      title: "You're a risk-taker",
      text: "You give up pawns more often than your opponents.",
    });
    expect(playstyle(games, pawns(0.08, 0.2), LINES)?.title).toBe("You're a careful player");
  });
  it("joins several habits in one sentence", () => {
    const facts = times(100, (i) => ({ pawns: [0.2 + (i % 3) / 100, 0.08], castled: [12 + (i % 3), 8], clock: [0.8 + (i % 3) / 100, 0.6] }));
    expect(playstyle(games, facts, LINES)?.text).toBe("You give up pawns more often, castle later and play faster than your opponents.");
  });
  it("suggests openings that fit, one for each situation, all in the trainer", () => {
    const p = playstyle(games, facts, LINES)!;
    expect(p.openings.map((o) => [o.when, o.opening])).toEqual([
      ["As White", "King's Gambit"],
      ["Against 1.e4", "Sicilian Defense"],
      ["Against 1.d4", "Grünfeld Defense"],
    ]);
  });
  it("doesn't suggest one that went badly for you, and says when you already do well with one", () => {
    const row = (opening: string, result: HabitGame["result"], color: "w" | "b") => Array.from({ length: 20 }, () => game("e4", { opening, result, color }));
    const p = playstyle([...games, ...row("King's Gambit", "loss", "w"), ...row("Sicilian Defense", "win", "b")], facts, LINES)!;
    expect(p.openings[0].opening).not.toBe("King's Gambit");
    expect(p.openings[1].why).toContain("100% with it in 20 games");
  });
  it("calls you all-round and suggests nothing when nothing stands out", () => {
    const even = times(100, (i) => ({ attack: [0.3 + (i % 2) / 50, 0.31], score: i % 2 }));
    expect(playstyle(games, even, LINES)).toMatchObject({ title: "You're an all-round player", openings: [], focus: undefined });
  });
  /** `n` games of which `won` in every hundred are won. */
  const scored = (n: number, won: number, o: Partial<StyleFacts>) => times(n, (i) => ({ ...o, score: i % 100 < won ? 1 : 0 }));
  it("doesn't call endgames weak only because longer games are closer", () => {
    const strong = [...scored(2000, 83, { end: "endgame" }), ...scored(1000, 90, { end: "before" })];
    expect(splitsOf(strong).find((s) => s.id === "end")?.weak).toBeUndefined();
    const weak = [...scored(2000, 42, { end: "endgame" }), ...scored(1000, 60, { end: "before" })];
    expect(playstyle(games, weak, LINES)?.focus?.title).toBe("Endgames");
  });
  it("doesn't send you to work on your usual kind of game when a rare one goes better", () => {
    const facts = [...scored(2700, 59, { kings: "same" }), ...scored(800, 66, { kings: "opposite" })];
    expect(splitsOf(facts).find((s) => s.id === "kings")?.weak).toBe(0);
    expect(playstyle(games, facts, LINES)?.focus).toBeUndefined();
  });
  it("says what an opening fits: how you play, or where you score", () => {
    expect(playstyle(games, facts, LINES)!.openings[0].why).toBe("Usually sharp and open. That fits how you play and where you score best.");
    const sharp = times(60, (i) => ({ attack: [0.4 + (i % 3) / 100, 0.3] }));
    expect(playstyle(games, sharp, LINES)!.openings[0].why).toBe("Usually sharp. That fits how you play.");
  });
  it("waits for enough games", () => expect(playstyle(games, facts.slice(0, 19), LINES)).toBeNull());
});
