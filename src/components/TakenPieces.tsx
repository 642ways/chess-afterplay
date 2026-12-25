import { taken, type Taken } from "@/lib/board-moves";
import type { Color } from "@/lib/types";
import { Piece } from "./Pieces";

const NAMES: Record<Taken, [one: string, more: string]> = {
  p: ["pawn", "pawns"],
  n: ["knight", "knights"],
  b: ["bishop", "bishops"],
  r: ["rook", "rooks"],
  q: ["queen", "queens"],
};

/** What this side has taken in the positions so far, next to its name, and how many points it is ahead (pawn 1, knight and bishop 3, rook 5, queen 9). */
export function TakenPieces({ path, color }: { path: string[]; color: Color }) {
  const { [color]: pieces, lead } = taken(path);
  const ahead = color === "w" ? lead : -lead;
  if (pieces.length === 0 && ahead <= 0) return null;
  const groups = [...new Set(pieces)].map((kind) => ({ kind, n: pieces.filter((p) => p === kind).length }));
  const words = groups.map(({ kind, n }) => `${n} ${NAMES[kind][n === 1 ? 0 : 1]}`).join(", ");
  const label = [words && `Has taken ${words}.`, ahead > 0 && `Ahead by ${ahead} ${ahead === 1 ? "point" : "points"}.`].filter(Boolean).join(" ");
  return (
    <span className="taken" role="img" aria-label={label} title={label}>
      {groups.length > 0 && (
        <span className="taken-pieces">
          {groups.map(({ kind, n }) => (
            <span key={kind} className="taken-kind">
              {Array.from({ length: n }, (_, i) => (
                <Piece key={i} name={(color === "w" ? "b" : "w") + kind.toUpperCase()} />
              ))}
            </span>
          ))}
        </span>
      )}
      {ahead > 0 && <span className="taken-lead">+{ahead}</span>}
    </span>
  );
}
