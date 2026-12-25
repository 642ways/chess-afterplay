import { positionHash } from "./position-hash.mjs";

/*
 * Opening book: the Lichess opening list (about 3,900 lines, 3,200 names),
 * built into src/data/openings.json by scripts/build-openings.mjs.
 * Loaded on demand (about 80 KB gzipped) so it doesn't slow the first page load;
 * call loadOpenings() before grading.
 */

interface OpeningData {
  names: string[];
  positions: Record<string, number>; // position hash -> name index (-1: book, unnamed)
}

let data: OpeningData | null = null;
let loading: Promise<void> | null = null;

export function loadOpenings(): Promise<void> {
  loading ??= import("@/data/openings.json")
    .then((m) => {
      data = (m.default ?? m) as OpeningData;
    })
    .catch((e) => {
      loading = null; // offline for a moment: the next call tries again
      throw new Error("The opening book didn't load. Check your connection and try again.", { cause: e });
    });
  return loading;
}

function lookup(fen: string): number | undefined {
  if (!data) throw new Error("Opening book not loaded. Call loadOpenings() first.");
  return data.positions[positionHash(fen)];
}

export function isBookPosition(fen: string): boolean {
  return lookup(fen) !== undefined;
}

export function openingName(fen: string): string | undefined {
  const i = lookup(fen);
  return i !== undefined && i >= 0 ? data!.names[i] : undefined;
}
