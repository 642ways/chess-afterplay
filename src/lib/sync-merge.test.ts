import { describe, expect, test } from "vitest";
import type { BotGame } from "./bot-game";
import type { PastGame } from "./bot-record";
import type { Checked } from "./habits";
import type { PackedReview } from "./review-pack";
import { KEEP } from "./saved-reviews";
import { baseOf, EMPTY, merge, readBundle, same, type Bundle } from "./sync-merge";
import { record, recordedAt, type TrainLine } from "./trainer";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 29);
const b = (part: Partial<Bundle>): Bundle => ({ ...EMPTY, ...part });
const own = (id: string, name = id): TrainLine => ({ id, opening: "Your lines", name, side: "w", sans: ["e4", "e5"], notes: {}, plan: "", own: true });
const check = (id: string, v?: number): Checked => {
  const none = { moves: 1, slips: 0 };
  return { id, accuracy: 80, letGo: false, phases: { opening: none, middlegame: none, endgame: none }, slips: [], v };
};
const past = (id: string, at: number) => ({ at, outcome: "won", game: { id } }) as unknown as PastGame;

describe("two devices", () => {
  test("a new device gets everything, and keeps what it had", () => {
    const m = merge(EMPTY, b({ plans: { a: true } }), b({ plans: { b: false }, own: { x: own("x") }, names: { me: "chesscom:ann" } }));
    expect(m).toEqual(b({ plans: { a: true, b: false }, own: { x: own("x") }, names: { me: "chesscom:ann" } }));
  });

  test("what changed on one side counts, on both sides at once too", () => {
    const base = b({ plans: { a: false, b: false, c: true } });
    const m = merge(base, b({ plans: { a: true, b: false, c: true } }), b({ plans: { a: false, b: true, c: false } }));
    expect(m.plans).toEqual({ a: true, b: true, c: false });
  });

  test("a removed line stays removed, on either side; a changed one is kept", () => {
    const base = b({ own: { x: own("x"), y: own("y"), z: own("z") } });
    const m = merge(base, b({ own: { y: own("y"), z: own("z") } }), b({ own: { x: own("x"), z: own("z", "new name") } }));
    expect(Object.keys(m.own)).toEqual(["z"]);
    expect(m.own.z.name).toBe("new name");
    expect(Object.keys(merge(base, b({}), b({ own: { x: own("x", "renamed") } })).own)).toEqual(["x"]);
  });

  test("a line trained on both: the last time you played it counts, also when that was a mistake", () => {
    const start = record({}, "l", true, NOW - 10 * DAY);
    const clean = record(start, "l", true, NOW - 2 * DAY);
    const miss = record(start, "l", false, NOW - DAY);
    expect([recordedAt(clean.l), recordedAt(miss.l)]).toEqual([NOW - 2 * DAY, NOW - DAY]);
    for (const [x, y] of [[clean, miss], [miss, clean]]) expect(merge(b({ progress: start }), b({ progress: x }), b({ progress: y })).progress).toEqual(miss);
  });

  test("checks and bot games are never lost, even when this browser lost them", () => {
    const there = b({ checks: { g: check("g", 2) }, bots: { p: past("p", 1) } });
    expect(merge(there, EMPTY, there)).toEqual(there);
    expect(merge(EMPTY, b({ checks: { g: check("g", 3) } }), there).checks.g.v).toBe(3);
    expect(merge(EMPTY, b({ checks: { g: check("g") } }), there).checks.g.v).toBe(2);
    const plans = { ...check("g", 2), mid: { plans: [] } }; // checked again, for the plans
    expect(merge(EMPTY, there, b({ checks: { g: plans } })).checks.g.mid).toEqual({ plans: [] });
  });

  test("the look: your last choice counts, and an older device can't remove it", () => {
    const look = (board: "blue" | "brown" | "gray", at?: number) => b({ look: { look: { theme: "dark", board, sound: true, ...(at && { at }) } } });
    const board = (m: Bundle) => m.look.look.board;
    expect(board(merge(look("blue", 1), look("brown", 5), look("gray", 3)))).toBe("brown");
    expect(board(merge(look("blue", 1), look("brown", 3), look("gray", 5)))).toBe("gray");
    expect(board(merge(EMPTY, look("brown"), look("gray")))).toBe("gray"); // chosen before choices had a time: the saved one
    expect(board(merge(look("blue", 1), look("blue", 1), EMPTY))).toBe("blue");
  });

  describe("the bot game you are in", () => {
    const play = (id: number, moves: number, at?: number, o: Partial<BotGame> = {}) =>
      b({ game: { now: { id, elo: 1200, you: "w", sans: Array.from({ length: moves }, () => "x"), resigned: false, coach: true, ...(at && { at }), ...o } } });
    const both = (was: Bundle, x: Bundle, y: Bundle) => {
      const [one, two] = [merge(was, x, y).game.now, merge(was, y, x).game.now];
      expect(two).toEqual(one); // whichever device asks
      return one;
    };
    const was = play(1, 10, 100);

    test("goes on where you played last, also when the other device's clock ran", () => {
      expect(both(was, play(1, 10, 100, { clock: { base: 9, inc: 0, w: 5, b: 9 } }), play(1, 20, 300)).sans).toHaveLength(20);
      expect(both(was, play(1, 10, 100, { clock: { base: 9, inc: 0, w: 5, b: 9 } }), play(1, 8, 300)).sans).toHaveLength(8); // taken back
    });
    test("a move on an old board doesn't undo the ones on the other device", () => {
      expect(both(was, play(1, 12, 900), play(1, 20, 300)).sans).toHaveLength(20);
    });
    test("a newer game replaces it, and an older device can't remove it", () => {
      expect(both(was, play(2, 2, 900), play(1, 20, 300)).id).toBe(2);
      expect(merge(was, was, EMPTY).game.now.id).toBe(1);
    });
    test("resigning counts", () => {
      expect(both(was, was, play(1, 10, 300, { resigned: true })).resigned).toBe(true);
    });
  });

  describe("reviews", () => {
    const pack = (at: number, depth = 16, evals = ["0"]) => ({ at, depth, evals }) as PackedReview;
    test("the newest ones stay, from both devices", () => {
      const some = (from: number) => Object.fromEntries(Array.from({ length: KEEP }, (_, i) => [`r${from + i}`, pack(from + i)]));
      const { reviews } = merge(EMPTY, b({ reviews: some(0) }), b({ reviews: some(KEEP - 3) }));
      expect(Object.keys(reviews)).toHaveLength(KEEP);
      expect(Object.values(reviews).every((r) => r.at >= KEEP - 3)).toBe(true);
    });
    test("of the same game, the deeper one stays; otherwise both devices choose the same", () => {
      const pick = (x: PackedReview, y: PackedReview) => {
        const [one, two] = [merge(EMPTY, b({ reviews: { g: x } }), b({ reviews: { g: y } })).reviews.g, merge(EMPTY, b({ reviews: { g: y } }), b({ reviews: { g: x } })).reviews.g];
        expect(two).toEqual(one);
        return one;
      };
      expect(pick(pack(9, 12), pack(1, 20)).depth).toBe(20);
      expect(pick(pack(9), pack(1)).at).toBe(9);
      pick(pack(5, 16, ["10"]), pack(5, 16, ["12"]));
    });
    test("damaged ones are left out", () => {
      expect(readBundle({ reviews: { a: { at: 1 } }, game: { now: { id: 1 } } })).toEqual(EMPTY);
    });
  });

  test("the newest 200 bot games stay", () => {
    const some = (from: number) => Object.fromEntries(Array.from({ length: 150 }, (_, i) => [`g${from + i}`, past(`g${from + i}`, from + i)]));
    const { bots } = merge(EMPTY, b({ bots: some(0) }), b({ bots: some(150) }));
    expect(Object.keys(bots).length).toBe(200);
    expect(bots.g299 && !bots.g99).toBe(true);
  });

  test("it doesn't matter which device saves first", () => {
    const base = b({ plans: { a: false }, own: { x: own("x") }, progress: record({}, "l", true, NOW - 9 * DAY) });
    const one = b({ plans: { a: true, n: true }, progress: record(base.progress, "l", true, NOW - 3 * DAY) });
    const two = b({ plans: { a: false, k: false }, own: { x: own("x"), y: own("y") }, progress: record(base.progress, "l", false, NOW - DAY) });
    const first = merge(baseOf(base), two, merge(baseOf(base), one, base));
    const second = merge(baseOf(base), one, merge(baseOf(base), two, base));
    expect(same(first, second)).toBe(true);
    expect(Object.keys(first.own)).toEqual(["y"]);
    expect(same(first, one)).toBe(false);
    // And once both have it, nothing changes any more.
    expect(merge(baseOf(first), first, second)).toEqual(first);
  });
});

describe("reading an online copy", () => {
  test("keeps what it understands", () => {
    const good = b({ progress: { l: { level: 1, due: 5 } }, own: { x: own("x") }, plans: { a: true }, checks: { g: check("g", 3) }, names: { me: "chesscom:ann" }, look: { look: { theme: "light", board: "gray", sound: false, at: 7 } } });
    expect(readBundle(JSON.parse(JSON.stringify(good)))).toEqual(good);
  });

  test("and drops the rest", () => {
    for (const bad of [null, 5, "x", [], { progress: [], own: 5, plans: null, bots: { a: 1 }, checks: "no", names: { me: 5, habits: "x", other: "chesscom:a" }, look: { look: 5, other: {} } }]) expect(readBundle(bad)).toEqual(EMPTY);
    expect(readBundle({ own: { x: { ...own("x"), sans: ["Ke4"] } }, more: 1 })).toEqual(EMPTY);
  });
});
