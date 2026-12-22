import type { TrainLine } from "@/lib/trainer";
import type { Color } from "@/lib/types";

/** Builds a line from its moves; text in {braces} explains the move before it. The last text is the middlegame plan. */
export function line(side: Color, opening: string, id: string, name: string, text: string, plan: string): TrainLine {
  const sans: string[] = [];
  const notes: Record<number, string> = {};
  for (const [token] of text.matchAll(/\{[^}]*\}|\S+/g)) {
    if (token.startsWith("{")) notes[sans.length - 1] = token.slice(1, -1);
    else sans.push(token);
  }
  return { id, opening, name, side, sans, notes, plan };
}
