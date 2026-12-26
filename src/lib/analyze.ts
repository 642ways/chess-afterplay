import { Chess } from "chess.js";
import { reviewSoFar } from "./classify";
import type { Engine } from "./engine";
import { loadOpenings } from "./openings";
import { positionKey } from "./position-hash.mjs";
import type { GameReview, ParsedGame, PositionEval, Score } from "./types";

export type DepthPreset = "fast" | "standard" | "deep";

export const DEPTHS: Record<DepthPreset, { depth: number; maxMs: number; label: string }> = {
  fast: { depth: 12, maxMs: 1500, label: "Fast" },
  standard: { depth: 16, maxMs: 4000, label: "Standard" },
  deep: { depth: 20, maxMs: 10000, label: "Deep" },
};

export interface Progress {
  done: number; // positions finished, over all the games
  total: number;
  game: number; // index of the game the last position belongs to
  review: GameReview; // that game's grades so far (see reviewSoFar)
}

/** The part of Engine the analysis uses. */
export type GameEngine = Pick<Engine, "newGame" | "analyze">;

/**
 * Positions an engine takes in a row. Each block starts from a cleared engine,
 * and consecutive positions inside it share hash-table work.
 */
const BLOCK = 4;

/**
 * How many Stockfish engines to run side by side: one per spare core, capped by
 * device. Each is a single-threaded engine in its own Web Worker using roughly
 * 50 MB, so phones and low-memory devices get fewer.
 * Measured on a 14-core laptop with blocks dealt out in advance, 81-position game
 * at depth 16: 1 engine 32.9 s, 4 engines 15.9-18 s, 6 engines 12.6 s.
 */
export function engineCount(): number {
  if (typeof navigator === "undefined") return 1;
  const cores = navigator.hardwareConcurrency || 2;
  const memoryGb = (navigator as Navigator & { deviceMemory?: number }).deviceMemory; // Chromium only
  const touch = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
  let max = touch ? 3 : 6;
  if (memoryGb !== undefined && memoryGb <= 4) max = Math.min(max, 2);
  return Math.max(1, Math.min(max, cores - 1));
}

/** Analyze every position of one game (start position included) and grade its moves. */
export async function analyzeGame(
  game: ParsedGame,
  preset: DepthPreset,
  engines: GameEngine[],
  onProgress: (p: Progress) => void,
  signal: AbortSignal,
): Promise<GameReview> {
  let review: GameReview | undefined;
  // Two lines per position: "great" needs to know how good the second-best move was.
  await analyzeGames([game], { preset, lines: 2 }, engines, { onProgress, onGame: (_, r) => (review = r) }, signal);
  return review!;
}

/**
 * Analyze several games at once. Engines share one queue of blocks, in game order:
 * a free engine takes the next block, even if it belongs to the next game, so none
 * of them waits for the slowest one until the very end. Games can finish out of order.
 *
 * Every block starts with a cleared engine (ucinewgame), so a position's result
 * doesn't depend on which engine ran it or how many engines the device has. The same
 * game gets the same grades on any device, which matters for shared links. (A slow
 * device that hits the per-position time limit can still differ.)
 */
export async function analyzeGames(
  games: ParsedGame[],
  { preset, lines }: { preset: DepthPreset; lines: 1 | 2 },
  engines: GameEngine[],
  on: { onProgress?: (p: Progress) => void; onGame?: (index: number, review: GameReview) => void },
  signal: AbortSignal,
): Promise<void> {
  const { depth, maxMs } = DEPTHS[preset];
  const jobs = games.map((game) => {
    const fens = [game.startFen, ...game.moves.map((m) => m.fenAfter)];
    return { game, fens, left: fens.length, results: new Array<PositionEval | undefined>(fens.length).fill(undefined) };
  });
  const reviews: (GameReview | undefined)[] = games.map(() => undefined);
  const queue = jobs.flatMap((job, index) =>
    Array.from({ length: Math.ceil(job.fens.length / BLOCK) }, (_, k) => ({ index, start: k * BLOCK })),
  );
  const total = jobs.reduce((s, j) => s + j.fens.length, 0);
  let done = 0;
  let next = 0;

  await loadOpenings(); // the engines start up in the meantime

  let able = engines; // a phone can run out of memory for one of them
  const block = async (engine: GameEngine, { index, start }: (typeof queue)[number]) => {
    const job = jobs[index];
    await engine.newGame();
    for (let i = start; i < Math.min(start + BLOCK, job.fens.length); i++) {
      if (job.results[i]) continue; // done before another engine stopped
      if (signal.aborted) throw new DOMException("Analysis cancelled", "AbortError");
      const drawn = i === job.fens.length - 1 && drawnAtEnd(job.game, job.fens);
      job.results[i] = drawn ? { fen: job.fens[i], lines: [], score: { kind: "over", result: "1/2-1/2" } } : await evaluate(job.fens[i], engine, depth, maxMs, lines);
      if (signal.aborted) throw new DOMException("Analysis cancelled", "AbortError");
      const review = reviewSoFar(job.game, job.results, depth, reviews[index]);
      reviews[index] = review;
      done++;
      job.left--;
      on.onProgress?.({ done, total, game: index, review });
      if (job.left === 0) on.onGame?.(index, review);
    }
  };
  const run = async (engine: GameEngine) => {
    while (next < queue.length) {
      const work = queue[next++];
      try {
        await block(engine, work);
      } catch (e) {
        able = able.filter((x) => x !== engine);
        if (signal.aborted || able.length === 0) throw e;
        queue.push(work); // the ones that are left do it
        return;
      }
    }
  };
  while (next < queue.length) await Promise.all(able.map(run));
}

/** A third repetition or fifty quiet moves: the engine looks at one position at a time and can't know. */
function drawnAtEnd(game: ParsedGame, fens: string[]): boolean {
  if (game.result !== "1/2-1/2") return false;
  const last = fens[fens.length - 1];
  return Number(last.split(" ")[4]) >= 100 || fens.filter((f) => positionKey(f) === positionKey(last)).length >= 3;
}

/** One position: the engine's lines, or the result when the game is over there. */
export async function evaluate(fen: string, engine: GameEngine, depth: number, maxMs: number, multiPv: number): Promise<PositionEval> {
  const over = terminalScore(fen);
  if (over) return { fen, lines: [], score: over };
  const lines = await engine.analyze(fen, { depth, multiPv, maxMs });
  const score: Score = lines[0]?.score ?? { kind: "cp", value: 0 };
  return { fen, lines, score };
}

/** The result when the game is over on the board (mate, stalemate, bare kings), else null. */
export function terminalScore(fen: string): Score | null {
  const c = new Chess(fen);
  if (c.isCheckmate()) return { kind: "over", result: c.turn() === "w" ? "0-1" : "1-0" };
  if (c.isStalemate() || c.isInsufficientMaterial()) return { kind: "over", result: "1/2-1/2" };
  return null;
}
