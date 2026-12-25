import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import {
  botName,
  canReview,
  canTakeBack,
  pgnOf,
  pickColor,
  playMove,
  readGame,
  readPlaySettings,
  resultOf,
  startGame,
  takeBack,
  yourTurn,
  type BotGame,
} from "./bot-game";
import { parsePgn } from "./pgn";
import { decodeShare, encodeShare } from "./share";
import type { Color } from "./types";

const game = (you: Color, moves: string, resigned = false): BotGame => ({ elo: 1200, you, sans: moves.split(" ").filter(Boolean), resigned });

const FOOLS_MATE = "f3 e5 g4 Qh4#";
const STALEMATE = "e3 a5 Qh5 Ra6 Qxa5 h5 h4 Rah6 Qxc7 f6 Qxd7+ Kf7 Qxb7 Qd3 Qxb8 Qh7 Qxc8 Kg6 Qe6";
const SHUFFLE = "Nf3 Nf6 Ng1 Ng8";

describe("playing moves", () => {
  it("adds a legal move and refuses the rest", () => {
    const g = startGame(1200, "w");
    expect(playMove(g, "e2e4")?.sans).toEqual(["e4"]);
    expect(playMove(g, "e2e5")).toBeNull();
    expect(playMove(g, "nonsense")).toBeNull();
    expect(g.sans).toEqual([]);
  });

  it("promotes to the piece asked for", () => {
    const g = game("w", "a4 b5 axb5 a6 bxa6 Bb7 axb7 h6");
    expect(playMove(g, "b7a8n")?.sans.at(-1)).toBe("bxa8=N");
  });

  it("knows whose turn it is", () => {
    expect(yourTurn(game("w", ""))).toBe(true);
    expect(yourTurn(game("b", ""))).toBe(false);
    expect(yourTurn(game("b", "e4"))).toBe(true);
    expect(yourTurn(game("w", "e4"))).toBe(false);
  });
});

describe("taking back", () => {
  it("removes your move and the bot's reply", () => {
    expect(takeBack(game("w", "e4 e5")).sans).toEqual([]);
    expect(takeBack(game("w", "e4 e5 Nf3 Nc6")).sans).toEqual(["e4", "e5"]);
    expect(takeBack(game("b", "e4 e5 Nf3")).sans).toEqual(["e4"]);
  });

  it("removes only your move while the bot is thinking", () => {
    expect(takeBack(game("w", "e4")).sans).toEqual([]);
    expect(takeBack(game("w", "e4 e5 Nf3")).sans).toEqual(["e4", "e5"]);
    expect(takeBack(game("b", "e4 e5")).sans).toEqual(["e4"]);
  });

  it("does nothing before your first move", () => {
    expect(canTakeBack(game("w", ""))).toBe(false);
    expect(canTakeBack(game("b", ""))).toBe(false);
    expect(canTakeBack(game("b", "e4"))).toBe(false);
    expect(takeBack(game("b", "e4")).sans).toEqual(["e4"]);
    expect(canTakeBack(game("b", "e4 e5"))).toBe(true);
    expect(canTakeBack(game("w", "e4"))).toBe(true);
  });
});

describe("results", () => {
  it("is null while the game goes on", () => {
    expect(resultOf(game("w", ""))).toBeNull();
    expect(resultOf(game("w", "e4 e5"))).toBeNull();
  });

  it("tells a checkmate from your side", () => {
    expect(resultOf(game("b", FOOLS_MATE))).toMatchObject({ outcome: "won", score: "0-1" });
    expect(resultOf(game("w", FOOLS_MATE))).toMatchObject({ outcome: "lost", score: "0-1" });
  });

  it("counts resigning as a loss, for either color", () => {
    expect(resultOf(game("w", "e4", true))).toMatchObject({ outcome: "lost", score: "0-1" });
    expect(resultOf(game("b", "e4", true))).toMatchObject({ outcome: "lost", score: "1-0" });
  });

  it("knows stalemate, and who has no move", () => {
    expect(resultOf(game("w", STALEMATE))).toMatchObject({ outcome: "drew", score: "1/2-1/2", text: expect.stringContaining("The bot has no move") });
    expect(resultOf(game("b", STALEMATE))?.text).toContain("You have no move");
  });

  it("ends when a position comes up three times", () => {
    expect(resultOf(game("w", SHUFFLE))).toBeNull();
    expect(resultOf(game("w", `${SHUFFLE} ${SHUFFLE}`))).toMatchObject({ outcome: "drew", text: expect.stringContaining("three times") });
  });

  it("ends after fifty moves without a capture or a pawn move", () => {
    const g = fiftyMoves();
    expect(resultOf({ ...g, sans: g.sans.slice(0, -1) })).toBeNull();
    expect(resultOf(g)).toMatchObject({ outcome: "drew", text: expect.stringContaining("Fifty moves") });
  });

  it("ends when there aren't enough pieces for a checkmate", () => {
    const g = bareKings();
    expect(resultOf(g)).toMatchObject({ outcome: "drew", text: expect.stringContaining("enough pieces") });
  });
});

/** Quiet moves only, always to the position seen least often. */
function fiftyMoves(): BotGame {
  const seen = new Map<string, number>();
  const c = new Chess();
  const key = () => c.fen().split(" ").slice(0, 4).join(" ");
  while (c.history().length < 100) {
    const options = c
      .moves({ verbose: true })
      .filter((m) => m.piece !== "p" && !m.captured && !m.san.includes("+"))
      .map((m) => ({ m, n: seen.get(m.after.split(" ").slice(0, 4).join(" ")) ?? 0 }))
      .sort((a, b) => a.n - b.n);
    c.move(options[0].m.san);
    seen.set(key(), (seen.get(key()) ?? 0) + 1);
  }
  return { elo: 1200, you: "w", sans: c.history(), resigned: false };
}

/** Both sides take whatever they can, in an order that is the same every time, until only little is left. */
function bareKings(): BotGame {
  let seed = 1;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (;;) {
    const c = new Chess();
    while (!c.isGameOver()) {
      const all = c.moves({ verbose: true });
      const takes = all.filter((m) => m.captured);
      const from = takes.length ? takes : all;
      c.move(from[Math.floor(random() * from.length)].san);
    }
    if (c.isInsufficientMaterial()) return { elo: 1200, you: "w", sans: c.history(), resigned: false };
  }
}

describe("the saved game", () => {
  it("comes back as it was", () => {
    const g = game("b", "e4 e5 Nf3");
    expect(readGame(JSON.stringify(g))).toEqual(g);
    expect(readGame(JSON.stringify({ ...g, resigned: true }))?.resigned).toBe(true);
  });

  it("is dropped when damaged", () => {
    const g = game("w", "e4 e5");
    const damaged = [
      null,
      "",
      "{",
      "null",
      "7",
      "[]",
      JSON.stringify({ ...g, you: "x" }),
      JSON.stringify({ ...g, elo: "1200" }),
      JSON.stringify({ ...g, elo: 99999 }),
      JSON.stringify({ ...g, elo: 1234 }),
      JSON.stringify({ ...g, sans: "e4" }),
      JSON.stringify({ ...g, sans: ["e4", 5] }),
      JSON.stringify({ ...g, sans: ["e4", "e4"] }),
    ];
    for (const raw of damaged) expect(readGame(raw)).toBeNull();
  });
});

describe("settings", () => {
  it("come back as they were", () => {
    expect(readPlaySettings(JSON.stringify({ elo: 1800, side: "random" }))).toEqual({ elo: 1800, side: "random" });
  });

  it("fall back to the usual ones, each by itself", () => {
    const usual = readPlaySettings(null);
    expect(usual).toEqual({ elo: 1200, side: "w" });
    expect(readPlaySettings("{")).toEqual(usual);
    expect(readPlaySettings(JSON.stringify({ elo: 5000, side: "b" }))).toEqual({ elo: 1200, side: "b" });
    expect(readPlaySettings(JSON.stringify({ elo: 600, side: "green" }))).toEqual({ elo: 600, side: "w" });
  });

  it("random picks either side", () => {
    expect(pickColor("random", () => 0.1)).toBe("w");
    expect(pickColor("random", () => 0.9)).toBe("b");
    expect(pickColor("b", () => 0.1)).toBe("b");
  });
});

describe("the review", () => {
  it("needs two moves", () => {
    expect(canReview(game("w", "e4", true))).toBe(false);
    expect(canReview(game("w", "e4 e5", true))).toBe(true);
  });

  it("names both sides, and the bot's rating once, in its name", () => {
    const white = parsePgn(pgnOf(game("w", FOOLS_MATE)));
    expect(white).toMatchObject({ white: "You", black: botName(1200), result: "0-1" });
    expect(white.blackElo).toBeUndefined();
    const black = parsePgn(pgnOf(game("b", FOOLS_MATE)));
    expect(black).toMatchObject({ white: "Bot (1200)", black: "You", result: "0-1" });
    expect(black.moves.map((m) => m.san)).toEqual(FOOLS_MATE.split(" "));
  });

  it("keeps all of it in a share link", async () => {
    const shared = await decodeShare(`#${await encodeShare(parsePgn(pgnOf(game("b", "e4 e5 Nf3", true))), "fast")}`);
    expect(shared?.preset).toBe("fast");
    expect(parsePgn(shared!.pgn)).toMatchObject({ white: "Bot (1200)", black: "You", result: "1-0" });
  });
});
