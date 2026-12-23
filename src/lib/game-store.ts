import type { HabitGame } from "./habits";
import type { History } from "./history";

/*
 * Games already read, kept in the browser (IndexedDB: thousands of games don't fit in
 * localStorage). Only a shortcut: when the browser blocks it, the games are read again.
 */

const NAME = "afterplay";
const VERSION = 1; // raise it when HabitGame changes: the stores are emptied and the games read again

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const store of [...db.objectStoreNames]) db.deleteObjectStore(store);
      db.createObjectStore("games"); // "chesscom:ann|<game id>" -> HabitGame
      db.createObjectStore("players"); // "chesscom:ann" -> { next }
    };
    req.onsuccess = () => {
      req.result.onversionchange = () => {
        req.result.close(); // a newer version of the page in another tab needs it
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
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Storage full or blocked: the games still show for this visit.
  }
}
