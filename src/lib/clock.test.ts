import { describe, expect, it } from "vitest";
import { clockFindings, clockLeft, clockRows, moveTime, timeControl } from "./clock";
import { readGames, type Checked, type HabitGame, type Slip } from "./habits";
import { loadOpenings } from "./openings";
import { parsePgn } from "./pgn";

await loadOpenings(); // readGames needs the book, also while tests are being set up

const hms = (s: number) => `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(Math.round((s % 60) * 10) / 10).padStart(2, "0")}`;

/** Knights going back and forth, so any clock can be put on any number of moves. White is you. */
function pgnWith(control: string, mine: number[], theirs: number[]): string {
  const loop = ["Nf3", "Nf6", "Ng1", "Ng8"];
  const moves = mine.flatMap((s, i) => [`${loop[(2 * i) % 4]} {[%clk ${hms(s)}]}`, `${loop[(2 * i + 1) % 4]} {[%clk ${hms(theirs[i])}]}`]);
  return `[White "Ann"]\n[Black "Bob"]\n[TimeControl "${control}"]\n\n${moves.join(" ")} *`;
}
const game = (id: string, control: string, mine: number[], theirs = mine): HabitGame =>
  readGames([{ id, url: "", white: "Ann", black: "Bob", result: "0-1", timeClass: "blitz", playedAt: 1, pgn: pgnWith(control, mine, theirs) }], "Ann")[0];

/** Clock after each move, from the seconds spent on each. */
const spend = (start: number, spent: number[]) => spent.map((_, i) => start - spent.slice(0, i + 1).reduce((a, b) => a + b, 0));
const slipAt = (move: number): Slip => ({ ply: 2 * move - 1, san: "Nf3", phase: "middlegame", kind: "quiet", lost: 20 });
const checkOf = (g: HabitGame, moves: number[]): Checked => ({
  id: g.id,
  accuracy: 80,
  letGo: false,
  slips: moves.map(slipAt),
  phases: { opening: { moves: 10, slips: 0 }, middlegame: { moves: 20, slips: moves.length }, endgame: { moves: 0, slips: 0 } },
});

describe("reading clocks from a PGN", () => {
  it("keeps the time left after each move, as chess.com and Lichess write it", () => {
    const g = parsePgn("1. e4 {[%clk 0:03:00]} 1... e5 {[%clk 0:02:58.1]} 2. Nf3 { [%eval 0.2] [%clk 1:00:05] } Nc6 *");
    expect(g.moves.map((m) => m.clock)).toEqual([180, 178.1, 3605, undefined]);
  });
});

describe("timeControl", () => {
  it("reads the start and the seconds added per move", () => {
    expect(timeControl(game("a", "180+2", [180]))).toEqual({ base: 180, inc: 2 });
    expect(timeControl(game("a", "600", [600]))).toEqual({ base: 600, inc: 0 });
  });
  it("has no answer for daily games or a missing one", () => {
    expect(timeControl(game("a", "1/86400", [60]))).toBeNull();
    expect(timeControl(game("a", "-", [60]))).toBeNull();
  });
});

describe("moveTime", () => {
  it("counts the time added per move", () => {
    const g = game("a", "180+2", [180, 172]);
    expect(moveTime(g, 3)).toEqual({ spent: 10, left: 180 }); // 180 to 172, plus the 2 added
  });
  it("is never below zero, and unknown on the first move", () => {
    const g = game("a", "180", [180, 181]);
    expect(moveTime(g, 3)?.spent).toBe(0);
    expect(moveTime(g, 1)).toBeNull();
  });
});

describe("clockRows", () => {
  // 180 seconds is 4.5 a move, so quick is under 2.25; low is under 18.
  const spent = [...new Array(10).fill(4), 1, 1, 10, 100, 20, 1, 1]; // moves 11 to 17
  const g = game("a", "180", spend(180, spent));

  it("sorts your moves after the tenth by the time you took and had", () => {
    expect(clockRows([g], [checkOf(g, [3, 11, 13, 16])])).toEqual({
      quick: { moves: 2, slips: 1 }, // 11, 12
      steady: { moves: 3, slips: 1 }, // 13, 14, 15
      low: { moves: 2, slips: 1 }, // 16 and 17 start with 7 and 6 seconds
    });
  });
  it("counts only games the engine has checked, and only those with a clock", () => {
    expect(clockRows([g], [])).toBeNull();
    const none = game("a", "1/86400", spend(180, spent));
    expect(clockRows([none], [checkOf(none, [11])])).toBeNull();
  });
});

describe("clockLeft", () => {
  it("compares your clock with theirs as the game goes on, in percent", () => {
    const list = Array.from({ length: 5 }, (_, i) => game(`g${i}`, "200", spend(200, new Array(20).fill(5)), spend(200, new Array(20).fill(2))));
    expect(clockLeft(list)).toEqual([
      { move: 10, games: 5, you: 75, them: 90 },
      { move: 20, games: 5, you: 50, them: 80 },
    ]);
  });
  it("needs five games that got that far", () => {
    expect(clockLeft([game("a", "200", spend(200, new Array(20).fill(5)))])).toEqual([]);
  });
});

describe("clockFindings", () => {
  const ids = (games: HabitGame[], checks: Checked[]) => clockFindings(games, checks).map((f) => f.id);
  const set = (spent: number[], slips: number[], n = 6) => {
    const games = Array.from({ length: n }, (_, i) => game(`g${i}`, "180", spend(180, spent)));
    return [games, games.map((g) => checkOf(g, slips))] as const;
  };
  const opening = new Array(10).fill(3);

  it("says you rush when quick moves with time to spare go wrong at least as often as slow ones", () => {
    const spent = [...opening, 1, 1, 1, 6, 6, 6, 6, 6, 6];
    const f = clockFindings(...set(spent, [11, 12, 15])).find((x) => x.id === "clock-rush");
    expect(f?.text).toContain("12 of your 18 mistakes");
    expect(ids(...set(spent, [11, 14, 15, 16, 17]))).not.toContain("clock-rush"); // slow moves are the worse ones
  });
  it("says the clock beats you when mistakes pile up at the end of it", () => {
    const spent = [...opening, ...new Array(8).fill(17), 1, 1, 1, 1, 1, 1];
    expect(ids(...set(spent, [12, 19, 20, 21]))).toContain("clock-low");
    expect(ids(...set(spent, [12, 13, 14, 19]))).not.toContain("clock-low");
  });
  it("says you start slowly when the first ten moves eat a third of your clock", () => {
    const slow = [...new Array(10).fill(7), 3, 3];
    expect(ids(set(slow, [], 8)[0] as HabitGame[], [])).toContain("clock-early");
    expect(ids(set(slow, [], 7)[0] as HabitGame[], [])).toEqual([]);
    expect(ids(set([...opening, 3, 3], [], 8)[0] as HabitGame[], [])).toEqual([]);
  });
  it("says nothing from a few games", () => {
    expect(ids(...set([...opening, 1, 1, 1, 6, 6, 6], [11, 12], 2))).toEqual([]);
  });
});
