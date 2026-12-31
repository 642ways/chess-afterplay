import { Chess } from "chess.js";
import { TIMES, type TimeId } from "./bot-clock";
import { isStyle, STYLES, type BotStyle } from "./bot-style";
import { ELO_STEP, MAX_ELO, MIN_ELO } from "./bots";
import { YOU } from "./me";
import type { BigMoment, Pace } from "./moments";
import type { Asked } from "./quiz";
import { other } from "./score";
import { isFoe, type Foe } from "./scout";
import { MAX_PLIES } from "./share-codec";
import { fenAt, isStartFen, lineMoves, movesText, type TrainLine } from "./trainer";
import type { Color } from "./types";

/*
 * A practice game against a bot. Plain data in, plain data out: how the bot picks its
 * moves is in bots.ts, the screens are PlayTrainer.tsx and PlayView.tsx.
 */

export interface BotGame {
  id: number; // when it started, which tells it apart in your record
  elo: number;
  style?: BotStyle; // what the bot likes to do; missing: balanced
  real?: true; // it opens like the people you really play (opponents.ts)
  foe?: Foe; // or like this one opponent
  you: Color;
  startFen?: string; // where sans begin, when that isn't the usual start
  sans: string[];
  resigned: boolean; // by you: the bot never resigns
  coach: boolean; // stops you before a big mistake
  ask?: true; // the coach also asks questions (quiz.ts)
  from?: Opening; // the line it started from, whose moves are the first of sans
  clock?: BotClock; // without one, nobody can run out of time
  at?: number; // when it last went on, so your devices know which one has the newest moves
  moments?: BigMoment[]; // the big ones so far, with the coach on
  pace?: Pace; // and your time for the other moves
  asked?: Asked[]; // the coach's questions so far
}

export interface Opening {
  line: string; // its id in the opening trainer
  name: string;
  plan: string; // what to do from here; empty for your own lines
  count: number; // how many moves were played for you
}

/** In milliseconds. w and b: what each side has left; nothing left is a lost game. */
export interface BotClock {
  base: number;
  inc: number; // added after each move
  w: number;
  b: number;
}

/** Where the browser keeps the game, so a reload doesn't lose it, and your last choices. */
export const GAME_KEY = "afterplay:play-game";
export const PLAY_SETTINGS_KEY = "afterplay:play-settings";

type Bot = Pick<BotGame, "elo" | "style" | "foe">;
const styled = ({ style }: Bot) => (style && style !== "balanced" ? STYLES.find((s) => s.id === style)!.label : null);

/** "Bot (1200)", "Attacker bot (1200)" or "Bot like erik (1200)" */
export const botName = (b: Bot) => `${styled(b) ? `${styled(b)} bot` : "Bot"}${b.foe ? ` like ${b.foe.name}` : ""} (${b.elo})`;
/** In a sentence: "the 1200 bot", "the 1200 attacker bot", "the 1200 bot that opens like erik" */
export const theBot = (b: Bot) => `the ${b.elo} ${styled(b) ? `${styled(b)!.toLowerCase()} ` : ""}bot${b.foe ? ` that opens like ${b.foe.name}` : ""}`;

export interface Start {
  elo: number;
  style?: BotStyle;
  real?: boolean;
  foe?: Foe;
  you: Color; // a line decides this itself
  coach?: boolean;
  ask?: boolean;
  line?: TrainLine;
  time?: { base: number; inc: number };
}

export function startGame({ elo, style, real, foe, you, coach = false, ask, line, time }: Start, id: number): BotGame {
  const g: BotGame = { id, elo, you: line?.side ?? you, sans: line ? [...line.sans] : [], resigned: false, coach };
  if (style && style !== "balanced") g.style = style;
  if (foe) g.foe = { who: foe.who, name: foe.name };
  else if (real) g.real = true;
  if (ask) g.ask = true;
  if (line) g.from = { line: line.id, name: line.own ? line.name : `${line.opening}: ${line.name}`, plan: line.plan, count: line.sans.length };
  if (line?.startFen) g.startFen = line.startFen;
  if (time?.base) g.clock = { base: time.base, inc: time.inc, w: time.base, b: time.base };
  return g;
}

/** The same game again: rating, coach, clock and where it started. */
export function again(g: BotGame, you: Color, id: number): BotGame {
  const next: BotGame = { ...g, id, you: g.from ? g.you : you, sans: g.sans.slice(0, g.from?.count ?? 0), resigned: false };
  delete next.moments;
  delete next.pace;
  delete next.asked;
  if (g.clock) next.clock = { ...g.clock, w: g.clock.base, b: g.clock.base };
  return next;
}

function mover(g: BotGame): Color {
  const first = g.startFen?.split(" ")[1] === "b" ? "b" : "w";
  return g.sans.length % 2 === 0 ? first : other(first);
}

/** Whether the side to move is yours. The game may be over: see resultOf. */
export const yourTurn = (g: BotGame) => mover(g) === g.you;

/** The game with this much less time for the side to move. */
export function spend(g: BotGame, ms: number): BotGame {
  if (!g.clock) return g;
  const side = mover(g);
  return { ...g, clock: { ...g.clock, [side]: Math.max(0, Math.round(g.clock[side] - ms)) } };
}

/** The game after a move (UCI) that took this long, or null when that move isn't legal. Out of time, the move doesn't count. */
export function playMove(g: BotGame, uci: string, ms = 0): BotGame | null {
  const c = new Chess(fenAt(g.sans, g.sans.length, g.startFen));
  try {
    const { san } = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    const side = mover(g);
    const spent = spend(g, ms);
    if (!spent.clock) return { ...g, sans: [...g.sans, san] };
    if (spent.clock[side] === 0) return spent;
    return { ...spent, sans: [...g.sans, san], clock: { ...spent.clock, [side]: spent.clock[side] + spent.clock.inc } };
  } catch {
    return null;
  }
}

/** Back to your turn before; not into the moves played for you, and Black's first turn comes after a move by the bot. */
export const canTakeBack = (g: BotGame) => g.sans.length - (yourTurn(g) ? 2 : 1) >= (g.from?.count ?? 0);

/** Without your last move and the bot's reply, if it had replied: your turn again. The time stays spent. */
export function takeBack(g: BotGame): BotGame {
  if (!canTakeBack(g)) return g;
  const sans = g.sans.slice(0, yourTurn(g) ? -2 : -1);
  return { ...g, sans, ...(g.moments && { moments: g.moments.filter((m) => m.at <= sans.length) }), ...(g.asked && { asked: g.asked.filter((a) => a.at <= sans.length) }) };
}

export interface BotResult {
  outcome: "won" | "lost" | "drew"; // for you
  score: "1-0" | "0-1" | "1/2-1/2";
  text: string;
}

/** Whether a side has enough left to checkmate with: more than a king with one knight or bishop. */
export function canMate(fen: string, side: Color): boolean {
  const pieces = fen.split(" ")[0].replace(side === "w" ? /[^QRBNP]/g : /[^qrbnp]/g, "").toLowerCase();
  return pieces.length > 1 || /[qrp]/.test(pieces);
}

/** How the game ended, or null while it goes on. It needs all the moves: a position that comes up three times is a draw. */
export function resultOf(g: BotGame): BotResult | null {
  const wonBy = (side: Color, text: string): BotResult => ({
    outcome: side === g.you ? "won" : "lost",
    score: side === "w" ? "1-0" : "0-1",
    text,
  });
  if (g.resigned) return wonBy(other(g.you), "You resigned.");

  const c = new Chess(g.startFen);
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
  if (why) return { outcome: "drew", score: "1/2-1/2", text: why };

  const late = g.clock && (g.clock.w <= 0 ? "w" : g.clock.b <= 0 ? "b" : null);
  if (!late) return null;
  const text = late === g.you ? "Your time ran out." : "The bot's time ran out.";
  if (canMate(c.fen(), other(late))) return wonBy(other(late), text);
  return { outcome: "drew", score: "1/2-1/2", text: `${text} But ${late === g.you ? "the bot doesn't" : "you don't"} have enough pieces left for a checkmate, so it's a draw.` };
}

const isElo = (v: unknown): v is number => Number.isInteger(v) && Number(v) >= MIN_ELO && Number(v) <= MAX_ELO && Number(v) % ELO_STEP === 0;

const fields = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

function parse(raw: string | null): Record<string, unknown> {
  try {
    return fields(JSON.parse(raw ?? "null"));
  } catch {
    return {};
  }
}

/** Whether this has the shape of a game. The moves aren't played out: see readGame. */
export function isBotGame(v: unknown): v is BotGame {
  const { elo, style, real, foe, ask, you, startFen, sans, from, clock, moments, pace, asked } = fields(v);
  if (!isElo(elo) || (you !== "w" && you !== "b") || !Array.isArray(sans) || !sans.every((s) => typeof s === "string")) return false;
  if (startFen !== undefined && !isStartFen(startFen)) return false;
  if (from !== undefined) {
    const { line, name, plan, count } = fields(from);
    if (![line, name, plan].every((s) => typeof s === "string") || !Number.isInteger(count) || Number(count) < 0 || Number(count) > sans.length) return false;
  }
  if (clock !== undefined) {
    const { base, inc, w, b } = fields(clock);
    if (![base, inc, w, b].every((n) => Number.isFinite(n) && Number(n) >= 0)) return false;
  }
  if (style !== undefined && !isStyle(style)) return false;
  if ([real, ask].some((x) => x !== undefined && x !== true)) return false;
  if (foe !== undefined && !isFoe(foe)) return false;
  if (asked !== undefined && !(Array.isArray(asked) && asked.map(fields).every((a) => Number.isInteger(a.at) && ["mate", "danger", "free", "idle"].includes(a.kind as string) && ["right", "later", "shown", "skipped"].includes(a.how as string)))) return false;
  if (moments !== undefined && !(Array.isArray(moments) && moments.map(fields).every((m) => Number.isInteger(m.at) && Number.isFinite(m.ms) && ["first", "later", "missed"].includes(m.how as string)))) return false;
  if (pace !== undefined && !(Number.isFinite(fields(pace).moves) && Number.isFinite(fields(pace).ms))) return false;
  return true;
}

/** The saved game, or null when there is none or it is damaged. */
export function readGame(raw: string | null): BotGame | null {
  const g = parse(raw);
  if (!isBotGame(g)) return null;
  const moves = lineMoves(g.sans, g.startFen); // stops at a move that can't be played
  if (moves.length !== g.sans.length) return null;
  return {
    id: Number.isFinite(g.id) ? g.id : 0,
    elo: g.elo,
    ...(g.style && { style: g.style }),
    ...(g.real && { real: true }),
    ...(g.foe && { foe: { who: g.foe.who, name: g.foe.name } }),
    ...(g.ask && { ask: true }),
    you: g.you,
    ...(g.startFen && { startFen: g.startFen }),
    sans: moves.map((m) => m.san),
    resigned: g.resigned === true,
    coach: g.coach === true,
    ...(g.from && { from: g.from }),
    ...(g.clock && { clock: g.clock }),
    ...(Number.isFinite(g.at) && { at: g.at }),
    ...(g.moments && { moments: g.moments }),
    ...(g.pace && { pace: g.pace }),
    ...(g.asked && { asked: g.asked }),
  };
}

/** The game as it is saved. Only a move, a step back or the end is news: time running off while a page is left open isn't. */
export function stamped(g: BotGame, was: BotGame | null, now: number): BotGame {
  const same = was?.id === g.id && was.resigned === g.resigned && was.sans.join(" ") === g.sans.join(" ");
  return { ...g, at: same ? was.at : now };
}

export type Side = Color | "random";

export interface PlaySettings {
  elo: number;
  style: BotStyle;
  real: boolean; // opens like your own opponents, when your games are in this browser
  foe: boolean; // opens like the opponent you prepare for; then not like all of them
  side: Side;
  coach: boolean;
  ask: boolean; // the coach's questions
  time: TimeId;
  line: string | null; // the line to start from, by its id
}

export const PLAY_DEFAULTS: PlaySettings = { elo: 1200, style: "balanced", real: false, foe: false, side: "w", coach: true, ask: true, time: "none", line: null };

export function readPlaySettings(raw: string | null): PlaySettings {
  const { elo, style, real, foe, side, coach, ask, time, line } = parse(raw);
  return {
    elo: isElo(elo) ? elo : PLAY_DEFAULTS.elo,
    style: isStyle(style) ? style : PLAY_DEFAULTS.style,
    real: real === true && foe !== true,
    foe: foe === true,
    side: side === "w" || side === "b" || side === "random" ? side : PLAY_DEFAULTS.side,
    coach: typeof coach === "boolean" ? coach : PLAY_DEFAULTS.coach,
    ask: ask !== false,
    time: TIMES.find((t) => t.id === time)?.id ?? PLAY_DEFAULTS.time,
    line: typeof line === "string" ? line : null,
  };
}

export const pickColor = (side: Side, random: () => number = Math.random): Color => (side !== "random" ? side : random() < 0.5 ? "w" : "b");

/** One move alone says nothing, and a share link, which opens the review, holds a limited number. */
export const canReview = (g: BotGame) => g.sans.length >= 2 && g.sans.length <= MAX_PLIES;

/** The game as a PGN, for its review. The bot's rating is in its name, so a list of reviews shows it too. */
export function pgnOf(g: BotGame): string {
  const result = resultOf(g)?.score ?? "*";
  const bot = botName(g);
  const [white, black] = g.you === "w" ? [YOU, bot] : [bot, YOU];
  return [
    `[White "${white}"]`,
    `[Black "${black}"]`,
    `[Result "${result}"]`,
    ...(g.startFen ? [`[SetUp "1"]`, `[FEN "${g.startFen}"]`] : []),
    "",
    `${movesText(g.sans, Infinity, g.startFen)} ${result}`,
  ].join("\n");
}
