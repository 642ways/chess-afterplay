import { describe, expect, test } from "vitest";
import { parsePgn } from "./pgn";
import {
  allowedCastling,
  checkPosition,
  EMPTY_PLACEMENT,
  linePgn,
  readPlacement,
  setupFromFen,
  setupToFen,
  START_FEN,
  writePlacement,
} from "./position";

describe("checkPosition", () => {
  test("accepts the start and a full FEN unchanged", () => {
    expect(checkPosition(START_FEN)).toEqual({ ok: true, fen: START_FEN });
    const enPassant = "rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3";
    expect(checkPosition(enPassant)).toEqual({ ok: true, fen: enPassant });
  });

  test("an en passant square no pawn can use is left out (the standard form)", () => {
    const r = checkPosition("rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq c6 0 2");
    expect(r).toEqual({ ok: true, fen: "rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2" });
  });

  test("fills in missing fields and tidies spaces", () => {
    expect(checkPosition("  4k3/8/8/8/8/8/4P3/4K3  ")).toEqual({ ok: true, fen: "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1" });
    expect(checkPosition("4k3/8/8/8/8/8/4P3/4K3 b")).toEqual({ ok: true, fen: "4k3/8/8/8/8/8/4P3/4K3 b - - 0 1" });
  });

  test("drops castling rights the pieces no longer allow", () => {
    // White's h1 rook is gone, Black's king has moved.
    const r = checkPosition("r4k1r/8/8/8/8/8/8/R3K3 w KQkq - 0 1");
    expect(r).toEqual({ ok: true, fen: "r4k1r/8/8/8/8/8/8/R3K3 w Q - 0 1" });
  });

  test.each([
    ["", "Paste a FEN first."],
    ["8/8/8/8/8/8/8/8 w - - 0 1", "White needs a king."],
    ["4k3/8/8/8/8/8/8/8 w - - 0 1", "White needs a king."],
    ["4K3/8/8/8/8/8/8/8 w - - 0 1", "Black needs a king."],
    ["kk6/8/8/8/8/8/8/4K3 w - - 0 1", "Black can only have one king."],
    ["4k3/8/8/8/8/8/8/4K2P w - - 0 1", "Pawns can't stand on the first or last rank."],
    ["4k3/8/8/8/8/8/8/4K3 x - - 0 1", "The side to move must be w (White) or b (Black)."],
    ["4k2R/8/8/8/8/8/8/4K3 w - - 0 1", "Black is in check, but it's not Black's turn. Change the side to move or the pieces."],
    ["4k3/8/8/8/8/8/PPPPPPPP/PPPPK3 w - - 0 1", "Pawns can't stand on the first or last rank."],
    ["4k3/8/8/8/PPPPPPPP/P7/8/4K3 w - - 0 1", "White has more than 8 pawns."],
    ["hello", "This isn't a valid FEN. It should look like the one shown under the board."],
  ])("refuses %j: %s", (fen, error) => {
    expect(checkPosition(fen)).toEqual({ ok: false, error });
  });

  test("a check against the side to move is fine", () => {
    expect(checkPosition("4k2R/8/8/8/8/8/8/4K3 b - - 0 1").ok).toBe(true);
  });
});

describe("piece editor", () => {
  test("placement reads and writes back exactly", () => {
    for (const fen of [START_FEN, "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 6 5", `${EMPTY_PLACEMENT} w - - 0 1`]) {
      const p = fen.split(" ")[0];
      expect(writePlacement(readPlacement(p))).toBe(p);
    }
    expect(readPlacement(START_FEN.split(" ")[0]).e1).toBe("wK");
  });

  test("setup round-trips a FEN, keeping only castling the pieces allow", () => {
    expect(setupToFen(setupFromFen(START_FEN))).toBe(START_FEN);
    const s = setupFromFen(START_FEN);
    delete s.placement.h1;
    s.turn = "b";
    expect(setupToFen(s)).toBe("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBN1 b Qkq - 0 1");
    expect(allowedCastling(s.placement)).toEqual({ K: false, Q: true, k: true, q: true });
  });
});

describe("linePgn", () => {
  test("from the start: reviewable as an ordinary game", () => {
    const g = parsePgn(linePgn(START_FEN, ["e4", "e5", "Nf3"]));
    expect(g.moves.map((m) => m.san)).toEqual(["e4", "e5", "Nf3"]);
    expect(g.startFen).toBe(START_FEN);
  });

  test("from a set-up position: the FEN travels with it", () => {
    const fen = "4k3/8/8/8/8/8/4P3/4K3 b - - 0 1";
    const g = parsePgn(linePgn(fen, ["Kd7", "e4"]));
    expect(g.startFen).toBe(fen);
    expect(g.moves.map((m) => m.san)).toEqual(["Kd7", "e4"]);
  });
});
