import { moveName } from "./middlegame";
import { colorName, other, winFor } from "./score";
import { RETRY_CLASSES } from "./retry";
import type { Classification, Color, GameReview } from "./types";

/*
 * The short review: at most four moments of a game instead of every move. Where it turned, your most
 * costly other move, the chance you missed, and one thing you did well, in the order of the game.
 */

export interface ShortMoment {
  kind: "turn" | "cost" | "chance" | "good";
  ply: number;
  title: string;
  move: string; // "11. Nf1"
  text: string;
  cls: Classification;
  retry: boolean; // a mistake of yours: you can look for a better move
}

const BIG = 10; // win chance, in points, that a move has to cost to be a moment
const AHEAD = 60; // win chance from which a side has the better game
const LOST = 25; // win chance under which a good move changed nothing any more
const ROW = 3; // good moves one after the other that are worth a mention
const GOOD: Classification[] = ["brilliant", "great", "best", "excellent", "good"];

/** side: whose review it is. isYou: whether that is the reader. */
export function shortOf(review: GameReview, side: Color, isYou: boolean): ShortMoment[] {
  const { game, moves, positions } = review;
  const all = moves.map((r, i) => ({ r, ply: r.ply, color: game.moves[i].color, lost: Math.max(0, r.winBefore - r.winAfter) }));
  type Item = (typeof all)[number];
  const mine = all.filter((m) => m.color === side);
  const worst = (list: Item[]) => list.reduce<Item | undefined>((a, b) => (!a || b.lost > a.lost ? b : a), undefined);
  const [who, whose] = isYou ? ["you", "your"] : [colorName(side), `${colorName(side)}'s`];
  const out: ShortMoment[] = [];
  const add = (kind: ShortMoment["kind"], m: Item, title: string, text = m.r.explanation) =>
    out.push({ kind, ply: m.ply, title: title[0].toUpperCase() + title.slice(1), move: moveName(review, m.ply), text, cls: m.r.classification, retry: m.color === side && RETRY_CLASSES.includes(m.r.classification) });

  // The last move that gave the better game to the side that has it at the end.
  const end = winFor(positions[moves.length].score, "w");
  const leader: Color | null = end >= AHEAD ? "w" : end <= 100 - AHEAD ? "b" : null;
  const crossed = leader ? all.filter((m) => m.color === other(leader) && m.lost >= BIG && 100 - m.r.winBefore < AHEAD && 100 - m.r.winAfter >= AHEAD).at(-1) : undefined;
  const swing = worst(all);
  const turn = crossed ?? (swing && swing.lost >= BIG ? swing : undefined);
  if (turn) add("turn", turn, turn.color === side ? `Here the game turned against ${who}` : `Here the game turned ${whose} way`);

  const slips = mine.filter((m) => m !== turn && m.lost >= BIG && RETRY_CLASSES.includes(m.r.classification));
  const chance = worst(slips.filter((m) => m.r.classification === "miss" || m.r.why?.startsWith("missed")));
  if (chance) add("chance", chance, `The chance ${who} missed`);
  const cost = worst(slips.filter((m) => m !== chance));
  if (cost) add("cost", cost, turn?.color === side ? `another move that cost ${who}` : `${whose} most costly mistake`);

  const best = goodOf(mine);
  if (best) add("good", best.item, `What ${who} did well`, best.row ? `${isYou ? "You" : who} played ${best.row} good moves in a row, up to this one, and gave nothing away.` : undefined);
  return out.sort((a, b) => a.ply - b.ply);
}

type Mine = { r: GameReview["moves"][number]; ply: number };

/** A move to be proud of, or the longest row of good ones. */
function goodOf<T extends Mine>(mine: T[]): { item: T; row?: number } | undefined {
  const wins = (m: T) => m.r.classification === "best" && /^The engine's top choice\. It /.test(m.r.explanation); // it does something that can be named
  const real = mine.filter((m) => m.r.winAfter >= LOST);
  const item = real.findLast((m) => m.r.classification === "brilliant") ?? real.findLast((m) => m.r.classification === "great") ?? real.findLast(wins);
  if (item) return { item };
  let row: T[] = [];
  let long: T[] = [];
  for (const m of real) {
    row = GOOD.includes(m.r.classification) ? [...row, m] : m.r.classification === "book" ? row : [];
    if (row.length > long.length) long = row;
  }
  return long.length >= ROW ? { item: long.at(-1)!, row: long.length } : undefined;
}
