import { formatScore } from "@/lib/score";
import type { Classification, GameReview } from "@/lib/types";
import { CLASS_META, ClassIcon } from "./ClassIcon";

const PHRASE: Record<Classification, string> = {
  brilliant: "is brilliant",
  great: "is a great move",
  best: "is best",
  excellent: "is excellent",
  good: "is good",
  book: "is a book move",
  inaccuracy: "is an inaccuracy",
  mistake: "is a mistake",
  miss: "is a miss",
  blunder: "is a blunder",
};

/** What happened on the current move, in one heading and one or two sentences. */
export function CoachCard({ review, ply }: { review: GameReview; ply: number }) {
  if (ply === 0) {
    return (
      <section className="coach" aria-live="polite">
        <div className="coach-head">
          <h2 className="coach-title">Start of the game</h2>
        </div>
        <p className="coach-text">
          {review.opening ? `Opening: ${review.opening}. ` : ""}
          Step through the moves with the arrow keys or the buttons under the board. The green arrow shows the
          engine&apos;s choice whenever a different move was played.
        </p>
      </section>
    );
  }

  const move = review.game.moves[ply - 1];
  const r = review.moves[ply - 1];
  const meta = CLASS_META[r.classification];
  const score = review.positions[ply].score;

  return (
    <section className="coach" aria-live="polite" style={{ "--tone": meta.color } as React.CSSProperties}>
      <div className="coach-head">
        <ClassIcon cls={r.classification} size={28} />
        <h2 className="coach-title">
          <span className="coach-san">{move.san}</span> {PHRASE[r.classification]}
        </h2>
        <span className="chip" title="Engine evaluation after this move">
          {formatScore(score)}
        </span>
      </div>
      <p className="coach-text">{r.explanation}</p>
    </section>
  );
}
