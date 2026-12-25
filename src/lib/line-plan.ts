import type { LineMove } from "./pgn";
import { lineMoves, movesAndNotes, type TrainLine } from "./trainer";

/*
 * What you do after an opening line: its plan, move by move. The plans are in
 * src/data/line-plans (written like the lines), and loaded only when one is opened.
 */

export interface PlanMove extends LineMove {
  mine: boolean;
  note: string; // why you play it; often empty for the opponent's moves
}

/** The plan's moves from the end of the line, with the position after each. */
export function planOf(line: TrainLine, text: string): PlanMove[] {
  const { sans, notes } = movesAndNotes(text);
  const start = line.sans.length;
  return lineMoves([...line.sans, ...sans])
    .slice(start)
    .map((m, i) => ({
      san: m.san,
      label: `${Math.floor((start + i) / 2) + 1}${m.color === "w" ? "." : "..."}`,
      fen: m.fen,
      from: m.from,
      to: m.to,
      mine: m.color === line.side,
      note: notes[i] ?? "",
    }));
}

/** The move of yours the board is about after `shown` moves of the plan: the one just played, or the one to answer with. -1 before the plan starts. */
export function ideaAt(steps: PlanMove[], shown: number): number {
  if (shown === 0) return -1;
  return steps[shown - 1].mine ? shown - 1 : shown;
}

/** The plan written for a built-in line; undefined for lines you added. */
export async function loadPlan(line: TrainLine): Promise<PlanMove[] | undefined> {
  const plans = line.side === "w" ? (await import("@/data/line-plans/white")).WHITE_PLANS : (await import("@/data/line-plans/black")).BLACK_PLANS;
  const text = line.own ? undefined : plans[line.id];
  return text ? planOf(line, text) : undefined;
}
