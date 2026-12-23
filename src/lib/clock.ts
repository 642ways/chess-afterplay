import type { Checked, Finding, HabitGame } from "./habits";

/*
 * Clock habits: how the time you take, and the time you have left, go with your mistakes.
 * Everything is relative to the time control, so bullet and rapid games can be counted together.
 * Plain data in, plain data out; the screen is ClockSection.tsx.
 */

const OPENING = 10; // moves you may know by heart; their speed says nothing
const LOW = 0.1; // of the starting time
const USUAL_MOVES = 40; // sites plan a game for 40 moves: that gives your average time per move
const QUICK = 0.5; // of that average
const MIN_GAMES = 5; // for a row about the clocks
const STOPS = [10, 20, 30, 40];

/** Seconds at the start and added per move, or null for daily games and games without a clock. */
export function timeControl(g: HabitGame): { base: number; inc: number } | null {
  const m = /^(\d+)(?:\+(\d+))?$/.exec(g.timeControl);
  const base = Number(m?.[1] ?? 0);
  return base > 0 ? { base, inc: Number(m?.[2] ?? 0) } : null;
}

/** Seconds spent on your move at this ply, and left when you started thinking. */
export function moveTime(g: HabitGame, ply: number): { spent: number; left: number } | null {
  const control = timeControl(g);
  const left = g.clocks[ply - 3]; // after your move before this one
  const after = g.clocks[ply - 1];
  if (!control || left == null || after == null) return null;
  return { spent: Math.max(0, left + control.inc - after), left };
}

export type Pace = "quick" | "steady" | "low";
export type ClockRows = Record<Pace, { moves: number; slips: number }>;

/** Your moves after the tenth in checked games, by the time you had and took; null if no game has a clock. */
export function clockRows(games: HabitGame[], checked: Checked[]): ClockRows | null {
  const rows: ClockRows = { quick: { moves: 0, slips: 0 }, steady: { moves: 0, slips: 0 }, low: { moves: 0, slips: 0 } };
  const byId = new Map(checked.map((c) => [c.id, c]));
  for (const g of games) {
    const check = byId.get(g.id);
    const control = timeControl(g);
    if (!check || !control) continue;
    const quick = ((control.base + USUAL_MOVES * control.inc) / USUAL_MOVES) * QUICK;
    const slips = new Set(check.slips.map((s) => s.ply));
    const first = g.startFen?.split(" ")[1] ?? "w"; // who made the first move
    for (let ply = 2 * OPENING + (g.color === first ? 1 : 2); ply <= g.clocks.length; ply += 2) {
      const t = moveTime(g, ply);
      if (!t) continue;
      const row = rows[t.left < control.base * LOW ? "low" : t.spent < quick ? "quick" : "steady"];
      row.moves++;
      if (slips.has(ply)) row.slips++;
    }
  }
  return rows.quick.moves + rows.steady.moves + rows.low.moves > 0 ? rows : null;
}

export interface ClockLeft {
  move: number;
  games: number;
  you: number; // percent of the starting time
  them: number;
}

/** Your clock and your opponents' after 10, 20, 30 and 40 moves, on average. */
export function clockLeft(games: HabitGame[]): ClockLeft[] {
  return STOPS.flatMap((move) => {
    const both = games.flatMap((g) => {
      const control = timeControl(g);
      const white = g.clocks[2 * move - 2];
      const black = g.clocks[2 * move - 1];
      if (!control || white == null || black == null) return [];
      const [you, them] = g.color === "w" ? [white, black] : [black, white];
      return [{ you: you / control.base, them: them / control.base }];
    });
    if (both.length < MIN_GAMES) return [];
    const mean = (k: "you" | "them") => Math.round((both.reduce((s, b) => s + b[k], 0) / both.length) * 100);
    return [{ move, games: both.length, you: mean("you"), them: mean("them") }];
  });
}

/** What stands out about your clock. Like findings(), each needs enough moves or games behind it. */
export function clockFindings(games: HabitGame[], checked: Checked[]): Finding[] {
  const out: Finding[] = [];
  const rows = clockRows(games, checked);
  if (rows) {
    const { quick, steady, low } = rows;
    const slips = quick.slips + steady.slips + low.slips;
    const rate = (r: { moves: number; slips: number }) => (r.moves ? r.slips / r.moves : 0);
    const every = (r: { moves: number; slips: number }) => Math.max(1, Math.round(1 / rate(r)));

    // Slow moves come in hard positions, so they normally go wrong more often than quick ones.
    // When the quick ones are just as bad, the speed is the likely reason.
    if (quick.slips >= 5 && steady.moves >= 30 && quick.slips / slips >= 0.3 && rate(quick) >= rate(steady)) {
      out.push({
        id: "clock-rush",
        title: "You rush when you don't have to",
        text: `${quick.slips} of your ${slips} mistakes after move ${OPENING} were quick moves, with enough time on the clock. Before you play a move that looks obvious, take one more look.`,
      });
    }

    const rest = { moves: quick.moves + steady.moves, slips: quick.slips + steady.slips };
    if (low.slips >= 5 && low.moves >= 30 && rest.moves >= 30 && rate(low) >= 1.5 * rate(rest)) {
      out.push({
        id: "clock-low",
        title: "You slip when your time runs out",
        text: `Low on time you make a mistake every ${every(low)} moves, ${rest.slips ? `against one every ${every(rest)} before that` : "and none before that"}. Save some time for the end, or play with extra seconds per move.`,
      });
    }
  }

  const early = clockLeft(games).find((r) => r.move === OPENING);
  if (early && early.games >= 8 && early.you <= 67) {
    out.push({
      id: "clock-early",
      title: "You spend a lot of time early",
      text: `After ${OPENING} moves you have used ${100 - early.you}% of your time, and your opponents ${Math.max(0, 100 - early.them)}%. Knowing your openings better saves time for the middlegame.`,
      link: { href: "/train", label: "Train your openings" },
    });
  }
  return out;
}
