"use client";

import { useState } from "react";
import { boardUrl } from "@/lib/board-url";
import { answerLine, gapTitle, type Gap } from "@/lib/gaps";
import { useLiveEval, type LiveOptions } from "@/lib/live-eval";
import { uciToSan } from "@/lib/pgn";
import { START_FEN } from "@/lib/position";
import { colorName, describeScore } from "@/lib/score";
import { focusTitle } from "@/lib/show";
import { lineMoves, movesText, type TrainLine } from "@/lib/trainer";
import { Board } from "./Board";
import { useFirstPlan } from "./BoardHelp";
import { BoardNotes, BoardText, DrawTools } from "./BoardNotes";
import { IconButton } from "./IconButton";

/** An answer to learn by heart is worth a deep look. */
const DEEP: LiveOptions = { multiPv: 1, depth: 20, maxMs: 6000 };
const ANY = () => true;

const games = (n: number) => `${n} ${n === 1 ? "game" : "games"}`;

interface Props {
  gap: Gap;
  position: { at: number; total: number };
  onPractice: (line: TrainLine) => void; // a new line with the answer
  onTrain: (line: TrainLine) => void; // a line the trainer has already
  onNext?: () => void;
  onList: () => void;
}

/** One move your opponents play that your lines don't have: the best answer, and what you did so far. */
export function GapView({ gap, position, onPractice, onTrain, onNext, onList }: Props) {
  const side = gap.line.side;
  const [flipped, setFlipped] = useState(side === "b");
  const steps = lineMoves(gap.sans);
  const last = steps[steps.length - 1];
  const { result, failed } = useLiveEval(last.fen, DEEP);
  const best = result?.done ? result.pv[0] : undefined;
  const san = best && uciToSan(last.fen, best);
  const { found } = useFirstPlan(best ? [last.fen] : [], ANY);
  const why = found?.advice.ideas.find((i) => i.san === san && i.kind !== "only")?.text.replace(" That comes before any plan.", "");
  const answer = result?.done ? answerLine(gap, result.pv, "own-new") : null;

  const strip = (color: "w" | "b", tools = false) => (
    <div className="player">
      <span className={`player-swatch ${color === "w" ? "player-swatch-w" : "player-swatch-b"}`} aria-hidden="true" />
      <span className="player-name">{colorName(color)}</span>
      <span className="muted">{color === side ? "you" : "your opponents"}</span>
      {tools && <DrawTools />}
    </div>
  );

  return (
    <BoardNotes fen={last.fen} about="gap">
      <div className="review trainer">
        <div className="board-col">
          {strip(flipped ? "w" : "b")}
          <div className="board-wrap">
            <Board
              fen={last.fen}
              flipped={flipped}
              lastMove={{ from: last.from, to: last.to }}
              arrow={best ? { from: best.slice(0, 2), to: best.slice(2, 4) } : undefined}
              label={`After ${last.san}`}
            />
          </div>
          {strip(flipped ? "b" : "w", true)}
          <nav className="controls" aria-label="Board">
            <IconButton label="Flip board" onClick={() => setFlipped((f) => !f)} d="M7 4v14m0 0l-3-3m3 3l3-3M17 20V6m0 0l-3 3m3-3l3 3" stroke />
          </nav>
        </div>

        <aside className="panel" aria-label="Training">
          <div className="panel-head">
            <div className="panel-top">
              <p className="muted panel-opening">
                When they leave your lines{position.total > 1 && `, ${position.at + 1} of ${position.total}`}
              </p>
              <button type="button" className="btn btn-quiet btn-small" onClick={onList}>
                All lines
              </button>
            </div>
            <h1 className="panel-title" ref={focusTitle} tabIndex={-1}>
              {gapTitle(gap)}
            </h1>
          </div>

          <div className="panel-scroll">
            <section className="coach trainer-prompt" aria-live="polite" style={{ "--tone": "var(--c-best)" } as React.CSSProperties}>
              <h2 className="coach-title">
                {failed ? "The engine didn't start" : san ? `Best is ${san}` : "Looking for the best answer…"}
              </h2>
              <p className="coach-text">
                {failed ? (
                  "Reload the page to try again."
                ) : san && result ? (
                  <BoardText text={`${why ? `${why} ` : ""}After that the position is ${describeScore(result.score, side)}.`} fens={[last.fen]} />
                ) : (
                  "This takes a few seconds."
                )}
              </p>
              <div className="retry-actions">
                <button type="button" className="btn btn-primary" disabled={!answer} onClick={() => onPractice({ ...answer!, id: `own-${Date.now().toString(36)}` })}>
                  Practice this answer
                </button>
                {onNext && (
                  <button type="button" className="btn btn-plain" onClick={onNext}>
                    Next one
                  </button>
                )}
              </div>
            </section>

            <section className="trainer-plan">
              <h2 className="line-title">Your games so far</h2>
              <p>
                They played it in {games(gap.games)}, and you scored {Math.round(gap.score)}%.
                {gap.yours.length > 0 && ` You answered ${gap.yours.slice(0, 3).map((y) => `${y.san} (${games(y.games)}, ${Math.round(y.score)}%)`).join(", ")}.`}
              </p>
              <p className="fineprint">A draw counts as half a win.</p>
            </section>

            {gap.known && (
              <section className="trainer-plan">
                <h2 className="line-title">The trainer has a line for this</h2>
                <p>
                  {gap.known.opening}: {gap.known.name}
                </p>
                <button type="button" className="btn btn-plain btn-small" onClick={() => onTrain(gap.known!)}>
                  Learn that line
                </button>
              </section>
            )}

            {answer && (
              <section className="trainer-plan">
                <h2 className="line-title">What you will practice</h2>
                <p>{movesText(answer.sans)}</p>
                <a href={boardUrl(START_FEN, gap.sans)} className="btn btn-plain btn-small">
                  Open the analysis board
                </a>
              </section>
            )}
          </div>
        </aside>
      </div>
    </BoardNotes>
  );
}
