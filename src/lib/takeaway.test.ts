import { beforeAll, describe, expect, it } from "vitest";
import { loadOpenings } from "./openings";
import { takeawayOf } from "./takeaway";
import { cp, fakeReview } from "./test-helpers";

beforeAll(loadOpenings);

// White gives a knight away on move 3, and a bishop on move 5.
const PGN = "1. e4 e5 2. Nf3 Nc6 3. Nd4 Nxd4 4. c3 Nc6 5. Ba6 bxa6 6. d3 *";
const review = () =>
  fakeReview(PGN, {
    4: { score: cp(30), best: "f1b5" },
    5: { score: cp(-300), best: "c6d4" },
    6: { score: cp(-300) },
    7: { score: cp(-300) },
    8: { score: cp(-250), best: "d2d4" },
    9: { score: cp(-600), best: "b7a6" },
    10: { score: cp(-600) },
    11: { score: cp(-600) },
  });

describe("the takeaway of a game", () => {
  it("is the tip for what cost you the most, with the move to look at", () => {
    const t = takeawayOf(review(), "w");
    expect(t.tip).toContain("look at every capture your opponent would have");
    expect(t.times).toBe(2);
    expect(t.worst).toMatchObject({ ply: 5, label: "3. Nd4" });
  });

  it("has nothing to correct for the side that made no mistakes", () => {
    expect(takeawayOf(review(), "b")).toEqual({ times: 0 });
  });

  it("points at the move when the reason isn't a pattern", () => {
    const t = takeawayOf(fakeReview("1. a3 a6 2. h3 h6 3. a4 a5 *", { 2: { score: cp(0), best: "e2e4" }, 3: { score: cp(-250) }, 4: { score: cp(-250) }, 5: { score: cp(-250) }, 6: { score: cp(-250) } }), "w");
    expect(t.tip).toBeUndefined();
    expect(t.worst?.ply).toBe(3);
  });

  it("names Black's moves as Black's", () => {
    const t = takeawayOf(fakeReview("1. e4 e5 2. Nf3 Qg5 3. Nxg5 *", { 3: { score: cp(30), best: "b8c6" }, 4: { score: cp(800), best: "f3g5" }, 5: { score: cp(800) } }), "b");
    expect(t.worst?.label).toBe("2... Qg5");
  });
});
