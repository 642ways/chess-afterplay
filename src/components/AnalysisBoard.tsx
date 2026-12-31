"use client";

import { Chess } from "chess.js";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { BOARD_PATH, boardUrl } from "@/lib/board-url";
import { finishedEval, useLiveEval, type LiveEval, type LiveOptions } from "@/lib/live-eval";
import { loadOpenings, openingName } from "@/lib/openings";
import { pvToLine } from "@/lib/pgn";
import { checkPosition, linePgn, setupFromFen, setupToFen, START_FEN } from "@/lib/position";
import { formatScore } from "@/lib/score";
import { showBoard } from "@/lib/show";
import { BOARD_ID, BOARD_KEY, boardLine } from "@/lib/spot";
import { readStored, writeStored } from "@/lib/stored";
import { isTyping } from "@/lib/typing";
import { Board } from "./Board";
import { BoardNotes, DrawTools } from "./BoardNotes";
import { EvalBar } from "./EvalBar";
import { ExplorerCard, type ExplorerSetting } from "./ExplorerCard";
import { moveNumber, type TryMove } from "./ExploreCard";
import { IconButton } from "./IconButton";
import { BoardHelp, evalOf, helpShown, inDanger, planArrow, theirArrow, useBoardHelp, WhyNotHelp, type Tried } from "./BoardHelp";
import { applyTool, PositionSetup, type SetupState } from "./PositionSetup";

/** Where the board opens: a position, the moves played from it, and how many of them to show. */
export interface BoardStart {
  fen: string;
  sans: string[];
  index: number;
  flipped?: boolean;
  setup?: boolean; // open the piece editor straight away
}

interface Line {
  startFen: string;
  moves: TryMove[];
  index: number; // how many of the moves the board shows (0 = the starting position)
}

/** Deeper than trying moves in a review: here the engine is the point. */
const TARGET_DEPTH = 24;
const DEEP = (multiPv: number): LiveOptions => ({ multiPv, depth: TARGET_DEPTH, maxMs: 30000 });
const LINES_KEY = "afterplay:board-lines";
const EXPLORER_KEY = "afterplay:explorer";

function replay(fen: string, sans: string[]): TryMove[] {
  const c = new Chess(fen);
  const out: TryMove[] = [];
  for (const san of sans) {
    try {
      const m = c.move(san);
      out.push({ san: m.san, uci: m.lan, from: m.from, to: m.to, fen: c.fen(), color: m.color });
    } catch {
      break;
    }
  }
  return out;
}

interface Props {
  start: BoardStart;
  onReview: (pgn: string) => void;
  backToReview?: () => void;
}

/** Any position, moves for both sides, and the engine's top lines as you go. */
export function AnalysisBoard({ start, onReview, backToReview }: Props) {
  const [line, setLine] = useState<Line>(() => {
    const moves = replay(start.fen, start.sans);
    return { startFen: start.fen, moves, index: Math.min(start.index, moves.length) };
  });
  const [flipped, setFlipped] = useState(!!start.flipped);
  const [setup, setSetup] = useState<SetupState | null>(() => (start.setup ? { setup: setupFromFen(start.fen), tool: "wK" } : null));
  const [engineOn, setEngineOn] = useState(true);
  const [lineCount, setLineCount] = useState(3);
  const [explorer, setExplorer] = useState<ExplorerSetting>("masters");
  const [bookReady, setBookReady] = useState(false);

  const fen = line.index > 0 ? line.moves[line.index - 1].fen : line.startFen;
  const last = line.index > 0 ? line.moves[line.index - 1] : undefined;
  const { result: live, failed } = useLiveEval(engineOn && !setup ? fen : null, DEEP(lineCount));

  const tried = useMemo<Tried | null>(() => {
    const at = (i: number) => ({ fen: i > 0 ? line.moves[i - 1].fen : line.startFen, uci: line.moves[i]?.uci });
    if (line.index === 0) return null;
    const move = at(line.index - 1);
    return { ...move, prev: line.index > 1 ? at(line.index - 2) : undefined, before: evalOf(finishedEval(move.fen, DEEP(lineCount))), after: evalOf(live) };
  }, [line, lineCount, live]);
  const help = useBoardHelp(setup ? null : fen, null, tried);
  const forBot = useMemo(() => boardLine(line.startFen, line.moves.slice(0, line.index).map((m) => m.san)), [line]);

  useEffect(() => {
    const saved = Number(readStored(LINES_KEY));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading browser storage once on mount
    if (saved >= 1 && saved <= 3) setLineCount(saved);
    const ex = readStored(EXPLORER_KEY);
    if (ex === "masters" || ex === "lichess" || ex === "off") setExplorer(ex);
    loadOpenings().then(() => setBookReady(true), () => undefined);
  }, []);

  // The address bar always holds the board, so the page is its own share link. Whoever
  // opened the board has already put its starting state there; this follows the changes.
  const sans = line.moves.map((m) => m.san).join(" ");
  const opened = useRef<string | null>(`${start.fen}|${start.sans.join(" ")}`);
  useEffect(() => {
    const now = `${line.startFen}|${sans}`;
    if (now === opened.current) return;
    opened.current = null;
    history.replaceState(null, "", boardUrl(line.startFen, sans ? sans.split(" ") : []));
  }, [line.startFen, sans]);

  // The deepest named opening along the moves shown.
  const opening = useMemo(() => {
    if (!bookReady) return undefined;
    const fens = [line.startFen, ...line.moves.slice(0, line.index).map((m) => m.fen)];
    for (let i = fens.length - 1; i >= 0; i--) {
      const name = openingName(fens[i]);
      if (name) return name;
    }
    return undefined;
  }, [bookReady, line]);

  /** Plays moves (UCI) from the position shown. Moves after it are replaced, unless they are the same. */
  const play = (ucis: string[]) => {
    const c = new Chess(fen);
    const played: TryMove[] = [];
    for (const uci of ucis) {
      try {
        const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
        played.push({ san: m.san, uci: m.lan, from: m.from, to: m.to, fen: c.fen(), color: m.color });
      } catch {
        break;
      }
    }
    if (!played.length) return;
    const kept = line.moves.slice(0, line.index);
    const rest = line.moves.slice(line.index);
    const same = played.every((m, i) => rest[i]?.uci === m.uci);
    setLine({ ...line, moves: same ? line.moves : [...kept, ...played], index: kept.length + played.length });
  };

  // Functional updates, so key repeats faster than a render still count every step.
  const go = (index: number) => setLine((l) => ({ ...l, index: Math.max(0, Math.min(l.moves.length, index)) }));
  const step = (by: number) => setLine((l) => ({ ...l, index: Math.max(0, Math.min(l.moves.length, l.index + by)) }));
  const loadFen = (f: string) => setLine({ startFen: f, moves: [], index: 0 });

  const finishSetup = () => {
    if (!setup) return;
    const r = checkPosition(setupToFen(setup.setup));
    if (!r.ok) {
      setSetup({ ...setup, error: r.error });
      return;
    }
    loadFen(r.fen);
    setSetup(null);
  };

  const editingRef = useRef(!!setup);
  const helpRef = useRef(help.toggle);
  useEffect(() => {
    editingRef.current = !!setup;
    helpRef.current = help.toggle;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "f" || e.key === "F") setFlipped((f) => !f);
      else if (editingRef.current) return;
      else if (e.key === "t" || e.key === "T") helpRef.current("threat");
      else if (e.key === "p" || e.key === "P") helpRef.current("plan");
      else if (e.key === "x" || e.key === "X") helpRef.current("danger");
      else if (e.key === "w" || e.key === "W") helpRef.current("why");
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "Home") go(0);
      else if (e.key === "End") go(Infinity);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const editFen = setup ? setupToFen(setup.setup) : null;
  const turn = (editFen ?? fen).split(" ")[1];
  const best = engineOn && !setup && live?.pv[0];
  const top = flipped ? "w" : "b";
  const bottom = flipped ? "b" : "w";
  const strip = (color: "w" | "b", tools = false) => (
    <div className="player">
      <span className={`player-swatch ${color === "w" ? "player-swatch-w" : "player-swatch-b"}`} aria-hidden="true" />
      <span className="player-name">{color === "w" ? "White" : "Black"}</span>
      {turn === color && <span className="muted">to move</span>}
      {tools && <DrawTools />}
    </div>
  );

  return (
    <BoardNotes fen={fen} about={helpShown(help)}>
      <div className="review">
        <div className="board-col">
          {strip(top)}
          <div className="board-wrap">
            <EvalBar score={setup || !engineOn ? undefined : live?.score} flipped={flipped} />
            {setup && editFen ? (
              <Board key="setup" fen={editFen} flipped={flipped} label="Setting up a position" onSquare={(sq) => setSetup((s) => (s ? applyTool(s, sq) : s))} />
            ) : (
              <Board
                key="play"
                fen={fen}
                flipped={flipped}
                lastMove={last && { from: last.from, to: last.to }}
                arrow={planArrow(help) ?? (best && help.open !== "why" ? { from: best.slice(0, 2), to: best.slice(2, 4) } : undefined)}
                threat={theirArrow(help)}
                danger={inDanger(help)}
                label={last ? `Analysis board, after ${last.san}` : "Analysis board, starting position"}
                onMove={(from, to, promotion) => play([from + to + (promotion ?? "")])}
              />
            )}
          </div>
          {strip(bottom, !setup)}
          <nav className="controls" aria-label="Move navigation">
            <IconButton label="First move" disabled={!!setup || line.index === 0} onClick={() => go(0)} d="M6 5v14M18 6l-8 6 8 6z" />
            <IconButton label="Previous move" disabled={!!setup || line.index === 0} onClick={() => go(line.index - 1)} d="M15 6l-7 6 7 6" stroke />
            <IconButton label="Next move" disabled={!!setup || line.index === line.moves.length} onClick={() => go(line.index + 1)} d="M9 6l7 6-7 6" stroke />
            <IconButton label="Last move" disabled={!!setup || line.index === line.moves.length} onClick={() => go(line.moves.length)} d="M18 5v14M6 6l8 6-8 6z" />
            <IconButton label="Flip board" onClick={() => setFlipped((f) => !f)} d="M7 4v14m0 0l-3-3m3 3l3-3M17 20V6m0 0l-3 3m3-3l3 3" stroke />
          </nav>
          {!setup && <BoardHelp state={help} />}
          {!setup && help.tried && (
            <div className="help help-tried">
              <WhyNotHelp state={help} />
            </div>
          )}
          <p className="fineprint kbd-hint">
            {setup
              ? "Select squares to place pieces. F flips the board."
              : "Drag pieces to play moves for either side, or drag with the right mouse button to draw an arrow. Keys: ← → to step, Home and End to jump, F to flip, X for what's in danger, T for the threat, P for a plan, W for what's wrong with the last move, D to draw."}
          </p>
        </div>

        <aside className="panel" aria-label="Analysis">
          <div className="panel-head">
            <div className="panel-head-row">
              <h1 className="panel-title">{setup ? "Set up a position" : "Analysis board"}</h1>
              {!setup && <CopyButton className="share-btn" label="Copy link" done="Link copied" text={() => location.href} />}
            </div>
            {!setup && opening && <p className="muted panel-opening">{opening}</p>}
          </div>

          {setup ? (
            <PositionSetup state={setup} onChange={(update) => setSetup((s) => (s ? update(s) : s))} onDone={finishSetup} onCancel={() => setSetup(null)} />
          ) : (
            <>
              <EngineCard
                fen={fen}
                live={live}
                failed={failed}
                on={engineOn}
                setOn={setEngineOn}
                count={lineCount}
                setCount={(n) => {
                  setLineCount(n);
                  writeStored(LINES_KEY, String(n));
                }}
                onPlay={play}
              />
              <div className="panel-scroll">
                <ExplorerCard
                  fen={fen}
                  setting={explorer}
                  onSetting={(s) => {
                    setExplorer(s);
                    writeStored(EXPLORER_KEY, s);
                  }}
                  onPlay={(uci) => play([uci])}
                />
                <div className="line board-moves">
                  <div className="line-head">
                    <span className="line-title">Moves</span>
                  </div>
                  {line.moves.length ? (
                    <ol className="line-moves" aria-label="Moves played on the board. Select one to go back to it.">
                      {line.moves.map((m, i) => {
                        const num = moveNumber(i === 0 ? line.startFen : line.moves[i - 1].fen, i === 0);
                        return (
                          <li key={i}>
                            {num && <span className="line-num">{num}</span>}
                            <button type="button" className="line-move" aria-current={line.index === i + 1 ? "true" : undefined} onClick={() => { go(i + 1); showBoard(); }}>
                              {m.san}
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  ) : (
                    <p className="fineprint">No moves yet. Drag a piece, or select a move in the engine&apos;s lines.</p>
                  )}
                </div>

                <FenBox
                  fen={fen}
                  onLoad={(f) => {
                    loadFen(f);
                    showBoard();
                  }}
                />

                <div className="retry-actions">
                  <button type="button" className="btn btn-plain btn-small" onClick={() => {
                      setSetup({ setup: setupFromFen(fen), tool: "wK" });
                      showBoard();
                    }}
                  >
                    Set up a position
                  </button>
                  {forBot && (
                    <a
                      href={`/play#line=${BOARD_ID}`}
                      className="btn btn-plain btn-small"
                      title="You play the side to move"
                      onClick={() => writeStored(BOARD_KEY, JSON.stringify(forBot))}
                    >
                      Play it against a bot
                    </a>
                  )}
                  {line.moves.length > 0 && (
                    <>
                      <button type="button" className="btn btn-plain btn-small" onClick={() => loadFen(line.startFen)}>
                        Clear moves
                      </button>
                      <button
                        type="button"
                        className="btn btn-plain btn-small"
                        onClick={() => onReview(linePgn(line.startFen, line.moves.map((m) => m.san)))}
                        title="Grade every move and score accuracy, as for a game"
                      >
                        Review these moves
                      </button>
                      {line.startFen === START_FEN && (
                        <Link
                          href={boardUrl(line.startFen, line.moves.map((m) => m.san)).replace(`${BOARD_PATH}#`, "/train#add=")}
                          className="btn btn-plain btn-small"
                          title="Save these moves as a line in the opening trainer"
                        >
                          Train these moves
                        </Link>
                      )}
                    </>
                  )}
                  {backToReview && (
                    <button type="button" className="btn btn-plain btn-small" onClick={backToReview}>
                      Back to the review
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </aside>
      </div>
    </BoardNotes>
  );
}

function EngineCard({
  fen,
  live,
  failed,
  on,
  setOn,
  count,
  setCount,
  onPlay,
}: {
  fen: string;
  live: LiveEval | null;
  failed: boolean;
  on: boolean;
  setOn: (on: boolean) => void;
  count: number;
  setCount: (n: number) => void;
  onPlay: (ucis: string[]) => void;
}) {
  const switchId = useId();
  const over = live?.score.kind === "over" ? live.score : null;

  let status: string | null = null;
  if (!on) status = "The engine is off.";
  else if (failed) status = "The engine didn't start. Reload the page to try again.";
  else if (over) status = endText(fen, over.result);
  else if (!live) status = "Starting the engine…";

  // While searching: how deep so far, as a share of the depth it aims for.
  const busy = on && !failed && !over && !live?.done;
  const depth = live && !over ? live.depth : 0;

  return (
    <section className="coach engine" aria-label="Engine">
      <div className="coach-head">
        <h2 className="coach-title">Engine</h2>
        <span className="engine-controls">
          <span className="segmented segmented-small engine-count" role="group" aria-label="Lines to show">
            {[1, 2, 3].map((n) => (
              <button key={n} type="button" aria-pressed={count === n} className="segmented-item" disabled={!on} onClick={() => setCount(n)} title={`${n} line${n > 1 ? "s" : ""}`}>
                {n}
              </button>
            ))}
          </span>
          <label className="switch" htmlFor={switchId}>
            <input id={switchId} type="checkbox" role="switch" checked={on} onChange={(e) => setOn(e.target.checked)} />
            <span className="sr-only">Engine on</span>
          </label>
        </span>
      </div>

      {on && !failed && !over && (
        <div className="engine-meta">
          <span className={`engine-status ${busy ? "engine-status-busy" : ""}`} title={busy ? `Searching deeper, up to depth ${TARGET_DEPTH}` : "Search finished"}>
            {busy && <span className="engine-pulse" aria-hidden="true" />}
            <span aria-hidden="true">
              {busy ? "Analyzing" : "Done"}
              {depth > 0 && <span className="engine-depth">, depth {depth}</span>}
            </span>
          </span>
          {busy && (
            <div className="engine-progress" aria-hidden="true">
              <div className="engine-progress-fill" style={{ width: `${Math.max(4, (depth / TARGET_DEPTH) * 100)}%` }} />
            </div>
          )}
        </div>
      )}
      {/* Announced only when the state changes, not at every new depth. */}
      <span className="sr-only" role="status">
        {on && !failed && !over ? (busy ? "Engine analyzing" : "Engine finished") : ""}
      </span>

      {status && <p className="coach-text">{status}</p>}

      {on && live && !over && (
        <ol className="engine-lines" aria-label="The engine's best lines, best first. Select a move to play the line up to it.">
          {live.lines.slice(0, count).map((l, i) => (
            <li key={i} className="engine-line">
              <span className="chip engine-score">{formatScore(l.score)}</span>
              <ol className="line-moves">
                {pvToLine(fen, l.pv, 8).map((m, j) => (
                  <li key={j}>
                    {m.label && <span className="line-num">{m.label}</span>}
                    <button type="button" className="line-move" onClick={() => onPlay(l.pv.slice(0, j + 1))}>
                      {m.san}
                    </button>
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function endText(fen: string, result: string): string {
  if (result === "1-0") return "Checkmate. White wins.";
  if (result === "0-1") return "Checkmate. Black wins.";
  const c = new Chess(fen);
  if (c.isStalemate()) return "Stalemate. It's a draw.";
  if (c.isInsufficientMaterial()) return "Neither side has enough pieces to mate. It's a draw.";
  return "It's a draw.";
}

/** The position as a FEN: copy it, or paste another and load it. */
function FenBox({ fen, onLoad }: { fen: string; onLoad: (fen: string) => void }) {
  const id = useId();
  // What's typed belongs to one position: moving on shows the new FEN.
  const [draft, setDraft] = useState<{ for: string; text: string; error?: string } | null>(null);
  const mine = draft?.for === fen ? draft : null;
  const text = mine?.text ?? fen;
  const changed = text.trim() !== fen;

  return (
    <form
      className="fen"
      onSubmit={(e) => {
        e.preventDefault();
        const r = checkPosition(text);
        if (r.ok) {
          setDraft(null);
          onLoad(r.fen);
        } else setDraft({ for: fen, text, error: r.error });
      }}
    >
      <label htmlFor={id} className="field-label">
        FEN
      </label>
      <div className="fen-row">
        <input
          id={id}
          className="input fen-input"
          value={text}
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => setDraft({ for: fen, text: e.target.value })}
          onFocus={(e) => e.currentTarget.select()}
          aria-describedby={mine?.error ? `${id}-err` : undefined}
        />
        {changed ? (
          <button type="submit" className="btn btn-primary btn-small">
            Load
          </button>
        ) : (
          <CopyButton className="btn-small" label="Copy" done="Copied" text={() => fen} />
        )}
      </div>
      {mine?.error ? (
        <p className="form-error" role="alert" id={`${id}-err`}>
          {mine.error}
        </p>
      ) : (
        <p className="fineprint">A FEN is one line of text that describes a position. Paste one from chess.com or Lichess and press Load.</p>
      )}
    </form>
  );
}

function CopyButton({ text, label, done, className = "" }: { text: () => string; label: string; done: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <>
      <button
        type="button"
        className={`btn btn-quiet ${className}`}
        onClick={() =>
          navigator.clipboard.writeText(text()).then(
            () => setCopied(true),
            () => window.prompt("Copy this:", text()), // clipboard blocked
          )
        }
      >
        {copied ? done : label}
      </button>
      <span className="sr-only" aria-live="polite">
        {copied ? done : ""}
      </span>
    </>
  );
}
