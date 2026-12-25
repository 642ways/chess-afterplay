import { expect, test, vi } from "vitest";
import { isBookPosition, loadOpenings } from "./openings";

let tries = 0;
vi.mock("@/data/openings.json", () => ({
  get default() {
    if (++tries === 1) throw new Error("offline");
    return { names: [], positions: {} };
  },
}));

test("the opening book can be loaded again after it failed", async () => {
  await expect(loadOpenings()).rejects.toThrow("Check your connection");
  await loadOpenings();
  expect(isBookPosition("8/8/8/8/8/8/8/8 w - - 0 1")).toBe(false);
});
