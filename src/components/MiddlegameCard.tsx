import { useMemo } from "react";
import { hasPlan, momentsOf, moveName, planStart, storyOf, type Moment } from "@/lib/middlegame";
import { SPOT_ID, SPOT_KEY } from "@/lib/spot";
import { writeStored } from "@/lib/stored";
import type { Color, GameReview } from "@/lib/types";
import { useFirstPlan } from "./BoardHelp";
import { ClassIcon } from "./ClassIcon";

/** The plan you had when the opening was over, and what you did instead. */
export function MiddlegameCard({ review, you, onShow, onPlan }: { review: GameReview; you: Color; onShow: (ply: number) => void; onPlan: (m: Moment) => void }) {
  const moments = useMemo(() => momentsOf(review, you), [review, you]);
  const fens = useMemo(() => moments.map((m) => m.fen), [moments]);
  const { found, failed } = useFirstPlan(fens, hasPlan);
  if (failed) return null;

  return (
    <section className="retry-start middlegame" aria-labelledby="middlegame-title">
      <h2 id="middlegame-title" className="retry-start-title">
        Your middlegame
      </h2>
      {found === undefined ? (
        <p className="muted">There was no quiet moment to make a plan in this game. It was about threats and captures, or it ended early.</p>
      ) : found === null ? (
        <p className="muted" role="status">
          Looking for the plan you had after the opening…
        </p>
      ) : (
        <Story review={review} moment={moments[found.index]} advice={found.advice} onShow={onShow} onPlan={onPlan} />
      )}
    </section>
  );
}

type Found = NonNullable<ReturnType<typeof useFirstPlan>["found"]>;

function Story({ review, moment, advice, onShow, onPlan }: { review: GameReview; moment: Moment; advice: Found["advice"]; onShow: (ply: number) => void; onPlan: (m: Moment) => void }) {
  const { text, at } = useMemo(() => storyOf(review, moment.ply, advice), [review, moment, advice]);
  const start = useMemo(() => planStart(review, moment.ply, advice), [review, moment, advice]);
  const { ideas, picture } = advice;
  return (
    <>
      <p className="muted">The opening was over and nothing was attacked. This was the time for a plan, just before {moveName(review, moment.ply)}.</p>
      {ideas.map((idea, i) => (
        <p key={idea.san}>
          <strong>
            {i ? "Or: " : "Your plan: "}
            {idea.title.replace(/^./, (c) => c.toLowerCase())}.
          </strong>{" "}
          {idea.text}
        </p>
      ))}
      {picture && (
        <details>
          <summary>What this kind of position asks for</summary>
          <p>
            <strong>{picture.name}.</strong> {picture.text}
          </p>
        </details>
      )}
      <p>
        <strong>What you did:</strong> {text}
      </p>
      {at && (
        <p className="middlegame-slip">
          <ClassIcon cls={at.cls} size={18} />
          <span>{at.why}</span>
        </p>
      )}
      <div className="retry-actions takeaway-actions">
        <button type="button" className="btn btn-plain" onClick={() => onPlan(moment)}>
          Show the plan on the board
        </button>
        {at && (
          <button type="button" className="btn btn-plain" onClick={() => onShow(at.ply)}>
            Show {at.label}
          </button>
        )}
        {start && (
          <a href={`/play#line=${SPOT_ID}`} className="btn btn-plain" onClick={() => writeStored(SPOT_KEY, JSON.stringify(start))}>
            Play the plan against a bot
          </a>
        )}
      </div>
    </>
  );
}
