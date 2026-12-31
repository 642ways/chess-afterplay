import { describe, expect, it } from "vitest";
import { again, isBotGame, readGame, takeBack, type BotGame } from "./bot-game";
import type { PastGame } from "./bot-record";
import { noteMove, summaryOf, trendOf } from "./moments";

const game = (o: Partial<BotGame> = {}): BotGame => ({ id: 1, elo: 1200, you: "w", sans: ["e4", "e5", "Nf3", "Nc6"], resigned: false, coach: true, ...o });
const seen = (at: number, ms: number, o: { big?: boolean; good?: boolean; helped?: boolean } = {}) => ({ at, ms, big: true, good: true, helped: false, ...o });

describe("noting your moves", () => {
  it("keeps a big moment, and how it went", () => {
    const g = noteMove(noteMove(noteMove(game(), seen(0, 9000)), seen(2, 3000, { good: false })), seen(4, 5000, { helped: true }));
    expect(g.moments).toEqual([
      { at: 0, ms: 9000, how: "first" },
      { at: 2, ms: 3000, how: "missed" },
      { at: 4, ms: 5000, how: "later" },
    ]);
  });
  it("a better move after taking it back counts as found later, with the time of the first try", () => {
    const g = noteMove(noteMove(game(), seen(4, 2000, { good: false })), seen(4, 30_000));
    expect(g.moments).toEqual([{ at: 4, ms: 2000, how: "later" }]);
    expect(noteMove(g, seen(4, 1000, { good: false })).moments).toEqual(g.moments);
  });
  it("only counts the time of other moves, and not a page left open", () => {
    const g = noteMove(noteMove(game(), seen(0, 4000, { big: false })), seen(2, 3_600_000, { big: false }));
    expect(g.moments).toBeUndefined();
    expect(g.pace).toEqual({ moves: 2, ms: 124_000 });
  });
  it("going back further forgets the moments after it; a new game starts without any", () => {
    const g = noteMove(noteMove(game(), seen(0, 1000)), seen(2, 1000));
    expect(takeBack(g).moments).toHaveLength(2); // at your second move again
    expect(takeBack(takeBack(g)).moments).toHaveLength(1);
    const next = again(g, "w", 2);
    expect(next.moments ?? next.pace).toBeUndefined();
  });
  it("is saved with the game", () => {
    const g = noteMove(noteMove(game({ style: "attacker" }), seen(0, 1000)), seen(2, 1000, { big: false }));
    expect(readGame(JSON.stringify(g))).toEqual(g);
    expect(isBotGame({ ...g, moments: [{ at: "x" }] })).toBe(false);
    expect(isBotGame({ ...g, style: "wild" })).toBe(false);
  });
});

describe("the summary", () => {
  const moments = [
    { at: 0, ms: 12_000, how: "first" as const },
    { at: 2, ms: 8000, how: "first" as const },
    { at: 4, ms: 4000, how: "missed" as const },
  ];
  it("says how many you got right, and whether you slowed down", () => {
    const s = summaryOf(game({ moments, pace: { moves: 4, ms: 12_000 } }))!;
    expect(s.text).toBe("There were 3 big moments. You got 2 right the first time and missed 1.");
    expect(s.pace).toBe("You thought for 8 seconds on average there, and 3 on your other moves. That's the way: slow down when it matters.");
    expect(summaryOf(game({ moments, pace: { moves: 4, ms: 40_000 } }))!.pace).toBe("You thought for 8 seconds on average there, and 10 on your other moves. Give the big moments more time.");
  });
  it("reads well for one moment and for all of them", () => {
    expect(summaryOf(game({ moments: moments.slice(0, 1) }))!.text).toBe("There was 1 big moment. You got it right the first time.");
    expect(summaryOf(game({ moments: [{ ...moments[0], how: "later" }] }))!.text).toBe("There was 1 big moment. You found it with a second look.");
    expect(summaryOf(game({ moments: moments.slice(2) }))!.text).toBe("There was 1 big moment. You missed it.");
    expect(summaryOf(game({ moments: moments.slice(0, 2) }))!.text).toBe("There were 2 big moments. You got both right the first time.");
    expect(summaryOf(game({ moments: [moments[0], { ...moments[1], how: "later" }, moments[2]] }))!.text).toBe("There were 3 big moments. You got 1 right the first time, found 1 with a second look and missed 1.");
  });
  it("is nothing without big moments", () => {
    expect(summaryOf(game())).toBeNull();
  });
});

describe("over time", () => {
  const past = (n: number, how: "first" | "missed", ms: number, count = 2): PastGame[] =>
    Array.from({ length: n }, () => ({ at: 1, outcome: "won", game: game({ moments: Array.from({ length: count }, (_, i) => ({ at: i * 2, ms, how })) }) }));

  it("needs some moments first", () => {
    expect(trendOf(past(4, "first", 5000))).toBeNull();
    expect(trendOf([])).toBeNull();
  });
  it("counts your last ten games, against the ones before", () => {
    expect(trendOf(past(5, "first", 9000))).toBe("In your last 5 games you got 10 of 10 big moments right the first time (100%), after 9 seconds on average.");
    expect(trendOf([...past(10, "first", 9000), ...past(6, "missed", 3000)])).toBe(
      "In your last 10 games you got 20 of 20 big moments right the first time (100%), after 9 seconds on average. Before that it was 0%, after 3 seconds.",
    );
  });
});
