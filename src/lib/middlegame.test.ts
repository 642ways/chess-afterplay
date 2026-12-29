import { beforeAll, describe, expect, it } from "vitest";
import type { Advice } from "./advice";
import { hasPlan, momentsOf, planStart, storyOf } from "./middlegame";
import { loadOpenings } from "./openings";
import { cp, fakeReview, type FakePosition } from "./test-helpers";

beforeAll(loadOpenings);

// A quiet Italian: both sides have developed after move 9.
const PGN = "1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6 6. O-O O-O 7. h3 a6 8. Bb3 Ba7 9. Re1 Be6 10. Nbd2 h6 11. Nf1 Re8 12. Ng3 Qd7 13. Be3 Rad8 14. Qc2 d5 15. Rad1 b5 16. Bxa7 Nxa7 17. a3 c5 18. Kh2 Nc6 *";
/** Ply 21 is 11. Nf1. The engine's favorite there is the plan. */
const review = (o: Record<number, FakePosition> = {}) => fakeReview(PGN, { 20: { best: "d3d4", second: { score: cp(-5), move: "d2f1" } }, ...o });
const plan = (from: string, to: string, san: string): Advice => ({
  side: "w",
  ideas: [{ kind: "break", san, move: { from, to }, title: "Open the center", text: `${san} attacks e5.` }],
  notes: [],
});

describe("momentsOf", () => {
  it("starts when the opening is over, on your own moves", () => {
    const white = momentsOf(review(), "w");
    expect(white.length).toBeGreaterThan(0);
    expect(white.every((m) => m.ply % 2 === 1 && m.ply >= 17)).toBe(true);
    expect(white[0]).toMatchObject({ fen: review().positions[white[0].ply - 1].fen });
    expect(momentsOf(review(), "b").every((m) => m.ply % 2 === 0)).toBe(true);
  });
  it("finds none in a game that ended in the opening, or was decided by then", () => {
    expect(momentsOf(fakeReview("1. e4 e5 2. Nf3 Nc6 *"), "w")).toEqual([]);
    const lost = Object.fromEntries(Array.from({ length: 37 }, (_, i) => [i, { score: cp(i > 12 ? -900 : 0) }]));
    expect(momentsOf(review(lost), "w")).toEqual([]);
  });
  it("finds none in an endgame", () => {
    const g = '[SetUp "1"]\n[FEN "4k3/pp3ppp/8/8/8/8/PP3PPP/R3K3 w - - 0 25"]\n\n25. Rd1 Ke7 26. Kd2 h6 27. Kc3 g6 *';
    expect(momentsOf(fakeReview(g), "w")).toEqual([]);
  });
});

it("prefers a moment with a real plan to one with a small useful move", () => {
  // First h3 only keeps the bishop out; two moves later a rook can take the open file.
  const pgn = "1. e4 d6 2. d4 Nf6 3. Bd3 e5 4. dxe5 dxe5 5. Nc3 Bc5 6. Be3 Bxe3 7. fxe3 O-O 8. Nf3 Nc6 9. O-O Bg4 10. Qe1 Nb4 11. Rd1 *";
  const plies = momentsOf(fakeReview(pgn, { 16: { best: "h2h3" }, 20: { best: "a1d1" } }), "w").map((m) => m.ply);
  expect(plies).toEqual([21, 17]);
});

describe("hasPlan", () => {
  it("is only a plan when nothing more urgent is going on", () => {
    const quiet = plan("d3", "d4", "d4");
    expect(hasPlan(quiet)).toBe(true);
    expect(hasPlan({ ...quiet, first: "Black threatens to take the knight." })).toBe(false);
    for (const kind of ["tactic", "only", "defend", "castle", "develop"] as const) expect(hasPlan({ ...quiet, ideas: [{ ...quiet.ideas[0], kind }] })).toBe(false);
  });
});

describe("storyOf", () => {
  const story = (advice: Advice, o: Record<number, FakePosition> = {}) => storyOf(review(o), 21, advice);

  it("says when you played the plan at once", () => {
    const s = story(plan("d2", "f1", "Nf1"));
    expect(s.text).toBe("You found it: 11. Nf1.");
    expect(s.at).toBeUndefined();
  });
  it("says when you got to it later", () => {
    expect(story(plan("c1", "e3", "Be3")).text).toBe("You played 11. Nf1 first, and got to the plan with 13. Be3.");
  });
  it("says when you went another way and nothing was lost", () => {
    const s = story(plan("d3", "d4", "d4"));
    expect(s.text).toBe("You played 11. Nf1 instead. That was fine too: none of your next 7 moves gave anything away.");
    expect(s.at).toBeUndefined();
  });
  // From this ply on, White is this much worse.
  const drop = (ply: number, best: string): Record<number, FakePosition> => ({
    [ply - 1]: { score: cp(0), best },
    ...Object.fromEntries(Array.from({ length: 37 - ply }, (_, i) => [ply + i, { score: cp(-250) }])),
  });
  it("points at your own move when that is where it went wrong", () => {
    const s = story(plan("d3", "d4", "d4"), drop(21, "d3d4"));
    expect(s.text).toBe("You played 11. Nf1 instead, and this is where the two split.");
    expect(s.at).toMatchObject({ ply: 21, label: "11. Nf1" });
    expect(s.at?.why).toBeTruthy();
  });
  it("points at the later move that cost you, after the plan or without it", () => {
    const later = drop(27, "a2a4"); // 14. Qc2
    expect(story(plan("d3", "d4", "d4"), later).text).toBe("You played 11. Nf1 instead, which was fine. Things went wrong later, with 14. Qc2.");
    expect(story(plan("d2", "f1", "Nf1"), later).text).toBe("You found it: 11. Nf1. Things went wrong later, with 14. Qc2.");
    expect(story(plan("a1", "d1", "Rad1"), later).text).not.toContain("Rad1"); // the plan came after the mistake
    expect(story(plan("d3", "d4", "d4"), later).at?.ply).toBe(27);
  });
  it("says so when the game stopped soon after", () => {
    const s = storyOf(review(), 35, plan("d3", "d4", "d4")); // 18. Kh2 is the last move
    expect(s.text).toBe("You played 18. Kh2 instead. That was fine too.");
  });
});

describe("planStart", () => {
  it("starts a bot game from there, with the plan next to the board", () => {
    const line = planStart(review(), 21, { ...plan("d3", "d4", "d4"), picture: { name: "Closed center", text: "Attack on the side." } });
    expect(line).toMatchObject({ side: "w", plan: "Open the center. d4 attacks e5. Attack on the side.", name: "Your game, before 11. Nf1" });
    expect(line?.sans).toHaveLength(20);
  });
});
