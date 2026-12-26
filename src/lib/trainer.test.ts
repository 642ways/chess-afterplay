import { beforeAll, describe, expect, test } from "vitest";
import { LINES } from "@/data/training-lines";
import { loadOpenings, openingName } from "./openings";
import {
  answer, askHelp, dueLines, fenAt, isMyTurn, lineMoves, matches, moveLabel, movesText, otherLine, playReply, readOwnLines, readProgress, readUserLine, record, sectionOf, startDrill, statusText,
  type Drill, type Progress, type TrainLine,
} from "./trainer";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 22, 12);

const white: TrainLine = { id: "w", opening: "Test", name: "White line", side: "w", sans: ["e4", "e5", "Nf3", "Nc6", "Bc4"], notes: {}, plan: "" };
const black: TrainLine = { id: "b", opening: "Test", name: "Black line", side: "b", sans: ["e4", "c5", "Nf3", "d6"], notes: {}, plan: "" };

/** Plays a whole line without mistakes. */
function playThrough(line: TrainLine, d: Drill): Drill {
  while (!d.done) d = isMyTurn(line, d) ? answer(line, d, lineMoves(line.sans)[d.at].uci) : playReply(line, d);
  return d;
}

describe("drill", () => {
  test("as White you move first; as Black the opponent does", () => {
    expect(isMyTurn(white, startDrill("test"))).toBe(true);
    expect(isMyTurn(black, startDrill("test"))).toBe(false);
  });

  test("the right move steps forward and hands over to the opponent", () => {
    const d = answer(white, startDrill("test"), "e2e4");
    expect(d).toMatchObject({ at: 1, wrong: null, missed: [] });
    expect(isMyTurn(white, d)).toBe(false);
    expect(playReply(white, d).at).toBe(2);
  });

  test("a wrong move stays put and counts as missed once", () => {
    let d = answer(white, startDrill("test"), "d2d4");
    expect(d).toMatchObject({ at: 0, wrong: "d4", missed: [0], help: 0 });
    d = answer(white, d, "c2c4");
    expect(d.missed).toEqual([0]);
  });

  test("after two wrong moves the answer is shown", () => {
    let d = answer(white, startDrill("test"), "d2d4");
    d = answer(white, d, "c2c4");
    expect(d.help).toBe(2);
  });

  test("help is cleared for the next move, the miss is kept", () => {
    let d = answer(white, startDrill("test"), "d2d4");
    d = answer(white, d, "e2e4");
    expect(d).toMatchObject({ at: 1, wrong: null, help: 0, missed: [0] });
  });

  test("asking for a hint or the answer counts as a miss", () => {
    expect(askHelp(startDrill("test"), 1)).toMatchObject({ help: 1, missed: [0] });
    expect(askHelp(askHelp(startDrill("test"), 1), 2)).toMatchObject({ help: 2, missed: [0] });
  });

  test("learning mode never counts misses", () => {
    expect(answer(white, startDrill("learn"), "d2d4").missed).toEqual([]);
  });

  test("the last move finishes the line, for either side", () => {
    expect(playThrough(white, startDrill("test"))).toMatchObject({ done: true, at: 5, missed: [] });
    expect(playThrough(black, startDrill("test"))).toMatchObject({ done: true, at: 4, missed: [] });
  });

  test("an illegal move changes nothing", () => {
    const d = startDrill("test");
    expect(answer(white, d, "e2e5")).toBe(d);
  });
});

describe("movesText", () => {
  test("numbers the moves, and marks where it was cut", () => {
    expect(movesText(["e4", "e5", "Nf3"])).toBe("1. e4 e5 2. Nf3");
    expect(movesText(["e4", "e5", "Nf3"], 2)).toBe("1. e4 e5…");
  });
});

describe("moves from another position", () => {
  // White has just played, so Black moves first, and it is move 12.
  const start = "4k3/8/8/8/8/8/4P3/4K3 b - - 0 12";

  test("are played from there", () => {
    expect(lineMoves(["Ke7", "e4"], start).map((m) => m.color)).toEqual(["b", "w"]);
    expect(lineMoves(["Ke7", "e4"])).toEqual([]);
    expect(fenAt(["Ke7", "e4"], 0, start)).toBe(start);
    expect(fenAt(["Ke7", "e4"], 1, start)).toBe("8/4k3/8/8/8/8/4P3/4K3 w - - 1 13");
  });

  test("keep their numbers, also when Black moves first", () => {
    expect(movesText(["Ke7", "e4", "Kd6"], 9, start)).toBe("12... Ke7 13. e4 Kd6");
    expect(movesText(["e4", "Ke7"], 9, start.replace("b - - 0 12", "w - - 0 30"))).toBe("30. e4 Ke7");
    expect([0, 1, 2].map((i) => moveLabel(i))).toEqual(["1.", "", "2."]);
  });
});

describe("finding a line in the list", () => {
  test("sections go by the first move, seen from your side", () => {
    expect(sectionOf(white)).toBe("You play 1.e4");
    expect(sectionOf({ ...white, sans: ["Nf3", "d5"] })).toBe("Other first moves");
    expect(sectionOf(black)).toBe("Against 1.e4");
    expect(sectionOf({ ...black, sans: ["d4", "d5"] })).toBe("Against 1.d4");
    expect(sectionOf({ ...black, sans: ["c4", "e5"] })).toBe("Against other first moves");
    expect(sectionOf({ ...white, own: true })).toBe("Your lines");
  });

  test("search looks at the opening, the name and the moves, in any case", () => {
    const l = { ...white, opening: "Italian Game", name: "Quiet line" };
    for (const q of ["", "  ", "italian", "QUIET", "italian quiet", "e4 e5 Nf3", "1. e4 e5"]) expect(matches(l, q)).toBe(true);
    for (const q of ["sicilian", "italian sharp", "d4 d5"]) expect(matches(l, q)).toBe(false);
  });

  test("search ignores accents, so Grunfeld finds Grünfeld", () => {
    expect(matches({ ...white, opening: "Grünfeld Defense" }, "grunfeld")).toBe(true);
  });
});

describe("otherLine", () => {
  test("recognises a move that belongs to another line from the same position", () => {
    const ruy: TrainLine = { ...white, id: "ruy", name: "Ruy", sans: ["e4", "e5", "Nf3", "Nc6", "Bb5"] };
    expect(otherLine([white, ruy, black], white, 4, "f1b5")?.id).toBe("ruy");
    expect(otherLine([white, ruy, black], white, 4, "d2d4")).toBeUndefined();
  });

  test("ignores lines played from the other side", () => {
    const asBlack: TrainLine = { ...white, id: "x", side: "b", sans: ["d4", "d5"] };
    expect(otherLine([white, asBlack], white, 0, "d2d4")).toBeUndefined();
  });
});

describe("scheduling", () => {
  /** Clean runs, each on the day the line is due. Returns the gaps in days. */
  function gaps(runs: number): number[] {
    let p: Progress = {};
    let now = NOW;
    return Array.from({ length: runs }, () => {
      p = record(p, "w", true, now);
      const gap = (p.w.due - now) / DAY;
      now = p.w.due;
      return gap;
    });
  }

  test("clean runs come back after longer and longer gaps, up to 60 days", () => {
    expect(gaps(8)).toEqual([1, 3, 7, 14, 30, 60, 60, 60]);
  });

  test("playing a line again before it's due doesn't push the review back", () => {
    const p = record({}, "w", true, NOW);
    expect(record(p, "w", true, NOW + 60_000)).toEqual(p);
  });

  test("a mistake before it's due brings it back now", () => {
    const p = record({}, "w", true, NOW);
    expect(record(p, "w", false, NOW + 60_000).w).toEqual({ level: 0, due: NOW + 60_000 });
  });

  test("a line with a mistake is due again straight away and starts over", () => {
    let p = record({}, "w", true, NOW);
    p = record(p, "w", true, NOW);
    p = record(p, "w", false, NOW);
    expect(p.w.due).toBe(NOW);
    expect(record(p, "w", true, NOW).w.due).toBe(NOW + DAY);
  });

  test("due lines: only ones already trained, longest overdue first", () => {
    const p = { w: { level: 1, due: NOW - DAY }, b: { level: 1, due: NOW - 2 * DAY } };
    expect(dueLines([white, black], p, NOW).map((l) => l.id)).toEqual(["b", "w"]);
    expect(dueLines([white, black], { w: { level: 1, due: NOW + DAY } }, NOW)).toEqual([]);
  });

  test("a line trained in the evening is due the next morning", () => {
    const p = record({}, "w", true, NOW);
    expect(dueLines([white], p, NOW + 14 * 3_600_000).map((l) => l.id)).toEqual(["w"]);
    expect(statusText(p.w, NOW + 14 * 3_600_000)).toBe("Review now");
  });

  test("status in words", () => {
    expect(statusText(undefined, NOW)).toBe("New");
    expect(statusText({ level: 0, due: NOW }, NOW)).toBe("Review now");
    expect(statusText({ level: 1, due: NOW + DAY }, NOW)).toBe("Review tomorrow");
    expect(statusText({ level: 2, due: NOW + 3 * DAY }, NOW)).toBe("Review in 3 days");
  });
});

describe("your own lines", () => {
  test("reads moves with or without numbers, comments and headers", () => {
    const sans = ["e4", "e5", "Nf3"];
    expect(readUserLine("1. e4 e5 2. Nf3")).toEqual({ ok: true, sans });
    expect(readUserLine("e4 e5 Nf3")).toEqual({ ok: true, sans });
    expect(readUserLine('[White "A"]\n\n1. e4 {best} e5 2. Nf3 *')).toEqual({ ok: true, sans });
  });

  test("says what is wrong", () => {
    expect(readUserLine("  ")).toMatchObject({ ok: false, error: expect.stringMatching(/moves/i) });
    expect(readUserLine("1. e4 e5 2. Ke3")).toMatchObject({ ok: false });
    expect(readUserLine('[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"]\n\n1. e4')).toMatchObject({
      ok: false,
      error: expect.stringMatching(/starting position/i),
    });
  });

  test("a whole game is cut to its first 20 moves", () => {
    const shuffle = Array.from({ length: 15 }, () => "Nf3 Nf6 Ng1 Ng8").join(" ");
    const r = readUserLine(shuffle);
    expect(r.ok && r.sans.length).toBe(40);
  });
});

describe("saved data", () => {
  test("damaged storage reads as empty instead of breaking the page", () => {
    for (const raw of [null, "", "{", "[]", "5", '{"w":{"level":"x"}}']) expect(readProgress(raw)).toEqual({});
    for (const raw of [null, "", "{", "{}", '[{"id":1}]']) expect(readOwnLines(raw)).toEqual([]);
  });

  test("good data survives, bad entries are dropped", () => {
    expect(readProgress('{"w":{"level":2,"due":5},"b":null}')).toEqual({ w: { level: 2, due: 5 } });
    const own = { ...white, own: true };
    expect(readOwnLines(JSON.stringify([own, { ...own, id: "bad", sans: ["e4", "Ke3"] }]))).toEqual([own]);
  });

  test("a line can begin from another position, if that one is possible", () => {
    const own = { ...white, own: true, sans: [], startFen: "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1" };
    expect(readOwnLines(JSON.stringify([own]))).toEqual([own]);
    for (const startFen of ["", "x", 5, null, "8/8/8/8/8/8/8/8 w - - 0 1", "4k3/8/8/8/8/8/4P3/4K3"]) expect(readOwnLines(JSON.stringify([{ ...own, startFen }]))).toEqual([]);
    expect(readOwnLines(JSON.stringify([{ ...own, startFen: undefined }]))).toEqual([]);
  });
});

describe("built-in lines", () => {
  beforeAll(loadOpenings);

  test("no line is just the beginning of another", () => {
    const keys = LINES.map((l) => `${l.side} ${l.sans.join(" ")} `);
    expect(keys.filter((k, i) => keys.some((o, j) => i !== j && o.startsWith(k)))).toEqual([]);
  });

  test("ids are unique, and both colours have several openings", () => {
    expect(new Set(LINES.map((l) => l.id)).size).toBe(LINES.length);
    for (const side of ["w", "b"]) expect(new Set(LINES.filter((l) => l.side === side).map((l) => l.opening)).size).toBeGreaterThanOrEqual(4);
  });

  test.each(LINES.map((l) => [l.id, l] as const))("%s: legal, ends on your move, explained", (_, l) => {
    const moves = lineMoves(l.sans);
    expect(moves.length).toBe(l.sans.length);
    expect(moves.length).toBeGreaterThanOrEqual(10);
    expect(moves.at(-1)!.color).toBe(l.side);
    expect(l.plan.length).toBeGreaterThan(40);
    expect(Object.keys(l.notes).length).toBeGreaterThanOrEqual(3);
    for (const i of Object.keys(l.notes)) expect(moves[Number(i)].color).toBe(l.side);
    // The opening book knows it by name somewhere past the first move.
    expect(moves.slice(1).some((m) => openingName(m.fen))).toBe(true);
  });
});
