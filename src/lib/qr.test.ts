import { describe, expect, test } from "vitest";
import { checkWords, QR_MAX, QR_SIZE, qrCode } from "./qr";

/** Reads the text back, the way the standard describes it and without the maker's own code. */
function read(dark: boolean[][]): { text: string; words: number[] } {
  const n = dark.length;
  const reserved = (r: number, c: number) =>
    (r < 9 && c < 9) || (r < 9 && c >= n - 8) || (r >= n - 8 && c < 9) || r === 6 || c === 6 || (Math.abs(r - 26) <= 2 && Math.abs(c - 26) <= 2);
  const bits: number[] = [];
  let up = true;
  for (let c = n - 1; c > 0; c -= 2) {
    if (c === 6) c--;
    for (const r of up ? [...dark.keys()].reverse() : dark.keys())
      for (const x of [c, c - 1]) if (!reserved(r, x)) bits.push(+(dark[r][x] !== ((r + x) % 2 === 0)));
    up = !up;
  }
  const num = (at: number, len: number) => parseInt(bits.slice(at, at + len).join(""), 2);
  expect(num(0, 4)).toBe(4);
  const text = new TextDecoder().decode(Uint8Array.from({ length: num(4, 8) }, (_, i) => num(12 + 8 * i, 8)));
  expect(bits.length).toBe(807); // version 4: 100 codewords and 7 spare bits
  return { text, words: Array.from({ length: 100 }, (_, i) => num(8 * i, 8)) };
}

describe("QR codes", () => {
  test("the check words match the worked example of the standard's tutorials", () => {
    expect(checkWords([32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17], 10)).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });

  test("the text reads back, at any length that fits", () => {
    for (const text of ["", "a", "https://chessafterplay.vercel.app/sync#ABCDEFGHJK0123456789011VW", "é♞", "x".repeat(QR_MAX)]) {
      const { text: back, words } = read(qrCode(text)!);
      expect(back).toBe(text);
      expect(words.slice(80)).toEqual(checkWords(words.slice(0, 80), 20));
    }
    expect(qrCode("x".repeat(QR_MAX + 1))).toBeNull();
  });

  test("has what a camera looks for", () => {
    const q = qrCode("https://chessafterplay.vercel.app")!;
    const row = (y: number, from: number, len: number) => q[y].slice(from, from + len).map(Number).join("");
    expect(q.length).toBe(QR_SIZE);
    for (const [x, y] of [[0, 0], [QR_SIZE - 7, 0], [0, QR_SIZE - 7]])
      expect([0, 1, 2, 3, 4, 5, 6].map((i) => row(y + i, x, 7))).toEqual(["1111111", "1000001", "1011101", "1011101", "1011101", "1000001", "1111111"]);
    expect(row(6, 8, 17)).toBe("10101010101010101");
    expect([24, 25, 26, 27, 28].map((y) => row(y, 24, 5))).toEqual(["11111", "10001", "10101", "10001", "11111"]);
    // "Correction L, mask 0" from the standard's table, along the top left corner and again at the other two.
    const L0 = "111011111000100";
    const across = [0, 1, 2, 3, 4, 5, 7, 8].map((x) => +q[8][x]).join("") + [7, 5, 4, 3, 2, 1, 0].map((y) => +q[y][8]).join("");
    const split = [1, 2, 3, 4, 5, 6, 7].map((i) => +q[QR_SIZE - i][8]).join("") + row(8, QR_SIZE - 8, 8);
    expect([across, split]).toEqual([L0, L0]);
    expect(q[QR_SIZE - 8][8]).toBe(true);
  });
});
