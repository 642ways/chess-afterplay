import { describe, expect, it } from "vitest";
import { today } from "./today";

const DAY = 24 * 60 * 60 * 1000;
const now = 100 * DAY;

describe("today", () => {
  it("has nothing to say to someone who hasn't trained yet", () => {
    expect(today({}, {}, now)).toBeNull();
  });
  it("counts opening lines due now, not later ones", () => {
    const t = today({ a: { level: 1, due: now - DAY }, b: { level: 0, due: now }, c: { level: 2, due: now + 3 * DAY } }, {}, now)!;
    expect(t.tasks).toEqual([{ id: "openings", title: "2 opening lines to review", href: "/train#review" }]);
  });
  it("counts the middlegame positions you missed, not the ones you found", () => {
    const t = today({}, { a: false, b: true }, now)!;
    expect(t.tasks).toEqual([{ id: "middlegame", title: "1 middlegame position you missed", href: "/middlegame#missed" }]);
  });
  it("puts openings first when there are both", () => {
    expect(today({ a: { level: 0, due: now } }, { a: false }, now)!.tasks.map((x) => x.id)).toEqual(["openings", "middlegame"]);
  });
  it("counts new games to check, after the training", () => {
    const task = { id: "games", title: "3 new games to check", href: "/habits#check" };
    expect(today({}, {}, now, 3)).toEqual({ tasks: [task] });
    expect(today({}, { a: false }, now, 3)!.tasks.map((x) => x.id)).toEqual(["middlegame", "games"]);
    expect(today({}, {}, now, 1)!.tasks[0].title).toBe("1 new game to check");
  });
  it("brings back the endgames that went wrong", () => {
    const task = { id: "endgame", title: "2 endgames to try again", href: "/endgame#missed" };
    expect(today({}, {}, now, 0, { a: false, b: false, c: true })).toEqual({ tasks: [task] });
    expect(today({}, {}, now, 0, { a: true })!.tasks).toEqual([]);
    expect(today({}, { a: false }, now, 1, { a: false })!.tasks.map((x) => x.id)).toEqual(["middlegame", "endgame", "games"]);
  });
  it("says when the next review is once everything is done", () => {
    const at = (days: number) => today({ a: { level: 1, due: now + days * DAY }, b: { level: 5, due: now + 30 * DAY } }, { a: true }, now)!;
    expect(at(1)).toEqual({ tasks: [], note: "All done. Your next opening review is tomorrow." });
    expect(at(3).note).toBe("All done. Your next opening review is in 3 days.");
    expect(today({}, { a: true }, now)).toEqual({ tasks: [], note: "All done. No missed positions left." });
  });
});

describe("a game against a bot", () => {
  const game = { id: 1, elo: 800, you: "w" as const, sans: ["e4", "e5", "Nf3"], resigned: false, coach: true };

  it("comes first while it isn't finished, also when it is all there is", () => {
    expect(today({}, {}, 0, 0, {}, game)?.tasks).toEqual([{ id: "game", title: "Finish your game against the 800 bot", href: "/play#game" }]);
    expect(today({}, { a: false }, 0, 0, {}, game)?.tasks.map((t) => t.id)).toEqual(["game", "middlegame"]);
  });

  it("isn't there when the game is over, or not really begun", () => {
    expect(today({}, {}, 0, 0, {}, { ...game, resigned: true })).toBeNull();
    expect(today({}, {}, 0, 0, {}, { ...game, sans: ["e4"] })).toBeNull();
    expect(today({}, {}, 0, 0, {}, { ...game, from: { line: "x", name: "X", plan: "", count: 3 } })).toBeNull();
  });
});
