/*
 * How the site looks and sounds, chosen in the settings menu and kept in this browser (and online, see sync-link.ts).
 * The theme and the board colors are attributes on <html>; globals.css does the rest.
 * The part that reads and saves them in the browser is use-settings.ts.
 */

export type Theme = "auto" | "light" | "dark";
export type BoardColors = "green" | "brown" | "blue" | "gray";

export interface Settings {
  theme: Theme; // auto: whatever the device uses
  board: BoardColors;
  sound: boolean;
  say?: true; // moves read out loud
  at?: number; // when you last changed something, so your devices know which choice is newer
}

export const DEFAULTS: Settings = { theme: "auto", board: "blue", sound: true };

export const THEMES: { id: Theme; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

/** The same colors as in globals.css, for the samples in the menu. */
export const BOARDS: { id: BoardColors; label: string; light: string; dark: string }[] = [
  { id: "green", label: "Green", light: "#ebecd0", dark: "#739552" },
  { id: "brown", label: "Brown", light: "#edd6b0", dark: "#b88762" },
  { id: "blue", label: "Blue", light: "#eeeeee", dark: "#7086b8" },
  { id: "gray", label: "Gray", light: "#e6e5e2", dark: "#97948e" },
];

export const SETTINGS_KEY = "afterplay:settings";

export function readSettings(raw: string | null): Settings {
  try {
    const v = JSON.parse(raw ?? "null") as Partial<Record<keyof Settings, unknown>> | null;
    return {
      theme: THEMES.find((t) => t.id === v?.theme)?.id ?? DEFAULTS.theme,
      board: BOARDS.find((b) => b.id === v?.board)?.id ?? DEFAULTS.board,
      sound: typeof v?.sound === "boolean" ? v.sound : DEFAULTS.sound,
      ...(v?.say === true && { say: true as const }),
      ...(Number.isFinite(v?.at) && { at: v!.at as number }),
    };
  } catch {
    return DEFAULTS;
  }
}

/**
 * Runs in the page's head, before anything is drawn, so a light page never flashes dark first.
 * It is text because it can't wait for the app's code. It runs again when the device's theme
 * changes, when you change a setting in another tab, and (as window.applyLook) in this one.
 */
export const LOOK_SCRIPT = `(function(){
var light=matchMedia("(prefers-color-scheme: light)"),html=document.documentElement;
function look(){
var s={};try{s=JSON.parse(localStorage.getItem("${SETTINGS_KEY}"))||{}}catch(e){}
var theme=s.theme==="light"||s.theme==="dark"?s.theme:light.matches?"light":"dark";
html.setAttribute("data-theme",theme);
html.setAttribute("data-board",${JSON.stringify(BOARDS.map((b) => b.id))}.indexOf(s.board)<0?"${DEFAULTS.board}":s.board);
var bar=document.querySelector('meta[name="theme-color"]');
if(!bar){bar=document.createElement("meta");bar.name="theme-color";document.head.appendChild(bar)}
bar.content=theme==="light"?"#f4f2ec":"#1d1c1a";
}
look();window.applyLook=look;
if(light.addEventListener)light.addEventListener("change",look);
window.addEventListener("storage",look);
})()`;

declare global {
  interface Window {
    applyLook?: () => void;
  }
}
