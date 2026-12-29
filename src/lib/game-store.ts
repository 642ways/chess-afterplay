import { isChecked, type Checked, type HabitGame } from "./habits";
import type { History } from "./history";

/*
 * Games already read and engine checks already done, kept in the browser (IndexedDB:
 * thousands of them don't fit in localStorage). When the browser blocks it, the games are
 * read again and only the newest checks are remembered (see readChecked).
 */

const NAME = "afterplay";
const VERSION = 3; // when HabitGame changes: raise it, and empty "games" and "players" below. Never empty "checks".

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(NAME, VERSION);
    req.onupgradeneeded = (e) => {
      const db = req.result;
      if (e.oldVersion < 1) {
        db.createObjectStore("games"); // "chesscom:ann|<game id>" -> HabitGame
        db.createObjectStore("players"); // "chesscom:ann" -> { next }
      }
      if (e.oldVersion < 2) db.createObjectStore("checks"); // <game id> -> Checked, for every player
      if (e.oldVersion > 0 && e.oldVersion < 3) {
        // Saved without ratings: read again.
        for (const name of ["games", "players"]) req.transaction!.objectStore(name).clear();
      }
    };
    req.onsuccess = () => {
      req.result.onversionchange = () => {
        req.result.close(); // a newer version of the page in another tab needs it
        opening = null;
      };
      // Safari can end the connection while the page is in the background: the next save opens a new one.
      req.result.onclose = () => {
        opening = null;
      };
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error("The saved games are in use by an older tab."));
  }).catch((e) => {
    opening = null;
    throw e;
  });
  return opening;
}

const result = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

const finished = (tx: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = tx.onerror = () => reject(tx.error);
  });

export async function readSaved(who: string): Promise<History> {
  try {
    const tx = (await open()).transaction(["games", "players"]);
    const [player, games] = await Promise.all([
      result(tx.objectStore("players").get(who) as IDBRequest<{ next: string | null } | undefined>),
      result(tx.objectStore("games").getAll(IDBKeyRange.bound(`${who}|`, `${who}|\uffff`)) as IDBRequest<HabitGame[]>),
    ]);
    if (player) return { games: games.sort((a, b) => b.playedAt - a.playedAt), next: player.next };
  } catch {
    // Blocked or damaged: read the games from the site.
  }
  return { games: [], next: null };
}

/** Adds games and moves the mark for the older ones, both or neither. */
export async function saveGames(who: string, games: HabitGame[], next: string | null): Promise<void> {
  try {
    const tx = (await open()).transaction(["games", "players"], "readwrite");
    for (const g of games) tx.objectStore("games").put(g, `${who}|${g.id}`);
    tx.objectStore("players").put({ next }, who);
    await finished(tx);
  } catch {
    // Storage full or blocked: the games still show for this visit.
  }
}

export async function readChecks(): Promise<Checked[]> {
  try {
    const store = (await open()).transaction("checks").objectStore("checks");
    return (await result(store.getAll() as IDBRequest<unknown[]>)).filter(isChecked);
  } catch {
    return [];
  }
}

export async function saveChecks(checks: Checked[]): Promise<void> {
  if (checks.length === 0) return;
  try {
    const tx = (await open()).transaction("checks", "readwrite");
    for (const c of checks) tx.objectStore("checks").put(c, c.id);
    await finished(tx);
  } catch {
    // Storage full or blocked: localStorage still has the newest ones.
  }
}
