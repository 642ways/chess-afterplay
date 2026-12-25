/*
 * What the browser keeps for this site. It can refuse (blocked, private or full storage):
 * reading then finds nothing and saving does nothing, and the page works for this visit.
 */

export function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStored(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Nothing to do: see above.
  }
}

/**
 * The saved data as it is now, so a change made in another tab isn't lost when this one saves.
 * With nothing saved, or storage blocked, it is what this tab has.
 */
export function latest<T>(key: string, read: (raw: string) => T, here: T): T {
  const raw = readStored(key);
  return raw === null ? here : read(raw);
}
