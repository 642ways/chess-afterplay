import { Chess } from "chess.js";

/*
 * Compact share format: a game packed into URL-safe characters.
 *
 * Each move is stored as its position in the sorted list of legal moves, and all of
 * them together as one mixed-radix number, so a move costs log2(legal moves) bits:
 * about 5. Names are stored in 6 bits per letter. A 40-move game with names fits in
 * about 100 to 150 characters.
 *
 * Layout (bits, most significant first unless noted):
 *   level 2 | result 2 | custom start 1 | white text | black text | white elo | black elo
 *   | [start FEN text] | ply count varint | check 12 | moves number (least significant bit first, to the end)
 *
 * Any number decodes to some legal game, so a link cut short would quietly show the
 * wrong moves; the 12-bit check over the decoded game catches that (2 characters).
 *
 * This module imports nothing from the app so it can be tested with plain Node.
 */

export interface ShareGame {
  level: number; // 0 to 3, the analysis depth preset
  result: string; // "1-0", "0-1", "1/2-1/2" or "*"
  white?: string;
  black?: string;
  whiteElo?: number; // 1 to 4095
  blackElo?: number;
  startFen?: string; // only when the game doesn't start from the usual position
  sans: string[];
}

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const TEXT = B64.slice(0, 62) + " "; // 63 common characters; code 63 escapes one raw UTF-8 byte
const RESULTS = ["*", "1-0", "0-1", "1/2-1/2"];
/** Longer than any real game; a damaged link can't make the decoder replay millions of moves. */
export const MAX_PLIES = 1000;
const ZERO = BigInt(0);
const ONE = BigInt(1);

class BitWriter {
  bits: number[] = [];
  put(value: number, n: number) {
    for (let i = n - 1; i >= 0; i--) this.bits.push((value >> i) & 1);
  }
  /** Small numbers: 4 data bits per group, plus a bit saying whether another group follows. */
  varint(value: number) {
    do {
      const chunk = value & 15;
      value >>>= 4;
      this.put(value > 0 ? 1 : 0, 1);
      this.put(chunk, 4);
    } while (value > 0);
  }
  text(s: string) {
    const bytes = new TextEncoder().encode(s);
    this.varint(bytes.length);
    for (const b of bytes) {
      const i = TEXT.indexOf(String.fromCharCode(b));
      if (i >= 0) this.put(i, 6);
      else {
        this.put(63, 6);
        this.put(b, 8);
      }
    }
  }
  elo(v: number | undefined) {
    if (v) {
      this.put(1, 1);
      this.put(v, 12);
    } else this.put(0, 1);
  }
  toString(): string {
    let out = "";
    for (let i = 0; i < this.bits.length; i += 6) {
      let v = 0;
      for (let j = 0; j < 6; j++) v = (v << 1) | (this.bits[i + j] ?? 0);
      out += B64[v];
    }
    return out;
  }
}

class BitReader {
  private bits: number[] = [];
  private pos = 0;
  constructor(s: string) {
    for (const ch of s) {
      const v = B64.indexOf(ch);
      if (v < 0) throw new Error("Not a share code");
      for (let j = 5; j >= 0; j--) this.bits.push((v >> j) & 1);
    }
  }
  get(n: number): number {
    if (this.pos + n > this.bits.length) throw new Error("Share code is cut short");
    let v = 0;
    for (let i = 0; i < n; i++) v = (v << 1) | this.bits[this.pos++];
    return v;
  }
  varint(): number {
    let value = 0;
    for (let shift = 0; shift < 28; shift += 4) {
      const more = this.get(1);
      value |= this.get(4) << shift;
      if (!more) return value;
    }
    throw new Error("Bad number in share code");
  }
  text(): string {
    const length = this.varint();
    if (length * 6 > this.bits.length - this.pos) throw new Error("Share code is cut short");
    const bytes = new Uint8Array(length);
    for (let k = 0; k < bytes.length; k++) {
      const i = this.get(6);
      bytes[k] = i === 63 ? this.get(8) : TEXT.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }
  elo(): number | undefined {
    return this.get(1) ? this.get(12) : undefined;
  }
  /** Everything left, least significant bit first. Padding zeros at the end don't change the value. */
  rest(): bigint {
    let n = ZERO;
    for (let i = this.bits.length - 1; i >= this.pos; i--) n = (n << ONE) | BigInt(this.bits[i]);
    this.pos = this.bits.length;
    return n;
  }
}

/**
 * Legal moves in a fixed order (sorted SAN, which is unique per position), so it
 * doesn't depend on the chess library's generation order. Plain SAN is several
 * times cheaper to get than verbose moves, which build two FENs per move.
 */
function legal(c: Chess): string[] {
  return c.moves().sort();
}

/** 12-bit FNV-1a over the game's content. */
function check(g: ShareGame): number {
  const s = [g.level, g.result, g.white ?? "", g.black ?? "", g.whiteElo ?? 0, g.blackElo ?? 0, g.startFen ?? "", ...g.sans].join("|");
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h ^ (h >>> 12) ^ (h >>> 24)) & 0xfff;
}

export function packGame(g: ShareGame): string {
  if (g.sans.length > MAX_PLIES) throw new Error("Game too long to share");
  const w = new BitWriter();
  w.put(g.level & 3, 2);
  w.put(Math.max(0, RESULTS.indexOf(g.result)), 2);
  w.put(g.startFen ? 1 : 0, 1);
  w.text(g.white ?? "");
  w.text(g.black ?? "");
  w.elo(g.whiteElo);
  w.elo(g.blackElo);
  if (g.startFen) w.text(g.startFen);
  w.varint(g.sans.length);
  w.put(check(g), 12);

  // Choice i out of n_i options, folded into one number: last move innermost.
  const c = new Chess(g.startFen);
  const picks: { index: number; count: number }[] = [];
  for (const san of g.sans) {
    const moves = legal(c);
    const index = moves.indexOf(c.move(san).san);
    if (index < 0) throw new Error(`Move ${san} not found`);
    picks.push({ index, count: moves.length });
  }
  let n = ZERO;
  for (let i = picks.length - 1; i >= 0; i--) n = n * BigInt(picks[i].count) + BigInt(picks[i].index);
  for (; n > ZERO; n >>= ONE) w.bits.push(Number(n & ONE));
  return w.toString();
}

/** Throws if the code is damaged or describes illegal moves. */
export function unpackGame(code: string): ShareGame {
  const r = new BitReader(code);
  const level = r.get(2);
  const result = RESULTS[r.get(2)];
  const custom = r.get(1) === 1;
  const white = r.text() || undefined;
  const black = r.text() || undefined;
  const whiteElo = r.elo();
  const blackElo = r.elo();
  const startFen = custom ? r.text() : undefined;
  const plies = r.varint();
  if (plies > MAX_PLIES) throw new Error("Share code is damaged");
  const expected = r.get(12);
  let n = r.rest();

  const c = new Chess(startFen);
  const sans: string[] = [];
  for (let i = 0; i < plies; i++) {
    const moves = legal(c);
    if (moves.length === 0) throw new Error("Share code has moves after the game ended");
    const count = BigInt(moves.length);
    const san = moves[Number(n % count)];
    n /= count;
    c.move(san);
    sans.push(san);
  }
  if (n !== ZERO) throw new Error("Share code has extra data");
  const game = { level, result, white, black, whiteElo, blackElo, startFen, sans };
  if (check(game) !== expected) throw new Error("Share code is damaged");
  return game;
}
