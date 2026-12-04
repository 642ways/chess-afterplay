import type { Classification, GameReview } from "@/lib/types";
import { CLASS_META, CLASS_ORDER, ClassIcon } from "./ClassIcon";

/** Accuracy for each player and how many moves fell into each class. */
export function Summary({ review, onJump }: { review: GameReview; onJump: (cls: Classification, color: "w" | "b") => void }) {
  const { game, moves, accuracy } = review;
  const counts = (color: "w" | "b") => {
    const c: Partial<Record<Classification, number>> = {};
    moves.forEach((m, i) => {
      if (game.moves[i].color === color) c[m.classification] = (c[m.classification] ?? 0) + 1;
    });
    return c;
  };
  const w = counts("w");
  const b = counts("b");

  return (
    <div className="summary">
      <div className="acc-row">
        <div className="acc acc-white">
          <span className="acc-name">{game.white}</span>
          <span className="acc-value">{accuracy.w.toFixed(1)}</span>
          <span className="acc-label">Accuracy</span>
        </div>
        <div className="acc acc-black">
          <span className="acc-name">{game.black}</span>
          <span className="acc-value">{accuracy.b.toFixed(1)}</span>
          <span className="acc-label">Accuracy</span>
        </div>
      </div>

      <table className="counts">
        <caption className="sr-only">Moves by class for each player</caption>
        <thead>
          <tr>
            <th scope="col">White</th>
            <th scope="col">Move class</th>
            <th scope="col">Black</th>
          </tr>
        </thead>
        <tbody>
          {CLASS_ORDER.map((cls) => (
            <tr key={cls}>
              <td>
                <CountButton n={w[cls] ?? 0} label={`First ${CLASS_META[cls].label} move by White`} onClick={() => onJump(cls, "w")} color={CLASS_META[cls].color} />
              </td>
              <th scope="row">
                <span className="counts-label">
                  <ClassIcon cls={cls} size={18} />
                  {CLASS_META[cls].label}
                </span>
              </th>
              <td>
                <CountButton n={b[cls] ?? 0} label={`First ${CLASS_META[cls].label} move by Black`} onClick={() => onJump(cls, "b")} color={CLASS_META[cls].color} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="fineprint">Select a count to jump to the first move of that kind.</p>
    </div>
  );
}

function CountButton({ n, label, onClick, color }: { n: number; label: string; onClick: () => void; color: string }) {
  if (n === 0) return <span className="count count-zero">0</span>;
  return (
    <button type="button" className="count" style={{ color }} onClick={onClick} aria-label={`${n}. ${label}`}>
      {n}
    </button>
  );
}
