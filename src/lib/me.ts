import type { GameSummary } from "./import-types";
import { readPlayer, USER_KEY, type Player } from "./new-games";
import { readStored } from "./stored";
import type { Color } from "./types";

/*
 * Who you are, as far as this browser knows: the username you last looked up. With it the home
 * page opens on your games, and reviews show the board from your side.
 */

export const ME_KEY = "afterplay:me"; // "site:username", like the habits page's player

export const readMe = (raw: string | null, habitsRaw: string | null): Player | null => readPlayer(raw) ?? readPlayer(habitsRaw);

/** Your name in a game against a bot. */
export const YOU = "You";

/** Your names: in games against a bot, and on either page. */
export const myNames = (): string[] => [YOU, ...[ME_KEY, USER_KEY].flatMap((k) => readPlayer(readStored(k))?.name ?? [])];

/** The side you played, or null when neither player, or both, could be you. */
export function yourColor(game: { white: string; black: string }, names: string[]): Color | null {
  const mine = names.map((n) => n.toLowerCase());
  const white = mine.includes(game.white.toLowerCase());
  const black = mine.includes(game.black.toLowerCase());
  return white === black ? null : white ? "w" : "b";
}

export interface YourGame {
  color: Color;
  opponent: string;
  rating?: number;
  outcome: "Won" | "Lost" | "Drew" | "Unfinished";
}

/** A game from a list, told from one player's side. */
export function fromYourSide(g: GameSummary, name: string): YourGame | null {
  const color = yourColor(g, [name]);
  if (!color) return null;
  const won = g.result === "1-0" ? "w" : g.result === "0-1" ? "b" : null;
  const outcome = won ? (won === color ? "Won" : "Lost") : /^(1\/2|½)/.test(g.result) ? "Drew" : "Unfinished";
  return color === "w"
    ? { color, opponent: g.black, rating: g.blackRating, outcome }
    : { color, opponent: g.white, rating: g.whiteRating, outcome };
}

/** "Today", "Yesterday", "20 Dec", or "20 Dec 2025" for another year. */
export function dayName(at: number, now: number): string {
  const [d, today] = [new Date(at), new Date(now)];
  const yesterday = new Date(now);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  const year = d.getFullYear() === today.getFullYear() ? undefined : "numeric";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year });
}
