import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BOARDS, DEFAULTS, LOOK_SCRIPT, readSettings } from "./settings";

describe("readSettings", () => {
  it("starts with the device's theme, the blue board and move sounds", () => {
    expect(readSettings(null)).toEqual({ theme: "auto", board: "blue", sound: true });
  });
  it("keeps what you chose and ignores anything it doesn't know", () => {
    expect(readSettings('{"theme":"light","board":"blue","sound":false}')).toEqual({ theme: "light", board: "blue", sound: false });
    expect(readSettings('{"theme":"pink","board":7,"sound":"yes"}')).toEqual(DEFAULTS);
    expect(readSettings('{"say":true}')).toEqual({ ...DEFAULTS, say: true });
    expect(readSettings('{"say":"yes"}')).toEqual(DEFAULTS);
    for (const bad of ["{", "null", "[]", "3"]) expect(readSettings(bad)).toEqual(DEFAULTS);
  });
});

/** Runs the script from the page's head against a pretend page. */
function look(saved: string | null, deviceIsLight: boolean, blocked = false) {
  const html = new Map<string, string>();
  const meta = { name: "", content: "" };
  let known = false;
  const listeners: (() => void)[] = [];
  const page = { saved, light: deviceIsLight };
  const document = {
    documentElement: { setAttribute: (k: string, v: string) => html.set(k, v) },
    querySelector: () => (known ? meta : null),
    createElement: () => meta,
    head: { appendChild: () => (known = true) },
  };
  const window: Record<string, unknown> = { addEventListener: (_: string, f: () => void) => listeners.push(f) };
  const matchMedia = () => ({
    get matches() {
      return page.light;
    },
    addEventListener: (_: string, f: () => void) => listeners.push(f),
  });
  const localStorage = {
    getItem: () => {
      if (blocked) throw new Error("blocked");
      return page.saved;
    },
  };
  new Function("window", "document", "matchMedia", "localStorage", LOOK_SCRIPT)(window, document, matchMedia, localStorage);
  return { html, meta, page, changed: () => listeners.forEach((f) => f()) };
}

describe("the look, set before the page is drawn", () => {
  it("follows the device until you choose", () => {
    expect(look(null, true).html.get("data-theme")).toBe("light");
    expect(look(null, false).html.get("data-theme")).toBe("dark");
    expect(look('{"theme":"dark"}', true).html.get("data-theme")).toBe("dark");
    expect(look('{"theme":"light","board":"brown"}', false).html).toEqual(new Map([["data-theme", "light"], ["data-board", "brown"]]));
  });
  it("still works when storage is blocked or holds nonsense", () => {
    expect(look(null, false, true).html.get("data-theme")).toBe("dark");
    expect(look('{"board":"<b>"}', true).html).toEqual(new Map([["data-theme", "light"], ["data-board", "blue"]]));
  });
  it("changes along when the device does, and colors the browser's own bar", () => {
    const l = look(null, false);
    const dark = l.meta.content;
    l.page.light = true;
    l.changed();
    expect(l.html.get("data-theme")).toBe("light");
    expect(l.meta.name).toBe("theme-color");
    expect(l.meta.content).not.toBe(dark);
  });
});

// ---------- The colors themselves ----------

const css = readFileSync("src/app/globals.css", "utf8");
const block = (selector: string) => {
  const at = css.indexOf(`${selector} {`);
  expect(at, selector).toBeGreaterThanOrEqual(0);
  return Object.fromEntries([...css.slice(at, css.indexOf("\n}", at)).matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
};
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe("text is readable", () => {
  const dark = block(":root");
  const light = { ...dark, ...block(':root[data-theme="light"]') };
  for (const [name, c] of Object.entries({ dark, light })) {
    it(`in the ${name} theme`, () => {
      const low: string[] = [];
      const check = (text: string, back: string, min = 4.5) => {
        const r = contrast(c[text], c[back]);
        if (r < min) low.push(`${text} on ${back}: ${r.toFixed(2)}`);
      };
      for (const back of ["--bg", "--surface", "--surface-2", "--surface-3", "--well", "--raised"]) {
        check("--label", back);
        check("--label-2", back);
      }
      for (const back of ["--bg", "--surface", "--surface-2", "--well"]) check("--label-3", back);
      const grades = Object.keys(c).filter((k) => k.startsWith("--t-"));
      expect(grades.length).toBe(10);
      for (const t of grades) for (const back of ["--bg", "--surface", "--surface-2"]) check(t, back, 4);
      check("--error-text", "--surface");
      check("--on-white", "--eval-white");
      check("--on-black", "--eval-black");
      expect(low).toEqual([]);
    });
  }
  it("has colors for every board", () => {
    for (const b of BOARDS) {
      const c = b.id === "green" ? dark : block(`:root[data-board="${b.id}"]`);
      expect([c["--board-light"], c["--board-dark"]], b.id).toEqual([b.light, b.dark]);
    }
  });
});
