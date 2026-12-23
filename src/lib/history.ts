import type { HabitGame } from "./habits";
import type { GameSummary } from "./import-types";
import type { Player } from "./new-games";

/*
 * Reads a player's whole history, newest games first, a page at a time. What was read
 * before is passed in, so a later visit only asks for the new games and carries on with
 * the older ones where it was interrupted.
 */

export interface Page {
  games: GameSummary[]; // newest first
  next: string | null; // asks for the page after this one; null at the first game ever
}

export interface History {
  games: HabitGame[]; // newest first, without gaps
  next: string | null; // where the older games go on; null when they are all here
}

export interface HistoryIo {
  fetchPage: (cursor: string | null) => Promise<Page>;
  read: (list: GameSummary[]) => Promise<HabitGame[]>;
  save: (added: HabitGame[], next: string | null) => Promise<void>;
  onGames: (history: History) => void; // everything so far; first called when the newest games are in
}

export async function readHistory(saved: History, io: HistoryIo, signal: AbortSignal): Promise<void> {
  const ids = new Set(saved.games.map((g) => g.id));
  const page = async (cursor: string | null) => {
    const { games, next } = await io.fetchPage(cursor);
    const all = await io.read(games);
    const added = all.filter((g) => !ids.has(g.id));
    added.forEach((g) => ids.add(g.id));
    return { added, next, known: added.length < all.length };
  };

  let { added, next, known } = await page(null);
  if (signal.aborted) return;
  // New games are only saved once they join up with the known ones: a gap would never be filled.
  while (saved.games.length > 0 && !known && next !== null) {
    const more = await page(next);
    if (signal.aborted) return;
    added = [...added, ...more.added];
    ({ next, known } = more);
  }
  if (known) next = saved.next;

  let games = [...added, ...saved.games];
  for (;;) {
    if (added.length > 0 || next !== saved.next) await io.save(added, next);
    if (signal.aborted) return;
    io.onGames({ games, next });
    if (next === null || signal.aborted) return;
    ({ added, next } = await page(next));
    if (signal.aborted) return;
    games = [...games, ...added];
  }
}

const FIRST = 50; // a quick first look; also enough to find the new games on most visits
const MORE = { chesscom: 300, lichess: 100 }; // Lichess sends about 20 games a second
const TRIES = 4;

/** One page from /api/games. Older pages are tried again when the site is busy: nobody is waiting for them. */
export async function fetchGames({ source, name }: Player, cursor: string | null, signal: AbortSignal): Promise<Page> {
  const query = new URLSearchParams({ source, user: name, max: String(cursor === null ? FIRST : MORE[source]) });
  if (cursor !== null) query.set("before", cursor);
  for (let left = TRIES - 1; ; left--) {
    const res = await fetch(`/api/games?${query}`, { signal }).catch((e) => {
      if (signal.aborted) throw e;
      return null; // offline for a moment
    });
    const body = (await res?.json().catch(() => null)) as (Partial<Page> & { error?: string }) | null | undefined;
    if (res?.ok && body?.games) return { games: body.games, next: body.next ?? null };
    if (cursor === null || left === 0) throw new Error(body?.error ?? "The games didn't load. Check your connection.");
    await new Promise((r) => setTimeout(r, res?.status === 429 ? 61_000 : 3_000)); // Lichess asks for a full minute
    signal.throwIfAborted();
  }
}
