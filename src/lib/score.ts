import type { Color, GameReview, Score } from "./types";

/**
 * White's chance of winning (0..100) from a centipawn score.
 * Same logistic curve Lichess uses for its accuracy metric.
 */
export function cpToWin(cp: number): number {
  const c = Math.max(-1000, Math.min(1000, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);
}

export function whiteWin(score: Score): number {
  switch (score.kind) {
    case "cp":
      return cpToWin(score.value);
    case "mate":
      return score.value > 0 ? 100 : 0;
    case "over":
      return score.result === "1-0" ? 100 : score.result === "0-1" ? 0 : 50;
  }
}

export function winFor(score: Score, color: Color): number {
  const w = whiteWin(score);
  return color === "w" ? w : 100 - w;
}

/** Text for the eval bar and chips, e.g. "+1.4", "M3", "1-0". */
export function formatScore(score: Score): string {
  switch (score.kind) {
    case "cp": {
      const v = score.value / 100;
      const abs = Math.abs(v);
      const txt = abs >= 10 ? abs.toFixed(0) : abs.toFixed(1);
      return v > 0.04 ? `+${txt}` : v < -0.04 ? `−${txt}` : "0.0";
    }
    case "mate":
      return `${score.value > 0 ? "" : "−"}M${Math.abs(score.value)}`;
    case "over":
      return score.result === "1/2-1/2" ? "½-½" : score.result;
  }
}

/** Plain-language score for coach text, from the mover's side. */
export function describeScore(score: Score, color: Color): string {
  if (score.kind === "mate") {
    const forMover = (score.value > 0) === (color === "w");
    const n = Math.abs(score.value);
    return forMover ? `mate in ${n} for ${colorName(color)}` : `mate in ${n} for ${colorName(other(color))}`;
  }
  if (score.kind === "over") return "a finished game";
  const v = (color === "w" ? score.value : -score.value) / 100;
  if (Math.abs(v) < 0.3) return "about equal";
  const side = v > 0 ? colorName(color) : colorName(other(color));
  const a = Math.abs(v);
  if (a < 1) return `slightly better for ${side}`;
  if (a < 2.5) return `clearly better for ${side}`;
  return `winning for ${side}`;
}

/** A player's accuracy as shown, or a dash without a single move. */
export const accuracyText = ({ accuracy, game }: GameReview, color: Color) => (game.moves.some((m) => m.color === color) ? accuracy[color].toFixed(1) : "–");

export const colorName = (c: Color) => (c === "w" ? "White" : "Black");
export const other = (c: Color): Color => (c === "w" ? "b" : "w");
