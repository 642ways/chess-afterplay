import { describe, expect, test } from "vitest";
import { BLACK_PLANS } from "@/data/line-plans/black";
import { WHITE_PLANS } from "@/data/line-plans/white";
import { LINES } from "@/data/training-lines";
import { ideaAt, loadPlan, planOf } from "./line-plan";
import { endsInMate, lineMoves, type TrainLine } from "./trainer";

const white: TrainLine = { id: "w", opening: "Test", name: "White line", side: "w", sans: ["e4", "e5", "Nf3"], notes: {}, plan: "" };
const black: TrainLine = { ...white, id: "b", side: "b", sans: ["e4", "e5"] };

describe("a plan's moves", () => {
  test("go on from the end of the line, with the reasons on your moves", () => {
    const steps = planOf(white, "Nc6 Bc4 {Aims at f7.} Bc5 c3 {Prepares d4.}");
    expect(steps.map((s) => [s.san, s.label, s.mine, s.note])).toEqual([
      ["Nc6", "2...", false, ""],
      ["Bc4", "3.", true, "Aims at f7."],
      ["Bc5", "3...", false, ""],
      ["c3", "4.", true, "Prepares d4."],
    ]);
    expect(steps[1]).toMatchObject({ from: "f1", to: "c4" });
    expect(steps[1].fen).toMatch(/^r1bqkbnr/);
  });

  test("for Black the first move is White's", () => {
    const steps = planOf(black, "Nf3 {Attacks e5.} Nc6 {Protects it.}");
    expect(steps.map((s) => [s.label, s.mine])).toEqual([["2.", false], ["2...", true]]);
  });

  test("ideas: each move of yours, with the reply it answers", () => {
    const steps = planOf(white, "Nc6 Bc4 {Aims at f7.} Bc5 c3 {Prepares d4.}");
    // Shown positions: 0 = the end of the line, 1 = after the first move of the plan.
    expect([0, 1, 2, 3, 4].map((shown) => ideaAt(steps, shown))).toEqual([-1, 1, 1, 3, 3]);
  });
});

describe("the written plans", () => {
  const plans = { ...WHITE_PLANS, ...BLACK_PLANS };

  test("a line that ends in checkmate is known as one, and others aren't", () => {
    for (const l of LINES) expect(endsInMate(l), l.id).toBe(lineMoves(l.sans).at(-1)!.san.endsWith("#"));
    expect(LINES.filter(endsInMate).map((l) => l.id)).toEqual(["stafford-queen-mate"]);
  });

  test("every other built-in line has one, under its own side, and none is left over", () => {
    for (const [side, own] of [["w", WHITE_PLANS], ["b", BLACK_PLANS]] as const) {
      expect(Object.keys(own).sort()).toEqual(LINES.filter((l) => l.side === side && !endsInMate(l)).map((l) => l.id).sort());
    }
  });

  test("they load by line, and your own lines have none", async () => {
    expect((await loadPlan(LINES[0]))!.length).toBeGreaterThan(0);
    expect((await loadPlan(LINES.at(-1)!))!.length).toBeGreaterThan(0);
    expect(await loadPlan({ ...white, own: true })).toBeUndefined();
  });

  test.each(LINES.filter((l) => !endsInMate(l)).map((l) => [l.id, l] as const))("%s: legal, ends on your move, every move of yours explained", (_, l) => {
    const text = plans[l.id] ?? "";
    const steps = planOf(l, text);
    expect(steps.length).toBe(text.replace(/\{[^}]*\}/g, " ").trim().split(/\s+/).length);
    const mine = steps.filter((s) => s.mine);
    expect(steps.at(-1)!.mine).toBe(true);
    expect(mine.length).toBeGreaterThanOrEqual(4);
    for (const s of mine) {
      expect(s.note, s.san).toMatch(/^[A-Z].{10,170}[.!?]$/);
      expect(s.note).not.toMatch(/—|;/);
    }
  });
});
