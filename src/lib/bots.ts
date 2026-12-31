import { Chess, type Move } from "chess.js";
import { styleMove, taste, type BotStyle } from "./bot-style";
import type { Engine } from "./engine";
import type { EngineLine, Score } from "./types";

/*
 * A practice opponent at a chosen rating.
 *
 * From BUILT_IN_FROM up, Stockfish plays with its own strength limit. Below that the limit does
 * not go low enough, so the engine takes a short look at every move and chooseMove() picks one,
 * with mistakes that grow as the rating falls.
 *
 * The ratings are on the engine's own scale: each level was matched against the levels next to it
 * and against the built-in limit (40 to 60 games a pair; the higher of two 200 apart scored 64 to 85%).
 * They are estimates, not chess.com or Lichess ratings. A style (bot-style.ts) changes what it likes, not how good it is.
 */

export const MIN_ELO = 400;
export const MAX_ELO = 2400;
export const ELO_STEP = 100;

const BUILT_IN_FROM = 1500; // at 1400 the limit looks half a move less ahead, and plays far weaker
const MAX_MS = 700; // a cap for slow phones; these searches normally end long before it
const ALL_MOVES = 60; // enough lines for nearly every position, so a bad move is there to be picked

interface Level {
  elo: number;
  depth: number; // how far ahead it looks
  spread: number; // centipawns: how much worse a move can be and still look fine
  slip: number; // chance of a careless move, when the spread is SLIP times as wide
  pull: number; // centipawns: how much better captures and checks look than they are
  eye: number; // chance of seeing a capture that wins something, or the way to take back
}

const SLIP = 3;
const TASTE = { balanced: 0, attacker: 1.1, solid: 1.5, trader: 1.5 }; // how strongly a style weighs in; more makes the attacker weaker
/** Doing what you like costs some strength: rating points to make up for it, below BUILT_IN_FROM and above. Set by games against the balanced bot. */
const COST: Record<BotStyle, [low: number, high: number]> = { balanced: [0, 0], attacker: [110, 135], solid: [0, 150], trader: [0, 100] };
const CLEAR_WIN = 150; // centipawns: a capture this much better than any quiet move is there to be seen

const LEVELS: Level[] = [
  { elo: 400, depth: 1, spread: 310, slip: 0.2, pull: 80, eye: 0.65 },
  { elo: 600, depth: 1, spread: 200, slip: 0.17, pull: 70, eye: 0.72 },
  { elo: 800, depth: 2, spread: 160, slip: 0.14, pull: 55, eye: 0.8 },
  { elo: 1000, depth: 2, spread: 132, slip: 0.1, pull: 45, eye: 0.87 },
  { elo: 1200, depth: 2, spread: 100, slip: 0.07, pull: 35, eye: 0.92 },
  { elo: 1400, depth: 2, spread: 62, slip: 0.04, pull: 25, eye: 0.95 },
];

const clampElo = (elo: number) => Math.max(MIN_ELO, Math.min(MAX_ELO, Math.round(elo)));

/** The settings for a rating; between two rows of the table, a mix of both. Past the last row, the last row. */
function levelFor(rating: number): Level {
  const elo = Math.min(rating, LEVELS[LEVELS.length - 1].elo);
  const i = Math.max(1, LEVELS.findIndex((l) => l.elo >= elo));
  const [a, b] = [LEVELS[i - 1], LEVELS[i]];
  const t = (elo - a.elo) / (b.elo - a.elo);
  const mix = (x: number, y: number) => x + (y - x) * t;
  return {
    elo,
    depth: Math.round(mix(a.depth, b.depth)),
    spread: mix(a.spread, b.spread),
    slip: mix(a.slip, b.slip),
    pull: mix(a.pull, b.pull),
    eye: mix(a.eye, b.eye),
  };
}

export function describeBot(elo: number): { name: string; about: string } {
  const e = clampElo(elo);
  if (e < 700) return { name: "Beginner", about: "Often leaves its pieces where you can win them, and misses some of the ones you leave." };
  if (e < 1000) return { name: "Casual player", about: "Takes most free pieces, but still loses its own to simple threats." };
  if (e < 1400) return { name: "Improving player", about: "Takes most free pieces and loses fewer of its own, but still makes some big mistakes." };
  if (e < 1800) return { name: "Club player", about: "Gives less away, but looks only a move or two ahead." };
  if (e < 2200) return { name: "Strong club player", about: "Makes fewer mistakes and looks a little further ahead." };
  return { name: "Expert", about: "Rarely gives anything away, so you have to outplay it." };
}

/** A score in centipawns for the side to move. A quicker mate is worth more. */
function worth(score: Score, white: boolean): number {
  if (score.kind === "over") return 0;
  const v = white ? score.value : -score.value;
  if (score.kind === "mate") return v > 0 ? 3000 - 50 * Math.min(v, 20) : -3000 - 50 * Math.max(v, -20);
  // Past a rook or so, a pawn more or less matters less.
  const size = Math.abs(v);
  return Math.sign(v) * (size <= 500 ? size : 500 + (Math.min(size, 3000) - 500) * 0.5);
}

/** How natural a move looks in the opening: pieces out and castling, not king walks and edge pawns. */
function habit(move: Move, moveNumber: number, men: number): number {
  if (moveNumber > 10 || men < 24) return 1; // a position someone set up can be an endgame at move 1
  if (move.isKingsideCastle() || move.isQueensideCastle()) return 3;
  if (move.piece === "k") return 0.3;
  const back = move.color === "w" ? "1" : "8";
  if (move.piece === "n" || move.piece === "b") {
    if (move.to[1] === back) return 0.3;
    if (move.piece === "n" && "ah".includes(move.to[0])) return 0.5;
    return move.from[1] === back ? 3 : 1;
  }
  if (move.piece === "p") return "de".includes(move.from[0]) ? 2 : "ah".includes(move.from[0]) ? 0.4 : 0.8;
  return 0.5; // queen and rook moves can wait
}

/**
 * The move a weaker player picks, out of the engine's lines (best first, scores from White's side).
 * The worse a move is, the less likely it is; how fast that falls off depends on the rating.
 */
export function chooseMove(lines: EngineLine[], fen: string, elo: number, random: () => number = Math.random, style: BotStyle = "balanced"): string {
  const chess = new Chess(fen);
  const legal = new Map(chess.moves({ verbose: true }).map((m) => [m.from + m.to + (m.promotion ?? ""), m]));
  if (legal.size === 0) throw new Error("The game is over.");
  const level = levelFor(clampElo(elo));
  const men = fen.split(" ")[0].replace(/[^a-z]/gi, "").length;
  const white = chess.turn() === "w";
  const spread = level.spread * (random() < level.slip ? SLIP : 1);

  const options = lines.flatMap((line) => {
    const move = legal.get(line.pv[0]);
    return move ? [{ uci: line.pv[0], move, value: worth(line.score, white) }] : [];
  });
  // No usable line, for example when the search was cut short: any legal move keeps the game going.
  if (options.length === 0) return [...legal.keys()][Math.floor(random() * legal.size)];

  const top = options.reduce((a, b) => (b.value > a.value ? b : a));
  const best = top.value;
  // Captures stand out to everyone. Without this, a crowd of quiet moves would drown out a free piece.
  const quiet = Math.max(-Infinity, ...options.filter((o) => !o.move.captured).map((o) => o.value));
  if (top.move.captured && best - quiet >= CLEAR_WIN && random() < level.eye) return top.uci;

  const weights = options.map(({ move, value }) => {
    const eager = move.captured || move.san.includes("+") ? level.pull : 0;
    return Math.exp((value - best + eager) / spread + TASTE[style] * taste(style, move)) * habit(move, chess.moveNumber(), men);
  });
  let left = random() * weights.reduce((a, b) => a + b, 0);
  const at = weights.findIndex((w) => (left -= w) < 0);
  return options[at < 0 ? 0 : at].uci;
}

/** Whether the side to move has a queen or rook against a king with only pawns: a win that just has to be finished. */
function mopUp(fen: string): boolean {
  const [board, turn] = fen.split(" ");
  const [mine, theirs] = turn === "w" ? [/[QR]/, /[qrbn]/] : [/[qr]/, /[QRBN]/];
  return mine.test(board) && !theirs.test(board);
}

/** The bot's move, as UCI. Always legal. Throws when the game is over. */
export async function botMove(engine: Engine, fen: string, elo: number, style: BotStyle = "balanced", random: () => number = Math.random): Promise<string> {
  const e = clampElo(elo);
  // A clean memory, so a deep search done earlier on this engine can't make the bot stronger.
  await engine.newGame();
  if (e >= BUILT_IN_FROM) {
    // The limit alone goes round in circles in won endings, which players at this level do finish.
    const as = mopUp(fen) ? Math.min(e + 600, MAX_ELO) : e + COST[style][1];
    // The limit picks its move at depth 3 or less below 1800, and at 7 or less up to 2400: deeper only costs time.
    const depth = (mopUp(fen) ? as : e) < 1800 ? 4 : 7;
    const uci = await engine.limitedMove(fen, { elo: as, depth, maxMs: MAX_MS });
    if (new Chess(fen).moves({ verbose: true }).some((m) => m.from + m.to + (m.promotion ?? "") === uci)) {
      if (style === "balanced" || mopUp(fen)) return uci;
      return styleMove(style, fen, await engine.analyze(fen, { depth, multiPv: ALL_MOVES, maxMs: MAX_MS }), uci);
    }
  }
  const { depth } = levelFor(e);
  const lines = await engine.analyze(fen, { depth, multiPv: ALL_MOVES, maxMs: MAX_MS });
  return chooseMove(lines, fen, e + COST[style][0], random, mopUp(fen) ? "balanced" : style);
}
