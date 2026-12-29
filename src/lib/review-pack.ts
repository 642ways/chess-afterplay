import { Chess } from "chess.js";
import { gameKey } from "./saved-reviews";
import type { EngineLine, GameMove, GameReview, ParsedGame, PositionEval, Score } from "./types";

/*
 * A review made small, to save it online: the game and what the engine said. Everything else in a
 * review (the grades, their reasons, the positions) follows from those two, and is worked out
 * again when it is opened. About a tenth of the size.
 */

export interface PackedReview {
  at: number; // when it was made; 0 from before that was kept
  depth: number;
  game: Omit<ParsedGame, "moves" | "startFen"> & { startFen?: string; moves: string; clocks?: (number | null)[] };
  evals: string[]; // for each position, "score/depth moves" per line, with | between them
}

const START = new Chess().fen();

/** Tells games apart, on any device: a short code from the players and the moves (cyrb53). */
export function reviewId(game: ParsedGame): string {
  let [a, b] = [0xdeadbeef, 0x41c6ce57];
  const key = gameKey(game);
  for (let i = 0; i < key.length; i++) {
    const c = key.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

const scoreText = (s: Score) => (s.kind === "over" ? `=${s.result}` : s.kind === "mate" ? `#${s.value}` : String(s.value));

function readScore(text: string): Score {
  if (text[0] === "=") {
    const result = text.slice(1);
    if (result !== "1-0" && result !== "0-1" && result !== "1/2-1/2") throw new Error("Not a score.");
    return { kind: "over", result };
  }
  const value = Number(text.replace("#", ""));
  if (!text || !Number.isFinite(value)) throw new Error("Not a score.");
  return { kind: text[0] === "#" ? "mate" : "cp", value };
}

export function packReview({ game, positions, depth, at = 0 }: GameReview): PackedReview {
  const { headers, startFen, moves, white, black, whiteElo, blackElo, result } = game;
  return {
    at,
    depth,
    game: {
      headers,
      ...(startFen !== START && { startFen }),
      moves: moves.map((m) => m.uci).join(" "),
      ...(moves.some((m) => m.clock !== undefined) && { clocks: moves.map((m) => m.clock ?? null) }),
      white,
      black,
      ...(whiteElo && { whiteElo }),
      ...(blackElo && { blackElo }),
      result,
    },
    evals: positions.map((p) => (p.lines.length ? p.lines.map((l) => `${scoreText(l.score)}/${l.depth} ${l.pv.join(" ")}`).join("|") : scoreText(p.score))),
  };
}

/** The game and the engine's lines, for reviewGame. Throws when it is damaged. */
export function unpackReview({ game: g, evals }: PackedReview): { game: ParsedGame; positions: PositionEval[] } {
  const c = new Chess(g.startFen);
  const startFen = c.fen();
  const moves = g.moves.split(" ").map((uci, i): GameMove => {
    const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    const clock = g.clocks?.[i] ?? undefined;
    return { ply: i + 1, san: m.san, uci, from: m.from, to: m.to, color: m.color, fenBefore: m.before, fenAfter: m.after, captured: m.captured, promotion: m.promotion, clock };
  });
  if (evals.length !== moves.length + 1) throw new Error("Not every position is there.");
  const positions = [startFen, ...moves.map((m) => m.fenAfter)].map((fen, i): PositionEval => {
    if (!evals[i].includes("/") || evals[i][0] === "=") return { fen, lines: [], score: readScore(evals[i]) };
    const lines = evals[i].split("|").map((l): EngineLine => {
      const [head, ...pv] = l.split(" ");
      const [score, depth] = head.split("/");
      return { score: readScore(score), pv: pv.filter(Boolean), depth: Number(depth) };
    });
    return { fen, lines, score: lines[0].score };
  });
  const { headers, white, black, whiteElo, blackElo, result } = g;
  return { game: { headers, startFen, moves, white, black, whiteElo, blackElo, result }, positions };
}

/** Whether this looks like one. The moves are only played when it is opened. */
export function isPacked(v: unknown): v is PackedReview {
  const p = v as Partial<PackedReview> | null;
  const g = p?.game;
  return (
    Number.isFinite(p?.at) &&
    Number.isFinite(p?.depth) &&
    !!g &&
    typeof g.moves === "string" &&
    [g.white, g.black, g.result].every((s) => typeof s === "string") &&
    !!g.headers &&
    typeof g.headers === "object" &&
    Array.isArray(p?.evals) &&
    p.evals.every((e) => typeof e === "string")
  );
}
