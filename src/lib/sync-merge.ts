import { readGame, type BotGame } from "./bot-game";
import { KEEP, readRecord, type PastGame } from "./bot-record";
import { readChecked, type Checked } from "./habits";
import { readPlayer } from "./new-games";
import { readSolved, type Solved } from "./plans";
import { isPacked, type PackedReview } from "./review-pack";
import { KEEP as KEEP_REVIEWS } from "./saved-reviews";
import { readSettings, type Settings } from "./settings";
import { readOwnLines, readProgress, recordedAt, type Progress, type TrainLine } from "./trainer";

/*
 * Your progress as it is saved online, and how two devices' copies become one.
 * Each kind of progress is a list of entries by id, and entries are compared one by one with the
 * copy this device last saw online ("base"). So what you did on either device counts, a line you
 * removed stays removed, and it doesn't matter which device saves first.
 */

export interface Bundle {
  progress: Progress;
  own: Record<string, TrainLine>;
  plans: Solved;
  ends: Solved;
  bots: Record<string, PastGame>;
  checks: Record<string, Checked>;
  names: Record<string, string>; // "me" and "habits": "chesscom:ann"
  look: Record<string, Settings>; // one entry, "look": theme, board and sound
  game: Record<string, BotGame>; // one entry, "now": the bot game to go on with
  reviews: Record<string, PackedReview>; // the newest, by reviewId
}

export const EMPTY: Bundle = { progress: {}, own: {}, plans: {}, ends: {}, bots: {}, checks: {}, names: {}, look: {}, game: {}, reviews: {} };
export const KINDS = Object.keys(EMPTY) as (keyof Bundle)[];

/** These are never removed, so one that is missing was lost, not deleted. */
const KEPT: (keyof Bundle)[] = ["bots", "checks", "look", "game", "reviews"];

/** What to remember of the online copy: enough to tell an entry you removed from a new one. */
export const baseOf = (b: Bundle): Bundle => ({ ...b, bots: {}, checks: {}, reviews: {} });

export const byId = <T>(list: T[], id: (t: T) => string): Record<string, T> => Object.fromEntries(list.map((t) => [id(t), t]));

/** An online copy, dropping whatever this version of the site doesn't understand. */
export function readBundle(value: unknown): Bundle {
  const v = (value && typeof value === "object" ? value : {}) as Partial<Record<keyof Bundle, unknown>>;
  const text = (kind: keyof Bundle) => JSON.stringify(v[kind] ?? {});
  const list = (kind: keyof Bundle) => JSON.stringify(Object.values(v[kind] ?? {}));
  const names = Object.entries(v.names ?? {}).filter((e): e is [string, string] => ["me", "habits"].includes(e[0]) && typeof e[1] === "string" && !!readPlayer(e[1]));
  const look = (v.look as Record<string, unknown> | undefined)?.look;
  const now = readGame(JSON.stringify((v.game as Record<string, unknown> | undefined)?.now ?? null));
  return {
    progress: readProgress(text("progress")),
    own: byId(readOwnLines(list("own")), (l) => l.id),
    plans: readSolved(text("plans")),
    ends: readSolved(text("ends")),
    bots: byId(readRecord(list("bots")), (p) => String(p.game.id)),
    checks: byId(readChecked(list("checks")), (c) => c.id),
    names: Object.fromEntries(names),
    look: look && typeof look === "object" ? { look: readSettings(JSON.stringify(look)) } : {},
    game: now ? { now } : {},
    reviews: Object.fromEntries(Object.entries(v.reviews ?? {}).filter((e): e is [string, PackedReview] => isPacked(e[1]))),
  };
}

const text = (v: unknown) => JSON.stringify(v);

/** The newer one, and the same one on both devices when neither is. */
const newer = <T extends { at?: number }>(a: T, b: T): T => ((a.at ?? 0) !== (b.at ?? 0) ? (a.at ?? 0) > (b.at ?? 0) : text(a) > text(b)) ? a : b;

/** The game that went on since; on both devices, the one with more moves, so a move on an old board undoes nothing. */
function gameOf(a: BotGame, b: BotGame, was?: BotGame): BotGame {
  const [onA, onB] = [a, b].map((g) => g.id !== was?.id || g.at !== was.at);
  if (onA !== onB) return onA ? a : b;
  if (a.id === b.id && a.sans.length !== b.sans.length) return a.sans.length > b.sans.length ? a : b;
  return newer(a, b);
}

/** Both devices changed the same entry: which one counts. was: the entry before. */
const BOTH: { [K in keyof Bundle]: (here: Bundle[K][string], there: Bundle[K][string], was?: Bundle[K][string]) => Bundle[K][string] } = {
  progress: (a, b) => (recordedAt(b) > recordedAt(a) ? b : a), // the last time you played the line
  own: (a) => a,
  plans: (a, b) => a || b, // solved on one of them is solved
  ends: (a, b) => a || b,
  bots: (a) => a,
  checks: (a, b) => (known(b) > known(a) ? b : a), // the one that knows more
  names: (a) => a,
  look: (a, b) => ((a.at ?? 0) > (b.at ?? 0) ? a : b), // your last choice
  game: gameOf,
  reviews: (a, b) => (a.depth !== b.depth ? (a.depth > b.depth ? a : b) : newer(a, b)),
};

/** How much a check knows: better reasons, then your plans and your endgames. */
const known = (c: Checked) => (c.v ?? 0) * 3 + (c.mid ? 1 : 0) + (c.end ? 1 : 0);

function mergeKind<T>(base: Record<string, T>, here: Record<string, T>, there: Record<string, T>, kept: boolean, both: (a: T, b: T, was?: T) => T): Record<string, T> {
  const out: [string, T][] = [];
  for (const id of new Set([...Object.keys(here), ...Object.keys(there)])) {
    const [was, a, b] = [base, here, there].map((m) => (Object.hasOwn(m, id) ? m[id] : undefined));
    let to: T | undefined;
    if (a === undefined || b === undefined) {
      const only = (a ?? b) as T;
      to = kept || text(only) !== text(was) ? only : undefined; // unchanged here and gone there: removed
    } else if (text(a) === text(b) || text(b) === text(was)) to = a;
    else to = text(a) === text(was) ? b : both(a, b, was);
    if (to !== undefined) out.push([id, to]);
  }
  return Object.fromEntries(out);
}

export function merge(base: Bundle, here: Bundle, there: Bundle): Bundle {
  const kind = <K extends keyof Bundle>(k: K) =>
    mergeKind(base[k] as Record<string, unknown>, here[k] as Record<string, unknown>, there[k] as Record<string, unknown>, KEPT.includes(k), BOTH[k] as (a: unknown, b: unknown, was?: unknown) => unknown);
  const out = Object.fromEntries(KINDS.map((k) => [k, kind(k)])) as unknown as Bundle;
  const games = Object.values(out.bots).sort((a, b) => b.at - a.at);
  const reviews = Object.entries(out.reviews).sort(([i, a], [j, b]) => b.at - a.at || (i < j ? -1 : 1));
  return { ...out, bots: byId(games.slice(0, KEEP), (p) => String(p.game.id)), reviews: Object.fromEntries(reviews.slice(0, KEEP_REVIEWS)) };
}

/** The same entries, in any order. */
export function same(a: Bundle, b: Bundle, kinds = KINDS): boolean {
  return kinds.every((k) => {
    const [x, y] = [a[k], b[k]] as Record<string, unknown>[];
    const ids = Object.keys(x);
    return ids.length === Object.keys(y).length && ids.every((id) => Object.hasOwn(y, id) && text(x[id]) === text(y[id]));
  });
}
