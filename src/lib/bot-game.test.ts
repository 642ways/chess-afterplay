import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import {
  again,
  botName,
  canMate,
  canReview,
  canTakeBack,
  pgnOf,
  pickColor,
  playMove,
  readGame,
  readPlaySettings,
  resultOf,
  startGame,
  spend,
  takeBack,
  theBot,
  yourTurn,
  type BotGame,
} from "./bot-game";
import { parsePgn } from "./pgn";
import { decodeShare, encodeShare } from "./share";
import { stamped } from "./bot-game";
import type { Color } from "./types";

describe("stamped", () => {
  const g: BotGame = { id: 1, elo: 1200, you: "w", sans: ["e4", "e5"], resigned: false, coach: true, at: 100 };
  it("has a new time after a move, a step back, resigning, or in another game", () => {
    for (const next of [{ ...g, sans: ["e4", "e5", "Nf3"] }, { ...g, sans: [] }, { ...g, resigned: true }, { ...g, id: 2 }]) expect(stamped(next, g, 500).at).toBe(500);
    expect(stamped(g, null, 500).at).toBe(500);
  });
  it("keeps its time when only the clock ran, or the coach was switched", () => {
    expect(stamped({ ...g, coach: false, clock: { base: 1, inc: 0, w: 1, b: 1 }, at: undefined }, g, 500).at).toBe(100);
  });
  it("is read back with its time", () => {
    expect(readGame(JSON.stringify(g))?.at).toBe(100);
  });
});

const game = (you: Color, moves: string, resigned = false): BotGame => ({
  id: 1,
  elo: 1200,
  you,
  sans: moves.split(" ").filter(Boolean),
  resigned,
  coach: false,
});

const FOOLS_MATE = "f3 e5 g4 Qh4#";
const STALEMATE = "e3 a5 Qh5 Ra6 Qxa5 h5 h4 Rah6 Qxc7 f6 Qxd7+ Kf7 Qxb7 Qd3 Qxb8 Qh7 Qxc8 Kg6 Qe6";
const SHUFFLE = "Nf3 Nf6 Ng1 Ng8";

describe("playing moves", () => {
  it("adds a legal move and refuses the rest", () => {
    const g = startGame({ elo: 1200, you: "w" }, 1);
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
  return { ...game("w", ""), sans: c.history() };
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
    if (c.isInsufficientMaterial()) return { ...game("w", ""), sans: c.history() };
  }
}

describe("a game from an opening line", () => {
  const line = { id: "ruy", name: "Main line", opening: "Ruy Lopez", plan: "Castle.", side: "w" as const, sans: "e4 e5 Nf3 Nc6 Bb5".split(" "), notes: {} };

  it("starts after the line's moves, on the line's side", () => {
    const g = startGame({ elo: 800, you: "b", line }, 1);
    expect(g).toMatchObject({ you: "w", sans: line.sans, from: { line: "ruy", name: "Ruy Lopez: Main line", plan: "Castle.", count: 5 } });
    expect(yourTurn(g)).toBe(false);
  });

  it("can't be taken back into the line", () => {
    let g = startGame({ elo: 800, you: "w", line }, 1);
    expect(canTakeBack(g)).toBe(false);
    g = playMove(g, "a7a6")!;
    expect(canTakeBack(g)).toBe(false);
    g = playMove(g, "b5a4")!;
    expect(takeBack(g).sans).toEqual([...line.sans, "a6"]);
  });

  it("can start from your own line, which has no opening's name", () => {
    const own = { ...line, opening: "Your lines", name: "My trap", own: true };
    expect(startGame({ elo: 800, you: "w", line: own }, 1).from?.name).toBe("My trap");
  });
});

describe("a game from another position", () => {
  // Black is to move, and it is move 12.
  const startFen = "r3k3/8/8/8/8/8/4P3/4K3 b - - 0 12";
  const line = { id: "x", name: "X", opening: "O", plan: "", side: "b" as Color, sans: [] as string[], notes: {}, startFen };
  const start = () => startGame({ elo: 800, you: "w", line, time: { base: 1000, inc: 0 } }, 1);
  const play = (g: BotGame, moves: string) => moves.split(" ").reduce((now, uci) => playMove(now, uci, 100)!, g);

  it("starts there, on your turn, with your clock", () => {
    const g = start();
    expect(g).toMatchObject({ you: "b", startFen, sans: [] });
    expect(yourTurn(g)).toBe(true);
    const one = play(g, "a8a1");
    expect(one.sans).toEqual(["Ra1+"]);
    expect(yourTurn(one)).toBe(false);
    expect(one.clock).toMatchObject({ b: 900, w: 1000 });
  });

  it("takes back to its start and no further", () => {
    expect(canTakeBack(start())).toBe(false);
    const one = play(start(), "a8a1");
    expect(takeBack(one).sans).toEqual([]);
    expect(takeBack(play(one, "e1d2")).sans).toEqual([]);
    const later = startGame({ elo: 800, you: "w", line: { ...line, sans: ["Ra1+"], side: "w" } }, 1);
    expect(canTakeBack(later)).toBe(false);
    expect(takeBack(play(later, "e1d2 a1a8")).sans).toEqual(["Ra1+"]);
  });

  it("starts again from the same position", () => {
    expect(again({ ...play(start(), "a8a1 e1d2"), resigned: true }, "w", 2)).toEqual({ ...start(), id: 2 });
  });

  it("knows how it ended", () => {
    expect(resultOf(start())).toBeNull();
    const mate = { ...start(), startFen: "r5k1/8/8/8/8/8/5PPP/6K1 b - - 0 30", sans: ["Ra1#"] };
    expect(resultOf(mate)).toMatchObject({ outcome: "won", score: "0-1" });
    // The start position counts as the first time.
    const shuffle = "a8b8 e1d1 b8a8 d1e1";
    expect(resultOf(play(start(), shuffle))).toBeNull();
    expect(resultOf(play(start(), `${shuffle} ${shuffle}`))).toMatchObject({ outcome: "drew", text: expect.stringContaining("three times") });
    // And the quiet moves before it count too.
    const quiet = { ...start(), startFen: startFen.replace(" 0 12", " 99 80") };
    expect(resultOf(play(quiet, "a8a7"))).toMatchObject({ outcome: "drew", text: expect.stringContaining("Fifty moves") });
  });

  it("opens its review from there, with the right move numbers", async () => {
    const pgn = pgnOf(play(start(), "a8a1 e1d2 a1a8"));
    expect(pgn).toContain("12... Ra1+ 13. Kd2 Ra8 *");
    const shared = await decodeShare(`#${await encodeShare(parsePgn(pgn), "fast")}`);
    const review = parsePgn(shared!.pgn);
    expect(review).toMatchObject({ startFen, white: "Bot (800)", black: "You" });
    expect(review.moves.map((m) => m.san)).toEqual(["Ra1+", "Kd2", "Ra8"]);
  });

  it("comes back after a reload, and is dropped when its position is damaged", () => {
    const g = play(start(), "a8a1 e1d2");
    expect(readGame(JSON.stringify(g))).toEqual(g);
    const damaged = ["", "x", 5, null, {}, "8/8/8/8/8/8/8/8 w - - 0 1", "r3k3/8/8/8/8/8/4P3/4K3", startFen.replace(" b ", " w ")];
    for (const bad of damaged) expect(readGame(JSON.stringify({ ...g, startFen: bad }))).toBeNull();
  });
});

describe("a game with a clock", () => {
  const start = () => startGame({ elo: 800, you: "w", time: { base: 300_000, inc: 2000 } }, 1);

  it("takes the time from whoever moved, and adds the extra seconds", () => {
    const one = playMove(start(), "e2e4", 5000)!;
    expect(one.clock).toEqual({ inc: 2000, base: 300_000, w: 297_000, b: 300_000 });
    expect(playMove(one, "e7e5", 1000)!.clock).toMatchObject({ w: 297_000, b: 301_000 });
  });

  it("is lost by whoever runs out of time, without the move", () => {
    const mine = playMove(start(), "e2e4", 300_000)!;
    expect(mine.sans).toEqual([]);
    expect(resultOf(mine)).toMatchObject({ outcome: "lost", text: expect.stringContaining("Your time ran out") });
    const bots = playMove(playMove(start(), "e2e4", 0)!, "e7e5", 400_000)!;
    expect(resultOf(bots)).toMatchObject({ outcome: "won", score: "1-0" });
  });

  it("is a draw when the other side can't checkmate", () => {
    const board = (pieces: string) => `${pieces} w - - 0 1`;
    expect(canMate(board("k7/8/8/8/8/8/8/K6Q"), "w")).toBe(true);
    expect(canMate(board("k7/8/8/8/8/8/8/K6Q"), "b")).toBe(false);
    expect(canMate(board("k6n/8/8/8/8/8/P7/K7"), "b")).toBe(false);
    expect(canMate(board("k6n/8/8/8/8/8/P7/K7"), "w")).toBe(true);
    expect(canMate(board("k5bn/8/8/8/8/8/P7/K7"), "b")).toBe(true);
  });

  it("starts again with full clocks", () => {
    const line = { id: "x", name: "X", opening: "O", plan: "", side: "b" as const, sans: ["e4", "e5"], notes: {} };
    const g = startGame({ elo: 800, you: "w", coach: true, line, time: { base: 1000, inc: 0 } }, 1);
    const played = { ...playMove(playMove(g, "g1f3", 300)!, "b8c6", 200)!, resigned: true };
    expect(again(played, "w", 2)).toEqual({ ...g, id: 2 });
    expect(again(game("w", "e4 e5", true), "b", 2)).toEqual({ ...game("b", ""), id: 2 });
  });

  it("counts time spent without a move", () => {
    expect(spend(start(), 1000).clock?.w).toBe(299_000);
    expect(spend(start(), 1e9).clock?.w).toBe(0);
    const g = game("w", "");
    expect(spend(g, 1000)).toBe(g);
  });
});

describe("the saved game", () => {
  it("comes back as it was", () => {
    const g = game("b", "e4 e5 Nf3");
    expect(readGame(JSON.stringify(g))).toEqual(g);
    const full: BotGame = { ...g, coach: true, from: { line: "x", name: "X", plan: "", count: 2 }, clock: { base: 60_000, inc: 0, w: 5, b: 7 } };
    expect(readGame(JSON.stringify(full))).toEqual(full);
    // Saved before there was a coach.
    expect(readGame(JSON.stringify({ elo: 800, you: "w", sans: ["e4"], resigned: false }))).toEqual({ id: 0, elo: 800, you: "w", sans: ["e4"], resigned: false, coach: false });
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
      JSON.stringify({ ...g, clock: { base: 1, inc: 0, w: "x", b: 1 } }),
      JSON.stringify({ ...g, from: { line: "x", name: "X", plan: "", count: 3 } }),
    ];
    for (const raw of damaged) expect(readGame(raw)).toBeNull();
  });
});

describe("a bot like one opponent", () => {
  const g = startGame({ elo: 1500, real: true, foe: { who: "chesscom:erik", name: "erik" }, you: "w" }, 1);
  it("keeps who it is, and has a name of its own", () => {
    expect(g.real).toBeUndefined();
    expect(readGame(JSON.stringify(g))).toEqual(g);
    expect(botName(g)).toBe("Bot like erik (1500)");
    expect(theBot(g)).toBe("the 1500 bot that opens like erik");
    expect(readGame(JSON.stringify({ ...g, foe: { who: "x", name: "y" } }))).toBeNull();
  });
});

describe("the coach's questions", () => {
  const asked = [{ at: 4, kind: "danger" as const, how: "right" as const }, { at: 6, kind: "free" as const, how: "shown" as const }];
  const g: BotGame = { ...startGame({ elo: 800, you: "w", coach: true, ask: true }, 1), sans: "e4 e5 Nf3 Nc6 Bc4 Bc5".split(" "), asked };
  it("are saved with the game, and dropped when you take back or start again", () => {
    expect(readGame(JSON.stringify(g))).toEqual(g);
    expect(takeBack(g).asked).toEqual([asked[0]]);
    expect(again(g, "w", 2)).toMatchObject({ ask: true });
    expect(again(g, "w", 2).asked).toBeUndefined();
  });
  it("must have the right shape", () => {
    expect(readGame(JSON.stringify({ ...g, asked: [{ at: 4, kind: "x", how: "right" }] }))).toBeNull();
    expect(readGame(JSON.stringify({ ...g, ask: "yes" }))).toBeNull();
  });
});

describe("settings", () => {
  it("come back as they were", () => {
    const mine = { elo: 1800, style: "solid", real: true, foe: false, side: "random", coach: false, ask: false, time: "10", line: "ruy" };
    expect(readPlaySettings(JSON.stringify(mine))).toEqual(mine);
  });

  it("fall back to the usual ones, each by itself", () => {
    const usual = readPlaySettings(null);
    expect(usual).toEqual({ elo: 1200, style: "balanced", real: false, foe: false, side: "w", coach: true, ask: true, time: "none", line: null });
    expect(readPlaySettings("{")).toEqual(usual);
    expect(readPlaySettings(JSON.stringify({ elo: 5000, side: "b" }))).toEqual({ ...usual, side: "b" });
    expect(readPlaySettings(JSON.stringify({ elo: 600, side: "green" }))).toEqual({ ...usual, elo: 600 });
    expect(readPlaySettings(JSON.stringify({ coach: 1, style: "wild", time: "x", line: 5 }))).toEqual(usual);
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
    expect(white).toMatchObject({ white: "You", black: botName({ elo: 1200 }), result: "0-1" });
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
