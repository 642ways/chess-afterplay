"use client";

import { Chess } from "chess.js";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { DEPTHS, type DepthPreset } from "@/lib/analyze";
import { botName, canReview, canTakeBack, pgnOf, playMove, resultOf, takeBack, yourTurn, type BotGame } from "@/lib/bot-game";
import { botMove } from "@/lib/bots";
import { Engine } from "@/lib/engine";
import { finishedEval, useLiveEval, type LiveOptions } from "@/lib/live-eval";
import { YOU } from "@/lib/me";
import { parsePgn, uciToSan } from "@/lib/pgn";
import { START_FEN } from "@/lib/position";
import { colorName } from "@/lib/score";
import { encodeShare } from "@/lib/share";
import { playSound } from "@/lib/sound";
import { readStored } from "@/lib/stored";
import { getSettings } from "@/lib/use-settings";
import { lineMoves } from "@/lib/trainer";
import { isTyping } from "@/lib/typing";
import { Board } from "./Board";
import { BoardNotes, BoardText, DrawTools } from "./BoardNotes";
import { IconButton } from "./IconButton";
import { TakenPieces } from "./TakenPieces";

/** For a hint, deep enough to find quiet moves. */
const BEST: LiveOptions = { multiPv: 1, depth: 22, maxMs: 3000 };
/** The least time the bot takes, long enough to see your own move land. */
const REPLY_MS = 500;

const TITLES = { won: "You won", lost: "The bot won", drew: "It's a draw" };
const TONES = { won: "var(--c-best)", lost: "var(--c-mistake)", drew: "var(--c-book)" };

/** Opens the full review on the home page, through its share address, at the depth last chosen there. */
async function openReview(game: BotGame) {
  const depth = readStored("afterplay:depth");
  const preset = depth && Object.hasOwn(DEPTHS, depth) ? (depth as DepthPreset) : "standard";
  // A full load on purpose, like the links in the menu: the home page reads the address when it loads.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- see above
  location.assign(`/#${await encodeShare(parsePgn(pgnOf(game)), preset)}`);
}

interface Props {
  game: BotGame;
  onGame: (g: BotGame) => void; // the game after a move, a step back or resigning
  onAgain: () => void;
  onSetup: () => void;
}

/** One game against the bot. */
export function PlayView({ game, onGame, onAgain, onSetup }: Props) {
  const { elo, you, sans } = game;
  const [help, setHelp] = useState<0 | 1 | 2>(0); // for the position on the board: the piece, then the move
  const [look, setLook] = useState<number | null>(null); // looking back at an earlier position; null = the current one
  const [flipped, setFlipped] = useState(you === "b");
  const [resigning, setResigning] = useState(false); // asked once, waiting for the second press
  const [stuck, setStuck] = useState(false); // the bot's engine didn't load

  const steps = useMemo(() => lineMoves(sans), [sans]);
  const result = useMemo(() => resultOf(game), [game]);
  const over = !!result;
  const fen = steps.at(-1)?.fen ?? START_FEN;
  const mine = !over && yourTurn(game);
  const thinking = !over && !mine;

  // The board plays the sound of a mate or a stalemate, unless you were looking back. The other ways to end don't show on it.
  const wasOver = useRef(over);
  useEffect(() => {
    if (over === wasOver.current) return;
    wasOver.current = over;
    const c = new Chess(fen);
    const shown = look === null && (c.isCheckmate() || c.isStalemate());
    if (over && !shown && getSettings().sound) playSound("result");
  }, [over, fen, look]);

  // The bot's own engine: a hint can be searching on the other one while you play on. It loads
  // when the game opens, so the bot's first move doesn't have to wait for it.
  const engine = useRef<Engine | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve()); // an engine takes one question at a time
  useEffect(() => {
    if (over) return;
    let live = true;
    const e = new Engine();
    engine.current = e;
    queue.current = e.newGame().catch(() => {
      if (live) setStuck(true);
    });
    return () => {
      live = false;
      e.terminate();
      engine.current = null;
    };
  }, [over]);

  // The bot's turn. Taking back, resigning, a new game or leaving ends this effect, and then a late answer is ignored.
  useEffect(() => {
    const e = engine.current;
    if (!thinking || !e) return;
    let live = true;
    const pause = new Promise((resolve) => setTimeout(resolve, REPLY_MS));
    const answer = queue.current.then(() => (live ? botMove(e, fen, elo) : null));
    queue.current = answer.catch(() => undefined);
    Promise.all([answer, pause]).then(
      ([uci]) => {
        if (!live || !uci) return;
        const next = playMove(game, uci);
        if (next) onGame(next);
        else setStuck(true);
      },
      () => {
        if (live) setStuck(true);
      },
    );
    return () => {
      live = false;
      e.stop();
    };
  }, [thinking, game, fen, elo, onGame]);

  const helping = mine && help > 0;
  const { failed } = useLiveEval(helping ? fen : null, BEST);
  const best = helping ? finishedEval(fen, BEST)?.pv[0] : undefined;

  const change = (g: BotGame) => {
    setHelp(0);
    setLook(null);
    setResigning(false);
    onGame(g);
  };
  const onMove = (from: string, to: string, promotion = "") => {
    const next = playMove(game, from + to + promotion);
    if (next) change(next);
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
      if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return;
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
  const last = steps[shownAt - 1];
  const shownFen = last?.fen ?? START_FEN;

  const reply = mine ? steps.at(-1) : undefined; // the bot's last move, while it's your turn
  const before = steps.at(-2)?.fen ?? START_FEN; // the position it was played in
  const status = result
    ? TITLES[result.outcome]
    : stuck || failed
      ? "The engine didn't start"
      : resigning
        ? "Give up this game?"
        : back
          ? "Looking back"
          : thinking
            ? "The bot is thinking…"
            : !helping
              ? "Your move"
              : !best
                ? "Looking for the best move…"
                : help === 2
                  ? `Play ${uciToSan(fen, best)}`
                  : "Move the highlighted piece";
  const text = result
    ? result.text
    : stuck || failed
      ? "Reload the page to try again."
      : resigning
        ? "The bot wins if you do."
        : reply
          ? `The bot played ${reply.san}.${reply.san.endsWith("+") ? " Your king is attacked." : ""}`
          : mine
            ? "You have White, so you start."
            : back
              ? "The bot is thinking about its move."
              : "";

  const strip = (color: "w" | "b", tools = false) => (
    <div className="player">
      <span className={`player-swatch ${color === "w" ? "player-swatch-w" : "player-swatch-b"}`} aria-hidden="true" />
      <span className="player-name">{color === you ? YOU : botName(elo)}</span>
      <TakenPieces path={[START_FEN, ...steps.slice(0, shownAt).map((m) => m.fen)]} color={color} />
      {color === you ? mine && <span className="muted player-more">to move</span> : thinking && !stuck && <span className="muted player-more">thinking…</span>}
      {tools && <DrawTools />}
    </div>
  );

  // Each group has its key, so the buttons are new ones: a second Enter can't press the next group's button.
  const reviewable = canReview(game);
  const actions = result ? (
    <Fragment key="over">
      {reviewable && (
        <button type="button" className="btn btn-primary" onClick={() => void openReview(game)}>
          Review this game
        </button>
      )}
      <button type="button" className={`btn ${reviewable ? "btn-plain" : "btn-primary"}`} onClick={onAgain}>
        Play again
      </button>
      <button type="button" className="btn btn-plain" onClick={onSetup}>
        New game
      </button>
    </Fragment>
  ) : resigning ? (
    // In this order a double click on Resign lands on Keep playing, not on Yes.
    <Fragment key="resign">
      <button type="button" className="btn btn-plain btn-small" onClick={() => change({ ...game, resigned: true })}>
        Yes, resign
      </button>
      <button type="button" className="btn btn-plain btn-small" autoFocus onClick={() => setResigning(false)}>
        Keep playing
      </button>
    </Fragment>
  ) : back ? (
    <button key="back" type="button" className="btn btn-plain btn-small" onClick={() => setLook(null)}>
      Back to the current move
    </button>
  ) : (
    <Fragment key="play">
      <button
        type="button"
        className="btn btn-plain btn-small"
        disabled={!mine || failed || help === 2}
        onClick={() => setHelp(help === 0 ? 1 : 2)}
      >
        {help === 0 ? "Hint" : "Show the move"}
      </button>
      <button type="button" className="btn btn-plain btn-small" disabled={!canTakeBack(game)} onClick={() => change(takeBack(game))}>
        Take back
      </button>
      <button type="button" className="btn btn-quiet btn-small" onClick={() => setResigning(true)}>
        Resign
      </button>
    </Fragment>
  );

  return (
    <BoardNotes fen={shownFen} about={`${help}`}>
      <div className="review trainer">
        <div className="board-col">
          {strip(flipped ? "w" : "b")}
          <div className="board-wrap">
            <Board
              you={you}
              fen={shownFen}
              flipped={flipped}
              lastMove={last && { from: last.from, to: last.to }}
              arrow={!back && best && help === 2 ? { from: best.slice(0, 2), to: best.slice(2, 4) } : undefined}
              hint={!back && best && help === 1 ? best.slice(0, 2) : undefined}
              label={last ? `Your game, after ${last.san}` : "Your game, starting position"}
              onMove={mine && !back ? onMove : undefined}
              waiting={thinking && !back}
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

        <aside className="panel" aria-label="Practice game">
          <div className="panel-head">
            <div className="panel-top">
              <p className="muted panel-opening">You play {colorName(you)}</p>
              {!over && (
                <button type="button" className="btn btn-quiet btn-small" title="Your game is kept" onClick={onSetup}>
                  Leave the game
                </button>
              )}
            </div>
            <h1 className="panel-title">Your game against the {elo} bot</h1>
          </div>

          <div className="panel-scroll">
            <section className="coach trainer-prompt" style={result ? ({ "--tone": TONES[result.outcome] } as React.CSSProperties) : undefined}>
              {/* Read out when it changes: this is how a screen reader hears of the bot's move. */}
              <div className="play-status" aria-live="polite">
                <h2 className="coach-title">{status}</h2>
                {text && (
                  <p className="coach-text">
                    <BoardText text={text} fens={[shownFen]} known={reply && { fen: before, sans: [reply.san] }} />
                  </p>
                )}
              </div>
              <div className="retry-actions">{actions}</div>
            </section>

            {steps.length > 0 && (
              <div className="line">
                <div className="line-head">
                  <span className="line-title">Moves so far</span>
                </div>
                <ol className="line-moves" aria-label="Moves so far. Select one to look at it.">
                  {steps.map((m, i) => (
                    <li key={i}>
                      {i % 2 === 0 && <span className="line-num">{i / 2 + 1}.</span>}
                      <button type="button" className="line-move" aria-current={shownAt === i + 1 ? "true" : undefined} onClick={() => goTo(i + 1)}>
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
