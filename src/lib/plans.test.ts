import { describe, expect, it } from "vitest";
import { PLANS, THEMES } from "@/data/plans";
import { LINES } from "@/data/training-lines";
import { canTakeBack, readGame, startGame, yourTurn } from "./bot-game";
import { choices, isPlanLine, mixed, nextUp, planAfterLine, planLine, planSteps, readSolved, setupOf, type Plan } from "./plans";

const plan: Plan = {
  id: "t",
  theme: "attack",
  start: "e4 e5 Nf3",
  ask: "?",
  plans: [
    { san: "Nc6", text: "Defend", why: "Good." },
    { san: "f6", text: "Weaken", why: "Bad." },
    { san: "a6", text: "Wait", why: "Bad." },
  ],
  line: "Nc6 Bb5 a6",
  lesson: "Defend.",
};

describe("setupOf", () => {
  it("plays the moves and gives the side to move", () => {
    const s = setupOf(plan);
    expect(s.side).toBe("b");
    expect(s.last).toMatchObject({ from: "g1", to: "f3" });
    expect(s.sans).toEqual(["e4", "e5", "Nf3"]);
    expect(s.fen.split(" ")[0]).toBe("rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R");
  });
  it("takes a FEN too", () => {
    const fen = "5rk1/pp3ppp/4pn2/8/8/4PN2/PP3PPP/2R3K1 w - - 0 1";
    expect(setupOf({ ...plan, start: fen })).toMatchObject({ fen, sans: [], side: "w", last: undefined });
  });
});

describe("planSteps", () => {
  it("numbers the moves from the position", () => {
    expect(planSteps(plan).map((m) => m.label + m.san)).toEqual(["2...Nc6", "3.Bb5", "a6"]);
  });
});

describe("choices", () => {
  it("offers every plan once, in the same order each time, with the move's squares", () => {
    const c = choices(plan);
    expect(c.map((x) => x.san).sort()).toEqual(["Nc6", "a6", "f6"]);
    expect(choices(plan)).toEqual(c);
    expect(c.find((x) => x.san === "Nc6")).toMatchObject({ best: true, from: "b8", to: "c6" });
    expect(c.filter((x) => x.best)).toHaveLength(1);
  });
  it("doesn't always put the best plan in the same place", () => {
    const places = PLANS.map((p) => choices(p).findIndex((c) => c.best));
    for (const at of [0, 1, 2, 3]) expect(places.filter((x) => x === at).length).toBeGreaterThan(3);
  });
});

describe("mixed", () => {
  it("keeps every position and doesn't run through one theme at a time", () => {
    const m = mixed(PLANS);
    expect(m.map((p) => p.id).sort()).toEqual(PLANS.map((p) => p.id).sort());
    expect(m.filter((p, i) => i > 0 && p.theme === m[i - 1].theme).length).toBeLessThan(PLANS.length / 2);
  });
});

describe("nextUp", () => {
  const three = ["a", "b", "c"].map((id) => ({ ...plan, id }));
  it("lists what you haven't found on the first try", () => {
    expect(nextUp(three, { a: true, b: false }).map((p) => p.id)).toEqual(["c", "b"]);
  });
  it("starts over once all are solved", () => {
    expect(nextUp(three, { a: true, b: true, c: true }).map((p) => p.id)).toEqual(["a", "b", "c"]);
  });
});

describe("readSolved", () => {
  it("keeps good entries and ignores damaged data", () => {
    expect(readSolved('{"a":true,"b":false,"c":7}')).toEqual({ a: true, b: false });
    expect(readSolved("nope")).toEqual({});
    expect(readSolved("[1]")).toEqual({});
    expect(readSolved(null)).toEqual({});
  });
});

describe("planAfterLine", () => {
  it("finds a position that grows out of a trainer line, for the same side", () => {
    const line = LINES.find((l) => l.id === "benko")!;
    expect(planAfterLine(line, PLANS)?.id).toBe("benko-files");
    expect(planAfterLine({ ...line, side: "w" }, PLANS)).toBeUndefined();
  });
});

describe("planLine", () => {
  it("is the position as a line, with the plan to remember", () => {
    expect(planLine(plan, THEMES)).toEqual({
      id: "middle:t",
      opening: "Middlegame",
      name: "Attack the king",
      side: "b",
      sans: ["e4", "e5", "Nf3"],
      notes: {},
      plan: "Defend. Defend.",
    });
  });
  it("isn't there for a position without the moves that led to it", () => {
    expect(planLine({ ...plan, start: "5rk1/pp3ppp/4pn2/8/8/4PN2/PP3PPP/2R3K1 w - - 0 1" }, THEMES)).toBeNull();
  });
  it("has an id that no opening line has", () => {
    expect(isPlanLine("middle:t")).toBe(true);
    expect(LINES.some((l) => isPlanLine(l.id))).toBe(false);
  });
  it("starts a game against a bot at every position, on your turn", () => {
    const lines = PLANS.flatMap((p) => planLine(p, THEMES) ?? []);
    expect(lines.length).toBeGreaterThanOrEqual(60);
    for (const line of lines) {
      const g = startGame({ elo: 800, you: line.side === "w" ? "b" : "w", line }, 1);
      expect(yourTurn(g)).toBe(true);
      expect(canTakeBack(g)).toBe(false);
      expect(readGame(JSON.stringify(g))).toEqual(g);
    }
  });
});

describe("the positions", () => {
  it("have unique ids and a theme that exists", () => {
    expect(new Set(PLANS.map((p) => p.id)).size).toBe(PLANS.length);
    for (const t of THEMES) expect(PLANS.filter((p) => p.theme === t.id).length).toBeGreaterThanOrEqual(9);
    for (const p of PLANS) expect(THEMES.some((t) => t.id === p.theme)).toBe(true);
  });
  it.each(PLANS.map((p) => [p.id, p] as const))("%s: legal, explained, and shows its best plan", (_, p) => {
    if (!p.start.includes("/")) expect(setupOf(p).sans.join(" ")).toBe(p.start);
    expect(p.plans.length).toBeGreaterThanOrEqual(3);
    const c = choices(p); // throws on an illegal move
    expect(new Set(c.map((x) => x.uci)).size).toBe(p.plans.length);
    for (const x of p.plans) expect(x.why.length).toBeGreaterThan(30);
    const steps = planSteps(p);
    expect(steps.map((m) => m.san).join(" ")).toBe(p.line);
    expect(steps[0].san).toBe(p.plans[0].san);
    expect(steps.length % 2).toBe(1); // ends on your move
    expect(p.lesson.length).toBeGreaterThan(30);
  });
});
