"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { THEMES } from "@/data/plans";
import { boardUrl } from "@/lib/board-url";
import { choices, planLine, planSteps, setupOf, type Choice, type Plan } from "@/lib/plans";
import { START_FEN } from "@/lib/position";
import { colorName } from "@/lib/score";
import { focusTitle, showBoard } from "@/lib/show";
import { Board } from "./Board";
import { BoardNotes, BoardText, DrawTools } from "./BoardNotes";
import { IconButton } from "./IconButton";

interface Props {
  plan: Plan;
  position: { at: number; total: number }; // place in the queue
  onResult: (id: string, firstTry: boolean) => void;
  onNext?: () => void;
  onList: () => void;
}

/** One position: choose a plan, read why, then step through the best one. */
export function PlanView({ plan, position, onResult, onNext, onList }: Props) {
  const setup = useMemo(() => setupOf(plan), [plan]);
  const options = useMemo(() => choices(plan), [plan]);
  const steps = useMemo(() => planSteps(plan), [plan]);
  const theme = THEMES.find((t) => t.id === plan.theme)!;
  const line = useMemo(() => planLine(plan, THEMES), [plan]);

  const [tried, setTried] = useState<string[]>([]); // moves chosen, in order
  const [other, setOther] = useState(false); // a move on the board that isn't one of the plans
  const [pointed, setPointed] = useState<Choice | null>(null); // the plan under the mouse or keyboard focus
  const touch = useRef(false); // the last press was a finger: it can't point first and choose after
  const [seen, setSeen] = useState<string | null>(null); // the plan a finger has pointed at
  const [step, setStep] = useState(0); // moves of the best plan shown on the board
  const [flipped, setFlipped] = useState(setup.side === "b");

  const picked = options.find((o) => o.uci === tried.at(-1));
  const solved = !!picked?.best;
  const shown = step > 0 ? steps[step - 1] : undefined;
  const last = shown ?? setup.last;
  const arrow = step > 0 ? undefined : solved ? undefined : (pointed ?? picked);

  // What the texts are about: the position, a plan's move in it, and how the best plan goes on.
  const about = {
    fens: [setup.fen, ...steps.map((m) => m.fen)],
    known: { fen: setup.fen, sans: options.map((o) => o.san) },
  };

  const choose = (o: Choice) => {
    if (solved || tried.includes(o.uci)) return;
    if (tried.length === 0) onResult(plan.id, o.best);
    setTried([...tried, o.uci]);
    setOther(false);
    setPointed(null);
    if (o.best) setStep(1);
  };

  const onMove = (from: string, to: string, promotion?: string) => {
    const o = options.find((x) => x.uci === from + to + (promotion ?? ""));
    if (o) choose(o);
    else setOther(true);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "f" || e.key === "F") setFlipped((f) => !f);
      else if (solved && e.key === "ArrowLeft") setStep((s) => Math.max(0, s - 1));
      else if (solved && e.key === "ArrowRight") setStep((s) => Math.min(steps.length, s + 1));
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [solved, steps.length]);

  const strip = (color: "w" | "b", tools = false) => (
    <div className="player">
      <span className={`player-swatch ${color === "w" ? "player-swatch-w" : "player-swatch-b"}`} aria-hidden="true" />
      <span className="player-name">{colorName(color)}</span>
      {color === setup.side && <span className="muted">{solved ? "you" : "you, to move"}</span>}
      {tools && <DrawTools />}
    </div>
  );

  return (
    <BoardNotes fen={shown?.fen ?? setup.fen} about={`${tried.length} ${pointed?.uci ?? ""}`}>
      <div className="review trainer">
        <div className="board-col">
          {strip(flipped ? "w" : "b")}
          <div className="board-wrap">
            <Board
              you={setup.side}
              fen={shown?.fen ?? setup.fen}
              flipped={flipped}
              lastMove={last && { from: last.from, to: last.to }}
              arrow={arrow && { from: arrow.from, to: arrow.to }}
              label={shown ? `After ${shown.san}` : `${colorName(setup.side)} to move`}
              onMove={solved ? undefined : onMove}
            />
          </div>
          {strip(flipped ? "b" : "w", true)}
          <nav className="controls" aria-label="Move navigation">
            <IconButton label="Previous move" disabled={step === 0} onClick={() => setStep(step - 1)} d="M15 6l-7 6 7 6" stroke />
            <IconButton label="Next move" disabled={!solved || step === steps.length} onClick={() => setStep(step + 1)} d="M9 6l7 6-7 6" stroke />
            <IconButton label="Flip board" onClick={() => setFlipped((f) => !f)} d="M7 4v14m0 0l-3-3m3 3l3-3M17 20V6m0 0l-3 3m3-3l3 3" stroke />
          </nav>
          <p className="fineprint kbd-hint">Choose a plan, or play its move on the board. Keys: ← → step through the plan, F to flip, D to draw.</p>
        </div>

        <aside className="panel" aria-label="Plans">
          <div className="panel-head">
            <div className="panel-top">
              <p className="muted panel-opening">
                {position.total > 1 ? `Position ${position.at + 1} of ${position.total}` : "One position"}
                {solved && `, ${theme.name.toLowerCase()}`}
              </p>
              <button type="button" className="btn btn-quiet btn-small" onClick={onList}>
                All themes
              </button>
            </div>
            <h1 className="panel-title" ref={focusTitle} tabIndex={-1}>You play {colorName(setup.side)}</h1>
          </div>

          <div className="panel-scroll">
            {/* On a phone the buttons under the board aren't there: see .plan-steps. */}
            {solved && (
              <div className="retry-actions plan-steps">
                <button type="button" className="btn btn-plain btn-small" disabled={step === 0} onClick={() => setStep(step - 1)}>
                  Back
                </button>
                <button type="button" className="btn btn-primary btn-small" disabled={step === steps.length} onClick={() => setStep(step + 1)}>
                  Next move
                </button>
              </div>
            )}
            <p className="plan-ask">
              <BoardText text={plan.ask} {...about} />
            </p>

            <ul className="plan-options">
              {options.filter((o) => !solved || tried.includes(o.uci)).map((o) => {
                const chosen = tried.includes(o.uci);
                const state = chosen ? (o.best ? "plan-right" : "plan-wrong") : "";
                return (
                  <li key={o.uci}>
                    <button
                      type="button"
                      className={`plan-option ${state}`}
                      aria-disabled={chosen || solved}
                      onPointerDown={(e) => {
                        touch.current = e.pointerType !== "mouse";
                      }}
                      onClick={(e) => {
                        // The first tap shows the arrow, like a mouse does before the click. A key press has no detail.
                        if (e.detail && touch.current && !solved && !chosen && seen !== o.uci) {
                          setSeen(o.uci);
                          setPointed(o);
                        } else choose(o);
                      }}
                      onMouseEnter={() => setPointed(o)}
                      onMouseLeave={() => setPointed(null)}
                      onFocus={() => setPointed(o)}
                      onBlur={() => setPointed(null)}
                    >
                      <span className="plan-option-text">{o.text}</span>
                      <span className="plan-option-san">{o.san}</span>
                      {seen === o.uci && !chosen && !solved && <span className="plan-option-mark">Tap again to choose this plan</span>}
                      {chosen && <span className="plan-option-mark">{o.best ? "Best plan" : "Not this one"}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>

            <div aria-live="polite">
              {other && !solved && (
                <p className="status">That move isn&apos;t one of the plans here. Choose one from the list.</p>
              )}
              {picked && !other && (
                <section className="coach" style={{ "--tone": solved ? "var(--c-best)" : "var(--c-mistake)" } as React.CSSProperties}>
                  <h2 className="coach-title">
                    {solved ? (tried.length === 1 ? "That's the plan" : "Now you have it") : "There's a better plan"}
                  </h2>
                  <p className="coach-text">
                    <BoardText text={picked.why} {...about} />
                  </p>
                  {!solved && <p className="coach-text">Try another one.</p>}
                </section>
              )}
            </div>

            {solved && (
              <>
                <div className="line">
                  <div className="line-head">
                    <span className="line-title">See it played out</span>
                  </div>
                  <ol className="line-moves" aria-label="The plan's moves. Select one to see the position.">
                    {steps.map((m, i) => (
                      <li key={i}>
                        {m.label && <span className="line-num">{m.label}</span>}
                        <button type="button" className="line-move" aria-current={step === i + 1 ? "true" : undefined} onClick={() => { setStep(i + 1); showBoard(); }}>
                          {m.san}
                        </button>
                      </li>
                    ))}
                  </ol>
                </div>

                <section className="trainer-plan">
                  <h2 className="line-title">Remember</h2>
                  <p>
                  <BoardText text={plan.lesson} {...about} />
                </p>
                </section>

                <div className="retry-actions">
                  <button type="button" className="btn btn-primary" onClick={onNext ?? onList}>
                    {onNext ? "Next position" : "All themes"}
                  </button>
                  <a href={`/play#line=${line.id}`} className="btn btn-plain">
                    Play it against a bot
                  </a>
                  <a
                    href={setup.sans.length ? boardUrl(START_FEN, [...setup.sans, ...steps.map((m) => m.san)]) : boardUrl(setup.fen, steps.map((m) => m.san))}
                    className="btn btn-plain"
                  >
                    Open in analysis
                  </a>
                </div>
              </>
            )}
          </div>
        </aside>
      </div>
    </BoardNotes>
  );
}
