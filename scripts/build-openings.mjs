// Builds src/data/openings.json from the Lichess opening list
// (https://github.com/lichess-org/chess-openings, CC0).
//
//   node scripts/build-openings.mjs
//
// Output: every position on every named line, keyed by a short hash of the
// position, pointing at the name of the deepest named position on its line.
// Re-run it to pick up new openings from Lichess; commit the JSON it writes.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Chess } from "chess.js";
import { positionHash } from "../src/lib/position-hash.mjs";

const SOURCE = "https://raw.githubusercontent.com/lichess-org/chess-openings/master";
const FILES = ["a", "b", "c", "d", "e"];
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "src", "data", "openings.json");

const rows = [];
for (const f of FILES) {
  const res = await fetch(`${SOURCE}/${f}.tsv`);
  if (!res.ok) throw new Error(`${f}.tsv: HTTP ${res.status}`);
  const lines = (await res.text()).split("\n").slice(1); // skip header: eco, name, pgn
  for (const line of lines) {
    const [eco, name, pgn] = line.split("\t");
    if (eco && name && pgn) rows.push({ eco: eco.trim(), name: name.trim(), pgn: pgn.trim() });
  }
}

const names = [];
const nameIndex = new Map();
const idx = (n) => {
  if (!nameIndex.has(n)) {
    nameIndex.set(n, names.length);
    names.push(n);
  }
  return nameIndex.get(n);
};

// Pass 1: play every line; remember each line's positions and its end position's name.
const explicit = new Map(); // hash -> name index
const walked = [];
let skipped = 0;
for (const row of rows) {
  const c = new Chess();
  const hashes = [];
  try {
    for (const tok of row.pgn.split(/\s+/)) {
      if (!tok || /^\d+\.+$/.test(tok)) continue; // move numbers
      c.move(tok);
      hashes.push(positionHash(c.fen()));
    }
  } catch {
    skipped++;
    continue;
  }
  const end = hashes[hashes.length - 1];
  if (!explicit.has(end)) explicit.set(end, idx(row.name));
  walked.push(hashes);
}

// Pass 2: in-between positions take the deepest named position before them.
const pos = new Map(explicit);
for (const hashes of walked) {
  let last;
  for (const h of hashes) {
    if (explicit.has(h)) last = explicit.get(h);
    else if (!pos.has(h) && last !== undefined) pos.set(h, last);
  }
}
// Positions before any named one (rare, e.g. 1. e4 if unnamed) still count as book.
for (const hashes of walked) for (const h of hashes) if (!pos.has(h)) pos.set(h, -1);

mkdirSync(dirname(out), { recursive: true });
writeFileSync(
  out,
  JSON.stringify({
    source: "lichess-org/chess-openings (CC0)",
    names,
    positions: Object.fromEntries(pos),
  }),
);
console.log(`${rows.length} lines read, ${skipped} skipped, ${names.length} names, ${pos.size} book positions -> ${out}`);
