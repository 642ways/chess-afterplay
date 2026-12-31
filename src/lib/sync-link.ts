import { useEffect, useMemo, useSyncExternalStore } from "react";
import { SETTINGS_KEY } from "./settings";
import { readStored, SAVED, writeStored } from "./stored";
import type { Bundle } from "./sync-merge";

/*
 * Whether this device saves online, and when it does so by itself. Small on purpose, since every
 * page has it: the work is in sync.ts, which is only loaded for devices with a code.
 */

export const SYNC_KEY = "afterplay:sync";
export const SYNC_DIRTY = "afterplay:sync-dirty"; // something here isn't saved online yet
export const SYNCED = "afterplay:synced"; // another device's progress arrived

/** What is saved online, as the browser's keys. Written out, so pages don't load the code behind each of them; tested against it. */
export const SYNCED_KEYS = ["trainer-progress", "trainer-lines", "plans-solved", "endgames", "bot-record", "habits-checked", "habits-user", "me", "settings", "play-game", "reviews"].map((k) => `afterplay:${k}`);

export interface Link {
  code: string;
  version: number; // of the online copy this device last saw
  base: Bundle; // and what was in it
  at: number; // when that was
  old?: string; // the code before this one, while its online copy still has to be deleted
}

export interface Status {
  busy: boolean;
  problem?: string;
}

export function readLink(): Link | null {
  try {
    const v = JSON.parse(readStored(SYNC_KEY) ?? "null") as Link | null;
    return typeof v?.code === "string" && Number.isSafeInteger(v.version) && v.base ? v : null;
  } catch {
    return null;
  }
}

let status: Status = { busy: false };
const OFF: Status = { busy: false };
const listeners = new Set<() => void>();

export function setStatus(change: Partial<Status>) {
  status = { ...status, ...change };
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const useSyncStatus = () => useSyncExternalStore(subscribe, () => status, () => OFF);

const OWN_LOOK_KEY = "afterplay:own-look"; // this device keeps its own theme, board and sound

export const sameLook = () => !readStored(OWN_LOOK_KEY);

/** Whether this device looks like your others. Turning it on takes the look they share. */
export function setSameLook(on: boolean) {
  try {
    if (!on) localStorage.setItem(OWN_LOOK_KEY, "1");
    else {
      localStorage.removeItem(OWN_LOOK_KEY);
      const shared = readLink()?.base.look?.look;
      if (shared) localStorage.setItem(SETTINGS_KEY, JSON.stringify(shared));
      window.applyLook?.();
      window.dispatchEvent(new Event(SYNCED));
      window.dispatchEvent(new CustomEvent(SAVED, { detail: SETTINGS_KEY }));
    }
  } catch {
    // Storage blocked: there is no connection then either.
  }
  listeners.forEach((l) => l());
}

const watchLink = (l: () => void) => {
  const stop = subscribe(l);
  window.addEventListener("storage", l); // connected or left in another tab
  return () => {
    stop();
    window.removeEventListener("storage", l);
  };
};

/** This device's connection: undefined until the page is in the browser, null when there is none. */
export function useLink(): Link | null | undefined {
  const raw = useSyncExternalStore(watchLink, () => readStored(SYNC_KEY) ?? "", () => undefined);
  return useMemo(() => (raw === undefined ? undefined : raw ? readLink() : null), [raw]);
}

export const useSameLook = () => useSyncExternalStore(watchLink, sameLook, () => true);

/** Whether this site has a database to save in. */
export async function canSaveOnline(): Promise<boolean> {
  try {
    const res = await fetch("/api/progress", { cache: "no-store" });
    return res.ok && ((await res.json()) as { ready: boolean }).ready;
  } catch {
    return false;
  }
}

const OFFERED_KEY = "afterplay:can-sync";

/** The same for the settings menu, which every page has: a yes is remembered, so its row is there when the menu opens. */
export async function offersSaving(): Promise<boolean> {
  if (readStored(OFFERED_KEY)) return true;
  const yes = await canSaveOnline();
  if (yes) writeStored(OFFERED_KEY, "1");
  return yes;
}

/** Reads the page's saved data again when another device's progress arrives. `read` must not change between renders. */
export function useSynced(read: () => void) {
  useEffect(() => {
    window.addEventListener(SYNCED, read);
    return () => window.removeEventListener(SYNCED, read);
  }, [read]);
}

const SOON = 4000; // ms after something was saved
const APART = 30_000; // at least this long between two saves
const MOVES = 20_000; // less while you play a bot: a page that is closed at once has no time to save its last moves
const LOOK = 5000; // and between two looks for what another device saved

/** Saves by itself: when the page opens or comes back, soon after a change, and when you leave with something unsaved. */
export function useAutoSync() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let due = 0;
    const go = () => {
      clearTimeout(timer);
      timer = undefined;
      if (readLink()) void import("./sync").then((m) => m.syncNow(), () => undefined); // offline: later
    };
    const open = () => {
      const link = readLink();
      if (link && (readStored(SYNC_DIRTY) || Date.now() - link.at > LOOK)) go();
    };
    const saved = (e: Event) => {
      const link = readLink();
      if (!link || !SYNCED_KEYS.includes((e as CustomEvent<string>).detail)) return;
      try {
        localStorage.setItem(SYNC_DIRTY, "1");
      } catch {
        // Storage full: it still goes with the next save.
      }
      const apart = (e as CustomEvent<string>).detail === "afterplay:play-game" ? MOVES : APART;
      const at = Math.max(Date.now() + SOON, link.at + apart);
      if (timer && due <= at) return;
      clearTimeout(timer);
      due = at;
      timer = setTimeout(go, at - Date.now());
    };
    const seen = () => (document.visibilityState === "visible" ? open() : timer && go());
    open();
    window.addEventListener(SAVED, saved);
    window.addEventListener("online", open);
    document.addEventListener("visibilitychange", seen);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(SAVED, saved);
      window.removeEventListener("online", open);
      document.removeEventListener("visibilitychange", seen);
    };
  }, []);
}
