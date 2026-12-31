import { GAME_KEY, readGame } from "./bot-game";
import { readRecord, RECORD_KEY } from "./bot-record";
import { ENDINGS_KEY } from "./endings";
import { readChecks, saveChecks } from "./game-store";
import { mergeChecked, newestChecked, QUICK_KEEP, readChecked, type Checked } from "./habits";
import { ME_KEY } from "./me";
import { CHECKED_KEY, USER_KEY } from "./new-games";
import { readSolved, SOLVED_KEY } from "./plans";
import { packReview, reviewId, unpackReview, type PackedReview } from "./review-pack";
import { joinReviews, loadReviews, storeReviews } from "./saved-reviews";
import { readSettings, SETTINGS_KEY } from "./settings";
import { readStored } from "./stored";
import { keysOf, makeCode, seal, unseal, type CodeKeys } from "./sync-code";
import { MAX_DATA } from "./sync-limits";
import { readLink, sameLook, setStatus, SYNC_DIRTY, SYNC_KEY, SYNCED, type Link } from "./sync-link";
import { baseOf, byId, EMPTY, merge, readBundle, same, type Bundle } from "./sync-merge";
import { OWN_KEY, PROGRESS_KEY, readOwnLines, readProgress } from "./trainer";
import type { GameReview } from "./types";

/*
 * Brings this device and the online copy together: read the copy, merge (sync-merge.ts), keep the
 * result here, and save it there when something is new. Loaded only once a code is used.
 */

const API = "/api/progress";

/** Something to tell the person. `final`: trying again won't help. */
export class SyncError extends Error {
  constructor(message: string, readonly final = false) {
    super(message);
  }
}

class Conflict extends Error {}

async function ask<T>(method: "POST" | "PUT" | "DELETE", body: object): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(20_000) });
  } catch {
    throw new SyncError("No connection. Your progress is safe on this device and is saved online later.");
  }
  if (res.status === 409) throw new Conflict();
  const answer = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new SyncError(answer.error ?? "Your progress couldn't be reached. Try again in a moment.");
  return answer;
}

const put = (key: string, value: unknown) => localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));

const packed = () => Object.fromEntries(loadReviews(localStorage).map((r) => [reviewId(r.game), packReview(r)]));

/** What this device has. A list that isn't there at all was lost or never made, so it counts as unchanged. */
function here(base: Bundle, checks: Checked[]): Bundle {
  const read = <T>(key: string, to: (raw: string) => T, was: T): T => {
    const raw = readStored(key);
    return raw === null ? was : to(raw);
  };
  const [me, habits] = [readStored(ME_KEY), readStored(USER_KEY)];
  return readBundle({
    progress: read(PROGRESS_KEY, readProgress, base.progress),
    own: read(OWN_KEY, (raw) => byId(readOwnLines(raw), (l) => l.id), base.own),
    plans: read(SOLVED_KEY, readSolved, base.plans),
    ends: read(ENDINGS_KEY, readSolved, base.ends),
    bots: byId(readRecord(readStored(RECORD_KEY)), (p) => String(p.game.id)),
    checks: byId(mergeChecked(checks, readChecked(readStored(CHECKED_KEY))), (c) => c.id),
    names: { ...base.names, ...(me && { me }), ...(habits && { habits }) },
    look: sameLook() ? read(SETTINGS_KEY, (raw) => ({ look: readSettings(raw) }), base.look) : base.look,
    game: read(GAME_KEY, (raw) => ({ now: readGame(raw) }) as Bundle["game"], base.game),
    reviews: packed(),
  });
}

/** Keeps the merged progress on this device. Returns the checks that are new here, for the big store. */
function keep(before: Bundle, now: Bundle): Checked[] {
  const lists: [keyof Bundle, string, unknown][] = [
    ["progress", PROGRESS_KEY, now.progress],
    ["own", OWN_KEY, Object.values(now.own)],
    ["plans", SOLVED_KEY, now.plans],
    ["ends", ENDINGS_KEY, now.ends],
    ["bots", RECORD_KEY, Object.values(now.bots)],
    ["checks", CHECKED_KEY, newestChecked(Object.values(now.checks), QUICK_KEEP)],
  ];
  for (const [kind, key, value] of lists) if (!same(before, now, [kind]) || (readStored(key) === null && Object.keys(now[kind]).length)) put(key, value);
  if (now.game.now && !same(before, now, ["game"])) put(GAME_KEY, now.game.now);
  if (now.names.me && now.names.me !== before.names.me) put(ME_KEY, now.names.me);
  if (now.names.habits && now.names.habits !== before.names.habits) put(USER_KEY, now.names.habits);
  if (sameLook() && now.look.look && !same(before, now, ["look"])) {
    put(SETTINGS_KEY, now.look.look);
    window.applyLook?.();
  }
  return Object.values(now.checks).filter((c) => JSON.stringify(before.checks[c.id]) !== JSON.stringify(c));
}

/** Keeps the reviews another device made. Their grades are worked out here, which takes a moment, so one made here meanwhile stays. */
async function keepReviews(before: Bundle["reviews"], now: Bundle["reviews"]): Promise<void> {
  const text = (r?: PackedReview) => JSON.stringify(r);
  const news = Object.entries(now).filter(([id, r]) => text(before[id]) !== text(r));
  if (!news.length) return;
  const [{ reviewGame }, { loadOpenings }] = await Promise.all([import("./classify"), import("./openings")]);
  await loadOpenings();
  const made: [string, GameReview][] = [];
  for (const [id, r] of news) {
    try {
      const { game, positions } = unpackReview(r);
      made.push([id, { ...reviewGame(game, positions, r.depth), at: r.at }]);
    } catch {
      // Damaged: the others still open.
    }
    await new Promise((go) => setTimeout(go)); // let the page answer in between
  }
  const mine = packed();
  const fresh = made.filter(([id]) => text(mine[id]) === text(before[id])).map(([, r]) => r);
  if (fresh.length) storeReviews(localStorage, joinReviews(loadReviews(localStorage), fresh));
}

/** Locked and small enough: when it is too much, the oldest reviews and then checks stay on the devices that made them. */
async function pack(keys: CodeKeys, all: Bundle): Promise<{ bundle: Bundle; data: string }> {
  let bundle = all;
  for (;;) {
    const data = await seal(keys.key, bundle);
    if (data.length <= MAX_DATA) return { bundle, data };
    const reviews = Object.entries(bundle.reviews); // newest first
    if (reviews.length) {
      bundle = { ...bundle, reviews: Object.fromEntries(reviews.slice(0, Math.floor(reviews.length / 2))) };
      continue;
    }
    const checks = Object.values(bundle.checks);
    if (!checks.length) throw new SyncError("That's too much progress to save online.", true);
    bundle = { ...bundle, checks: byId(newestChecked(checks, Math.floor(checks.length / 2)), (c) => c.id) };
  }
}

/** One device or tab at a time; without locks the server still refuses to overwrite. */
const alone = <T>(work: () => Promise<T>): Promise<T> => (navigator.locks ? (navigator.locks.request("afterplay-sync", work) as Promise<T>) : work());

const remember = (link: Link) => put(SYNC_KEY, link);

async function run(link: Link, isNew: boolean): Promise<void> {
  const keys = await keysOf(link.code);
  link = { ...link, base: { ...EMPTY, ...link.base } }; // from before the newest kind of progress was saved
  for (let tries = 0; tries < 5; tries++) {
    const dirty = readStored(SYNC_DIRTY);
    const got = await ask<{ version: number; data?: string | null }>("POST", { id: keys.id, ...(link.version && !dirty && { have: link.version }) });
    if (got.version && got.version === link.version && !got.data) return remember({ ...link, at: Date.now() }); // nothing new on either side
    if (!got.version && !isNew) {
      if (!link.version) throw new SyncError("There's no saved progress with this code. Check it for typing mistakes.", true);
      localStorage.removeItem(SYNC_KEY);
      throw new SyncError("The online copy was deleted, or you changed the code on another device. Your progress is still here: enter the new code to go on.", true);
    }
    let there = EMPTY;
    if (got.data) {
      try {
        there = readBundle(await unseal(keys.key, got.data));
      } catch {
        throw new SyncError("The online copy can't be opened with this code.", true);
      }
    }
    const checks = await readChecks();

    // Nothing may wait between reading this device and writing to it: a move played meanwhile would be lost.
    if (!isNew && link.version && readLink()?.code !== link.code) return; // disconnected in the meantime
    localStorage.removeItem(SYNC_DIRTY);
    const mine = here(link.base, checks);
    const now = merge(link.base, mine, there);
    const news = keep(mine, now);
    link = { ...link, version: got.version, base: baseOf(there), at: Date.now() };
    if (got.version) remember(link);

    await saveChecks(news);
    await keepReviews(mine.reviews, now.reviews).catch(() => undefined); // offline: they come with the next save
    if (!same(mine, now)) window.dispatchEvent(new Event(SYNCED));
    if (got.version && same(now, there)) return;
    const { bundle, data } = await pack(keys, now);
    if (got.version && same(bundle, there)) return;
    try {
      const { version } = await ask<{ version: number }>("PUT", { id: keys.id, base: got.version, data });
      return remember({ ...link, version, base: baseOf(bundle), at: Date.now() });
    } catch (e) {
      put(SYNC_DIRTY, "1"); // not saved there yet
      if (!(e instanceof Conflict)) throw e;
    }
  }
  throw new SyncError("Another device is saving at the same time. Try again in a moment.");
}

/** Runs, and tells the page how it went. Doesn't throw. */
async function tell(work: () => Promise<void>): Promise<boolean> {
  setStatus({ busy: true });
  try {
    await alone(work);
    setStatus({ busy: false, problem: undefined });
    return true;
  } catch (e) {
    if (!(e instanceof SyncError)) console.error(e);
    setStatus({ busy: false, problem: e instanceof SyncError ? e.message : "Something went wrong while saving. Try again in a moment." });
    return false;
  }
}

/** Turns the code before this one off, if that hasn't happened yet. */
async function dropOld(): Promise<void> {
  const old = readLink()?.old;
  if (!old) return;
  try {
    await ask("DELETE", { id: (await keysOf(old)).id });
  } catch {
    throw new SyncError("You have a new code, but the old one couldn't be turned off yet. That is tried again with the next save.");
  }
  const { old: gone, ...link } = readLink()!;
  if (gone === old) remember(link);
}

/** Saves now, if this device is connected. */
export const syncNow = () =>
  tell(async () => {
    const link = readLink();
    if (!link) return;
    await run(link, false);
    await dropOld();
  });

/** Moves your progress to a new code and deletes what was under the old one, for when somebody saw it. */
export const changeCode = () =>
  tell(async () => {
    const link = readLink();
    if (!link) return;
    await run(link, false); // with everything your other devices saved
    if (!readLink()) return;
    await dropOld(); // two changes in a row
    await run({ code: makeCode(), version: 0, base: EMPTY, at: 0, old: link.code }, true);
    await dropOld();
  });

/** What going back would change: how many you have of each. */
export interface Contents {
  progress: number;
  own: number;
  plans: number;
  ends: number;
}

const solved = (s: Record<string, boolean>) => Object.values(s).filter(Boolean).length;
const contents = (b: Bundle): Contents => ({ progress: Object.keys(b.progress).length, own: Object.keys(b.own).length, plans: solved(b.plans), ends: solved(b.ends) });

async function connected(): Promise<{ link: Link; keys: CodeKeys }> {
  const link = readLink();
  if (!link) throw new SyncError("This device isn't connected any more.", true);
  return { link, keys: await keysOf(link.code) };
}

async function copyAt(keys: CodeKeys, at: number): Promise<Bundle> {
  const { data } = await ask<{ data: string | null }>("POST", { id: keys.id, copy: at });
  if (!data) throw new SyncError("That copy is no longer there.", true);
  return readBundle(await unseal(keys.key, data));
}

/** When the earlier copies were saved, newest first. */
export async function listCopies(): Promise<number[]> {
  return (await ask<{ copies: number[] }>("POST", { id: (await connected()).keys.id, copies: true })).copies;
}

export async function openCopy(at: number): Promise<{ then: Contents; now: Contents }> {
  const { link, keys } = await connected();
  return { then: contents(await copyAt(keys, at)), now: contents(here({ ...EMPTY, ...link.base }, [])) };
}

/** Puts your training back to an earlier copy, on every device. What is there now becomes an earlier copy itself. */
export const restoreCopy = (at: number) =>
  tell(async () => {
    const { link, keys } = await connected();
    const { progress, own, plans, ends } = await copyAt(keys, at);
    await run(link, false);
    for (let tries = 0; tries < 5; tries++) {
      const { version, data } = await ask<{ version: number; data?: string | null }>("POST", { id: keys.id });
      if (!data) break;
      const now = readBundle(await unseal(keys.key, data));
      try {
        await ask("PUT", { id: keys.id, base: version, data: (await pack(keys, { ...now, progress, own, plans, ends })).data, keep: true });
      } catch (e) {
        if (e instanceof Conflict) continue;
        throw e;
      }
      // For this device it is now as if another one had changed it.
      const mine = readLink();
      return mine ? run(mine, false) : undefined;
    }
    throw new SyncError("Another device is saving at the same time. Try again in a moment.");
  });

/** Starts saving under a new code. */
export const startSync = () => tell(() => run({ code: makeCode(), version: 0, base: EMPTY, at: 0 }, true));

/** Connects this device to progress saved from another one. */
export const joinSync = (code: string) => tell(() => run({ code, version: 0, base: EMPTY, at: 0 }, false));

/** This device stops saving. The progress stays, here and online. */
export function leaveSync() {
  localStorage.removeItem(SYNC_KEY);
  localStorage.removeItem(SYNC_DIRTY);
  setStatus({ problem: undefined });
}

/** Deletes the online copy. Every device keeps its own progress. */
export const deleteSync = () =>
  tell(async () => {
    const link = readLink();
    if (!link) return;
    await dropOld();
    await ask("DELETE", { id: (await keysOf(link.code)).id });
    leaveSync();
  });
