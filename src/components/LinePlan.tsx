import { useCallback, useEffect, useState } from "react";
import { boardUrl } from "@/lib/board-url";
import { ideaAt, loadPlan, type PlanMove } from "@/lib/line-plan";
import { planAfterLine, type Plan } from "@/lib/plans";
import { START_FEN } from "@/lib/position";
import type { TrainLine } from "@/lib/trainer";
import { BoardText } from "./BoardNotes";

/** The plan of a line, stepped through on the trainer's board. */
export interface LinePlanState {
  steps?: PlanMove[];
  failed: boolean;
  at: number; // moves of the plan on the board
  tried: boolean; // you played something else here
}

const START: LinePlanState = { failed: false, at: 0, tried: false };

export function useLinePlan(line: TrainLine) {
  const [plan, setPlan] = useState(START);
  const total = plan.steps?.length ?? 0;

  /** From the start; the moves are fetched the first time. */
  const open = () => {
    setPlan((p) => ({ ...START, steps: p.steps }));
    if (plan.steps) return;
    loadPlan(line).then(
      (steps) => setPlan((p) => ({ ...p, steps, failed: !steps })),
      () => setPlan((p) => ({ ...p, failed: true })),
    );
  };
  const goTo = useCallback((i: number) => setPlan((p) => ({ ...p, at: Math.max(0, Math.min(i, p.steps?.length ?? 0)), tried: false })), []);
  const step = useCallback((by: number) => setPlan((p) => ({ ...p, at: Math.max(0, Math.min(p.at + by, p.steps?.length ?? 0)), tried: false })), []);
  const next = plan.steps?.[plan.at];
  /** Playing the plan's move on the board goes on with it. */
  const play = (from: string, to: string) => {
    if (next && next.from === from && next.to === to) step(1);
    else setPlan((p) => ({ ...p, tried: true }));
  };

  return { ...plan, total, next, open, goTo, step, play };
}

/** Beside the board: the idea of the move at hand, then the whole plan as a list. */
export function LinePlan({
  line,
  plan,
  startFen,
  onNext,
}: {
  line: TrainLine;
  plan: ReturnType<typeof useLinePlan>;
  startFen: string; // the end of the line, where the plan starts
  onNext?: () => void; // the next line in the queue
}) {
  const { steps, at, total } = plan;
  const idea = steps ? ideaAt(steps, at) : -1;
  const current = idea >= 0 ? steps![idea] : undefined;
  const toPlay = !!current && at === idea; // its turn has come, and the arrow shows it
  const ended = total > 0 && at === total;
  /** On a phone the list is below the board, so go back up to it. */
  const show = (i: number) => {
    plan.goTo(i);
    window.scrollTo(0, 0);
  };
  // The position shown first, then the ones around it.
  const fens = [at, at + 1, at - 1].flatMap((i) => (i === 0 ? startFen : (steps?.[i - 1]?.fen ?? [])));

  return (
    <>
      <section className="coach trainer-prompt line-plan-now" aria-live="polite" style={{ "--tone": "var(--c-book)" } as React.CSSProperties}>
        <div className="line-plan-head">
          <h2 className="coach-title">
            {current ? (
              <>
                {toPlay && "Play "}
                <span className="coach-san">{toPlay ? current.san : `${current.label} ${current.san}`}</span>
              </>
            ) : (
              "Your plan from here"
            )}
          </h2>
          {!plan.failed && (
            <>
              <button type="button" className="btn btn-plain btn-small" disabled={at === 0} onClick={() => plan.step(-1)}>
                Back
              </button>
              <button type="button" className="btn btn-primary btn-small" disabled={!steps || ended} onClick={() => plan.step(1)}>
                Next
              </button>
            </>
          )}
        </div>
        <p className="coach-text">
          {plan.tried && toPlay ? `The plan plays ${current?.san} here. ` : ""}
          <BoardText text={current?.note ?? line.plan} fens={fens} />
        </p>
        {/* Not in the place of Next: one press too many shouldn't leave the plan. */}
        {ended && (
          <div className="retry-actions">
            {onNext && (
              <button type="button" className="btn btn-primary btn-small" onClick={onNext}>
                Next line
              </button>
            )}
            <button type="button" className="btn btn-plain btn-small" onClick={() => plan.goTo(0)}>
              Start again
            </button>
          </div>
        )}
        {plan.failed && (
          <p className="coach-text" role="alert">
            The moves didn&apos;t load. Check your connection and select The plan again.
          </p>
        )}
      </section>

      {steps && (
        <section className="line-plan">
          <h2 className="line-title">The whole plan</h2>
          <ol className="line-plan-moves">
            {steps.map((s, i) => {
              if (!s.mine) return null;
              const reply = steps[i - 1];
              return (
                <li key={i}>
                  <button type="button" className="line-plan-move" aria-current={i === idea ? "step" : undefined} onClick={() => show(i + 1)}>
                    <span className="line-plan-san">
                      {reply && (
                        <span className="muted">
                          {reply.label} {reply.san}
                        </span>
                      )}
                      <strong>
                        {reply && s.label.endsWith("...") ? "" : `${s.label} `}
                        {s.san}
                      </strong>
                    </span>
                    <span className="line-plan-note">{s.note}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="fineprint">The other side can play something else. The ideas stay the same.</p>
        </section>
      )}

      {(ended || plan.failed) && (
        <section className="trainer-plan">
          <PlayOn line={line} extra={steps?.map((s) => s.san)} />
        </section>
      )}
    </>
  );
}

/** Ways to go on after a line, or after its plan. */
export function PlayOn({ line, extra = [] }: { line: TrainLine; extra?: string[] }) {
  const [middlegame, setMiddlegame] = useState<Plan>();
  // Only loaded here; without it there is simply no link.
  useEffect(() => {
    let gone = false;
    import("@/data/plans").then(
      ({ PLANS }) => !gone && setMiddlegame(planAfterLine(line, PLANS)),
      () => undefined,
    );
    return () => {
      gone = true;
    };
  }, [line]);
  return (
    <>
      <a href={`/play#line=${line.id}`} className="btn btn-plain btn-small">
        Play it against a bot
      </a>
      <a href={boardUrl(START_FEN, [...line.sans, ...extra])} className="btn btn-plain btn-small">
        Play on with the engine&apos;s help
      </a>
      {middlegame && (
        <a href={`/middlegame#p=${middlegame.id}`} className="btn btn-plain btn-small">
          Practice a middlegame from this line
        </a>
      )}
    </>
  );
}
