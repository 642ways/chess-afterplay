import { baseClass } from "./classify";
import type { LiveEval } from "./live-eval";
import { winFor } from "./score";
import type { Classification, Color, GameReview, Score } from "./types";

/*
 * Retry mode: go back to a player's Mistakes, Blunders and Misses and find a better move.
 * An attempt passes when it would have been graded Best, Excellent or Good, that is,
 * it gives up less than 5 points of win chance against the position's evaluation.
 */

export const RETRY_CLASSES: Classification[] = ["blunder", "mistake", "miss"];
const PASSING: Classification[] = ["best", "excellent", "good"];
const TRUSTED_DEPTH = 14; // a live search this deep is enough to judge an attempt

export type Outcome = "solved" | "helped" | "revealed" | "skipped";

/** The plies (1-based) of one player's moves worth retrying, in game order. */
export function retryPlies(review: GameReview, color: Color): number[] {
  return review.moves
    .filter((m, i) => review.game.moves[i].color === color && RETRY_CLASSES.includes(m.classification))
    .map((m) => m.ply);
}

export interface Verdict {
  cls: Classification;
  pass: boolean;
  gameMove: boolean; // the move that was actually played
}

/**
 * Grades an attempt (UCI) at the position before the given ply. Returns null while the
 * live engine still needs to look at the position the attempt leads to.
 */
export function judgeAttempt(review: GameReview, ply: number, uci: string, live: LiveEval | null): Verdict | null {
  const move = review.game.moves[ply - 1];
  const before = review.positions[ply - 1];
  if (uci === move.uci) return { cls: review.moves[ply - 1].classification, pass: false, gameMove: true };

  const [first, second] = before.lines;
  if (first?.pv[0] === uci) return { cls: "best", pass: true, gameMove: false };

  // The review already searched the second choice; otherwise ask the live engine.
  let after: Score | undefined;
  if (second?.pv[0] === uci) after = second.score;
  else if (live && (live.done || live.depth >= TRUSTED_DEPTH)) after = live.score;
  if (!after) return null;

  const loss = Math.max(0, winFor(before.score, move.color) - winFor(after, move.color));
  const cls = baseClass(loss, false);
  return { cls, pass: PASSING.includes(cls), gameMove: false };
}

/** The first mistake, miss or blunder after the move on show; "whose" leaves out moves by their index. */
export function nextMistake(moves: { ply: number; classification: Classification }[], ply: number, whose: (index: number) => boolean = () => true): number | null {
  return moves.find((m, i) => m.ply > ply && whose(i) && RETRY_CLASSES.includes(m.classification))?.ply ?? null;
}
