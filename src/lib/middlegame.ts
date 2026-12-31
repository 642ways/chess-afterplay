import { adviceFor, type Advice, type IdeaKind } from "./advice";
import { phaseOf } from "./habits";
import { spotLine } from "./spot";
import type { TrainLine } from "./trainer";
import type { Classification, Color, GameReview } from "./types";

/*
 * Your middlegame, told from a review: the first quiet moment after the opening, the plan you had
 * there (advice.ts, the same as "What's my plan?"), and what you did instead. A position where
 * something is attacked or can be won isn't used: there it is about that, not about a plan.
 */

export interface Moment {
  ply: number; // your move there
  fen: string; // the position before it
}

const FROM = 8; // the first move that can be past the opening
const SURELY = 13; // and the one that is, however few pieces are out
const HOME = 2; // knights and bishops still at home, both sides together, when the opening is over
export const DECIDED = 30; // win chance, in points from even: then it isn't about plans any more
const WITHIN = 12; // your moves to look through
const TRIES = 4; // moments to look at with the engine
const NEXT = 8; // your moves after it that the story covers

const URGENT: IdeaKind[] = ["tactic", "only", "defend"];
const OPENING: IdeaKind[] = ["castle", "develop"];
export const SMALL: IdeaKind[] = ["stop", "room"]; // useful moves, but there may be a moment with a real plan

/** Whether this is a middlegame plan, and not something that has to be done right now or a last move of the opening. */
export const hasPlan = (a: Advice | null): a is Advice => !!a && !a.first && !!a.ideas.length && ![...URGENT, ...OPENING].includes(a.ideas[0].kind);

export function openingOver(fen: string): boolean {
  const number = Number(fen.split(" ")[5]);
  const rows = fen.split(" ")[0].split("/").map((r) => r.replace(/\d/g, (n) => " ".repeat(Number(n))));
  const home = (row: string, minors: string) => [1, 2, 5, 6].filter((f, i) => row[f] === minors[i]).length;
  return number >= SURELY || (number >= FROM && home(rows[7], "NBBN") + home(rows[0], "nbbn") <= HOME);
}

/** Where your middlegame may have begun, most likely first. The review's own lines pick them; the plan itself needs a closer look. */
export function momentsOf(review: GameReview, you: Color): Moment[] {
  const { game, moves, positions } = review;
  const out: Moment[] = [];
  const small: Moment[] = [];
  let seen = 0;
  for (const m of game.moves) {
    if (m.color !== you || moves[m.ply - 1]?.classification === "book" || !openingOver(m.fenBefore)) continue;
    if (phaseOf(m.fenBefore, m.ply) === "endgame" || ++seen > WITHIN || out.length === TRIES) break;
    if (Math.abs(moves[m.ply - 1].winBefore - 50) > DECIDED) continue;
    const advice = adviceFor(m.fenBefore, positions[m.ply - 1].lines, null);
    if (!hasPlan(advice)) continue;
    const big = advice.picture || advice.ideas.some((i) => ![...SMALL, ...OPENING].includes(i.kind));
    (big ? out : small).push({ ply: m.ply, fen: m.fenBefore });
  }
  return [...out, ...small].slice(0, TRIES);
}

export interface Story {
  text: string;
  at?: { ply: number; label: string; cls: Classification; why: string }; // the move that cost you
}

const SLIPS: Classification[] = ["inaccuracy", "mistake", "miss", "blunder"];

/** "11. Nf1" or "11... Re8". The number is the board's own: a game can start from a position. */
export function moveName(review: GameReview, ply: number): string {
  const m = review.game.moves[ply - 1];
  return `${m.fenBefore.split(" ")[5]}${m.color === "w" ? "." : "..."} ${m.san}`;
}

/** What you did with the plan: your move there, the plan's move if you played it, and the first one that cost you. */
export function storyOf(review: GameReview, ply: number, advice: Advice): Story {
  const { game, moves } = review;
  const mine = game.moves.filter((m) => m.color === advice.side && m.ply >= ply).slice(0, NEXT + 1);
  const name = (p: number) => moveName(review, p);
  const slip = mine.find((m) => SLIPS.includes(moves[m.ply - 1].classification));
  const did = mine.find((m) => advice.ideas.some((i) => i.move.from === m.from && i.move.to === m.to));
  const done = did && (!slip || did.ply <= slip.ply) ? did : undefined;
  const at = slip && { ply: slip.ply, label: name(slip.ply), cls: moves[slip.ply - 1].classification, why: moves[slip.ply - 1].explanation };
  const later = at && at.ply !== ply ? ` Things went wrong later, with ${at.label}.` : "";

  if (done?.ply === ply) return { text: `You found it: ${name(ply)}.${later}`, at: at?.ply === ply ? undefined : at };
  if (done && done.ply !== slip?.ply) return { text: `You played ${name(ply)} first, and got to the plan with ${name(done.ply)}.${later}`, at };
  const instead = `You played ${name(ply)} instead`;
  if (at?.ply === ply) return { text: `${instead}, and this is where the two split.`, at };
  if (at) return { text: `${instead}, which was fine.${later}`, at };
  const rest = mine.length - 1;
  return { text: `${instead}. That was fine too${rest >= 3 ? `: none of your next ${rest} moves gave anything away` : ""}.` };
}

/** A game against a bot from there, with the plan next to the board. */
export function planStart(review: GameReview, ply: number, { ideas, picture }: Advice): TrainLine | null {
  const line = spotLine(review.game, ply, moveName(review, ply));
  return line && { ...line, plan: [`${ideas[0].title}. ${ideas[0].text}`, picture?.text].filter(Boolean).join(" ") };
}
