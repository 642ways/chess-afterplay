"use client";

import { Chess } from "chess.js";
import { Fragment, useEffect, useId, useMemo, useRef, useState } from "react";
import { evaluate } from "@/lib/analyze";
import { clockText, LOW_MS, thinkTime } from "@/lib/bot-clock";
import { botName, canReview, canTakeBack, playMove, resultOf, spend, takeBack, theBot, yourTurn, type BotGame } from "@/lib/bot-game";
import { botMove } from "@/lib/bots";
import { COACH, DANGER, isBig, isGood, tooQuick, warnAbout, type Warning } from "@/lib/coach";
import { Engine } from "@/lib/engine";
import type { HabitGame } from "@/lib/habits";
import { guideOf } from "@/lib/guide";
import { finishedEval, useLiveEval, type LiveOptions } from "@/lib/live-eval";
import { YOU } from "@/lib/me";
import { noteMove } from "@/lib/moments";
import { noteOf, pickReply, repliesTo } from "@/lib/opponents";
import { openReview } from "@/lib/open-review";
import { quizAt, wrongAt, type Asked, type Quiz } from "@/lib/quiz";
import { uciToSan } from "@/lib/pgn";
import { isPlanLine } from "@/lib/plans";
import { START_FEN } from "@/lib/position";
import { colorName, other } from "@/lib/score";
import { focusTitle } from "@/lib/show";
import { passTurn } from "@/lib/threat";
import { playSound } from "@/lib/sound";
import { BOARD_ID, SPOT_ID } from "@/lib/spot";
import type { PositionEval } from "@/lib/types";
import { useClock } from "@/lib/use-clock";
import { getSettings } from "@/lib/use-settings";
import { fenAt, lineMoves, moveLabel } from "@/lib/trainer";
import { isTyping } from "@/lib/typing";
import { Board } from "./Board";
import { BoardHelp, helpShown, inDanger, planArrow, useBoardHelp } from "./BoardHelp";
import { BoardNotes, BoardText, DrawTools } from "./BoardNotes";
import { AskSwitch, CoachSwitch } from "./CoachSwitch";
import { GameSummary, QuizSummary } from "./GameSummary";
import { IconButton } from "./IconButton";
import { TakenPieces } from "./TakenPieces";

/** For a hint, deep enough to find quiet moves. */
const BEST: LiveOptions = { multiPv: 1, depth: 22, maxMs: 3000 };
/** Without a clock, the least time the bot takes: long enough to see your own move land. */
const REPLY_MS = 500;

const TITLES = { won: "You won", lost: "The bot won", drew: "It's a draw" };
const TONES = { won: "var(--c-best)", lost: "var(--c-mistake)", drew: "var(--c-book)" };

/** Your move while the coach looks at it, and then its warning. The game goes on without it until you say so. */
interface Trial {
  next: BotGame;
  spent: number; // your time for this move
  undone: BotGame; // the game when you take it back: a big moment stays noted
  warning: Warning | null; // null while the coach is looking
}

interface Props {
  game: BotGame;
  past?: HabitGame[]; // your own games, for a bot that opens like your opponents, or one opponent's; missing while they load
  onGame: (g: BotGame) => void; // the game after a move, a step back or resigning
  onClock: (g: BotGame) => void; // the same game with your time taken off, also while this screen goes away
  onAgain: () => void;
  onSetup: () => void;
}

/** One game against the bot. */
export function PlayView({ game, past, onGame, onClock, onAgain, onSetup }: Props) {
  const { elo, style, you, startFen = START_FEN } = game;
  const [trial, setTrial] = useState<Trial | null>(null);
  const { sans } = trial?.next ?? game; // the board shows the move while the coach looks
  const coachId = useId();
  const askId = useId();
  const book = !!game.real || !!game.foe; // it opens like people do
  const [help, setHelp] = useState<0 | 1 | 2>(0); // for the position on the board: the piece, then the move
  const [look, setLook] = useState<number | null>(null); // looking back at an earlier position; null = the current one
  const [flipped, setFlipped] = useState(you === "b");
  const [resigning, setResigning] = useState(false); // asked once, waiting for the second press
  const [stuck, setStuck] = useState(false); // the bot's engine didn't load

  const steps = useMemo(() => lineMoves(sans, startFen), [sans, startFen]);
  const result = useMemo(() => resultOf(game), [game]);
  const over = !!result;
  const fen = steps.at(-1)?.fen ?? startFen;
  const mine = !over && !trial && yourTurn(game);
  const thinking = !over && !yourTurn(game);

  // What to aim for in this kind of position. Your move on trial isn't part of it yet.
  const told = !!game.from?.plan && (game.from.line === SPOT_ID || isPlanLine(game.from.line));
  const guide = useMemo(
    () => (game.coach && !over ? guideOf([startFen, ...steps.slice(0, game.sans.length).map((m) => m.fen)], you, { from: game.from?.count, told }) : null),
    [game, over, startFen, steps, you, told],
  );
  // The coach's question about this position. It waits when there is something new to aim for: one thing at a time.
  const asking = game.coach && !!game.ask && mine && !guide?.fresh;
  const quiz = useMemo(() => (asking ? quizAt(steps, you, game.asked ?? [], { startFen, from: game.from?.count }) : null), [asking, steps, you, game.asked, startFen, game.from]);
  const [wrong, setWrong] = useState<{ fen: string; text: string } | null>(null); // your first try at it
  const [lesson, setLesson] = useState<{ fen: string; quiz: Quiz; how: Asked["how"] } | null>(null); // answered: what it was
  const { gone, used } = useClock(game, mine && !quiz, thinking && !stuck, onClock);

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
    if (!thinking || !e || (book && !past)) return;
    let live = true;
    const { clock } = game;
    const yours = steps.at(-1);
    const takesBack = !!yours?.san.includes("x") && new Chess(fen).moves({ verbose: true }).some((m) => m.to === yours.to);
    const ms = clock ? thinkTime({ fen, takesBack, left: clock[other(you)], inc: clock.inc }) : REPLY_MS;
    const pause = new Promise((resolve) => setTimeout(resolve, ms));
    const known = book && startFen === START_FEN ? pickReply(repliesTo(past!, you, game.sans)) : null;
    const answer = queue.current.then(() => (!live ? null : known ? new Chess(fen).move(known).lan : botMove(e, fen, elo, style)));
    queue.current = answer.catch(() => undefined);
    Promise.all([answer, pause]).then(
      ([uci]) => {
        if (!live || !uci) return;
        const next = playMove(game, uci, ms);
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
  }, [thinking, game, book, past, steps, fen, startFen, elo, style, you, onGame]);

  // The coach needs to know how good the position was, so it looks while you think, on the bot's engine.
  const coaching = mine && game.coach;
  const before = useRef<{ fen: string; eval: Promise<PositionEval>; big: Promise<boolean>; since: number } | null>(null);
  const [bigAt, setBigAt] = useState<string | null>(null); // the position where something can be won or lost
  const study = (e: Engine, at: string, { depth, maxMs, multiPv } = COACH) => {
    const answer = queue.current.then(() => evaluate(at, e, depth, maxMs, multiPv));
    queue.current = answer.catch(() => undefined);
    return answer;
  };
  useEffect(() => {
    const e = engine.current;
    if (!coaching || !e || before.current?.fen === fen) return;
    const answer = study(e, fen);
    const passed = passTurn(fen);
    const threat = passed ? study(e, passed, DANGER) : null;
    const big = Promise.all([answer, threat]).then(([a, t]) => isBig(game.sans, a, t, startFen));
    big.then((yes) => yes && setBigAt(fen), () => undefined); // without the engine the coach stays silent: see onMove
    before.current = { fen, eval: answer, big, since: performance.now() };
  }, [coaching, fen, game.sans, startFen]);

  const helping = mine && help > 0;
  const { failed } = useLiveEval(helping ? fen : null, BEST);
  const best = helping ? finishedEval(fen, BEST)?.pv[0] : undefined;
  // The threat and the plan, while it is your turn. One help at a time, so the board shows one answer.
  const ideas = useBoardHelp(mine && !quiz && look === null ? fen : null, you);
  const ask: typeof ideas.toggle = (q) => {
    setHelp(0);
    ideas.toggle(q);
  };

  const learned = lesson?.fen === fen && mine ? lesson : null;
  const finish = (how: Asked["how"]) => {
    if (!quiz) return;
    setWrong(null);
    setLesson({ fen, quiz, how });
    onGame({ ...game, asked: [...(game.asked ?? []), { at: game.sans.length, kind: quiz.kind, how }] });
  };
  const tried = wrong?.fen === fen ? wrong.text : null;
  /** Your answer: a square, or null for "Nothing". */
  const answerQuiz = (square: string | null) => {
    if (!quiz) return;
    if (square === null ? !quiz.right.length : quiz.right.includes(square)) return finish(tried ? "later" : "right");
    const text = square === null ? "There is something. Look at each piece once more." : wrongAt(quiz, fen, you, square);
    if (!text) return;
    if (tried) finish("shown");
    else setWrong({ fen, text });
  };

  const asked = useRef(0); // the coach's answer about an older move is ignored
  const change = (g: BotGame) => {
    asked.current++;
    setTrial(null);
    setHelp(0);
    setLook(null);
    setResigning(false);
    onGame(g);
  };
  const onMove = (from: string, to: string, promotion = "") => {
    const spent = used();
    const next = playMove(game, from + to + promotion, spent);
    if (!next) return;
    const e = engine.current;
    const was = before.current;
    if (!game.coach || !e || was?.fen !== fen) return change(next);

    const took = performance.now() - was.since;
    const note = <G extends BotGame>(g: G, big: boolean, good: boolean) => noteMove(g, { at: game.sans.length, ms: took, big, good, helped: help > 0 || (learned?.how === "shown" && learned.quiz.right.length > 0) });
    // Nothing to say about the move it showed you itself, or one that ends the game.
    if (help === 2 && best === from + to + promotion) return change(note(next, bigAt === fen, true));
    if (resultOf(next)) return change(new Chess(fenAt(next.sans, next.sans.length, startFen)).isCheckmate() ? note(next, bigAt === fen, true) : next);

    const id = ++asked.current;
    setTrial({ next, spent, undone: game, warning: null });
    setLook(null);
    Promise.all([was.eval, study(e, fenAt(next.sans, next.sans.length, startFen)), was.big]).then(
      ([a, b, big]) => {
        if (id !== asked.current) return;
        const warning = warnAbout(next.sans, a, b, startFen) ?? (big ? tooQuick(next.sans, a, b, took, startFen) : null);
        const noted = note(next, big, isGood(next.sans, a, b, startFen));
        if (warning) setTrial({ next: noted, spent, undone: big ? note(game, true, false) : game, warning });
        else change(noted);
      },
      () => {
        if (id === asked.current) change(next); // without the engine there is no coach, but there is a game
      },
    );
  };

  const count = useRef(sans.length);
  useEffect(() => {
    count.current = sans.length;
  });
  const askRef = useRef(ask);
  useEffect(() => {
    askRef.current = ask;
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
      else if (e.key === "t" || e.key === "T") askRef.current("threat");
      else if (e.key === "p" || e.key === "P") askRef.current("plan");
      else if (e.key === "x" || e.key === "X") askRef.current("danger");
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
  const shownFen = last?.fen ?? startFen;

  const reply = mine ? steps.at(-1) : undefined; // the bot's last move, while it's your turn
  const replyFrom = steps.at(-2)?.fen ?? startFen; // the position it was played in
  const seen = useMemo(() => (book && past && startFen === START_FEN && mine && game.sans.length ? noteOf(past, you, game.sans, game.foe?.name) : ""), [game, book, past, startFen, mine, you]);
  const warning = trial?.warning;
  // Said while you think, not after: that this move matters, but not why. A start from your own mistake says so itself.
  const big = coaching && !helping && !quiz && bigAt === fen && game.from?.count !== sans.length;
  const news = !!guide?.fresh && mine && !helping && !big && !back;
  const status = result
    ? TITLES[result.outcome]
    : stuck || failed
      ? "The engine didn't start"
      : resigning
        ? "Give up this game?"
        : back
          ? "Looking back"
          : trial
            ? (warning?.title ?? "The coach is checking your move…")
            : thinking
              ? "The bot is thinking…"
              : !helping
                ? quiz
                  ? quiz.title
                  : learned && learned.how !== "skipped"
                    ? learned.how === "shown"
                      ? "Not quite. Your move"
                      : "Right! Your move"
                    : big
                  ? "Big moment: take your time"
                  : news
                    ? guide.first
                      ? "Your move, and something to aim for"
                      : "Your move, and a new aim"
                    : "Your move"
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
        : trial && !back
          ? (warning?.text ?? "")
          : quiz && !back
            ? (tried ?? quiz.text)
            : learned && learned.how !== "skipped" && !helping && !back
              ? `${learned.quiz.answer}${big ? " This is a big moment, so take your time." : ""}`
          : mine && game.from?.count === sans.length
            ? game.from.line === SPOT_ID
              ? game.from.plan
                ? "This is where your middlegame began. Play the plan this time."
                : "This is where your game went wrong. Find something better."
              : game.from.line === BOARD_ID
                ? "Your position is on the board. Go on from here."
                : isPlanLine(game.from.line)
                  ? "The position is on the board. Play your plan, and go on from there."
                  : "The opening is on the board. Go on from here."
            : reply
              ? `The bot played ${reply.san}.${reply.san.endsWith("+") ? " Your king is attacked." : ""}${seen && ` ${seen}`}${big ? " Something can be won or lost here. Look at every check and capture first." : ""}`
              : mine
                ? "You have White, so you start."
                : back && thinking
                  ? "The bot is thinking about its move."
                  : "";

  const mover = yourTurn(game) === (you === "w") ? "w" : "b";
  const timeLeft = (color: "w" | "b") => game.clock![color] - (!over && color === mover ? (trial?.spent ?? gone) : 0);

  const strip = (color: "w" | "b", tools = false) => (
    <div className="player">
      <span className={`player-swatch ${color === "w" ? "player-swatch-w" : "player-swatch-b"}`} aria-hidden="true" />
      <span className="player-name">{color === you ? YOU : botName(game)}</span>
      {game.clock && (
        <span className={`play-clock ${timeLeft(color) < LOW_MS ? "play-clock-low" : ""}`} role="timer" aria-label={`${color === you ? "Your" : "The bot's"} time`}>
          {clockText(timeLeft(color))}
        </span>
      )}
      <TakenPieces path={[startFen, ...steps.slice(0, shownAt).map((m) => m.fen)]} color={color} />
      {/* On a phone the card is below the screen; the card says it to a screen reader. */}
      {big && !back && color === you && (
        <span className="play-big" aria-hidden="true">
          Big moment
        </span>
      )}
      {news && color === you && (
        <button type="button" className="play-news" onClick={() => aim.current?.scrollIntoView({ block: "center" })}>
          {guide.first ? "Your aim" : "New aim"}
        </button>
      )}
      {!game.clock && (color === you ? mine && !big && !news && <span className="muted player-more">to move</span> : thinking && !stuck && <span className="muted player-more">thinking…</span>)}
      {tools && <DrawTools />}
    </div>
  );

  // On a phone the card is below the board, where a warning or a plan would go unseen. Afterwards the board comes back.
  const card = useRef<HTMLElement>(null);
  const aim = useRef<HTMLElement>(null);
  const answer = useRef<HTMLDivElement>(null);
  const boardAt = useRef<HTMLDivElement>(null);
  const answered = !!(ideas.danger ?? ideas.threat ?? ideas.advice);
  useEffect(() => {
    if (!warning && !answered) return;
    const at = window.scrollY;
    const el = warning ? card.current : answer.current;
    el?.scrollIntoView({ block: "nearest" });
    // A long answer may run on below the screen: half of the board stays in view, for its arrow.
    const board = boardAt.current?.getBoundingClientRect();
    const hidden = board ? 64 - (board.top + board.bottom) / 2 : 0;
    if (hidden > 0) window.scrollBy(0, -hidden);
    return () => {
      if (el?.isConnected) window.scrollTo(0, at); // not when you left the game
    };
  }, [warning, answered]);

  const tone = result ? TONES[result.outcome] : warning && !back ? "var(--c-mistake)" : quiz && !back ? "var(--c-book)" : learned && learned.how !== "skipped" && !back ? (learned.how === "shown" ? "var(--c-inaccuracy)" : "var(--c-best)") : big && !back ? "var(--c-great)" : undefined;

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
  ) : warning ? (
    <Fragment key="warning">
      <button type="button" className="btn btn-primary btn-small" onClick={() => change(spend(trial!.undone, trial!.spent))}>
        Take it back
      </button>
      <button type="button" className="btn btn-plain btn-small" onClick={() => change(trial!.next)}>
        Play it anyway
      </button>
    </Fragment>
  ) : quiz ? (
    <Fragment key="quiz">
      {quiz.nothing && (
        <button type="button" className="btn btn-plain btn-small" onClick={() => answerQuiz(null)}>
          {quiz.nothing}
        </button>
      )}
      <button type="button" className="btn btn-quiet btn-small" onClick={() => finish("skipped")}>
        Skip
      </button>
    </Fragment>
  ) : (
    <Fragment key="play">
      <button
        type="button"
        className="btn btn-plain btn-small"
        disabled={!mine || failed || help === 2}
        onClick={() => {
          if (ideas.open) ideas.toggle(ideas.open);
          setHelp(help === 0 ? 1 : 2);
        }}
      >
        {help === 0 ? "Hint" : "Show the move"}
      </button>
      <button type="button" className="btn btn-plain btn-small" disabled={!!trial || !canTakeBack(game)} onClick={() => change(takeBack(mine ? spend(game, used()) : game))}>
        Take back
      </button>
      <button type="button" className="btn btn-quiet btn-small" disabled={!!trial} onClick={() => setResigning(true)}>
        Resign
      </button>
    </Fragment>
  );

  return (
    <BoardNotes fen={shownFen} about={`${help} ${helpShown(ideas)}`}>
      <div className="review trainer">
        <div className="board-col">
          {strip(flipped ? "w" : "b")}
          <div ref={boardAt} className="board-wrap">
            <Board
              you={you}
              fen={shownFen}
              flipped={flipped}
              lastMove={last && { from: last.from, to: last.to }}
              arrow={!back && best && help === 2 ? { from: best.slice(0, 2), to: best.slice(2, 4) } : planArrow(ideas)}
              threat={back ? undefined : (warning?.reply ?? ideas.threat?.move ?? (ideas.open ? undefined : learned?.quiz.arrow))}
              danger={inDanger(ideas) ?? (learned && learned.how !== "skipped" && !back && !ideas.open ? learned.quiz.marks : undefined)}
              hint={!back && best && help === 1 ? best.slice(0, 2) : undefined}
              label={last ? `Your game, after ${last.san}` : "Your game, starting position"}
              onMove={mine && !back && !quiz ? onMove : undefined}
              onPick={quiz && !back ? answerQuiz : undefined}
              waiting={thinking && !back}
            />
          </div>
          {strip(flipped ? "b" : "w", true)}
          <nav className="controls" aria-label="Move navigation">
            <IconButton label="Previous move" disabled={shownAt === 0} onClick={() => goTo(shownAt - 1)} d="M15 6l-7 6 7 6" stroke />
            <IconButton label="Next move" disabled={!back} onClick={() => goTo(shownAt + 1)} d="M9 6l7 6-7 6" stroke />
            <IconButton label="Flip board" onClick={() => setFlipped((f) => !f)} d="M7 4v14m0 0l-3-3m3 3l3-3M17 20V6m0 0l-3 3m3-3l3 3" stroke />
          </nav>
          <p className="fineprint kbd-hint">Drag a piece, or select it and then a square. Keys: ← → to look back, F to flip, X for what&apos;s in danger, T for the threat, P for a plan, D to draw.</p>
        </div>

        <aside className="panel" aria-label="Game against a bot">
          <div className="panel-head">
            <div className="panel-top">
              <p className="muted panel-opening">You play {colorName(you)}</p>
              {!over && (
                <button type="button" className="btn btn-quiet btn-small" onClick={onSetup}>
                  Save and leave
                </button>
              )}
            </div>
            <h1 className="panel-title" ref={focusTitle} tabIndex={-1}>Your game against {theBot(game)}</h1>
            {game.from && <p className="muted play-from">{game.from.name}</p>}
          </div>

          <div className="panel-scroll">
            <section ref={card} className="coach trainer-prompt play-card" style={tone ? ({ "--tone": tone } as React.CSSProperties) : undefined}>
              {/* Read out when it changes: this is how a screen reader hears of the bot's move. */}
              <div className="play-status" aria-live="polite">
                <h2 className="coach-title">{status}</h2>
                {text && (
                  <p className="coach-text">
                    <BoardText text={text} fens={[shownFen]} known={reply && { fen: replyFrom, sans: [reply.san] }} />
                  </p>
                )}
              </div>
              <div className="retry-actions">{actions}</div>
            </section>

            {over && <QuizSummary game={game} />}
            {over && <GameSummary game={game} steps={steps} shown={look} onShow={goTo} />}

            {!over && !quiz && (
              <div ref={answer} className="play-help">
                <BoardHelp state={{ ...ideas, toggle: ask }} you={you} />
              </div>
            )}

            {guide && (
              <section ref={aim} className={`trainer-plan play-aim ${news ? "play-aim-new" : ""}`} aria-label="What to aim for">
                <h2 className="line-title">What to aim for</h2>
                <p>
                  <strong>{guide.title}.</strong> <BoardText text={guide.text} fens={[shownFen]} />
                </p>
              </section>
            )}

            {!over && game.from?.plan && (
              <section className="trainer-plan">
                <h2 className="line-title">{isPlanLine(game.from.line) || game.from.line === SPOT_ID ? "Your plan" : "Your plan from the opening"}</h2>
                <p>
                  <BoardText text={game.from.plan} fens={[shownFen]} />
                </p>
              </section>
            )}

            {!over && (
              <CoachSwitch id={coachId} on={game.coach} onChange={(coach) => (trial ? change({ ...trial.next, coach }) : onGame({ ...(mine ? spend(game, used()) : game), coach }))} />
            )}

            {!over && game.coach && (
              <AskSwitch id={askId} on={!!game.ask} onChange={(ask) => (trial ? change({ ...trial.next, ask: ask || undefined }) : onGame({ ...(mine && !quiz ? spend(game, used()) : game), ask: ask || undefined }))} />
            )}

            {steps.length > 0 && (
              <div className="line">
                <div className="line-head">
                  <span className="line-title">Moves so far</span>
                </div>
                <ol className="line-moves" aria-label="Moves so far. Select one to look at it.">
                  {steps.map((m, i) => (
                    <li key={i}>
                      {moveLabel(i, startFen) && <span className="line-num">{moveLabel(i, startFen)}</span>}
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
