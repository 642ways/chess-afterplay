import { beforeAll, describe, expect, it } from "vitest";
import { ENDINGS } from "@/data/endings";
import { endFinding, endOf, endRows, kindOf, lacksEnds, lostEnds, type EndPart } from "./end-habits";
import { checkGame, type Checked, type HabitGame } from "./habits";
import { loadOpenings } from "./openings";
import { cp, fakeReview, type FakePosition } from "./test-helpers";

beforeAll(loadOpenings);

const setup = (fen: string, moves: string) => `[SetUp "1"]\n[FEN "${fen}"]\n\n${moves} *`;
/** Rooks on the board; Black's king and rook wait. */
const ROOKS = "4r1k1/5ppp/8/8/8/P7/1P3PPP/4R1K1 w - - 0 30";
const WAIT = "30. Rc1 Kf8 31. Kf1 Kg8 32. Kg1 Kf8 33. Kf1 Kg8";
const scores = (at: Record<number, number>, n: number, best: Record<number, string> = {}) => {
  let now = 0;
  const out: Record<number, FakePosition> = {};
  for (let i = 0; i <= n; i++) {
    now = at[i] ?? now;
    out[i] = { score: cp(now), ...(best[i] && { best: best[i] }) };
  }
  return out;
};

describe("kindOf", () => {
  it("tells endgames apart by the pieces that are left", () => {
    expect(kindOf("4k3/5ppp/8/8/8/8/5PPP/4K3 w - - 0 1")).toBe("pawn");
    expect(kindOf(ROOKS)).toBe("rook");
    expect(kindOf("2b1k3/5ppp/8/8/8/8/5PPP/2N1K3 w - - 0 1")).toBe("minor");
    expect(kindOf("3qk3/5ppp/8/8/8/8/5PPP/3QK3 w - - 0 1")).toBe("queen");
    expect(kindOf("r1b1k3/5ppp/8/8/8/8/5PPP/R1N1K3 w - - 0 1")).toBe("mixed");
    expect(kindOf("4k3/5ppp/8/8/8/8/5PPP/R3K3 w - - 0 1")).toBe("mixed"); // a rook against pawns is no rook ending
    expect(kindOf("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1")).toBeNull();
  });
});

describe("endOf", () => {
  it("says how you stood at the start and how it ended", () => {
    const won = fakeReview(setup(ROOKS, WAIT), scores({ 0: 400 }, 8));
    expect(endOf(won, "w", "win")).toEqual([{ kind: "rook", ply: 1, was: "won", now: "won" }]);
    expect(endOf(won, "b", "loss")).toEqual([{ kind: "rook", ply: 1, was: "lost", now: "lost" }]);
    expect(endOf(won, "w", "draw")).toEqual([{ kind: "rook", ply: 1, was: "won", now: "even" }]);
  });

  it("remembers the move that let it go", () => {
    const r = fakeReview(setup(ROOKS, WAIT), scores({ 0: 400, 3: 0 }, 8, { 2: "b2b4" }));
    expect(endOf(r, "w", "draw")).toEqual([{ kind: "rook", ply: 1, was: "won", now: "even", slip: { ply: 3, san: "Kf1", lost: expect.any(Number) } }]);
  });

  it("follows one endgame into the next", () => {
    const r = fakeReview(setup(ROOKS, "30. Kf1 Kf8 31. b4 Rxe1+ 32. Kxe1 Ke7 33. Kd2 Kd6 34. Kd3 Kd5"), scores({ 0: 0, 5: 500 }, 10));
    expect(endOf(r, "w", "win")).toEqual([
      { kind: "rook", ply: 1, was: "even", now: "won" },
      { kind: "pawn", ply: 6, was: "won", now: "won" },
    ]);
  });

  it("doesn't count the middle of a trade as an endgame of its own", () => {
    // Rooks and knights; the knights come off, for a moment only one is left.
    const fen = "4r1k1/5ppp/8/3p4/4n3/2N5/1P3PPP/3R2K1 w - - 0 30";
    const r = fakeReview(setup(fen, "30. f3 Kf8 31. Kf1 Kg8 32. Nxe4 dxe4 33. fxe4 Rxe4 34. h3 h6 35. Kf2 Kh7 36. Rd2 Kg6"), scores({}, 14));
    expect(endOf(r, "w", "draw").map((p) => p.kind)).toEqual(["mixed", "rook"]);
    const back = fakeReview(setup(ROOKS, "30. Rxe8# *").replace("30. Rxe8# * *", "30. Kf1 Kf8 31. Rxe8+ Kxe8 32. Ke2 Ke7 33. Kd3 Kd6"), scores({}, 8));
    expect(endOf(back, "w", "draw").map((p) => p.kind)).toEqual(["pawn"]); // two moves with rooks were no rook ending
  });

  it("has none for a game that never got there", () => {
    expect(endOf(fakeReview("1. e4 e5 2. Nf3 Nc6 *"), "w", "win")).toEqual([]);
  });
});

const part = (kind: EndPart["kind"], was: EndPart["was"], now: EndPart["now"], lost = 40): EndPart => ({ kind, ply: 61, was, now, ...(was !== now && { slip: { ply: 71, san: "Kd2", lost } }) });
const checked = (id: string, end?: EndPart[]): Checked => ({ id, accuracy: 80, letGo: false, phases: { opening: { moves: 1, slips: 0 }, middlegame: { moves: 1, slips: 0 }, endgame: { moves: 1, slips: 0 } }, slips: [], v: 3, end });
const game = (id: string) => ({ id, playedAt: Number(id), color: "w" }) as HabitGame;

describe("endRows", () => {
  it("counts what you made of each kind, the one that costs you most first", () => {
    const rows = endRows([
      checked("1", [part("rook", "won", "even"), part("pawn", "even", "even")]),
      checked("2", [part("rook", "won", "won")]),
      checked("3", [part("rook", "even", "lost")]),
      checked("4", [part("pawn", "lost", "even")]),
      checked("5"),
    ]);
    expect(rows).toEqual([
      expect.objectContaining({ kind: "rook", games: 3, won: { of: 2, ok: 1 }, even: { of: 1, ok: 0 }, lost: { of: 0, ok: 0 } }),
      expect.objectContaining({ kind: "pawn", games: 2, won: { of: 0, ok: 0 }, even: { of: 1, ok: 1 }, lost: { of: 1, ok: 1 } }),
    ]);
  });
  it("links every kind to an endgame that exists in the trainer", () => {
    const rows = endRows((["rook", "pawn", "minor", "queen", "mixed"] as const).map((k, i) => checked(String(i), [part(k, "won", "even")])));
    for (const { link } of rows) if (link) expect(ENDINGS.map((e) => e.id)).toContain(link.href.split("#e=")[1]);
    expect(rows.filter((r) => r.link).length).toBe(4);
  });
});

describe("endFinding", () => {
  const many = (n: number, p: EndPart) => Array.from({ length: n }, (_, i) => checked(`${p.kind}${p.was}${p.now}${i}`, [p]));
  it("names the endgame you let slip most", () => {
    const f = endFinding([...many(5, part("rook", "won", "even")), ...many(3, part("rook", "won", "won")), ...many(4, part("pawn", "won", "won"))])!;
    expect(f.title).toBe("Won rook endings slip away");
    expect(f.text).toContain("You were winning 8 rook endings and let 5 of them go.");
    expect(f.link!.href).toContain("/endgame#e=");
  });
  it("also sees even ones you lose", () => {
    expect(endFinding([...many(5, part("pawn", "even", "lost")), ...many(4, part("pawn", "even", "even"))])!.title).toBe("You lose even pawn endings");
  });
  it("needs enough of them", () => {
    expect(endFinding(many(3, part("rook", "won", "even")))).toBeNull();
    expect(endFinding([...many(2, part("rook", "won", "even")), ...many(20, part("rook", "won", "won"))])).toBeNull();
  });
});

it("lists the endgames that cost the most, one from each game", () => {
  const list = lostEnds([game("1"), game("2"), game("3")], [checked("1", [part("rook", "won", "even", 30), part("pawn", "even", "lost", 45)]), checked("2", [part("rook", "won", "lost", 80)]), checked("3", [part("rook", "won", "won")])], 5);
  expect(list.map((l) => [l.game.id, l.part.kind])).toEqual([["2", "rook"], ["1", "pawn"]]);
});

it("knows which checks were made before endgames were looked at", () => {
  const r = fakeReview("1. e4 e5 *");
  expect(lacksEnds(checkGame(r, "w", "win", "x"))).toBe(true);
  expect(lacksEnds(checked("1", []))).toBe(false);
});
