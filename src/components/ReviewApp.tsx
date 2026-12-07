"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { analyzeGame, DEPTHS, engineCount, type DepthPreset } from "@/lib/analyze";
import { reviewGame } from "@/lib/classify";
import { Engine } from "@/lib/engine";
import { loadOpenings } from "@/lib/openings";
import { parsePgn, PgnError, type LineMove } from "@/lib/pgn";
import { decodeShare, encodeShare, sharePgn } from "@/lib/share";
import type { Classification, GameReview, ParsedGame, PositionEval, Score } from "@/lib/types";
import { Board } from "./Board";
import { bestLineFor, CoachCard } from "./CoachCard";
import { EvalBar } from "./EvalBar";
import { EvalGraph } from "./EvalGraph";
import { ImportPanel } from "./ImportPanel";
import { MoveList } from "./MoveList";
import { Summary } from "./Summary";

const STORAGE_KEY = "game-review:last";

/** The preset a review was run at, from its depth. */
function presetOf(depth: number): DepthPreset {
  return (Object.keys(DEPTHS) as DepthPreset[]).find((k) => DEPTHS[k].depth === depth) ?? "standard";
}

function clearHash() {
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
}

type Phase =
  | { kind: "import"; error?: string }
  | { kind: "analyzing"; game: ParsedGame; positions: (PositionEval | undefined)[]; done: number; engines: number }
  | { kind: "review"; review: GameReview };

export function ReviewApp() {
  const [phase, setPhase] = useState<Phase>({ kind: "import" });
  const [ply, setPly] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [tab, setTab] = useState<"summary" | "moves">("summary");
  const [saved, setSaved] = useState<GameReview | null>(null);
  // Which move of the engine's best line the board shows, tied to the ply it belongs to,
  // so stepping to another move drops it without an effect.
  const [previewAt, setPreviewAt] = useState<{ ply: number; index: number } | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const enginesRef = useRef<Engine[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  const stopEngine = useCallback(() => {
    abortRef.current?.abort();
    enginesRef.current.forEach((e) => e.terminate());
    enginesRef.current = [];
  }, []);

  useEffect(() => stopEngine, [stopEngine]);

  const openReview = useCallback((review: GameReview) => {
    window.scrollTo(0, 0);
    setPhase({ kind: "review", review });
    setPly(0);
    setPreviewAt(null);
    setTab("summary");
    setShareUrl(null);
    // Put the game in the address bar, so the page itself is the share link.
    encodeShare(review.game, presetOf(review.depth)).then(
      (code) => {
        history.replaceState(null, "", `${location.pathname}${location.search}#${code}`);
        setShareUrl(location.href);
      },
      () => undefined, // no link; the review still works
    );
  }, []);

  /** Re-grade a stored review: grading code or the opening book may have changed since it was saved. */
  const openSaved = useCallback(
    async (r: GameReview) => {
      await loadOpenings();
      openReview(reviewGame(r.game, r.positions, r.depth));
    },
    [openReview],
  );

  const start = useCallback(
    async (pgn: string, preset: DepthPreset) => {
      let game: ParsedGame;
      try {
        game = parsePgn(pgn);
      } catch (e) {
        setPhase({ kind: "import", error: e instanceof PgnError ? e.message : "This PGN could not be read." });
        return;
      }
      stopEngine();
      const abort = new AbortController();
      abortRef.current = abort;
      setFlipped(false);
      setPly(0);
      const count = engineCount();
      setPhase({ kind: "analyzing", game, positions: [], done: 0, engines: count });

      try {
        // Several single-threaded engines, each in its own worker.
        const engines = Array.from({ length: count }, () => new Engine());
        enginesRef.current = engines;
        const review = await analyzeGame(
          game,
          preset,
          engines,
          (p) => {
            if (abort.signal.aborted) return;
            setPhase({ kind: "analyzing", game, positions: p.positions, done: p.done, engines: count });
            setPly(p.last);
          },
          abort.signal,
        );
        stopEngine();
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(review));
          setSaved(review);
        } catch {
          // Storage full or blocked; the review still works for this visit.
        }
        openReview(review);
      } catch (e) {
        if (abort.signal.aborted) return;
        stopEngine();
        const msg = e instanceof Error ? e.message : String(e);
        setPhase({ kind: "import", error: `Analysis stopped: ${msg} Reload the page and try again.` });
      }
    },
    [openReview, stopEngine],
  );

  const cancel = () => {
    stopEngine();
    clearHash();
    setShareUrl(null);
    setPhase({ kind: "import" });
  };

  // On load: open a shared link (#g=...), or offer the last finished review.
  useEffect(() => {
    let last: GameReview | null = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) last = JSON.parse(raw) as GameReview;
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading browser storage once on mount
    setSaved(last);

    const openLink = async () => {
      if (!/^#(m|g=)/.test(location.hash)) return;
      const shared = await decodeShare(location.hash);
      if (!shared) {
        stopEngine();
        clearHash();
        setPhase({ kind: "import", error: "This share link is incomplete or damaged. Ask for the link again, or paste the game's PGN." });
        return;
      }
      // The same game at the same depth was already reviewed here: no need to run the engine again.
      if (last && presetOf(last.depth) === shared.preset && sharePgn(last.game) === shared.pgn) {
        void openSaved(last);
      } else {
        void start(shared.pgn, shared.preset);
      }
    };
    void openLink();
    // A link pasted into the address bar of an open tab changes only the hash.
    const onHash = () => void openLink();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [openSaved, start, stopEngine]);

  const total = phase.kind === "review" ? phase.review.game.moves.length : phase.kind === "analyzing" ? phase.game.moves.length : 0;

  const seek = useCallback(
    (p: number) => {
      setPly(Math.max(0, Math.min(total, p)));
      setPreviewAt(null);
      setTab("moves");
    },
    [total],
  );

  const review = phase.kind === "review" ? phase.review : null;
  const line = useMemo(() => (review ? bestLineFor(review, ply) : []), [review, ply]);
  const preview = previewAt && previewAt.ply === ply && previewAt.index < line.length ? previewAt.index : null;
  const setPreview = useCallback((index: number | null) => setPreviewAt(index === null ? null : { ply, index }), [ply]);

  // Keyboard: arrows step (through the engine line while it is shown), Home/End jump, F flips, Escape leaves the line.
  useEffect(() => {
    if (phase.kind !== "review") return;
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof Element && e.target.closest("input, textarea, select");
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (preview !== null && e.key === "ArrowRight") setPreview(Math.min(preview + 1, line.length - 1));
      else if (preview !== null && e.key === "ArrowLeft") setPreview(preview > 0 ? preview - 1 : null);
      else if (preview !== null && e.key === "Escape") setPreview(null);
      else if (e.key === "ArrowRight") seek(ply + 1);
      else if (e.key === "ArrowLeft") seek(ply - 1);
      else if (e.key === "Home") seek(0);
      else if (e.key === "End") seek(total);
      else if (e.key === "f" || e.key === "F") setFlipped((f) => !f);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase.kind, ply, total, seek, preview, line.length, setPreview]);

  return (
    <div className="app">
      <header className="topbar">
        <button type="button" className="wordmark" onClick={cancel} aria-label="Afterplay, back to the start screen">
          Afterplay
        </button>
        {phase.kind !== "import" && (
          <button type="button" className="btn btn-quiet" onClick={cancel}>
            Review another game
          </button>
        )}
      </header>

      <main className="main">
        {phase.kind === "import" && (
          <ImportPanel
            onAnalyze={start}
            error={phase.error}
            resume={
              saved
                ? { title: `${saved.game.white} vs ${saved.game.black}`, onResume: () => void openSaved(saved) }
                : undefined
            }
          />
        )}

        {phase.kind === "analyzing" && (
          <ReviewLayout
            game={phase.game}
            positions={phase.positions}
            ply={ply}
            flipped={flipped}
            setFlipped={setFlipped}
            seek={() => undefined}
            controlsDisabled
          >
            <section className="panel-card analyzing" aria-live="polite">
              <h1 className="panel-title">Analyzing the game</h1>
              <p className="muted">
                {phase.done} of {phase.game.moves.length + 1} positions analyzed
                {phase.engines > 1 ? `, ${phase.engines} engines in parallel` : ""}
              </p>
              <div
                className="progress"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={phase.game.moves.length + 1}
                aria-valuenow={phase.done}
                aria-label="Analysis progress"
              >
                <div className="progress-fill" style={{ width: `${(phase.done / (phase.game.moves.length + 1)) * 100}%` }} />
              </div>
              <p className="fineprint">Stockfish is running on this device. Keep this tab open until it finishes.</p>
              <button type="button" className="btn btn-plain" onClick={cancel}>
                Cancel analysis
              </button>
            </section>
          </ReviewLayout>
        )}

        {phase.kind === "review" && (
          <ReviewLayout
            game={phase.review.game}
            positions={phase.review.positions}
            review={phase.review}
            ply={ply}
            flipped={flipped}
            setFlipped={setFlipped}
            seek={seek}
            preview={
              preview !== null
                ? { move: line[preview], score: phase.review.positions[ply - 1]?.lines[0]?.score, onExit: () => setPreview(null) }
                : undefined
            }
          >
            <div className="panel-head">
              <div className="panel-head-row">
                <h1 className="panel-title">Game review</h1>
                <ShareButton url={shareUrl} />
              </div>
              {phase.review.opening && <p className="muted panel-opening">{phase.review.opening}</p>}
            </div>
            <CoachCard review={phase.review} ply={ply} line={line} preview={preview} onPreview={setPreview} />
            <EvalGraph
              positions={phase.review.positions}
              total={phase.review.positions.length}
              classes={phase.review.moves.map((m) => m.classification)}
              ply={ply}
              onSeek={seek}
            />
            <div className="segmented" role="group" aria-label="Panel view">
              <button type="button" className="segmented-item" aria-pressed={tab === "summary"} onClick={() => setTab("summary")}>
                Summary
              </button>
              <button type="button" className="segmented-item" aria-pressed={tab === "moves"} onClick={() => setTab("moves")}>
                Moves
              </button>
            </div>
            <div className="panel-scroll">
            {tab === "summary" ? (
              <>
                <Summary
                  review={phase.review}
                  onJump={(cls: Classification, color) => {
                    const i = phase.review.moves.findIndex((m, idx) => m.classification === cls && phase.review.game.moves[idx].color === color);
                    if (i >= 0) seek(i + 1);
                  }}
                />
                <button type="button" className="btn btn-primary btn-block" onClick={() => seek(Math.max(ply, 1))}>
                  {ply > 0 ? "Back to the moves" : "Start the move-by-move review"}
                </button>
              </>
            ) : (
              <MoveList moves={phase.review.game.moves} reviews={phase.review.moves} ply={ply} onSeek={seek} />
            )}
            </div>
          </ReviewLayout>
        )}
      </main>

      <footer className="footer">
        <p>
          Analysis by{" "}
          <a href="https://github.com/nmrugg/stockfish.js" target="_blank" rel="noreferrer">
            Stockfish.js
          </a>{" "}
          (GPLv3, <a href="/stockfish/COPYING.txt">license</a>). Move grades and accuracy use the{" "}
          <a href="https://lichess.org/page/accuracy" target="_blank" rel="noreferrer">
            Lichess accuracy formula
          </a>
          ; they will differ slightly from other sites.
        </p>
      </footer>
    </div>
  );
}

function ReviewLayout({
  game,
  positions,
  review,
  ply,
  flipped,
  setFlipped,
  seek,
  controlsDisabled,
  preview,
  children,
}: {
  game: ParsedGame;
  positions: (PositionEval | undefined)[];
  review?: GameReview;
  ply: number;
  flipped: boolean;
  setFlipped: (f: (v: boolean) => boolean) => void;
  seek: (p: number) => void;
  controlsDisabled?: boolean;
  preview?: { move: LineMove; score?: Score; onExit: () => void };
  children: React.ReactNode;
}) {
  const total = game.moves.length;
  const move = ply > 0 ? game.moves[ply - 1] : undefined;
  const r = review && ply > 0 ? review.moves[ply - 1] : undefined;
  const showArrow = !preview && r && r.bestUci && !["best", "book", "brilliant", "great"].includes(r.classification);
  const fen = preview ? preview.move.fen : move ? move.fenAfter : game.startFen;
  const label = preview
    ? `Engine line, board after ${preview.move.san}`
    : move
      ? `Board after ${Math.ceil(ply / 2)}${move.color === "w" ? "." : "..."} ${move.san}`
      : "Starting position";

  const top = flipped ? "w" : "b";
  const bottom = flipped ? "b" : "w";

  return (
    <div className="review">
      <div className="board-col">
        <PlayerStrip game={game} color={top} review={review} />
        <div className="board-wrap">
          <EvalBar score={preview ? (preview.score ?? positions[ply]?.score) : positions[ply]?.score} flipped={flipped} />
          <Board
            fen={fen}
            flipped={flipped}
            lastMove={preview ? { from: preview.move.from, to: preview.move.to } : move ? { from: move.from, to: move.to } : undefined}
            cls={preview ? undefined : r?.classification}
            arrow={showArrow ? { from: r.bestUci!.slice(0, 2), to: r.bestUci!.slice(2, 4) } : undefined}
            label={label}
          />
        </div>
        <PlayerStrip game={game} color={bottom} review={review} />
        {preview && (
          <p className="preview-note" role="status">
            Showing the engine&apos;s line, not the game.
            <button type="button" className="btn btn-quiet" onClick={preview.onExit}>
              Back to the game
            </button>
          </p>
        )}
        <nav className="controls" aria-label="Move navigation">
          <IconButton label="First move" disabled={controlsDisabled || ply === 0} onClick={() => seek(0)} d="M6 5v14M18 6l-8 6 8 6z" />
          <IconButton label="Previous move" disabled={controlsDisabled || ply === 0} onClick={() => seek(ply - 1)} d="M15 6l-7 6 7 6" stroke />
          <IconButton label="Next move" disabled={controlsDisabled || ply === total} onClick={() => seek(ply + 1)} d="M9 6l7 6-7 6" stroke />
          <IconButton label="Last move" disabled={controlsDisabled || ply === total} onClick={() => seek(total)} d="M18 5v14M6 6l8 6-8 6z" />
          <IconButton label="Flip board" onClick={() => setFlipped((f) => !f)} d="M7 4v14m0 0l-3-3m3 3l3-3M17 20V6m0 0l-3 3m3-3l3 3" stroke />
        </nav>
        {!controlsDisabled && <p className="fineprint kbd-hint">Keys: ← → to step, Home and End to jump, F to flip.</p>}
      </div>
      <aside className="panel" aria-label="Review">
        {children}
      </aside>
    </div>
  );
}

/** Copies the review's address, which carries the whole game, so no server stores anything. */
function ShareButton({ url }: { url: string | null }) {
  const [status, setStatus] = useState<"idle" | "copied" | "manual">("idle");
  const [shownFor, setShownFor] = useState(url);
  if (shownFor !== url) {
    setShownFor(url);
    setStatus("idle");
  }
  if (!url) return null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      setStatus("manual"); // clipboard blocked: show the link to copy by hand
    }
  };
  return (
    <>
      <button type="button" className="btn btn-quiet share-btn" onClick={copy} title="The link holds the game; whoever opens it gets the same review">
        {status === "copied" ? "Link copied" : "Copy link"}
      </button>
      <span className="sr-only" aria-live="polite">
        {status === "copied" ? "Review link copied to the clipboard" : ""}
      </span>
      {status === "manual" && (
        <input
          className="share-fallback"
          readOnly
          value={url}
          aria-label="Review link"
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
    </>
  );
}

function PlayerStrip({ game, color, review }: { game: ParsedGame; color: "w" | "b"; review?: GameReview }) {
  const name = color === "w" ? game.white : game.black;
  const elo = color === "w" ? game.whiteElo : game.blackElo;
  return (
    <div className="player">
      <span className={`player-swatch ${color === "w" ? "player-swatch-w" : "player-swatch-b"}`} aria-hidden="true" />
      <span className="player-name">{name}</span>
      {elo && <span className="muted">({elo})</span>}
      {review && (
        <span className="player-acc" title="Accuracy">
          {review.accuracy[color].toFixed(1)}
          <span className="sr-only"> accuracy</span>
        </span>
      )}
    </div>
  );
}

function IconButton({ label, onClick, disabled, d, stroke }: { label: string; onClick: () => void; disabled?: boolean; d: string; stroke?: boolean }) {
  return (
    <button type="button" className="icon-btn" aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path
          d={d}
          fill={stroke ? "none" : "currentColor"}
          stroke="currentColor"
          strokeWidth={stroke ? 2.2 : 2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
