"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { START_FEN } from "@/lib/position";
import { colorName } from "@/lib/score";
import { focusTitle } from "@/lib/show";
import {
  answer,
  askHelp,
  endsInMate,
  isMyTurn,
  lineMoves,
  otherLine,
  playReply,
  startDrill,
  statusText,
  type Drill,
  type Entry,
  type TrainLine,
} from "@/lib/trainer";
import { isTyping } from "@/lib/typing";
import { Board } from "./Board";
import { BoardNotes, BoardText, DrawTools } from "./BoardNotes";
import { IconButton } from "./IconButton";
import { LinePlan, PlayOn, useLinePlan } from "./LinePlan";

/** The pause before the opponent's move, long enough to see your own land. */
const REPLY_MS = 500;

const MODES: { id: Drill["mode"]; label: string }[] = [
  { id: "learn", label: "Learn" },
  { id: "test", label: "From memory" },
];

const numbered = (i: number, san: string) => `${Math.floor(i / 2) + 1}${i % 2 === 0 ? "." : "..."} ${san}`;

interface Props {
  line: TrainLine;
  all: TrainLine[];
  entry?: Entry;
  now: number;
  position: { at: number; total: number }; // place in the queue
  onResult: (id: string, clean: boolean) => void;
  onNext?: () => void;
  onList: () => void;
}

/** One line on the board: shown move by move (learn), played from memory, or what to do after it (the plan). */
export function DrillView({ line, all, entry, now, position, onResult, onNext, onList }: Props) {
  const moves = useMemo(() => lineMoves(line.sans), [line]);
  const [drill, setDrill] = useState<Drill>(() => startDrill(entry ? "test" : "learn"));
  const [flipped, setFlipped] = useState(line.side === "b");
  // A good move from another line you train, tried here. Not a mistake, so not in the drill.
  const [other, setOther] = useState<{ at: number; san: string; name: string } | null>(null);
  // Looking back at an earlier position; null = the current one.
  const [look, setLook] = useState<number | null>(null);

  const [planOpen, setPlanOpen] = useState(false);
  const plan = useLinePlan(line);
  const hasPlan = !line.own && !endsInMate(line);

  const mine = isMyTurn(line, drill);
  const shown = look ?? drill.at;
  const last = planOpen ? (plan.steps?.[plan.at - 1] ?? moves.at(-1)) : shown > 0 ? moves[shown - 1] : undefined;
  const next = drill.done ? undefined : moves[drill.at];
  const showMove = mine && look === null && (drill.mode === "learn" || drill.help === 2);

  const update = useCallback(
    (d: Drill) => {
      setDrill(d);
      setOther(null);
      setLook(null);
      if (d.done && d.mode === "test") onResult(line.id, d.missed.length === 0);
    },
    [line.id, onResult],
  );

  // The opponent answers by itself.
  useEffect(() => {
    if (drill.done || mine || planOpen) return;
    const t = setTimeout(() => update(playReply(line, drill)), REPLY_MS);
    return () => clearTimeout(t);
  }, [drill, mine, line, planOpen, update]);

  const onMove = (from: string, to: string, promotion?: string) => {
    const uci = from + to + (promotion ?? "");
    const elsewhere = drill.mode === "test" && uci !== next?.uci ? otherLine(all, line, drill.at, uci) : undefined;
    if (elsewhere) setOther({ at: drill.at, san: elsewhere.sans[drill.at], name: elsewhere.name });
    else update(answer(line, drill, uci));
  };

  const restart = (mode: Drill["mode"]) => {
    setPlanOpen(false);
    update(startDrill(mode));
  };
  const showPlan = () => {
    plan.open();
    setPlanOpen(true);
    window.scrollTo(0, 0); // on a phone the board is above the button
  };
  const stepPlan = plan.step;

  const at = useRef(drill.at);
  useEffect(() => {
    at.current = drill.at;
  });
  useEffect(() => {
    const step = (by: number) =>
      setLook((l) => {
        const to = Math.max(0, (l ?? at.current) + by);
        return to >= at.current ? null : to;
      });
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      const go = planOpen ? stepPlan : step;
      if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "f" || e.key === "F") setFlipped((f) => !f);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [planOpen, stepPlan]);

  const goTo = (i: number) => setLook(i >= drill.at ? null : Math.max(0, i));
  const planTurn = planOpen && !!plan.next?.mine;

  const strip = (color: "w" | "b", tools = false) => (
    <div className="player">
      <span className={`player-swatch ${color === "w" ? "player-swatch-w" : "player-swatch-b"}`} aria-hidden="true" />
      <span className="player-name">{colorName(color)}</span>
      <span className="muted">{color === line.side ? "you" : "plays itself"}</span>
      {tools && <DrawTools />}
    </div>
  );

  return (
    <BoardNotes fen={last?.fen ?? START_FEN} about={planOpen ? "plan" : `${drill.mode} ${drill.help}`}>
      <div className="review trainer">
        <div className="board-col">
          {strip(flipped ? "w" : "b")}
          <div className="board-wrap">
            <Board
              you={line.side}
              fen={last?.fen ?? START_FEN}
              flipped={flipped}
              lastMove={last && { from: last.from, to: last.to }}
              arrow={planOpen ? (planTurn ? plan.next : undefined) : showMove && next ? { from: next.from, to: next.to } : undefined}
              hint={!planOpen && mine && look === null && drill.help === 1 ? next?.from : undefined}
              label={last ? `${line.name}, after ${last.san}` : `${line.name}, starting position`}
              onMove={planOpen ? (planTurn ? plan.play : undefined) : mine && look === null ? onMove : undefined}
              waiting={!planOpen && !mine && !drill.done && look === null}
            />
          </div>
          {strip(flipped ? "b" : "w", true)}
          <nav className="controls" aria-label="Move navigation">
            <IconButton
              label="Previous move"
              disabled={(planOpen ? plan.at : shown) === 0}
              onClick={() => (planOpen ? plan.step(-1) : goTo(shown - 1))}
              d="M15 6l-7 6 7 6"
              stroke
            />
            <IconButton
              label="Next move"
              disabled={planOpen ? plan.at === plan.total : look === null}
              onClick={() => (planOpen ? plan.step(1) : goTo(shown + 1))}
              d="M9 6l7 6-7 6"
              stroke
            />
            <IconButton label="Flip board" onClick={() => setFlipped((f) => !f)} d="M7 4v14m0 0l-3-3m3 3l3-3M17 20V6m0 0l-3 3m3-3l3 3" stroke />
          </nav>
          <p className="fineprint kbd-hint">Drag a piece, or select it and then a square. Keys: ← → to {planOpen ? "step" : "look back"}, F to flip, D to draw.</p>
        </div>

        <aside className="panel" aria-label="Training">
          <div className="panel-head">
            <div className="panel-top">
              <p className="muted panel-opening">
                {line.opening}
                {position.total > 1 && `, line ${position.at + 1} of ${position.total}`}
              </p>
              <button type="button" className="btn btn-quiet btn-small" onClick={onList}>
                All lines
              </button>
            </div>
            <h1 className="panel-title" ref={focusTitle} tabIndex={-1}>{line.name}</h1>
          </div>

          <div className="segmented" role="group" aria-label="How to train">
            {MODES.map((m) => (
              <button key={m.id} type="button" aria-pressed={!planOpen && drill.mode === m.id} className="segmented-item" onClick={() => restart(m.id)}>
                {m.label}
              </button>
            ))}
            {hasPlan && (
              <button type="button" aria-pressed={planOpen} className="segmented-item" onClick={showPlan}>
                The plan
              </button>
            )}
          </div>

          <div
            className="progress"
            role="progressbar"
            aria-label={planOpen ? "Moves of the plan shown" : "Moves played"}
            aria-valuemin={0}
            aria-valuemax={planOpen ? plan.total : moves.length}
            aria-valuenow={planOpen ? plan.at : drill.at}
          >
            <div className="progress-fill" style={{ width: `${(planOpen ? plan.at / (plan.total || 1) : drill.at / moves.length) * 100}%` }} />
          </div>

          <div className="panel-scroll">
            {planOpen ? (
              <LinePlan line={line} plan={plan} startFen={moves.at(-1)?.fen ?? START_FEN} onNext={onNext} />
            ) : drill.done ? (
              <Finished line={line} drill={drill} entry={entry} now={now} onRestart={restart} onPlan={hasPlan ? showPlan : undefined} onNext={onNext} onList={onList} />
            ) : (
              <Prompt
                line={line}
                drill={drill}
                fens={[drill.at, drill.at + 1, drill.at - 1, drill.at - 2].flatMap((i) => (i === 0 ? START_FEN : (moves[i - 1]?.fen ?? [])))}
                mine={mine}
                other={other?.at === drill.at ? other : null}
                lookingBack={look !== null}
                onHelp={(h) => {
                  setOther(null);
                  setDrill(askHelp(drill, h));
                }}
                onResume={() => setLook(null)}
              />
            )}

            {!planOpen && drill.at > 0 && (
              <div className="line">
                <div className="line-head">
                  <span className="line-title">Moves so far</span>
                </div>
                <ol className="line-moves" aria-label="Moves so far. Select one to look at it.">
                  {moves.slice(0, drill.at).map((m, i) => (
                    <li key={i}>
                      {i % 2 === 0 && <span className="line-num">{i / 2 + 1}.</span>}
                      <button
                        type="button"
                        className={`line-move ${drill.missed.includes(i) ? "trainer-missed" : ""}`}
                        aria-current={shown === i + 1 ? "true" : undefined}
                        title={drill.missed.includes(i) ? "You needed help here" : undefined}
                        onClick={() => goTo(i + 1)}
                      >
                        {m.san}
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </aside>
      </div>
    </BoardNotes>
  );
}

/** What to do now: the move and its reason (learn), or a question (from memory). */
function Prompt({
  line,
  drill,
  fens,
  mine,
  other,
  lookingBack,
  onHelp,
  onResume,
}: {
  line: TrainLine;
  drill: Drill;
  fens: string[]; // the current position, then the ones around it
  mine: boolean;
  other: { san: string; name: string } | null;
  lookingBack: boolean;
  onHelp: (h: 1 | 2) => void;
  onResume: () => void;
}) {
  const san = line.sans[drill.at];
  let tone: string | undefined;
  let title: React.ReactNode;
  let text = "";

  if (lookingBack) {
    title = "Looking back";
  } else if (!mine) {
    title = `${colorName(line.side === "w" ? "b" : "w")} is replying…`;
    text = drill.at > 0 ? (line.notes[drill.at - 1] ?? "") : "";
  } else if (drill.mode === "learn") {
    title = (
      <>
        Play <span className="coach-san">{san}</span>
      </>
    );
    text = drill.wrong ? `That was ${drill.wrong}. Follow the arrow to play ${san}.` : (line.notes[drill.at] ?? "Follow the arrow.");
  } else if (other) {
    tone = "var(--c-book)";
    title = (
      <>
        <span className="coach-san">{other.san}</span> is a different line
      </>
    );
    text = `It belongs to “${other.name}”. It isn't a mistake, but this line plays something else.`;
  } else if (drill.help === 2) {
    tone = "var(--c-inaccuracy)";
    title = (
      <>
        The move is <span className="coach-san">{san}</span>
      </>
    );
    text = `${line.notes[drill.at] ? `${line.notes[drill.at]} ` : ""}Play it to go on.`;
  } else if (drill.wrong) {
    tone = "var(--c-blunder)";
    title = (
      <>
        <span className="coach-san">{drill.wrong}</span> isn&apos;t this line&apos;s move
      </>
    );
    text = drill.help === 1 ? "The highlighted piece is the one to move. Try again." : "Try again. After a second miss you'll see the move.";
  } else {
    title = "Your move";
    const mineBefore = drill.at - 2;
    const note = line.notes[mineBefore];
    text =
      drill.help === 1
        ? "The highlighted piece is the one to move."
        : note
          ? `${line.sans[mineBefore]}: ${note}`
          : `What does ${colorName(line.side)} play here?`;
  }

  return (
    <section className="coach trainer-prompt" aria-live="polite" style={tone ? ({ "--tone": tone } as React.CSSProperties) : undefined}>
      <h2 className="coach-title">{title}</h2>
      {text && (
        <p className="coach-text">
          <BoardText text={text} fens={fens} />
        </p>
      )}
      {lookingBack ? (
        <div className="retry-actions">
          <button type="button" className="btn btn-plain btn-small" onClick={onResume}>
            Back to the current move
          </button>
        </div>
      ) : (
        drill.mode === "test" &&
        drill.help < 2 && (
          <div className="retry-actions">
            {drill.help === 0 && (
              <button type="button" className="btn btn-plain btn-small" disabled={!mine} onClick={() => onHelp(1)}>
                Hint
              </button>
            )}
            <button type="button" className="btn btn-plain btn-small" disabled={!mine} onClick={() => onHelp(2)}>
              Show the move
            </button>
          </div>
        )
      )}
    </section>
  );
}

function Finished({
  line,
  drill,
  entry,
  now,
  onRestart,
  onPlan,
  onNext,
  onList,
}: {
  line: TrainLine;
  drill: Drill;
  entry?: Entry;
  now: number;
  onRestart: (mode: Drill["mode"]) => void;
  onPlan?: () => void; // missing for your own lines and after checkmate: no written plan
  onNext?: () => void;
  onList: () => void;
}) {
  const learned = drill.mode === "learn";
  const clean = !learned && drill.missed.length === 0;
  const title = learned ? "That's the whole line" : clean ? "No mistakes" : "Finished, with help";
  const text = learned
    ? "Now play it without the arrows."
    : clean
      ? `${statusText(entry, now)}.`
      : `Look again at ${drill.missed.map((i) => numbered(i, line.sans[i])).join(", ")}. This line stays in your review until you play it without help.`;

  return (
    <>
      <section className="coach" aria-live="polite" style={{ "--tone": clean ? "var(--c-best)" : learned ? "var(--c-book)" : "var(--c-inaccuracy)" } as React.CSSProperties}>
        <h2 className="coach-title">{title}</h2>
        <p className="coach-text">{text}</p>
        <div className="retry-actions">
          {learned ? (
            <button type="button" className="btn btn-primary" autoFocus onClick={() => onRestart("test")}>
              Play it from memory
            </button>
          ) : clean ? (
            <button type="button" className="btn btn-primary" autoFocus onClick={onNext ?? onList}>
              {onNext ? "Next line" : "All lines"}
            </button>
          ) : (
            <>
              <button type="button" className="btn btn-primary" autoFocus onClick={() => onRestart("test")}>
                Try it again
              </button>
              <button type="button" className="btn btn-plain" onClick={onNext ?? onList}>
                {onNext ? "Next line" : "All lines"}
              </button>
            </>
          )}
        </div>
      </section>

      <section className="trainer-plan">
        {line.plan && (
          <>
            <h2 className="line-title">{endsInMate(line) ? "How the mate works" : "Your plan from here"}</h2>
            <p>
              <BoardText text={line.plan} fens={[lineMoves(line.sans).at(-1)?.fen ?? START_FEN]} />
            </p>
          </>
        )}
        {onPlan && (
          <button type="button" className="btn btn-plain btn-small" onClick={onPlan}>
            See the plan move by move
          </button>
        )}
        {!endsInMate(line) && <PlayOn line={line} />}
      </section>
    </>
  );
}
