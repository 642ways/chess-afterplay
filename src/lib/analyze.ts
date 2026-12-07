import { Chess } from "chess.js";
import { reviewGame } from "./classify";
import { Engine } from "./engine";
import { loadOpenings } from "./openings";
import type { GameReview, ParsedGame, PositionEval, Score } from "./types";

export type DepthPreset = "fast" | "standard" | "deep";

export const DEPTHS: Record<DepthPreset, { depth: number; maxMs: number; label: string }> = {
  fast: { depth: 12, maxMs: 1500, label: "Fast" },
  standard: { depth: 16, maxMs: 4000, label: "Standard" },
  deep: { depth: 20, maxMs: 10000, label: "Deep" },
};

export interface Progress {
  done: number;
  total: number;
  positions: (PositionEval | undefined)[]; // filled in as engines finish, not in order
  last: number; // index of the position that just finished
}

/**
 * Positions an engine takes in a row. Each block starts from a cleared engine,
 * and consecutive positions inside it share hash-table work.
 */
const BLOCK = 4;

/**
 * How many Stockfish engines to run side by side: one per spare core, capped by
 * device. Each is a single-threaded engine in its own Web Worker using roughly
 * 50 MB, so phones and low-memory devices get fewer.
 * Measured on a 14-core laptop, 81-position game at depth 16: 1 engine 32.9 s,
 * 4 engines 15.9-18 s, 6 engines 12.6 s.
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

/**
 * Analyse every position of the game (start position included) across all
 * engines, then classify.
 */
export async function analyzeGame(
  game: ParsedGame,
  preset: DepthPreset,
  engines: Engine[],
  onProgress: (p: Progress) => void,
  signal: AbortSignal,
): Promise<GameReview> {
  const { depth, maxMs } = DEPTHS[preset];
  const fens = [game.startFen, ...game.moves.map((m) => m.fenAfter)];
  const positions: (PositionEval | undefined)[] = new Array(fens.length).fill(undefined);
  let done = 0;
  const openings = loadOpenings(); // fetch the book while the engines work

  // Round-robin blocks: engine k takes blocks k, k+n, k+2n... Every block starts
  // with a cleared engine (ucinewgame), so a position's result doesn't depend on
  // which engine ran it or how many engines the device has. The same game gets
  // the same grades on any device, which matters for shared links. (A slow device
  // that hits the per-position time limit can still differ.)
  const run = async (engine: Engine, k: number) => {
    for (let start = k * BLOCK; start < fens.length; start += engines.length * BLOCK) {
      const end = Math.min(start + BLOCK, fens.length);
      await engine.newGame();
      for (let i = start; i < end; i++) {
        if (signal.aborted) throw new DOMException("Analysis cancelled", "AbortError");
        positions[i] = await evaluate(fens[i], engine, depth, maxMs);
        done++;
        onProgress({ done, total: fens.length, positions: [...positions], last: i });
      }
    }
  };
  await Promise.all(engines.map((e, k) => run(e, k)));
  await openings;
  return reviewGame(game, positions as PositionEval[], depth);
}

async function evaluate(fen: string, engine: Engine, depth: number, maxMs: number): Promise<PositionEval> {
  const over = terminalScore(fen);
  if (over) return { fen, lines: [], score: over };
  const lines = await engine.analyze(fen, { depth, multiPv: 2, maxMs });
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
