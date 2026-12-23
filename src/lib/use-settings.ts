import { useSyncExternalStore } from "react";
import { DEFAULTS, readSettings, SETTINGS_KEY, type Settings } from "./settings";

// One copy for the page, read again only when the stored text changes.
let cached: { raw: string | null; settings: Settings } = { raw: null, settings: DEFAULTS };
let unsaved: Settings | null = null; // storage blocked: the choice still holds for this visit
const listeners = new Set<() => void>();

export function getSettings(): Settings {
  if (unsaved) return unsaved;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw !== cached.raw) cached = { raw, settings: readSettings(raw) };
  } catch {
    // Storage blocked: the defaults.
  }
  return cached.settings;
}

export function saveSettings(change: Partial<Settings>) {
  const next = { ...getSettings(), ...change };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    window.applyLook?.();
  } catch {
    unsaved = next;
    if (next.theme !== "auto") document.documentElement.setAttribute("data-theme", next.theme);
    document.documentElement.setAttribute("data-board", next.board);
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  window.addEventListener("storage", l);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", l);
  };
}

export const useSettings = () => useSyncExternalStore(subscribe, getSettings, () => DEFAULTS);
