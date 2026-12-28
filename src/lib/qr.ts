/*
 * A small QR code maker: one size (version 4, 33 by 33) with the lightest error correction,
 * which fits any address up to 78 letters. ISO/IEC 18004.
 */

export const QR_SIZE = 33;
export const QR_MAX = 78; // bytes
const DATA = 80; // codewords for the text
const ECC = 20; // and for correcting errors
const FORMAT = 0x77c4; // "error correction L, mask 0", with its own check bits

/** Multiplies in the field the error correction works in. */
function times(a: number, b: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) z = (z << 1) ^ ((z >> 7) * 0x11d) ^ (((b >> i) & 1) * a);
  return z;
}

/** Reed-Solomon check codewords for these data codewords. */
export function checkWords(data: number[], count: number): number[] {
  const divisor = [...Array<number>(count - 1).fill(0), 1];
  let root = 1;
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < count; j++) divisor[j] = times(divisor[j], root) ^ (divisor[j + 1] ?? 0);
    root = times(root, 2);
  }
  const rest = Array<number>(count).fill(0);
  for (const b of data) {
    const factor = b ^ rest.shift()!;
    rest.push(0);
    divisor.forEach((d, i) => (rest[i] ^= times(d, factor)));
  }
  return rest;
}

/** Rows of dark (true) and light squares, or null when the text is too long. */
export function qrCode(text: string): boolean[][] | null {
  const bytes = [...new TextEncoder().encode(text)];
  if (bytes.length > QR_MAX) return null;

  // "Bytes", how many, the bytes and an end mark: 4 + 8 + 8n + 4 bits is always whole bytes.
  const half = [4, bytes.length >> 4, bytes.length & 15, ...bytes.flatMap((b) => [b >> 4, b & 15]), 0];
  const words: number[] = [];
  for (let i = 0; i < half.length; i += 2) words.push((half[i] << 4) | half[i + 1]);
  for (let pad = 0xec; words.length < DATA; pad ^= 0xec ^ 0x11) words.push(pad);
  words.push(...checkWords(words, ECC));

  const dark = Array.from({ length: QR_SIZE }, () => Array<boolean>(QR_SIZE).fill(false));
  const taken = dark.map((r) => r.map(() => false)); // not for the text
  const set = (x: number, y: number, on: boolean) => {
    if (x < 0 || y < 0 || x >= QR_SIZE || y >= QR_SIZE) return;
    dark[y][x] = on;
    taken[y][x] = true;
  };
  for (let i = 0; i < QR_SIZE; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  const rings = (cx: number, cy: number, r: number, light: number[]) => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) set(cx + dx, cy + dy, !light.includes(Math.max(Math.abs(dx), Math.abs(dy))));
  };
  const far = QR_SIZE - 4;
  for (const [x, y] of [[3, 3], [far, 3], [3, far]]) rings(x, y, 4, [2, 4]); // the three corners, with their light edge
  rings(26, 26, 2, [1]);

  const bit = (i: number) => ((FORMAT >> i) & 1) === 1;
  for (let i = 0; i < 15; i++) {
    if (i < 6) set(8, i, bit(i));
    else if (i < 8) set(8, i + 1, bit(i));
    else if (i === 8) set(7, 8, bit(i));
    else set(14 - i, 8, bit(i));
    if (i < 8) set(QR_SIZE - 1 - i, 8, bit(i));
    else set(8, QR_SIZE - 15 + i, bit(i));
  }
  set(8, QR_SIZE - 8, true);

  // The text runs up and down in columns two wide, from the right, around everything placed so far.
  let i = 0;
  for (let right = QR_SIZE - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < QR_SIZE; step++) {
      const up = ((right + 1) & 2) === 0;
      const y = up ? QR_SIZE - 1 - step : step;
      for (const x of [right, right - 1]) {
        if (taken[y][x]) continue;
        const on = i < words.length * 8 && ((words[i >> 3] >> (7 - (i & 7))) & 1) === 1;
        dark[y][x] = on !== ((x + y) % 2 === 0); // the mask
        i++;
      }
    }
  }
  return dark;
}
