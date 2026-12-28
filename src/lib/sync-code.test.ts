import { describe, expect, test } from "vitest";
import { CODE_LENGTH, keysOf, makeCode, readCode, seal, showCode, unseal } from "./sync-code";

describe("the code", () => {
  test("is long, different each time, and reads back as shown", () => {
    const codes = Array.from({ length: 50 }, makeCode);
    expect(new Set(codes).size).toBe(50);
    for (const c of codes) {
      expect(c).toMatch(/^[0-9A-HJKMNP-TV-Z]{25}$/);
      expect(readCode(showCode(c))).toBe(c);
    }
  });

  test("forgives how it is typed, and nothing else", () => {
    expect(readCode(" abcde fghjk-01234–56789 oilvw ")).toBe("ABCDEFGHJK0123456789011VW");
    for (const bad of ["", "ABCDE", "A".repeat(CODE_LENGTH - 1), "A".repeat(CODE_LENGTH + 1), "U".repeat(CODE_LENGTH), "é".repeat(CODE_LENGTH)]) expect(readCode(bad)).toBeNull();
  });
});

describe("the lock", () => {
  test("only the same code opens it, and the id doesn't show the code", async () => {
    const [a, b] = await Promise.all([keysOf("A".repeat(25)), keysOf("B".repeat(25))]);
    expect(a.id).toMatch(/^[0-9a-f]{64}$/);
    expect(a.id).not.toBe(b.id);
    const value = { text: "Grünfeld ♞", many: Array.from({ length: 3000 }, (_, i) => i) };
    const locked = await seal(a.key, value);
    expect(await unseal(a.key, locked)).toEqual(value);
    await expect(unseal(b.key, locked)).rejects.toThrow();
    const at = 40;
    await expect(unseal(a.key, locked.slice(0, at) + (locked[at] === "A" ? "B" : "A") + locked.slice(at + 1))).rejects.toThrow();
    expect(await seal(a.key, value)).not.toBe(locked); // the same progress never looks the same twice
  });
});
