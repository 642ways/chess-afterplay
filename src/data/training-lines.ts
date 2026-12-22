import type { TrainLine } from "@/lib/trainer";
import { BLACK_LINES } from "./lines/black";
import { WHITE_LINES } from "./lines/white";

/*
 * The built-in lines for the opening trainer: main lines a club player is likely to
 * meet, each ending where the opening does. trainer.test.ts checks that every line is
 * legal and ends on your move. Ids are the keys of saved progress: don't change them.
 */
export const LINES: TrainLine[] = [...WHITE_LINES, ...BLACK_LINES];
