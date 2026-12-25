import { Chess } from "chess.js";
import { ELO_STEP, MAX_ELO, MIN_ELO } from "./bots";
import { YOU } from "./me";
import { other } from "./score";
import { MAX_PLIES } from "./share-codec";
import { lineMoves } from "./trainer";
import type { Color } from "./types";

/*
 * A practice game against a bot. Plain data in, plain data out: how the bot picks its
 * moves is in bots.ts, the screens are PlayTrainer.tsx and PlayView.tsx.
 */

export interface BotGame {
  elo: number;
  you: Color;
  sans: string[];
  resigned: boolean; // by you: the bot never resigns
}

/** Where the browser keeps the game, so a reload doesn't lose it, and your last choices. */
export const GAME_KEY = "afterplay:play-game";
export const PLAY_SETTINGS_KEY = "afterplay:play-settings";

export const botName = (elo: number) => `Bot (${elo})`;

export const startGame = (elo: number, you: Color): BotGame => ({ elo, you, sans: [], resigned: false });

/** Whether the side to move is yours. The game may be over: see resultOf. */
export const yourTurn = (g: BotGame) => (g.sans.length % 2 === 0) === (g.you === "w");

/** The game after a move (UCI), or null when that move isn't legal. */
export function playMove(g: BotGame, uci: string): BotGame | null {
  const c = new Chess(lineMoves(g.sans).at(-1)?.fen);
  try {
    const { san } = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    return { ...g, sans: [...g.sans, san] };
  } catch {
    return null;
  }
}

/** Black's first turn comes after a move by the bot, which stays. */
export const canTakeBack = (g: BotGame) => g.sans.length > (g.you === "w" ? 0 : 1);

/** Without your last move and the bot's reply, if it had replied: your turn again. */
export function takeBack(g: BotGame): BotGame {
  return canTakeBack(g) ? { ...g, sans: g.sans.slice(0, yourTurn(g) ? -2 : -1) } : g;
}

export interface BotResult {
  outcome: "won" | "lost" | "drew"; // for you
  score: "1-0" | "0-1" | "1/2-1/2";
  text: string;
}

/** How the game ended, or null while it goes on. It needs all the moves: a position that comes up three times is a draw. */
export function resultOf(g: BotGame): BotResult | null {
  const wonBy = (side: Color, text: string): BotResult => ({
    outcome: side === g.you ? "won" : "lost",
    score: side === "w" ? "1-0" : "0-1",
    text,
  });
  if (g.resigned) return wonBy(other(g.you), "You resigned.");

  const c = new Chess();
  for (const san of g.sans) c.move(san);
  if (c.isCheckmate()) {
    return c.turn() === g.you
      ? wonBy(other(g.you), "That's checkmate: your king is attacked and can't get away.")
      : wonBy(g.you, "That's checkmate: the bot's king is attacked and can't get away.");
  }
  const why = c.isStalemate()
    ? c.turn() === g.you
      ? "You have no move, but your king isn't attacked. That's called stalemate."
      : "The bot has no move, but its king isn't attacked. That's called stalemate."
    : c.isInsufficientMaterial()
      ? "There aren't enough pieces left for a checkmate."
      : c.isThreefoldRepetition()
        ? "The same position came up three times."
        : c.isDrawByFiftyMoves()
          ? "Fifty moves went by without a capture or a pawn move."
          : null;
  return why ? { outcome: "drew", score: "1/2-1/2", text: why } : null;
}

const isElo = (v: unknown): v is number => Number.isInteger(v) && Number(v) >= MIN_ELO && Number(v) <= MAX_ELO && Number(v) % ELO_STEP === 0;

function parse(raw: string | null): Record<string, unknown> {
  try {
    const v: unknown = JSON.parse(raw ?? "null");
    return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** The saved game, or null when there is none or it is damaged. */
export function readGame(raw: string | null): BotGame | null {
  const { elo, you, sans, resigned } = parse(raw);
  if (!isElo(elo) || (you !== "w" && you !== "b") || !Array.isArray(sans) || !sans.every((s) => typeof s === "string")) return null;
  const moves = lineMoves(sans); // stops at a move that can't be played
  if (moves.length !== sans.length) return null;
  return { elo, you, sans: moves.map((m) => m.san), resigned: resigned === true };
}

export type Side = Color | "random";

export interface PlaySettings {
  elo: number;
  side: Side;
}

export const PLAY_DEFAULTS: PlaySettings = { elo: 1200, side: "w" };

export function readPlaySettings(raw: string | null): PlaySettings {
  const { elo, side } = parse(raw);
  return {
    elo: isElo(elo) ? elo : PLAY_DEFAULTS.elo,
    side: side === "w" || side === "b" || side === "random" ? side : PLAY_DEFAULTS.side,
  };
}

export const pickColor = (side: Side, random: () => number = Math.random): Color => (side !== "random" ? side : random() < 0.5 ? "w" : "b");

/** One move alone says nothing, and a share link, which opens the review, holds a limited number. */
export const canReview = (g: BotGame) => g.sans.length >= 2 && g.sans.length <= MAX_PLIES;

/** The game as a PGN, for its review. The bot's rating is in its name, so a list of reviews shows it too. */
export function pgnOf(g: BotGame): string {
  const result = resultOf(g)?.score ?? "*";
  const bot = botName(g.elo);
  const [white, black] = g.you === "w" ? [YOU, bot] : [bot, YOU];
  const moves = g.sans.map((san, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${san}` : san)).join(" ");
  return [
    `[White "${white}"]`,
    `[Black "${black}"]`,
    `[Result "${result}"]`,
    "",
    `${moves} ${result}`,
  ].join("\n");
}
