"use client";

import { Chess } from "chess.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { boardUrl } from "@/lib/board-url";
import { place, searchFen, sideOf, verdict, type Ending, type Over } from "@/lib/endings";
import { finishedEval, useLiveEval, type LiveOptions } from "@/lib/live-eval";
import { colorName, other } from "@/lib/score";
import { focusTitle } from "@/lib/show";
import { Board } from "./Board";
import { BoardNotes, BoardText, DrawTools } from "./BoardNotes";
import { IconButton } from "./IconButton";

/** After your move: is it still won or drawn, and what is the best defense? */
const JUDGE: LiveOptions = { multiPv: 1, depth: 16, maxMs: 1200 };
/** Against a draw, a shallow look plays the natural tries. A deep one sees that nothing wins and just waits. */
const TRY: LiveOptions = { multiPv: 1, depth: 6, maxMs: 500 };
/** For a hint, deep enough to find quiet moves. */
const BEST: LiveOptions = { multiPv: 1, depth: 22, maxMs: 3000 };
/** The pause before the engine's move, long enough to see your own land. */
const REPLY_MS = 450;

interface Props {
  ending: Ending;
  known: boolean; // done without help before
  onResult: (id: string, clean: boolean) => void;
  onNext?: () => void;
  onList: () => void;
}

/** One ending, played out against the engine. */
export function EndgameView({ ending, known, onResult, onNext, onList }: Props) {
  const me = useMemo(() => sideOf(ending), [ending]);
  const them = other(me);
  const [sans, setSans] = useState<string[]>([]);
  const [missed, setMissed] = useState(false); // a slip or a hint in this run
  const [help, setHelp] = useState<0 | 1 | 2>(0); // for the position on the board: the piece, then the move
  const [look, setLook] = useState<number | null>(null); // looking back at an earlier position; null = the current one
  const [flipped, setFlipped] = useState(me === "b");
  const [how, setHow] = useState(!known);

  const here = useMemo(() => place(ending, sans), [ending, sans]);
  const fen = searchFen(here.fen);
  const asked = !here.mine && !here.over; // your move is on the board, the engine has the word

  const judged = asked ? finishedEval(fen, JUDGE) : undefined;
  const said = useMemo(() => (judged ? verdict(ending, sans, judged) : null), [ending, sans, judged]);
  const tries = said?.kind === "go" && ending.goal === "hold";
  const helping = here.mine && !here.over && help > 0;
  const { failed } = useLiveEval(
    asked && (!judged || tries) ? fen : helping ? fen : null,
    helping ? BEST : tries ? TRY : JUDGE,
  );

  const reply = said?.kind === "go" ? (tries ? finishedEval(fen, TRY)?.pv[0] : judged?.pv[0]) : undefined;
  const best = helping ? finishedEval(fen, BEST)?.pv[0] : undefined;
  const slip = said?.kind === "slip" ? said.text : null;
  const over: Over | undefined = here.over ?? (said?.kind === "done" ? { ok: true, text: said.text } : undefined);

  useEffect(() => {
    if (!reply) return;
    const t = setTimeout(() => setSans([...sans, new Chess(here.fen).move(reply).san]), REPLY_MS);
    return () => clearTimeout(t);
  }, [reply, sans, here.fen]);

  // A slip or a hint counts at once, so leaving halfway doesn't hide it.
  const result = over ? over.ok && !missed : slip || missed ? false : null;
  useEffect(() => {
    if (result !== null) onResult(ending.id, result);
  }, [result, ending.id, onResult]);

  const onMove = (from: string, to: string, promotion?: string) => {
    setSans([...sans, new Chess(here.fen).move({ from, to, promotion }).san]);
    setHelp(0);
  };
  const goBack = (h: 0 | 2) => {
    setSans(sans.slice(0, sans.length % 2 ? -1 : -2));
    setMissed(true);
    setHelp(h);
    setLook(null);
  };
  const restart = () => {
    setSans([]);
    setMissed(false);
    setHelp(0);
    setLook(null);
  };
  const ask = (h: 1 | 2) => {
    setMissed(true);
    setHelp(h);
    setLook(null);
  };

  const count = useRef(sans.length);
  useEffect(() => {
    count.current = sans.length;
  });
  const goTo = (i: number) => setLook(i >= sans.length ? null : Math.max(0, i));
  useEffect(() => {
    const step = (by: number) =>
      setLook((l) => {
        const to = Math.max(0, (l ?? count.current) + by);
        return to >= count.current ? null : to;
      });
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "f" || e.key === "F") setFlipped((f) => !f);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // A move played while looking back can't happen: the board is read-only then.
  const shownAt = look !== null && look < sans.length ? look : sans.length;
  const back = shownAt < sans.length;
  const shown = useMemo(() => (back ? place(ending, sans.slice(0, shownAt)) : here), [back, ending, sans, shownAt, here]);
  const mine = Math.ceil(sans.length / 2);
  const goal = ending.goal === "win" ? "win" : "draw";

  const about = [shown.fen, ending.fen]; // the positions the texts talk about

  const strip = (color: "w" | "b", tools = false) => (
    <div className="player">
      <span className={`player-swatch ${color === "w" ? "player-swatch-w" : "player-swatch-b"}`} aria-hidden="true" />
      <span className="player-name">{colorName(color)}</span>
      <span className="muted">{color === me ? (here.mine && !over ? "you, to move" : "you") : "engine"}</span>
      {tools && <DrawTools />}
    </div>
  );

  const card = over ? (
    <section className="coach" style={{ "--tone": over.ok ? "var(--c-best)" : "var(--c-mistake)" } as React.CSSProperties}>
      <h2 className="coach-title">{!over.ok ? `The ${goal} is gone` : missed ? "Done, with some help" : "You did it"}</h2>
      <p className="coach-text">{over.text}</p>
      {over.ok && (
        <p className="coach-text">
          {mine} {mine === 1 ? "move" : "moves"}
          {missed ? ". Play it once more without a slip or a hint to finish it." : ", without a slip."}
        </p>
      )}
      <div className="retry-actions">
        {over.ok && !missed ? (
          <button type="button" className="btn btn-primary" onClick={onNext ?? onList}>
            {onNext ? "Next endgame" : "All endgames"}
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={restart}>
            Play it again
          </button>
        )}
        {!over.ok && (
          <button type="button" className="btn btn-plain" onClick={() => goBack(0)}>
            Take it back
          </button>
        )}
        {over.ok &&
          (missed ? (
            <button type="button" className="btn btn-plain" onClick={onNext ?? onList}>
              {onNext ? "Next endgame" : "All endgames"}
            </button>
          ) : (
            <button type="button" className="btn btn-plain" onClick={restart}>
              Play it again
            </button>
          ))}
        <a href={boardUrl(ending.fen, sans)} className="btn btn-quiet">
          Open in analysis
        </a>
      </div>
    </section>
  ) : slip ? (
    <section className="coach" style={{ "--tone": "var(--c-mistake)" } as React.CSSProperties}>
      <h2 className="coach-title">
        <span className="coach-san">{sans.at(-1)}</span> lets the {goal} slip
      </h2>
      <p className="coach-text">{slip}</p>
      <div className="retry-actions">
        <button type="button" className="btn btn-primary" onClick={() => goBack(0)}>
          Take it back
        </button>
        <button type="button" className="btn btn-plain" onClick={() => goBack(2)}>
          Show a better move
        </button>
      </div>
    </section>
  ) : (
    <section className="coach endgame-turn">
      <h2 className="coach-title">
        {failed
          ? "The engine didn't start"
          : asked
            ? `${colorName(them)} is thinking…`
            : helping
              ? !best
                ? "Looking for the best move…"
                : help === 2
                  ? `Play ${new Chess(here.fen).move(best).san}`
                  : "Move the highlighted piece"
              : sans.length
                ? ending.goal === "win"
                  ? "Still winning. Your move."
                  : "Still a draw. Your move."
                : `Your move. Goal: ${goal}.`}
      </h2>
      {failed && <p className="coach-text">Reload the page to try again.</p>}
      <div className="retry-actions">
        {help < 2 && (
          <button type="button" className="btn btn-plain btn-small" disabled={asked || failed} onClick={() => ask(help === 0 ? 1 : 2)}>
            {help === 0 ? "Hint" : "Show the move"}
          </button>
        )}
        {sans.length > 0 && (
          <button type="button" className="btn btn-quiet btn-small" onClick={restart}>
            Start over
          </button>
        )}
      </div>
    </section>
  );

  return (
    <BoardNotes fen={shown.fen} about={`${help}`}>
      <div className="review trainer">
        <div className="board-col">
          {strip(flipped ? "w" : "b")}
          <div className="board-wrap">
            <Board
              you={me}
              fen={shown.fen}
              flipped={flipped}
              lastMove={shown.last}
              arrow={!back && best && help === 2 ? { from: best.slice(0, 2), to: best.slice(2, 4) } : undefined}
              hint={!back && best && help === 1 ? best.slice(0, 2) : undefined}
              label={shownAt ? `${ending.name}, after ${sans[shownAt - 1]}` : `${ending.name}, ${colorName(me)} to move`}
              onMove={here.mine && !over && !back ? onMove : undefined}
              waiting={!here.mine && !over && !back}
            />
          </div>
          {strip(flipped ? "b" : "w", true)}
          <nav className="controls" aria-label="Move navigation">
            <IconButton label="Previous move" disabled={shownAt === 0} onClick={() => goTo(shownAt - 1)} d="M15 6l-7 6 7 6" stroke />
            <IconButton label="Next move" disabled={!back} onClick={() => goTo(shownAt + 1)} d="M9 6l7 6-7 6" stroke />
            <IconButton label="Flip board" onClick={() => setFlipped((f) => !f)} d="M7 4v14m0 0l-3-3m3 3l3-3M17 20V6m0 0l-3 3m3-3l3 3" stroke />
          </nav>
          <p className="fineprint kbd-hint">Drag a piece, or select it and then a square. Keys: ← → to look back, F to flip, D to draw.</p>
        </div>

        <aside className="panel" aria-label="Endgame">
          <div className="panel-head">
            <div className="panel-top">
              <p className="muted panel-opening">You play {colorName(me)}</p>
              <button type="button" className="btn btn-quiet btn-small" onClick={onList}>
                All endgames
              </button>
            </div>
            <h1 className="panel-title" ref={focusTitle} tabIndex={-1}>{ending.name}</h1>
          </div>

          <div className="panel-scroll">
            <p className="plan-ask">
              <BoardText text={ending.task} fens={about} />
            </p>
            <div aria-live="polite">{card}</div>

            {over?.ok && (
              <section className="trainer-plan">
                <h2 className="line-title">Remember</h2>
                <p>
                  <BoardText text={ending.lesson} fens={about} />
                </p>
              </section>
            )}

            <section className="endgame-how">
              <button type="button" className="btn btn-quiet btn-small" aria-expanded={how} onClick={() => setHow(!how)}>
                {how ? "Hide how it works" : "Show how it works"}
              </button>
              {how && (
                <ol>
                  {ending.how.map((h) => (
                    <li key={h}>
                      <BoardText text={h} fens={about} />
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        </aside>
      </div>
    </BoardNotes>
  );
}
