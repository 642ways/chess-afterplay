import { afterEach, describe, expect, it, vi } from "vitest";
import { latest, readStored, writeStored } from "./stored";

const blocked = {
  getItem: () => {
    throw new Error("SecurityError");
  },
  setItem: () => {
    throw new Error("SecurityError");
  },
};
const working = (saved: Record<string, string>) => ({
  getItem: (k: string) => saved[k] ?? null,
  setItem: (k: string, v: string) => void (saved[k] = v),
});

afterEach(() => vi.unstubAllGlobals());

describe("browser storage", () => {
  it("reads what was written", () => {
    vi.stubGlobal("localStorage", working({}));
    writeStored("a", "1");
    expect(readStored("a")).toBe("1");
    expect(readStored("b")).toBeNull();
  });

  it("doesn't break the page when the browser blocks it", () => {
    vi.stubGlobal("localStorage", blocked);
    expect(() => writeStored("a", "1")).not.toThrow();
    expect(readStored("a")).toBeNull();
  });

  it("takes what another tab saved since, or else what this one has", () => {
    vi.stubGlobal("localStorage", working({ lines: "[1,2]" }));
    expect(latest("lines", (raw) => JSON.parse(raw) as number[], [1])).toEqual([1, 2]);
    expect(latest("other", (raw) => JSON.parse(raw) as number[], [1])).toEqual([1]);
    vi.stubGlobal("localStorage", blocked);
    expect(latest("lines", (raw) => JSON.parse(raw) as number[], [1])).toEqual([1]);
  });
});
