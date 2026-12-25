import { isBotGame, resultOf, type BotGame, type BotResult } from "./bot-game";
import { ELO_STEP, MAX_ELO, MIN_ELO } from "./bots";

/*
 * Your finished games against the bots, newest first: what the record counts, and what you can
 * open again for a review.
 */

export const RECORD_KEY = "afterplay:bot-record";
export const KEEP = 200; // games; about 100 kB
const RECENT = 5; // the games the advice looks at
const CLEAR = 4; // and how many of them have to go the same way

export interface PastGame {
  at: number; // when it ended
  outcome: BotResult["outcome"];
  game: BotGame;
}

/** The record with this game, if it is over and you played it: a few moves, not counting the opening line's. */
export function addGame(list: PastGame[], game: BotGame, now: number): PastGame[] {
  if (game.sans.length - (game.from?.count ?? 0) < 4 || list.some((p) => p.game.id === game.id)) return list;
  const result = resultOf(game);
  return result ? [{ at: now, outcome: result.outcome, game }, ...list].slice(0, KEEP) : list;
}

/** Only a look at the shape: replaying every move of every game would take a moment on each visit. */
export function readRecord(raw: string | null): PastGame[] {
  let v: unknown;
  try {
    v = JSON.parse(raw ?? "null");
  } catch {
    return [];
  }
  if (!Array.isArray(v)) return [];
  return (v as (Partial<PastGame> | null)[]).filter(
    (p): p is PastGame => Number.isFinite(p?.at) && ["won", "lost", "drew"].includes(p!.outcome!) && isBotGame(p!.game),
  );
}

export interface Tally {
  elo: number;
  won: number;
  drew: number;
  lost: number;
}

export function tally(list: PastGame[]): Tally[] {
  const rows = new Map<number, Tally>();
  for (const { game, outcome } of list) {
    const row = rows.get(game.elo) ?? { elo: game.elo, won: 0, drew: 0, lost: 0 };
    row[outcome]++;
    rows.set(game.elo, row);
  }
  return [...rows.values()].sort((a, b) => b.elo - a.elo);
}

/** Whether to try another rating: from your last games at the one you play now. */
export function advice(list: PastGame[]): { elo: number; text: string } | null {
  const elo = list[0]?.game.elo;
  const last = list.filter((p) => p.game.elo === elo).slice(0, RECENT);
  if (last.length < RECENT) return null;
  const count = (o: BotResult["outcome"]) => last.filter((p) => p.outcome === o).length;
  const say = (n: number, verb: string, to: number) => ({
    elo: to,
    text: `You've ${verb} ${n === RECENT ? `all of your last ${RECENT}` : `${n} of your last ${RECENT}`} games against the ${elo} bot. Try ${to}.`,
  });
  if (count("won") >= CLEAR && elo < MAX_ELO) return say(count("won"), "won", elo + ELO_STEP);
  if (count("lost") >= CLEAR && elo > MIN_ELO) return say(count("lost"), "lost", elo - ELO_STEP);
  return null;
}
