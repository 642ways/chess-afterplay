import { pvToLine, uciToSan } from "@/lib/pgn";
import { retryPlies, type Outcome, type Verdict } from "@/lib/retry";
import { colorName } from "@/lib/score";
import type { Color, GameReview } from "@/lib/types";
import { BoardText } from "./BoardNotes";
import { CLASS_META, ClassIcon } from "./ClassIcon";
import { PHRASE } from "./CoachCard";
import type { TryMove } from "./ExploreCard";

export interface RetryState {
  color: Color;
  queue: number[]; // plies to retry, in order
  at: number; // index into queue; queue.length = finished
  attempt: TryMove | null; // the move on the board for the current position
  tries: number; // wrong attempts on the current position
  hinted: boolean;
  revealed: boolean;
  outcomes: Outcome[]; // one per finished position
  returnPly: number; // where the review was when retry started, to go back to
  returnFlipped: boolean;
}

const OUTCOME_TEXT: Record<Outcome, string> = {
  solved: "Found it",
  helped: "Found it, not first try",
  revealed: "Answer shown",
  skipped: "Skipped",
};

/** "9... b5" */
export function moveLabel(review: GameReview, ply: number): string {
  const m = review.game.moves[ply - 1];
  const num = Number(m.fenBefore.split(" ")[5]);
  return `${num}${m.color === "w" ? "." : "..."} ${m.san}`;
}

interface Props {
  review: GameReview;
  retry: RetryState;
  verdict: Verdict | null;
  liveFailed: boolean;
  onHint: () => void;
  onReveal: () => void;
  onTryAgain: () => void;
  onNext: () => void;
  onSkip: () => void;
  onRestart: (plies: number[]) => void;
  onExit: () => void;
}

/** One retry position at a time: the prompt, then the verdict on your move. */
export function RetryCard({ review, retry, verdict, liveFailed, onHint, onReveal, onTryAgain, onNext, onSkip, onRestart, onExit }: Props) {
  const total = retry.queue.length;

  if (retry.at >= total) {
    const firstTry = retry.outcomes.filter((o) => o === "solved").length;
    const missed = retry.queue.filter((_, i) => retry.outcomes[i] !== "solved");
    return (
      <section className="coach retry" aria-live="polite">
        <Progress retry={retry} />
        <div className="coach-head">
          <h2 className="coach-title">Retry finished</h2>
        </div>
        <p className="coach-text">
          {colorName(retry.color)}: you found {firstTry} of {total} on the first try.
        </p>
        <ol className="retry-results">
          {retry.queue.map((ply, i) => (
            <li key={ply}>
              <span className="retry-results-move">{moveLabel(review, ply)}</span>
              <span className={`retry-results-outcome retry-${retry.outcomes[i]}`}>{OUTCOME_TEXT[retry.outcomes[i]]}</span>
            </li>
          ))}
        </ol>
        <div className="retry-actions">
          {missed.length > 0 && (
            <button type="button" className="btn btn-primary" onClick={() => onRestart(missed)}>
              Retry the {missed.length === 1 ? "one" : missed.length} you missed
            </button>
          )}
          <button type="button" className="btn btn-plain" onClick={onExit}>
            Back to the review
          </button>
        </div>
      </section>
    );
  }

  const ply = retry.queue[retry.at];
  const played = review.moves[ply - 1];
  const before = review.positions[ply - 1];
  const bestUci = before.lines[0]?.pv[0];
  const bestSan = bestUci ? uciToSan(review.game.moves[ply - 1].fenBefore, bestUci) : undefined;
  const attempt = retry.attempt;
  const last = retry.at === total - 1;

  let cls = verdict?.cls;
  let title: React.ReactNode;
  let text: string;
  let actions: React.ReactNode;

  const nextButton = (
    <button type="button" className="btn btn-primary" onClick={onNext} autoFocus>
      {last ? "See your results" : "Next"}
    </button>
  );
  const helpButtons = (
    <>
      {!retry.hinted && (
        <button type="button" className="btn btn-plain" onClick={onHint}>
          Hint
        </button>
      )}
      <button type="button" className="btn btn-plain" onClick={onReveal}>
        Show the answer
      </button>
    </>
  );

  if (retry.revealed) {
    cls = "best";
    title = (
      <>
        <span className="coach-san">{bestSan}</span> was the move
      </>
    );
    const line = pvToLine(review.game.moves[ply - 1].fenBefore, before.lines[0]?.pv ?? [], 6);
    text = line.length > 1 ? `The engine's line: ${line.map((m) => `${m.label ? m.label + " " : ""}${m.san}`).join(" ")}.` : "";
    actions = nextButton;
  } else if (!attempt) {
    title = "Find a better move";
    text = `${colorName(retry.color)} to move. In the game, ${moveLabel(review, ply)} ${PHRASE[played.classification].replace(/^is/, "was")}.`;
    if (retry.hinted) text += " Hint: the highlighted piece makes the best move.";
    actions = (
      <>
        {helpButtons}
        <button type="button" className="btn btn-quiet" onClick={onSkip}>
          Skip
        </button>
      </>
    );
  } else if (!verdict) {
    title = <span className="coach-san">{attempt.san}</span>;
    text = liveFailed ? "The engine didn't start, so this move can't be checked. Reload the page to try again." : "Checking your move…";
    actions = null;
  } else if (verdict.pass) {
    title = (
      <>
        <span className="coach-san">{attempt.san}</span> {PHRASE[verdict.cls]}
      </>
    );
    text = verdict.cls === "best" ? "That's the engine's top move." : `That works. The engine's top choice was ${bestSan}.`;
    actions = nextButton;
  } else {
    title = (
      <>
        <span className="coach-san">{attempt.san}</span> {PHRASE[verdict.cls]}
      </>
    );
    text = verdict.gameMove ? "That's the move from the game. Look for something else." : "Not quite. Try again.";
    actions = (
      <>
        <button type="button" className="btn btn-primary" onClick={onTryAgain} autoFocus>
          Try again
        </button>
        {helpButtons}
      </>
    );
  }

  return (
    <section
      className="coach retry"
      aria-live="polite"
      style={cls ? ({ "--tone": CLASS_META[cls].color } as React.CSSProperties) : undefined}
    >
      <Progress retry={retry} />
      <div className="coach-head">
        {cls && <ClassIcon cls={cls} size={28} />}
        <h2 className="coach-title">{title}</h2>
      </div>
      {text && (
        <p className="coach-text">
          <BoardText text={text} fens={[review.game.moves[ply - 1].fenBefore]} />
        </p>
      )}
      {actions && <div className="retry-actions">{actions}</div>}
    </section>
  );
}

function Progress({ retry }: { retry: RetryState }) {
  const total = retry.queue.length;
  const done = Math.min(retry.at, total);
  return (
    <div className="retry-progress">
      <span className="retry-count">
        {retry.at < total ? `Retry ${retry.at + 1} of ${total}` : `${total} ${total === 1 ? "position" : "positions"}`}
      </span>
      <ol className="retry-dots" aria-label={`${done} of ${total} done`}>
        {retry.queue.map((ply, i) => (
          <li key={ply} className={`retry-dot ${i < done ? `retry-${retry.outcomes[i]}` : ""} ${i === retry.at ? "retry-current" : ""}`} />
        ))}
      </ol>
    </div>
  );
}

/** Start buttons: one per player, with how many positions each has to retry. */
export function RetryStart({ review, onStart }: { review: GameReview; onStart: (color: Color) => void }) {
  const counts = { w: retryPlies(review, "w").length, b: retryPlies(review, "b").length };
  return (
    <section className="retry-start" aria-labelledby="retry-start-title">
      <h2 id="retry-start-title" className="retry-start-title">
        Retry the mistakes
      </h2>
      {counts.w + counts.b === 0 ? (
        <p className="muted">No mistakes, blunders or misses in this game.</p>
      ) : (
        <>
          <p className="muted">Go back to each mistake, blunder and miss, and find a better move yourself.</p>
          <div className="retry-actions">
            {(["w", "b"] as Color[]).map((c) => (
              <button
                key={c}
                type="button"
                className="btn btn-plain"
                disabled={counts[c] === 0}
                aria-label={`${c === "w" ? review.game.white : review.game.black}, ${counts[c]} to retry`}
                onClick={() => onStart(c)}
              >
                {c === "w" ? review.game.white : review.game.black}
                <span className="retry-start-count">{counts[c]}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
