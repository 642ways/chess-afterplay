import { Chess } from "chess.js";
import { pvToLine, type LineMove } from "./pgn";
import type { TrainLine } from "./trainer";
import type { Color } from "./types";

/*
 * Middlegame trainer: a position, a few plans, and why one of them is best.
 * The positions are in src/data/plans.ts; the screen is PlanTrainer.tsx.
 */

export interface Plan {
  id: string;
  theme: string;
  /** Moves from the starting position, or a FEN. The side to move is yours. */
  start: string;
  ask: string;
  /** The first one is the best. Each starts with a move (san). */
  plans: { san: string; text: string; why: string }[];
  /** The best plan in action, starting with its move and ending on one of yours. */
  line: string;
  lesson: string;
}

export interface Theme {
  id: string;
  name: string;
  tip: string;
}

export interface Setup {
  fen: string;
  side: Color;
  sans: string[]; // how the position came about; empty for a FEN
  last?: { from: string; to: string };
}

export function setupOf(p: Plan): Setup {
  if (p.start.includes("/")) return { fen: p.start, side: new Chess(p.start).turn(), sans: [], last: undefined };
  const c = new Chess();
  for (const san of p.start.split(" ")) c.move(san);
  const last = c.history({ verbose: true }).at(-1)!;
  return { fen: c.fen(), side: c.turn(), sans: c.history(), last: { from: last.from, to: last.to } };
}

export interface Choice {
  san: string;
  uci: string;
  from: string;
  to: string;
  text: string;
  why: string;
  best: boolean;
}

/** A number from a text, the same on every visit. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

/** The plans in a mixed order that stays the same for a position. */
export function choices(p: Plan): Choice[] {
  const { fen } = setupOf(p);
  return p.plans
    .map((o, i) => {
      const m = new Chess(fen).move(o.san);
      return { san: m.san, uci: m.lan, from: m.from, to: m.to, text: o.text, why: o.why, best: i === 0 };
    })
    .sort((a, b) => hash(p.id + a.uci) - hash(p.id + b.uci));
}

/** The best plan's moves, with the position after each. */
export function planSteps(p: Plan): LineMove[] {
  const { fen } = setupOf(p);
  const c = new Chess(fen);
  const ucis: string[] = [];
  for (const san of p.line.split(" ")) ucis.push(c.move(san).lan);
  return pvToLine(fen, ucis, ucis.length);
}

/** Where the browser keeps your results. */
export const SOLVED_KEY = "afterplay:plans-solved";

/** Position id -> found on the first try. */
export type Solved = Record<string, boolean>;

/** The positions in a fixed mixed order, so the theme isn't a hint. */
export function mixed(plans: Plan[]): Plan[] {
  return [...plans].sort((a, b) => hash(a.id) - hash(b.id));
}

/** What to practise: new positions, then the ones you missed; everything again once all are solved. */
export function nextUp<T extends { id: string }>(plans: T[], solved: Solved): T[] {
  const fresh = plans.filter((p) => solved[p.id] === undefined);
  const missed = plans.filter((p) => solved[p.id] === false);
  return fresh.length + missed.length ? [...fresh, ...missed] : plans;
}

export function readSolved(raw: string | null): Solved {
  try {
    const v: unknown = JSON.parse(raw ?? "{}");
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v).filter((e): e is [string, boolean] => typeof e[1] === "boolean"));
  } catch {
    return {};
  }
}

const PLAN_LINE = "middle:";

/** Whether a line's id is a middlegame position's: see planLine. */
export const isPlanLine = (id: string) => id.startsWith(PLAN_LINE);

/** The position as a line to start a bot game from, with its best plan to remember, or null when the moves before it aren't known. */
export function planLine(p: Plan, themes: Theme[]): TrainLine | null {
  const { sans, side } = setupOf(p);
  if (sans.length === 0) return null;
  const theme = themes.find((t) => t.id === p.theme)!;
  return { id: PLAN_LINE + p.id, opening: "Middlegame", name: theme.name, side, sans, notes: {}, plan: `${p.plans[0].text}. ${p.lesson}` };
}

/** A position that comes after an opening line you trained, on the same side. */
export function planAfterLine(line: TrainLine, plans: Plan[]): Plan | undefined {
  const moves = `${line.sans.join(" ")} `;
  return plans.find((p) => `${p.start} `.startsWith(moves) && setupOf(p).side === line.side);
}
