import { describe, expect, it } from "vitest";
import { dangersIn } from "./danger";
import { fenAt } from "./trainer";

const at = (sans: string) => {
  const list = sans ? sans.split(" ") : [];
  return fenAt(list, list.length);
};
const found = (fen: string) => dangersIn(fen).pieces.map((p) => `${p.color}${p.piece}${p.square}`).sort();

describe("pieces in danger", () => {
  it("is none at the start, or when everything is protected", () => {
    expect(found(at(""))).toEqual([]);
    expect(found(at("e4 e5 Nf3 Nc6 Bb5"))).toEqual([]); // the bishop attacks a protected knight, the knight a protected pawn
  });
  it("finds a pawn or piece without protection, of either side", () => {
    expect(found(at("e4 e5 Nf3"))).toEqual(["bpe5"]);
    expect(found(at("e4 e5 Nf3 Qg5"))).toEqual(["bqg5"]); // the queen protects the pawn
    expect(found(at("e4 d5"))).toEqual(["wpe4"]); // dxe4 wins a pawn; exd5 Qxd5 is a trade
  });
  it("finds a protected piece attacked by a smaller one", () => {
    expect(found(at("e4 e5 Nf3 Nc6 Bb5 a6"))).toEqual(["wbb5"]);
    expect(found(at("d4 d5 Bf4 e6 e3 g5"))).toContain("wbf4");
  });
  it("counts the whole trade on the square", () => {
    // Two attackers on each pawn and one protector: whoever starts wins one. With one attacker nobody does.
    expect(found("4k3/8/5n2/3p4/4P3/2N5/8/4K3 w - - 0 1")).toEqual(["bpd5", "wpe4"]);
    expect(found("4k3/8/5n2/8/4P3/2N5/8/4K3 w - - 0 1")).toEqual([]);
  });
  it("knows that a pinned piece can't take", () => {
    // The knight on e5 is pinned to its king by the rook, so the queen on d3 is safe.
    expect(found("4k3/8/8/4n3/8/3Q4/8/4R1K1 b - - 0 1").includes("wqd3")).toBe(false);
  });
  it("in check says so, and still finds what you can take", () => {
    const d = dangersIn(at("e4 f5 Qh5+"));
    expect(d.check).toBe(true);
    expect(d.pieces.every((p) => p.color === "w")).toBe(true);
  });
  it("never counts a king", () => {
    expect(dangersIn(at("e4 f5 Qh5+")).pieces.some((p) => p.piece === "k")).toBe(false);
  });
  it("says it in words, the bigger pieces first", () => {
    expect(dangersIn(at("e4 e5 Nf3 Qg5"), "w").text).toBe("You can take the queen on g5. Nothing of yours is loose.");
    expect(dangersIn("4k3/8/5n2/3p4/4P3/2N5/8/4K3 w - - 0 1", "w").text).toBe("The pawn on e4 can be taken. You can take the pawn on d5.");
    expect(dangersIn(at("e4 e5 Nf3 Nc6 Bb5 a6"), "w").text).toBe("The bishop on b5 can be taken. There is nothing for you to take.");
    expect(dangersIn(at(""), "w").text).toBe("Nothing is in danger here, for either side.");
    expect(dangersIn(at("e4 e5 Nf3 Qg5")).text).toBe("White can take the queen on g5. Nothing of White's is loose.");
  });
});
