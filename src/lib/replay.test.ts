import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { LINES } from "@/data/training-lines";
import { START_FEN } from "./pgn";
import { replay } from "./replay";

const placement = (board: string[]) =>
  Array.from({ length: 8 }, (_, r) => board.slice((7 - r) * 8, (7 - r) * 8 + 8).map((p) => p || "1").join("").replace(/1+/g, (e) => String(e.length))).join("/");

/** Every position of a game must be the one chess.js reaches. */
function compare(sans: string[], fen = START_FEN) {
  const chess = new Chess(fen);
  let seen = 0;
  replay(sans, fen, (m, board) => {
    const real = chess.move(m.san);
    const at = (sq: number) => "abcdefgh"[sq % 8] + (Math.floor(sq / 8) + 1);
    if (placement(board) !== real.after.split(" ")[0]) throw new Error(`${seen + 1}. ${m.san}: ${placement(board)} is not ${real.after}`);
    expect([at(m.from), at(m.to), m.color, m.captured]).toEqual([real.from, real.to, real.color, real.captured]);
    seen++;
  });
  expect(seen).toBe(sans.length);
}

describe("replay", () => {
  it("reaches the same positions as chess.js in random games", () => {
    let seed = 11;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let g = 0; g < 60; g++) {
      const c = new Chess();
      for (let i = 0; i < 160 && !c.isGameOver(); i++) {
        const moves = c.moves();
        c.move(moves[Math.floor(random() * moves.length)]);
      }
      compare(c.history());
    }
  });
  it("and in every trainer line", () => LINES.forEach((l) => compare(l.sans)));
  it("knows a pinned piece can't be the one that moved", () => {
    compare(["Nd5"], "4k3/8/8/8/1b6/2N1N3/8/4K3 w - - 0 1"); // the knight on c3 is pinned, so chess.js doesn't write Ned5
  });
  it("takes en passant and promotes", () => {
    compare(["e4", "a6", "e5", "d5", "exd6", "a5", "dxc7", "a4", "cxb8=N", "Rxb8"]);
  });
  it("stops at a move that can't be", () => {
    expect(() => replay(["e4", "e5", "Ke5"], undefined, () => {})).toThrow();
  });
});
