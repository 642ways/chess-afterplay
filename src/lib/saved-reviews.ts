import type { GameReview, ParsedGame } from "./types";

/*
 * The reviews kept in this browser, newest first, so they open again without running the engine.
 * A review of a long game takes about 100 KB; browsers allow a few MB.
 */

export const REVIEWS_KEY = "afterplay:reviews";
export const LAST_KEY = "game-review:last"; // older versions kept only the last one, here
export const KEEP = 12;

export const gameKey = (g: ParsedGame) => [g.white, g.black, g.startFen, ...g.moves.map((m) => m.uci)].join(" ");

/** Who played, and when to the second: tells a game in a list from the others without reading its moves. */
export function gameStamp(from: string | Record<string, string>): string | null {
  const header = (name: string) => (typeof from === "string" ? new RegExp(`^\\[${name} "(.*)"\\]`, "m").exec(from)?.[1] : from[name]);
  const parts = ["White", "Black", "UTCDate", "UTCTime"].map(header);
  return parts.every(Boolean) ? parts.join("|") : null;
}

export function addReview(list: GameReview[], review: GameReview): GameReview[] {
  const key = gameKey(review.game);
  return [review, ...list.filter((r) => gameKey(r.game) !== key)].slice(0, KEEP);
}

/** A review of this game by an engine that looked at least this deep. */
export function findReview(list: GameReview[], game: ParsedGame, depth: number): GameReview | undefined {
  const key = gameKey(game);
  return list.find((r) => r.depth >= depth && gameKey(r.game) === key);
}

type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

const isReview = (r: Partial<GameReview> | null): r is GameReview =>
  Array.isArray(r?.positions) && Array.isArray(r.moves) && Array.isArray(r.game?.moves) && !!r.accuracy;

export function loadReviews(storage: Storage): GameReview[] {
  const read = (key: string): unknown => {
    try {
      return JSON.parse(storage.getItem(key) ?? "null");
    } catch {
      return null;
    }
  };
  const list = read(REVIEWS_KEY) ?? [read(LAST_KEY)];
  return Array.isArray(list) ? list.filter(isReview) : [];
}

/** Two devices' reviews together, newest first. `more` replaces the same game in `list`. */
export function joinReviews(list: GameReview[], more: GameReview[]): GameReview[] {
  const keys = new Set(more.map((r) => gameKey(r.game)));
  return [...more, ...list.filter((r) => !keys.has(gameKey(r.game)))].sort((a, b) => (b.at ?? 0) - (a.at ?? 0)).slice(0, KEEP);
}

/** Saves as many of the newest reviews as fit, and returns those. */
export function storeReviews(storage: Storage, list: GameReview[]): GameReview[] {
  for (let n = list.length; n > 0; n--) {
    try {
      storage.setItem(REVIEWS_KEY, JSON.stringify(list.slice(0, n)));
      storage.removeItem(LAST_KEY);
      return list.slice(0, n);
    } catch {
      // Full: try again without the oldest.
    }
  }
  return [];
}
