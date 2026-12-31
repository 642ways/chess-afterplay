import { beforeAll, describe, expect, it } from "vitest";
import type { Checked, HabitGame } from "./habits";
import { lacksPlans, midFinding, midOf, midRows, missedPlans, turnOf, type MidPlan } from "./mid-habits";
import { loadOpenings } from "./openings";
import { cp, fakeReview, type FakePosition } from "./test-helpers";

beforeAll(loadOpenings);

// A quiet Italian: both sides have developed after move 9. Ply 21 is 11. Nf1, where d4 is the plan.
const PGN = "1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6 6. O-O O-O 7. h3 a6 8. Bb3 Ba7 9. Re1 Be6 10. Nbd2 h6 11. Nf1 Re8 12. Ng3 Qd7 13. d4 Rad8 14. Qc2 exd4 *";
const D4: FakePosition = { best: "d3d4" };
const mid = (o: Record<number, FakePosition>) => midOf(fakeReview(PGN, o), "w");
const d4 = (o: Record<number, FakePosition>) => mid(o).plans.filter((p) => p.san === "d4");

describe("midOf", () => {
  it("counts a plan that was the best move for some turns and then played as found, once", () => {
    const found = d4({ 20: D4, 22: D4, 24: D4 });
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ ply: 21, san: "d4", found: true });
  });
  it("counts one that stayed the best move and was never played as missed", () => {
    const a4 = midOf(fakeReview(PGN.replace("13. d4", "13. a3").replace("exd4", "b5"), { 20: D4, 22: D4 }), "w").plans;
    expect(a4.find((p) => p.san === "d4")).toMatchObject({ ply: 21, found: false });
  });
  it("leaves out one that wasn't played and cost nothing: your move was as good", () => {
    const other = PGN.replace("13. d4", "13. a3").replace("exd4", "b5");
    expect(midOf(fakeReview(other, { 20: D4 }), "w").plans.filter((p) => p.san === "d4")).toEqual([]);
    expect(midOf(fakeReview(other, { 20: D4, 21: { score: cp(-120) } }), "w").plans.find((p) => p.san === "d4")).toMatchObject({ found: false });
  });
  it("says when the first real mistake after the opening came", () => {
    expect(mid({}).slip).toBeUndefined();
    expect(mid({ 22: { best: "a2a3" }, 23: { score: cp(-350) } }).slip).toBe(12);
  });
  it("has nothing from a game that ended in the opening or was decided", () => {
    expect(midOf(fakeReview("1. e4 e5 2. Nf3 Nc6 *"), "w")).toEqual({ plans: [] });
    const lost = Object.fromEntries(Array.from({ length: 28 }, (_, i) => [i, { score: cp(i > 12 ? -900 : 0), ...(i === 20 && D4) }]));
    expect(mid(lost).plans).toEqual([]);
  });
});

const plan = (kind: MidPlan["kind"], found: boolean, lost = 0): MidPlan => ({ kind, ply: 21, san: "d4", found, lost });
const game = (id: string): HabitGame => ({ id }) as HabitGame;
const checked = (id: string, m?: { plans: MidPlan[]; slip?: number }): Checked => ({ id, mid: m }) as Checked;
const ids = (n: number) => Array.from({ length: n }, (_, i) => `g${i}`);

describe("over all games", () => {
  it("counts per kind, the ones you miss most first", () => {
    const list = [checked("a", { plans: [plan("break", false), plan("file", true), plan("seventh", true)] }), checked("b", { plans: [plan("break", true), plan("break", false)] }), checked("c")];
    expect(midRows(list).map((r) => [r.id, r.found, r.total])).toEqual([
      ["break", 1, 3],
      ["file", 2, 2],
    ]);
  });
  it("names the kind of plan you miss in the most games", () => {
    const list = ids(12).map((id, i) => checked(id, { plans: [plan("break", i > 6)] }));
    expect(midFinding(list)).toMatchObject({ id: "middlegame", title: "You miss pawn breaks", link: { href: "/middlegame" } });
    expect(midFinding(list)!.text).toMatch(/^In 7 of 12 games/);
    expect(midFinding(list.slice(0, 5))).toBeNull(); // too few games
    expect(midFinding(ids(12).map((id) => checked(id, { plans: [plan("break", true)] })))).toBeNull();
  });
  it("says around which move it usually goes wrong", () => {
    const at = [14, 15, 15, 16, 30, 12, 15, 17];
    expect(turnOf(at.map((slip, i) => checked(`g${i}`, { plans: [], slip })))).toEqual({ move: 15, games: 8, of: 8 });
    expect(turnOf(at.slice(0, 4).map((slip, i) => checked(`g${i}`, { plans: [], slip })))).toBeNull();
  });
  it("shows the most expensive missed ones, one per game", () => {
    const list = [checked("a", { plans: [plan("break", false, 6), plan("file", false, 12)] }), checked("b", { plans: [plan("break", false, 9)] }), checked("x", { plans: [plan("break", false, 50)] })];
    expect(missedPlans([game("a"), game("b")], list, 5).map((m) => [m.game.id, m.plan.lost])).toEqual([["a", 12], ["b", 9]]);
  });
  it("knows a check from before it looked for plans", () => {
    expect(lacksPlans(checked("a"))).toBe(true);
    expect(lacksPlans(checked("a", { plans: [] }))).toBe(false);
  });
});
