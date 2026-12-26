import type { Classification, Color, GameReview } from "@/lib/types";
import { accuracyText } from "@/lib/score";
import { SPOT_ID, SPOT_KEY, spotLine } from "@/lib/spot";
import { writeStored } from "@/lib/stored";
import { takeawayOf } from "@/lib/takeaway";
import { CLASS_META, CLASS_ORDER, ClassIcon } from "./ClassIcon";

/** Accuracy for each player and how many moves fell into each class. children: what goes in between. */
export function Summary({ review, onJump, children }: { review: GameReview; onJump: (cls: Classification, color: "w" | "b") => void; children?: React.ReactNode }) {
  const { game, moves } = review;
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
          <span className="acc-value">{accuracyText(review, "w")}</span>
          <span className="acc-label">Accuracy</span>
        </div>
        <div className="acc acc-black">
          <span className="acc-name">{game.black}</span>
          <span className="acc-value">{accuracyText(review, "b")}</span>
          <span className="acc-label">Accuracy</span>
        </div>
      </div>

      {children}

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
                <CountButton n={w[cls] ?? 0} label={`First ${CLASS_META[cls].label} move by White`} onClick={() => onJump(cls, "w")} color={CLASS_META[cls].text} />
              </td>
              <th scope="row">
                <span className="counts-label">
                  <ClassIcon cls={cls} size={18} />
                  {CLASS_META[cls].label}
                </span>
              </th>
              <td>
                <CountButton n={b[cls] ?? 0} label={`First ${CLASS_META[cls].label} move by Black`} onClick={() => onJump(cls, "b")} color={CLASS_META[cls].text} />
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

/** One thing to remember from your own game, and the move that shows it. */
export function TakeawayCard({ review, you, onShow }: { review: GameReview; you: Color; onShow: (ply: number) => void }) {
  const { times, tip, worst } = takeawayOf(review, you);
  const spot = worst && spotLine(review.game, worst.ply, worst.label);
  return (
    <section className="retry-start" aria-labelledby="takeaway-title">
      <h2 id="takeaway-title" className="retry-start-title">
        {worst ? "Remember for your next game" : "Well played"}
      </h2>
      <p className={tip ? undefined : "muted"}>
        {!worst ? "You made no mistakes, misses or blunders in this game." : (tip ?? "No single habit stands out here. Look again at the move that cost you the most.")}
      </p>
      {worst && (
        <div className="retry-actions takeaway-actions">
          <button type="button" className="btn btn-plain" onClick={() => onShow(worst.ply)}>
            {times > 1 && tip ? `Show the worst of ${times}: ${worst.label}` : `Show the move: ${worst.label}`}
          </button>
          {spot && (
            <a href={`/play#line=${SPOT_ID}`} className="btn btn-plain" onClick={() => writeStored(SPOT_KEY, JSON.stringify(spot))}>
              Play it again against a bot
            </a>
          )}
        </div>
      )}
    </section>
  );
}
