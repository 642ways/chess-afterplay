import { describe, expect, it } from "vitest";
import { soundFor } from "./sound";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const E4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

describe("soundFor", () => {
  it("tells a move from a capture", () => {
    expect(soundFor(START, E4)).toBe("move");
    expect(soundFor("4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1", "4k3/8/8/3P4/8/8/8/4K3 b - - 0 1")).toBe("capture");
  });
  it("lets a check and the end of the game be heard above that", () => {
    expect(soundFor("4k3/8/8/8/8/8/8/R3K3 w - - 0 1", "R3k3/8/8/8/8/8/8/4K3 b - - 1 1")).toBe("check");
    expect(soundFor("7k/8/6K1/8/8/8/8/R7 w - - 0 1", "R6k/8/6K1/8/8/8/8/8 b - - 1 1")).toBe("end");
    expect(soundFor("7k/8/6K1/8/8/8/8/5Q2 w - - 0 1", "7k/5Q2/6K1/8/8/8/8/8 b - - 1 1")).toBe("end");
  });
  it("is an ordinary move when a piece comes back on stepping backwards", () => {
    expect(soundFor("4k3/8/8/3P4/8/8/8/4K3 b - - 0 1", "4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1")).toBe("move");
  });
  it("is silent when nothing changed or the position isn't one", () => {
    expect(soundFor(E4, E4)).toBeNull();
    expect(soundFor(START, "8/8/8/8/8/8/8/8 w - - 0 1")).toBeNull();
  });
});
