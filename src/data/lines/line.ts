import { movesAndNotes, type TrainLine } from "@/lib/trainer";
import type { Color } from "@/lib/types";

/** Builds a line from its moves; text in {braces} explains the move before it. The last text is the middlegame plan. */
export function line(side: Color, opening: string, id: string, name: string, text: string, plan: string): TrainLine {
  return { id, opening, name, side, ...movesAndNotes(text), plan };
}
