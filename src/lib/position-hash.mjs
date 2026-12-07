// Shared by the app and scripts/build-openings.mjs, so both hash positions the same way.

/** Board, side to move, castling and en passant: identifies a position for book lookup. */
export function positionKey(fen) {
  return fen.split(" ").slice(0, 4).join(" ");
}

/**
 * 32-bit FNV-1a hash of the position key, in base 36 (at most 7 characters).
 * Keeps the opening data small; with about 10,000 book positions a false
 * match is roughly a one-in-400,000 chance per lookup.
 */
export function positionHash(fen) {
  const key = positionKey(fen);
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}
