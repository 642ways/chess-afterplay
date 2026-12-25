import { describe, expect, it } from "vitest";
import { clockText, thinkTime, TIMES } from "./bot-clock";
import { START_FEN } from "./position";

const MIDDLE = "r2q1rk1/pp2bppp/2n1bn2/3p4/3N4/2N1B3/PPP1BPPP/R2Q1RK1 w - - 0 11";
const base = { fen: MIDDLE, takesBack: false, left: 600_000, inc: 0, random: () => 0.5 };

describe("how long the bot thinks", () => {
  it("is quick in the opening and when it takes back, and longer in a full middlegame", () => {
    const middle = thinkTime(base);
    expect(thinkTime({ ...base, fen: START_FEN })).toBeLessThan(middle / 2);
    expect(thinkTime({ ...base, takesBack: true })).toBeLessThan(middle / 2);
    expect(middle).toBeGreaterThan(5000);
  });

  it("is quick with only one move to choose from", () => {
    const forced = "7k/8/8/8/8/8/5PPr/6K1 w - - 0 40"; // Kxh2, Kf1 or f4… all legal; the next one has a single move
    const single = "k7/8/8/8/8/8/6q1/7K w - - 0 40"; // the king can only take the queen
    expect(thinkTime({ ...base, fen: single })).toBeLessThan(thinkTime({ ...base, fen: forced }));
  });

  it("speeds up as its time runs out, and never takes longer than it has", () => {
    expect(thinkTime({ ...base, left: 20_000 })).toBeLessThan(2000);
    expect(thinkTime({ ...base, left: 300 })).toBe(300);
    expect(thinkTime({ ...base, left: 5_000_000, random: () => 0.999 })).toBeLessThanOrEqual(20_000);
  });

  it("varies", () => {
    expect(thinkTime({ ...base, random: () => 0 })).toBeLessThan(thinkTime({ ...base, random: () => 0.99 }));
  });

  it("leaves enough time for a long game", () => {
    for (const { id, base: total, inc } of TIMES) {
      if (!total) continue;
      let left = total;
      for (let i = 0; i < 60; i++) left += inc - thinkTime({ ...base, left, inc });
      expect(left, id).toBeGreaterThan(20_000);
      expect(left, id).toBeLessThan(total);
    }
  });
});

describe("the clock's text", () => {
  it("shows minutes and seconds, and tenths at the end", () => {
    expect(clockText(600_000)).toBe("10:00");
    expect(clockText(599_100)).toBe("10:00"); // counts down like a real one: 9:59 once that second is over
    expect(clockText(65_000)).toBe("1:05");
    expect(clockText(9_440)).toBe("0:09.4");
    expect(clockText(0)).toBe("0:00.0");
    expect(clockText(-50)).toBe("0:00.0");
  });
});
