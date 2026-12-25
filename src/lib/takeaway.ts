import { tipFor } from "./habits";
import { RETRY_CLASSES } from "./retry";
import type { Color, GameReview } from "./types";

/*
 * One thing to remember from a game: the kind of mistake that cost you the most, as the advice the
 * habits page gives for it, and the move to look at again.
 */

export interface Takeaway {
  times: number; // how many of your mistakes were of this kind; 0 when you made none
  tip?: string; // missing when the reason isn't one we have advice for
  worst?: { ply: number; label: string };
}

export function takeawayOf(review: GameReview, color: Color): Takeaway {
  const slips = review.moves
    .filter((m, i) => review.game.moves[i].color === color && RETRY_CLASSES.includes(m.classification))
    .map((m) => ({ ply: m.ply, cost: Math.max(0, m.winBefore - m.winAfter), tip: m.why && tipFor(m.why) }));
  if (slips.length === 0) return { times: 0 };

  const cost = (tip: string) => slips.reduce((sum, s) => sum + (s.tip === tip ? s.cost : 0), 0);
  const tips = [...new Set(slips.flatMap((s) => s.tip ?? []))].sort((a, b) => cost(b) - cost(a));
  const tip = tips[0];
  const same = tip ? slips.filter((s) => s.tip === tip) : slips;
  const { ply } = same.reduce((a, b) => (b.cost > a.cost ? b : a));
  const { san } = review.game.moves[ply - 1];
  // The number is the board's own: a game can start from a position.
  const number = review.game.moves[ply - 1].fenBefore.split(" ")[5];
  return { times: same.length, tip, worst: { ply, label: `${number}${color === "w" ? "." : "..."} ${san}` } };
}
