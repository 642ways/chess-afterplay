import type { Checked } from "./habits";
import type { GameSummary } from "./import-types";

/*
 * Which games you played since the last engine check. Kept apart from habits.ts so the
 * home page can ask without the opening book.
 */

export const USER_KEY = "afterplay:habits-user";
export const CHECKED_KEY = "afterplay:habits-checked";

export type Source = "chesscom" | "lichess";

export interface Player {
  source: Source;
  name: string;
}

/** The player saved by the habits page, as "site:username". */
export function readPlayer(raw: string | null): Player | null {
  const m = /^(chesscom|lichess):(.+)$/.exec(raw ?? "");
  return m && { source: m[1] as Source, name: m[2] };
}

/** The player as saved in a check. */
export const playerId = (p: Player) => `${p.source}:${p.name.toLowerCase()}`;

/**
 * The games played after the newest checked one. Empty before the first check, and older
 * games that were never checked don't count: they aren't news.
 */
export function newGames<T extends { id: string; playedAt: number }>(games: T[], checked: Checked[], who: string): T[] {
  const ids = new Set(checked.map((c) => c.id));
  let last = -Infinity;
  for (const c of checked) if (c.who === who && c.playedAt) last = Math.max(last, c.playedAt);
  for (const g of games) if (ids.has(g.id)) last = Math.max(last, g.playedAt); // checks from before dates were saved
  return last === -Infinity ? [] : games.filter((g) => g.playedAt > last && !ids.has(g.id));
}

/**
 * The new games to check in one go, oldest first. "New" means played after the last checked one,
 * so when the check is stopped halfway, the games it didn't reach still count as new.
 */
export const nextToCheck = <T>(fresh: T[], max: number): T[] => fresh.slice(-max).reverse();

/** Id (as in readGames) and date of the games with at least one move. */
export function playedGames(list: GameSummary[], name: string): { id: string; playedAt: number }[] {
  const me = name.toLowerCase();
  return list
    .filter((g) => /^\s*1\.\s*[a-hKQRBNO]/m.test(g.pgn.replace(/^\s*\[.*\]\s*$/gm, "")))
    .map((g) => ({ id: `${g.id}#${g.white.toLowerCase() === me ? "w" : "b"}`, playedAt: g.playedAt }));
}
