import { Chess, type Square } from "chess.js";
import { isBookPosition, openingName } from "./openings";
import { uciToSan } from "./pgn";
import { moveReason, strength, type Reason } from "./reasons";
import { colorName, cpToWin, describeScore, other, winFor, whiteWin } from "./score";
import type { Classification, Color, GameMove, GameReview, MoveReview, ParsedGame, PositionEval } from "./types";

/*
 * Thresholds are in "win chance lost" (percentage points, 0..100), the same
 * idea as expected points: a move that drops your win chance from 60% to 45%
 * lost 15 points.
 */
const EXCELLENT = 2;
const GOOD = 5;
const INACCURACY = 10;
const MISTAKE = 20;
const ONLY_MOVE_GAP = 15; // second-best line must be this much worse for "great"

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export function reviewGame(game: ParsedGame, positions: PositionEval[], depth: number): GameReview {
  return reviewSoFar(game, positions, depth);
}

/**
 * The review of a game that is still being analyzed: every move up to the first
 * position without a result. A grade needs only the positions around the move and
 * the grade before it, so grades given early are final. The accuracy isn't until
 * the last move is in. Pass the previous result to grade only what is new.
 */
export function reviewSoFar(
  game: ParsedGame,
  results: (PositionEval | undefined)[],
  depth: number,
  prev?: GameReview,
): GameReview {
  const gap = results.findIndex((p) => !p);
  const positions = (gap < 0 ? results : results.slice(0, gap)) as PositionEval[];
  const moves: MoveReview[] = prev ? [...prev.moves] : [];
  let stillBook = moves.every((m) => m.classification === "book");
  let opening = prev?.opening;

  for (let i = moves.length; i < Math.min(game.moves.length, positions.length - 1); i++) {
    const move = game.moves[i];
    const before = positions[i];
    const after = positions[i + 1];
    const mover = move.color;
    const winBefore = winFor(before.score, mover);
    const winAfter = winFor(after.score, mover);
    const best = before.lines[0]?.pv[0];
    const playedBest = best === move.uci;
    const loss = playedBest ? 0 : Math.max(0, winBefore - winAfter);

    let cls: Classification;
    if (stillBook && isBookPosition(move.fenAfter)) {
      cls = "book";
      opening = openingName(move.fenAfter) ?? opening;
    } else {
      stillBook = false;
      cls = baseClass(loss, playedBest);
      const deliversMate = after.score.kind === "over" && after.score.result !== "1/2-1/2";
      if ((cls === "best" || cls === "excellent") && !deliversMate) {
        if (isBrilliant(move, winBefore, winAfter, after)) cls = "brilliant";
        else if (isGreat(move, before, game.moves[i - 1])) cls = "great";
      }
      if ((cls === "inaccuracy" || cls === "mistake" || cls === "blunder") && i > 0) {
        if (isMiss(moves[i - 1], winAfter)) cls = "miss";
      }
    }

    const bestSan = best ? uciToSan(move.fenBefore, best) : undefined;
    const prevMove = game.moves[i - 1];
    const reason = SLIPS.includes(cls) ? moveReason(move, before, after, prevMove) : undefined;
    const wins = cls === "best" || cls === "great" ? strength(before, mover, prevMove) : null;
    moves.push({
      ply: move.ply,
      classification: cls,
      accuracy: moveAccuracy(accuracyWin(before.score, mover), accuracyWin(after.score, mover), playedBest),
      winBefore,
      winAfter,
      bestUci: best,
      bestSan,
      explanation: explain(cls, move, before, after, bestSan, opening, reason, wins),
      why: reason?.why,
    });
  }

  return { game, positions, moves, accuracy: gameAccuracy(game, positions, moves), opening, depth };
}

const SLIPS: Classification[] = ["inaccuracy", "mistake", "miss", "blunder"];

/** Grade from win chance lost (0 to 100 points). Also grades moves tried on the board. */
export function baseClass(loss: number, playedBest: boolean): Classification {
  if (playedBest) return "best";
  if (loss < EXCELLENT) return "excellent";
  if (loss < GOOD) return "good";
  if (loss < INACCURACY) return "inaccuracy";
  if (loss < MISTAKE) return "mistake";
  return "blunder";
}

/**
 * Brilliant: a best (or near-best) move that leaves a piece en prise, while the
 * position stays at least balanced. In an already-won position it only counts
 * when the sacrifice forces mate.
 */
function isBrilliant(move: GameMove, winBefore: number, winAfter: number, after: PositionEval): boolean {
  if (winAfter < 50) return false;
  const forcesMate = after.score.kind === "mate" && (after.score.value > 0) === (move.color === "w");
  if (winBefore > 95 && !forcesMate) return false;
  if (move.promotion) return false;
  return hangingAfter(move).net >= 2;
}

interface Hanging {
  net: number; // value at risk minus what the move captured
  square?: string;
  piece?: string;
}

/** The mover's most valuable piece left en prise after this move, net of what it captured. */
function hangingAfter(move: GameMove): Hanging {
  const c = new Chess(move.fenAfter);
  const me = move.color;
  const them = other(me);
  let worst: Hanging = { net: 0 };
  for (const row of c.board()) {
    for (const p of row) {
      if (!p || p.color !== me || p.type === "k" || p.type === "p") continue;
      const sq = p.square as Square;
      const defenders = c.attackers(sq, me);
      // A king can only take a piece nobody defends.
      const attackers = c.attackers(sq, them).filter((a) => defenders.length === 0 || c.get(a)?.type !== "k");
      if (attackers.length === 0) continue;
      const cheapest = Math.min(...attackers.map((a) => VALUE[c.get(a)?.type ?? "q"]));
      const value = VALUE[p.type];
      const risk = defenders.length === 0 ? value : value - cheapest;
      if (risk > worst.net) worst = { net: risk, square: sq, piece: p.type };
    }
  }
  const gained = move.captured ? VALUE[move.captured] : 0;
  return { ...worst, net: worst.net - gained };
}

/**
 * Great: the only move that keeps the evaluation. The engine's second choice
 * is much worse, and the move is not a plain recapture.
 */
function isGreat(move: GameMove, before: PositionEval, prev: GameMove | undefined): boolean {
  const second = before.lines[1];
  if (!second) return false; // only one legal move, or a forced line
  const firstWin = winFor(before.lines[0].score, move.color);
  const secondWin = winFor(second.score, move.color);
  if (firstWin - secondWin < ONLY_MOVE_GAP) return false;
  if (prev?.captured && prev.to === move.to) return false; // recapture
  return true;
}

/**
 * Miss: the opponent just made a mistake or blunder, and this move gives the
 * chance back without going on to lose more than that.
 */
function isMiss(prev: MoveReview, winAfter: number): boolean {
  if (!["mistake", "blunder", "miss"].includes(prev.classification)) return false;
  // prev.winBefore is the opponent's view before their error; ours is 100 minus it.
  const oursBeforeTheirError = 100 - prev.winBefore;
  return winAfter >= oursBeforeTheirError - 5;
}

/**
 * Win chance as the Lichess accuracy formula sees it: a mate counts as 10 pawns, not as
 * certain, so walking into mate from a lost position costs little.
 */
function accuracyWin(score: PositionEval["score"], color: Color): number {
  const win = whiteWin(score);
  const white = win === 100 ? cpToWin(1000) : win === 0 ? cpToWin(-1000) : win;
  return color === "w" ? white : 100 - white;
}

/** Lichess move accuracy formula, with its +1 uncertainty bonus. */
function moveAccuracy(winBefore: number, winAfter: number, playedBest: boolean): number {
  if (playedBest || winAfter >= winBefore) return 100;
  const raw = 103.1668100711649 * Math.exp(-0.04354415386753951 * (winBefore - winAfter)) - 3.166924740191411;
  return clamp(raw + 1, 0, 100);
}

/**
 * Lichess game accuracy: per-move accuracies averaged two ways (volatility-
 * weighted mean and harmonic mean), then the two averaged. In the harmonic mean no move
 * counts as less than 1, or a single blunder would decide the whole game. Checked against
 * the accuracies Lichess gives for its own evaluations (see classify.test.ts).
 */
function gameAccuracy(game: ParsedGame, positions: PositionEval[], moves: MoveReview[]): { w: number; b: number } {
  const wins = positions.map((p) => accuracyWin(p.score, "w"));
  const n = moves.length;
  const windowSize = clamp(Math.floor(n / 10), 2, 8);
  const windows: number[][] = [];
  const first = wins.slice(0, windowSize);
  for (let i = 0; i < Math.min(windowSize - 2, n); i++) windows.push(first);
  for (let i = 0; i + windowSize <= wins.length && windows.length < n; i++) windows.push(wins.slice(i, i + windowSize));
  const weights = windows.map((w) => clamp(stdev(w), 0.5, 12));

  const result = { w: 0, b: 0 };
  for (const color of ["w", "b"] as Color[]) {
    const items = game.moves
      .slice(0, n)
      .map((m, i) => ({ color: m.color, acc: moves[i].accuracy, weight: weights[i] ?? 1 }))
      .filter((x) => x.color === color);
    if (items.length === 0) {
      result[color] = 0;
      continue;
    }
    const wSum = items.reduce((s, x) => s + x.weight, 0);
    const weighted = items.reduce((s, x) => s + x.acc * x.weight, 0) / wSum;
    const harmonic = items.length / items.reduce((s, x) => s + 1 / Math.max(x.acc, 1), 0);
    result[color] = (weighted + harmonic) / 2;
  }
  return result;
}

function explain(
  cls: Classification,
  move: GameMove,
  before: PositionEval,
  after: PositionEval,
  bestSan: string | undefined,
  opening: string | undefined,
  reason: Reason | undefined, // for a move that lost something
  wins: string | null, // for a good move: what it wins
): string {
  const who = colorName(move.color);
  const them = colorName(other(move.color));
  const now = positionSentence(after.score, move.color);
  const better = bestSan && bestSan !== move.san ? ` ${bestSan} was stronger.` : "";
  const mine = (sc: PositionEval["score"]) => sc.kind === "mate" && (sc.value > 0) === (move.color === "w");
  const sentence = (s?: string | null) => (s ? ` ${s}` : "");

  if (after.score.kind === "over") {
    if (after.score.result === "1/2-1/2") return `${move.san} ends the game in a draw.`;
    return `${move.san} is checkmate. ${who} wins.`;
  }

  switch (cls) {
    case "book":
      return opening ? `A standard opening move. This is the ${opening}.` : "A standard opening move.";
    case "brilliant":
      return mine(after.score)
        ? `${move.san} gives up material to force mate. ${now}`
        : `${move.san} gives up material on purpose, and it works. ${now}`;
    case "great":
      return mine(after.score)
        ? `${move.san} is the only move that keeps the forced mate. ${now}`
        : `${move.san} is the only move that holds the evaluation.${wins ? sentence(wins) : " Other moves were clearly worse."} ${now}`;
    case "best":
      return `The engine's top choice.${sentence(wins)} ${now}`;
    case "excellent":
      return `Nearly as good as the top move.${better}`;
    case "good":
      return `A reasonable move.${better}`;
    case "miss":
    case "inaccuracy":
    case "mistake":
    case "blunder": {
      const was = describeScore(before.score, move.color);
      const is = describeScore(after.score, move.color);
      const change = was === is ? now : `The position was ${was} and is now ${is}.`;
      const answer = reason?.reply && !reason.better ? ` ${them}'s best reply is ${reason.reply}.` : "";
      const stronger = reason?.better && better ? ` ${bestSan} was stronger: ${reason.better}.` : better;
      if (cls === "miss") {
        return `${them} had just made an error, and ${move.san} lets the chance go.${reason?.better ? "" : sentence(reason?.text)}${stronger}`;
      }
      return `${reason?.text ?? change + answer}${stronger}`;
    }
  }
}

/** One sentence about the position, e.g. "White is winning." or "White has mate in 2." */
function positionSentence(score: PositionEval["score"], mover: Color): string {
  if (score.kind === "mate") {
    const side = score.value > 0 ? "White" : "Black";
    return `${side} has a forced mate in ${Math.abs(score.value)}.`;
  }
  const d = describeScore(score, mover);
  return d === "about equal" ? "The position is about equal." : `The position is ${d}.`;
}

function stdev(xs: number[]): number {
  const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
  return Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / xs.length);
}

function clamp(x: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, x));
}
