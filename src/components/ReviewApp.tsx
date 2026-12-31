"use client";

import { Chess } from "chess.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { analyzeGame, DEPTHS, engineCount, type DepthPreset } from "@/lib/analyze";
import { BOARD_PATH, boardUrl } from "@/lib/board-url";
import { baseClass, reviewGame, reviewSoFar } from "@/lib/classify";
import { Engine } from "@/lib/engine";
import { knownEval, useLiveEval } from "@/lib/live-eval";
import { loadOpenings } from "@/lib/openings";
import { parsePgn, PgnError, uciToSan } from "@/lib/pgn";
import { winFor } from "@/lib/score";
import { myNames, yourColor } from "@/lib/me";
import { judgeAttempt, nextMistake, retryPlies, type Outcome } from "@/lib/retry";
import { addReview, findReview, loadReviews, REVIEWS_KEY, storeReviews } from "@/lib/saved-reviews";
import { SAVED } from "@/lib/stored";
import { useSynced } from "@/lib/sync-link";
import { accuracyText, colorName } from "@/lib/score";
import { checkPosition, START_FEN } from "@/lib/position";
import { decodeShare, encodeShare } from "@/lib/share";
import { unpackGame } from "@/lib/share-codec";
import { shortOf } from "@/lib/short-review";
import { showBoard } from "@/lib/show";
import type { Classification, Color, GameReview, ParsedGame, PositionEval, Score } from "@/lib/types";
import { isTyping } from "@/lib/typing";
import { AnalysisBoard, type BoardStart } from "./AnalysisBoard";
import { Board } from "./Board";
import { BoardNotes, DrawTools } from "./BoardNotes";
import { bestLineFor, CoachCard } from "./CoachCard";
import { ExploreCard, type Exploration, type TryGrade, type TryMove } from "./ExploreCard";
import { EvalBar } from "./EvalBar";
import { EvalGraph } from "./EvalGraph";
import { IconButton } from "./IconButton";
import { ImportPanel } from "./ImportPanel";
import { MoveList } from "./MoveList";
import { RetryCard, RetryStart, type RetryState } from "./RetryCard";
import { MiddlegameCard } from "./MiddlegameCard";
import { ShortCard } from "./ShortCard";
import { Summary, TakeawayCard } from "./Summary";
import { BoardHelp, evalOf, helpShown, inDanger, planArrow, theirArrow, useBoardHelp, type BoardHelpState, type Tried } from "./BoardHelp";
import { TakenPieces } from "./TakenPieces";
import { Topbar } from "./Topbar";

/** The preset a review was run at, from its depth. */
function presetOf(depth: number): DepthPreset {
  return (Object.keys(DEPTHS) as DepthPreset[]).find((k) => DEPTHS[k].depth === depth) ?? "standard";
}

function clearHash() {
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
}

const onBoardPath = () => location.pathname.replace(/\/$/, "") === BOARD_PATH;

/** Leaving the analysis board: a new history entry, so Back returns to it. */
function leaveBoardPath() {
  if (onBoardPath()) history.pushState(null, "", "/");
}

function readSaved(): GameReview[] {
  try {
    return loadReviews(localStorage);
  } catch {
    return []; // storage blocked
  }
}

/** What the board shows instead of the game position: the engine's line, or moves you are trying. */
interface BoardView {
  fen: string;
  lastMove?: { from: string; to: string };
  cls?: Classification;
  arrow?: { from: string; to: string };
  score?: Score;
  hint?: string;
  label: string;
  note: string;
  onExit: () => void;
}

interface Nav {
  prev: () => void;
  next: () => void;
  canPrev: boolean;
  canNext: boolean;
  canJump: boolean; // to another place in the game
}

type Phase =
  | { kind: "import"; error?: string }
  // busy: positions done, while the engines still run. The review then holds the moves graded so far.
  | { kind: "review"; review: GameReview; busy?: { done: number; total: number } }
  // The analysis board; "from" is the review it was opened from, to go back to.
  | { kind: "board"; id: number; start: BoardStart; from?: { review: GameReview; ply: number } };

const START_BOARD: BoardStart = { fen: START_FEN, sans: [], index: 0 };

/** The whole app. On /analysis it starts on the analysis board (the address then says which position). */
export function ReviewApp({ board = false }: { board?: boolean }) {
  const [phase, setPhase] = useState<Phase>(board ? { kind: "board", id: 0, start: START_BOARD } : { kind: "import" });
  const [ply, setPly] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [tab, setTab] = useState<"summary" | "moves">("summary");
  const [saved, setSaved] = useState<GameReview[]>([]);
  // Which move of the engine's best line the board shows, tied to the ply it belongs to,
  // so stepping to another move drops it without an effect.
  const [previewAt, setPreviewAt] = useState<{ ply: number; index: number } | null>(null);
  // Moves you try on the board, branching from one game move (dropped when you step to another).
  const [explore, setExplore] = useState<Exploration | null>(null);
  // Retry mode: find better moves at a player's mistakes, one position at a time.
  const [retry, setRetry] = useState<RetryState | null>(null);
  // The short review: which moment is on show. Any other step through the game ends it.
  const [short, setShort] = useState<{ side: Color; at: number } | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const enginesRef = useRef<Engine[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  // Where you were when you opened the analysis board from a review, for the browser's Back.
  const leftRef = useRef<{ review: GameReview; ply: number; flipped: boolean; hash: string } | null>(null);
  const pushedRef = useRef(false); // the review has its own history entry, with the home page before it

  const stopEngine = useCallback(() => {
    abortRef.current?.abort();
    enginesRef.current.forEach((e) => e.terminate());
    enginesRef.current = [];
  }, []);

  useSynced(useCallback(() => setSaved(readSaved()), [])); // reviews made on your other devices
  useEffect(() => stopEngine, [stopEngine]);

  /** Show a review from the given move. Pass busy when the engines have yet to grade it. */
  const showReview = useCallback((review: GameReview, atPly: number, busy?: { done: number; total: number }) => {
    if (onBoardPath()) leaveBoardPath();
    else if (!location.hash) {
      // Opened from the home page: Back returns there instead of leaving the site.
      history.pushState(null, "", location.pathname + location.search);
      pushedRef.current = true;
    }
    window.scrollTo(0, 0);
    setPhase({ kind: "review", review, busy });
    setPly(atPly);
    setPreviewAt(null);
    setExplore(null);
    setRetry(null);
    setShort(null);
    setTab(atPly > 0 ? "moves" : "summary");
    setShareUrl(null);
  }, []);

  /** Put the game in the address bar, so the page itself is the share link. */
  const publishLink = useCallback((review: GameReview, signal?: AbortSignal) => {
    encodeShare(review.game, presetOf(review.depth)).then(
      (code) => {
        if (signal?.aborted) return; // left the review in the meantime
        history.replaceState(null, "", `${location.pathname}${location.search}#${code}`);
        setShareUrl(location.href);
      },
      () => undefined, // no link; the review still works
    );
  }, []);

  const openReview = useCallback(
    (review: GameReview, atPly = 0) => {
      showReview(review, atPly);
      publishLink(review);
    },
    [showReview, publishLink],
  );

  /** Re-grade a stored review: grading code or the opening book may have changed since it was saved. */
  const openSaved = useCallback(
    async (r: GameReview) => {
      stopEngine();
      const abort = new AbortController();
      abortRef.current = abort;
      try {
        await loadOpenings();
      } catch (e) {
        if (!abort.signal.aborted) setPhase({ kind: "import", error: (e as Error).message }); // offline
        return;
      }
      if (abort.signal.aborted) return; // you opened something else meanwhile
      setFlipped(yourColor(r.game, myNames()) === "b");
      openReview(reviewGame(r.game, r.positions, r.depth));
    },
    [openReview, stopEngine],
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
      // Reviewed here before, and at least as deep: no need to run the engine again.
      const done = findReview(readSaved(), game, DEPTHS[preset].depth);
      if (done) return void openSaved(done);
      const abort = new AbortController();
      abortRef.current = abort;
      setFlipped(yourColor(game, myNames()) === "b"); // you at the bottom
      // The review opens at once; moves can be read as their grades come in.
      showReview(reviewSoFar(game, [undefined], DEPTHS[preset].depth), 0, { done: 0, total: game.moves.length + 1 });

      try {
        // Several single-threaded engines, each in its own worker.
        const engines = Array.from({ length: engineCount() }, () => new Engine());
        enginesRef.current = engines;
        const review = await analyzeGame(
          game,
          preset,
          engines,
          (p) => {
            if (abort.signal.aborted) return;
            setPhase({ kind: "review", review: p.review, busy: { done: p.done, total: p.total } });
          },
          abort.signal,
        );
        if (abort.signal.aborted) return;
        // Only the grades are new: the move on show, and anything being tried on it, stay.
        setPhase({ kind: "review", review });
        publishLink(review, abort.signal);
        enginesRef.current.forEach((e) => e.terminate());
        enginesRef.current = [];
        try {
          setSaved(storeReviews(localStorage, addReview(readSaved(), { ...review, at: Date.now() })));
          window.dispatchEvent(new CustomEvent(SAVED, { detail: REVIEWS_KEY }));
        } catch {
          // Storage blocked; the review still works for this visit.
        }
      } catch (e) {
        if (abort.signal.aborted) return;
        stopEngine();
        const msg = e instanceof Error ? e.message : String(e);
        setPhase({ kind: "import", error: `Analysis stopped: ${msg} Reload the page and try again.` });
      }
    },
    [showReview, publishLink, stopEngine, openSaved],
  );

  /** push: a new history entry (opened from the app); otherwise the address already asked for it. */
  const openBoard = useCallback(
    (start: BoardStart, from?: { review: GameReview; ply: number }, push = true) => {
      const url = boardUrl(start.fen, start.sans);
      if (push) history.pushState(null, "", url);
      else history.replaceState(null, "", url);
      pushedRef.current = false;
      stopEngine();
      window.scrollTo(0, 0);
      setShareUrl(null);
      setPhase({ kind: "board", id: Date.now(), start, from });
    },
    [stopEngine],
  );

  const cancel = () => {
    stopEngine();
    if (onBoardPath()) leaveBoardPath();
    else if (pushedRef.current) history.back();
    else clearHash();
    pushedRef.current = false;
    window.scrollTo(0, 0);
    setShareUrl(null);
    setPhase({ kind: "import" });
  };

  // On load, and on Back and Forward: show what the address asks for.
  //   /analysis[#code] or /analysis?fen=...  the analysis board
  //   /#m... (or the older #g=...)             a review link
  //   /#b...                                   an older board link, moved to /analysis
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading browser storage once on mount
    setSaved(readSaved());

    const route = async (initial: boolean) => {
      if (location.hash.startsWith("#b") && !onBoardPath()) {
        history.replaceState(null, "", `${BOARD_PATH}#${location.hash.slice(2)}`);
      }
      if (onBoardPath()) {
        const fen = new URLSearchParams(location.search).get("fen");
        const code = location.hash.slice(1);
        if (fen) {
          // Readable links: /analysis?fen=... (spaces may be written as _ or +).
          const r = checkPosition(fen.replace(/_/g, " "));
          if (r.ok) openBoard({ fen: r.fen, sans: [], index: 0 }, undefined, false);
          else {
            history.replaceState(null, "", "/");
            setPhase({ kind: "import", error: `That position can't be analyzed: ${r.error}` });
          }
        } else if (code) {
          try {
            const g = unpackGame(code);
            if (g.startFen && !checkPosition(g.startFen).ok) throw new Error("The engine can't take this position.");
            openBoard({ fen: g.startFen ?? START_FEN, sans: g.sans, index: g.sans.length }, undefined, false);
          } catch {
            history.replaceState(null, "", "/");
            setPhase({ kind: "import", error: "This board link is incomplete or damaged. Ask for the link again." });
          }
        } else if (!initial) {
          openBoard(START_BOARD, undefined, false);
        }
        return;
      }
      if (!/^#(m|g=)/.test(location.hash)) {
        if (!initial) {
          stopEngine();
          setPhase({ kind: "import" });
        }
        return;
      }
      const left = leftRef.current;
      if (!initial && left?.hash === location.hash) {
        stopEngine();
        setFlipped(left.flipped);
        openReview(left.review, left.ply);
        return;
      }
      const shared = await decodeShare(location.hash);
      if (!shared) {
        stopEngine();
        clearHash();
        setPhase({ kind: "import", error: "This share link is incomplete or damaged. Ask for the link again, or paste the game's PGN." });
        return;
      }
      void start(shared.pgn, shared.preset);
    };
    void route(true);
    // Back, Forward, and a link pasted into the address bar of an open tab.
    const onPop = () => {
      pushedRef.current = false;
      void route(false);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [start, stopEngine, openBoard, openReview]);

  // The tab title follows the screen.
  useEffect(() => {
    document.title = phase.kind === "board" ? "Afterplay: analysis board" : "Afterplay: chess game review";
  }, [phase.kind]);

  // Moves you can open: all of them, or while the engines run, the ones graded so far.
  const total = phase.kind === "review" ? phase.review.moves.length : 0;

  const seek = useCallback(
    (p: number) => {
      setPly(Math.max(0, Math.min(total, p)));
      setPreviewAt(null);
      setExplore(null);
      setRetry(null);
      setShort(null);
      setTab("moves");
    },
    [total],
  );

  const review = phase.kind === "review" ? phase.review : null;
  const game = review?.game;
  const you = useMemo(() => (game ? yourColor(game, myNames()) : null), [game]);
  // Yours when we know which side you played, otherwise anyone's.
  const mistakeAt = review ? nextMistake(review.moves, ply, (i) => !you || review.game.moves[i].color === you) : null;
  const toMistake = () => mistakeAt !== null && seek(mistakeAt);
  const seekHere = (p: number) => {
    seek(p);
    showBoard();
  };
  const shortSide: Color = short?.side ?? you ?? (flipped ? "b" : "w");
  const whole = phase.kind === "review" && !phase.busy ? phase.review : null;
  const moments = useMemo(() => (whole ? shortOf(whole, shortSide, shortSide === you) : []), [whole, shortSide, you]);
  const goShort = (at: number) => {
    seekHere(moments[at].ply);
    setShort({ side: shortSide, at });
  };
  // The summary needs the whole game, so until then the panel lists the moves.
  const shownTab = phase.kind === "review" && phase.busy ? "moves" : tab;
  const line = useMemo(() => (review ? bestLineFor(review, ply) : []), [review, ply]);
  const preview = previewAt && previewAt.ply === ply && previewAt.index < line.length ? previewAt.index : null;
  const setPreview = useCallback((index: number | null) => setPreviewAt(index === null ? null : { ply, index }), [ply]);

  // ---- Trying your own moves ----
  const exploring = review && !retry && explore && explore.ply === ply ? explore : null;
  const exploreFen = exploring ? (exploring.index > 0 ? exploring.moves[exploring.index - 1].fen : exploring.baseFen) : null;

  // ---- Retry mode ----
  const retryPly = review && retry && retry.at < retry.queue.length ? retry.queue[retry.at] : null;
  const retryFen = retry?.attempt && !retry.revealed ? retry.attempt.fen : null;

  // One live engine serves both: the position you're trying, or your retry attempt.
  const { result: live, failed: liveFailed } = useLiveEval(exploreFen ?? retryFen);

  const verdict = useMemo(
    () => (review && retryPly && retry?.attempt && !retry.revealed ? judgeAttempt(review, retryPly, retry.attempt.uci, live) : null),
    [review, retryPly, retry, live],
  );

  const startRetry = useCallback(
    (color: Color, plies?: number[]) => {
      if (!review) return;
      const queue = plies ?? retryPlies(review, color);
      if (!queue.length) return;
      setExplore(null);
      setPreviewAt(null);
      setFlipped(color === "b"); // the player to move at the bottom
      setRetry({
        color,
        queue,
        at: 0,
        attempt: null,
        tries: 0,
        hinted: false,
        revealed: false,
        outcomes: [],
        returnPly: retry?.returnPly ?? ply, // "retry the ones you missed" keeps the original place
        returnFlipped: retry?.returnFlipped ?? flipped,
      });
      setPly(queue[0] - 1);
      window.scrollTo(0, 0);
    },
    [review, retry, ply, flipped],
  );

  /** A move (UCI) at the retry position, as a TryMove, or null if illegal. */
  const retryMoveFrom = (uci: string): TryMove | null => {
    if (!review || !retryPly) return null;
    const c = new Chess(review.game.moves[retryPly - 1].fenBefore);
    try {
      const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      return { san: m.san, uci: m.lan, from: m.from, to: m.to, fen: c.fen(), color: m.color };
    } catch {
      return null;
    }
  };

  const onRetryMove = (from: string, to: string, promotion?: string) => {
    const attempt = retryMoveFrom(from + to + (promotion ?? ""));
    if (retry && attempt) setRetry({ ...retry, attempt });
  };

  const retryNext = (outcome?: Outcome) => {
    if (!retry) return;
    const o: Outcome = outcome ?? (retry.revealed ? "revealed" : retry.tries === 0 && !retry.hinted ? "solved" : "helped");
    const at = retry.at + 1;
    setRetry({ ...retry, at, attempt: null, tries: 0, hinted: false, revealed: false, outcomes: [...retry.outcomes, o] });
    if (at < retry.queue.length) setPly(retry.queue[at] - 1);
  };

  const retryReveal = () => {
    const best = review && retryPly ? review.positions[retryPly - 1].lines[0]?.pv[0] : undefined;
    const attempt = best ? retryMoveFrom(best) : null;
    if (retry && attempt) setRetry({ ...retry, revealed: true, attempt });
  };

  const gameFen = review ? (ply > 0 ? review.game.moves[ply - 1].fenAfter : review.game.startFen) : "";
  const boardFen = exploreFen ?? (preview !== null ? line[preview].fen : gameFen);
  // Not while retrying: there it would give the answer away.
  const tried = useMemo<Tried | null>(() => {
    if (!exploring || exploring.index === 0) return null;
    const { baseFen, baseEval, moves, index } = exploring;
    const fenOf = (i: number) => (i > 0 ? moves[i - 1].fen : baseFen);
    const before = baseEval.pv ? { fen: baseFen, score: baseEval.score, lines: [{ score: baseEval.score, pv: baseEval.pv, depth: 0 }] } : undefined;
    const game = review?.game.moves[exploring.ply - 1];
    return {
      fen: fenOf(index - 1),
      uci: moves[index - 1].uci,
      prev: index > 1 ? { fen: fenOf(index - 2), uci: moves[index - 2].uci } : game?.fenAfter === baseFen ? game : undefined,
      before: index > 1 ? evalOf(knownEval(fenOf(index - 1))) : before,
      after: evalOf(live),
    };
  }, [exploring, review, live]);
  const help = useBoardHelp(review && !retry ? boardFen : null, you, tried);

  // The evaluation before the move on show: the review's for the first tried move, live results after that.
  const beforeEval = useMemo(() => {
    if (!exploring || exploring.index === 0) return null;
    if (exploring.index === 1) return exploring.baseEval;
    const k = knownEval(exploring.moves[exploring.index - 2].fen);
    return k ? { score: k.score, best: k.pv[0] } : null;
  }, [exploring, live]); // eslint-disable-line react-hooks/exhaustive-deps -- live: a finished search can fill in knownEval

  const tryGrade = useMemo((): TryGrade | null => {
    if (!exploring || exploring.index === 0 || !beforeEval || !live) return null;
    const m = exploring.moves[exploring.index - 1];
    const playedBest = beforeEval.best === m.uci;
    if (!playedBest && !live.done && live.depth < 12) return null; // too shallow to judge yet
    const loss = Math.max(0, winFor(beforeEval.score, m.color) - winFor(live.score, m.color));
    const fenBefore = exploring.index === 1 ? exploring.baseFen : exploring.moves[exploring.index - 2].fen;
    return {
      cls: baseClass(loss, playedBest),
      bestSan: !playedBest && beforeEval.best ? uciToSan(fenBefore, beforeEval.best) : undefined,
    };
  }, [exploring, beforeEval, live]);

  const exitView = useCallback(() => {
    if (retry) {
      // Back to where the review was before retrying.
      setPly(retry.returnPly);
      setFlipped(retry.returnFlipped);
    }
    setExplore(null);
    setPreviewAt(null);
    setRetry(null);
  }, [retry]);

  /** Adds moves (UCI) to the branch at the position shown, starting one if needed. */
  const playMoves = useCallback(
    (ucis: string[]) => {
      if (!review) return;
      const c = new Chess(boardFen);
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

      // Playing the move that was played in the game just steps the game forward.
      if (!exploring && preview === null && ply < total && played.length === 1 && review.game.moves[ply]?.uci === played[0].uci) {
        seek(ply + 1);
        return;
      }
      if (exploring) {
        const kept = exploring.moves.slice(0, exploring.index);
        const rest = exploring.moves.slice(exploring.index);
        // Replaying the moves already there keeps the rest of the branch.
        const same = played.every((m, i) => rest[i]?.uci === m.uci);
        const moves = same ? exploring.moves : [...kept, ...played];
        setExplore({ ...exploring, moves, index: kept.length + played.length });
        return;
      }
      const pos = review.positions[ply];
      if (!pos) return; // the engines have only just started
      const lineTop = review.positions[ply - 1]?.lines[0];
      const baseEval =
        preview !== null && lineTop
          ? { score: lineTop.score, best: lineTop.pv[preview + 1], pv: lineTop.pv.slice(preview + 1) }
          : { score: pos.score, best: pos.lines[0]?.pv[0], pv: pos.lines[0]?.pv };
      const sans = review.game.moves.map((m) => m.san);
      const before = preview !== null ? [...sans.slice(0, ply - 1), ...line.slice(0, preview + 1).map((m) => m.san)] : sans.slice(0, ply);
      setExplore({ ply, before, baseFen: boardFen, baseEval, moves: played, index: played.length });
      setPreviewAt(null);
    },
    [review, boardFen, exploring, preview, line, ply, total, seek],
  );

  const onBoardMove = useCallback(
    (from: string, to: string, promotion?: string) => playMoves([from + to + (promotion ?? "")]),
    [playMoves],
  );

  // ---- Stepping: through your moves, else the engine line, else the game ----
  const nav: Nav = retry
    ? { prev: () => undefined, next: () => undefined, canPrev: false, canNext: false, canJump: false } // retry positions don't step
    : {
        prev: () => {
          if (exploring) setExplore(exploring.index > 0 ? { ...exploring, index: exploring.index - 1 } : null);
          else if (preview !== null) setPreview(preview > 0 ? preview - 1 : null);
          else seek(ply - 1);
        },
        next: () => {
          if (exploring) {
            if (exploring.index < exploring.moves.length) setExplore({ ...exploring, index: exploring.index + 1 });
          } else if (preview !== null) setPreview(Math.min(preview + 1, line.length - 1));
          else seek(ply + 1);
        },
        canPrev: !!exploring || preview !== null || ply > 0,
        canNext: exploring ? exploring.index < exploring.moves.length : preview !== null ? preview < line.length - 1 : ply < total,
        canJump: true,
      };
  const navRef = useRef(nav);
  const helpRef = useRef(help.toggle);
  const mistakeRef = useRef(toMistake);
  useEffect(() => {
    navRef.current = nav;
    helpRef.current = help.toggle;
    mistakeRef.current = retry ? () => undefined : toMistake;
  });

  // Keyboard: arrows step, N goes to the next mistake, Home/End jump, F flips, Escape goes back to the game.
  useEffect(() => {
    if (phase.kind !== "review") return;
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight") navRef.current.next();
      else if (e.key === "ArrowLeft") navRef.current.prev();
      else if (e.key === "Escape") exitView();
      else if (e.key === "Home" || e.key === "End") {
        if (navRef.current.canJump) seek(e.key === "Home" ? 0 : total);
      }
      else if (e.key === "f" || e.key === "F") setFlipped((f) => !f);
      else if (e.key === "t" || e.key === "T") helpRef.current("threat");
      else if (e.key === "n" || e.key === "N") mistakeRef.current();
      else if (e.key === "p" || e.key === "P") helpRef.current("plan");
      else if (e.key === "x" || e.key === "X") helpRef.current("danger");
      else if (e.key === "w" || e.key === "W") helpRef.current("why");
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase.kind, total, seek, exitView]);

  /** The analysis board at the position shown: the game's moves, the engine's line, or the moves you are trying. */
  const openBoardHere = () => {
    if (!review) return;
    const gameSans = review.game.moves.map((m) => m.san);
    const [sans, index] = exploring
      ? [[...exploring.before, ...exploring.moves.map((m) => m.san)], exploring.before.length + exploring.index]
      : preview !== null
        ? [[...gameSans.slice(0, ply - 1), ...line.map((m) => m.san)], ply + preview] // the line replaces the move played
        : [gameSans, ply];
    const place = { review, ply, flipped, hash: location.hash };
    leftRef.current = place.hash ? place : null;
    openBoard({ fen: review.game.startFen, sans, index, flipped }, place);
  };

  let view: BoardView | undefined;
  if (retry && review && retryPly) {
    const gm = review.game.moves[retryPly - 1];
    const prev = retryPly > 1 ? review.game.moves[retryPly - 2] : undefined;
    const a = retry.attempt;
    const best = review.positions[retryPly - 1].lines[0]?.pv[0];
    const baseScore = review.positions[retryPly - 1].score;
    view = {
      fen: a ? a.fen : gm.fenBefore,
      lastMove: a ? { from: a.from, to: a.to } : prev && { from: prev.from, to: prev.to },
      cls: retry.revealed ? "best" : (verdict?.cls ?? undefined),
      hint: retry.hinted && !a && best ? best.slice(0, 2) : undefined,
      score: a && !retry.revealed ? (live?.score ?? baseScore) : baseScore,
      label: a
        ? `Retry, board after ${a.san}`
        : `Retry: ${colorName(retry.color)} to move. Find a better move than ${gm.san}`,
      note: "Retry",
      onExit: exitView,
    };
  } else if (exploring) {
    const last = exploring.index > 0 ? exploring.moves[exploring.index - 1] : undefined;
    const best = live?.pv[0];
    view = {
      fen: boardFen,
      lastMove: last && { from: last.from, to: last.to },
      cls: tryGrade?.cls,
      arrow: best ? { from: best.slice(0, 2), to: best.slice(2, 4) } : undefined,
      score: live?.score ?? (exploring.index === 0 ? exploring.baseEval.score : beforeEval?.score),
      label: last ? `Your line, board after ${last.san}` : "Your line, starting position",
      note: "Your own moves",
      onExit: exitView,
    };
  } else if (preview !== null && review) {
    const m = line[preview];
    view = {
      fen: m.fen,
      lastMove: { from: m.from, to: m.to },
      score: review.positions[ply - 1]?.lines[0]?.score ?? review.positions[ply]?.score,
      label: `Engine line, board after ${m.san}`,
      note: "The engine's line",
      onExit: exitView,
    };
  }

  return (
    <div className={`app ${phase.kind === "review" ? "reviewing" : ""}`}>
      <Topbar
        onClose={phase.kind === "review" ? cancel : undefined}
        current={phase.kind === "board" ? "analysis" : "review"} onHome={cancel} onCurrent={phase.kind === "board" ? undefined : cancel} />

      <main className="main">
        {phase.kind === "import" && (
          <ImportPanel
            onAnalyze={start}
            onBoard={() => openBoard(START_BOARD)}
            error={phase.error}
            reviews={saved}
            onOpen={(r) => void openSaved(r)}
          />
        )}

        {phase.kind === "board" && (
          <AnalysisBoard
            key={phase.id}
            start={phase.start}
            onReview={(pgn) => void start(pgn, "standard")}
            backToReview={phase.from ? () => openReview(phase.from!.review, phase.from!.ply) : undefined}
          />
        )}

        {phase.kind === "review" && (
          <ReviewLayout
            game={phase.review.game}
            positions={phase.review.positions}
            review={phase.review}
            busy={!!phase.busy}
            ply={ply}
            flipped={flipped}
            setFlipped={setFlipped}
            seek={seek}
            view={view}
            nav={nav}
            help={retry ? undefined : help}
            you={you}
            onMistake={retry ? undefined : toMistake}
            mistake={{ more: mistakeAt !== null, yours: !!you }}
            onMove={retry ? (retryPly && !retry.attempt && !retry.revealed ? onRetryMove : undefined) : onBoardMove}
          >
            <div className="panel-head">
              <div className="panel-head-row">
                <h1 className="panel-title">Game review</h1>
                {phase.busy && (
                  <button type="button" className="btn btn-quiet share-btn" onClick={cancel}>
                    Cancel
                  </button>
                )}
                <ShareButton url={shareUrl} />
                {!retry && !phase.busy && (
                  <button type="button" className="btn btn-quiet" onClick={openBoardHere} title="Open this position on the analysis board">
                    Analysis board
                  </button>
                )}
              </div>
              {phase.busy ? (
                <div className="panel-progress">
                  <p className="muted">
                    {phase.busy.done} of {phase.busy.total} positions analyzed
                  </p>
                  <div
                    className="progress"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={phase.busy.total}
                    aria-valuenow={phase.busy.done}
                    aria-label="Analysis progress"
                  >
                    <div className="progress-fill" style={{ width: `${(phase.busy.done / phase.busy.total) * 100}%` }} />
                  </div>
                </div>
              ) : (
                phase.review.opening && <p className="muted panel-opening">{phase.review.opening}</p>
              )}
              <span className="sr-only" role="status">
                {phase.busy ? "Analyzing the game. You can read each move as soon as it has a grade." : "The review is complete."}
              </span>
            </div>
            {retry ? (
              <RetryCard
                review={phase.review}
                retry={retry}
                verdict={verdict}
                liveFailed={liveFailed}
                onHint={() => setRetry({ ...retry, hinted: true })}
                onReveal={retryReveal}
                onTryAgain={() => setRetry({ ...retry, attempt: null, tries: retry.tries + 1 })}
                onNext={() => retryNext()}
                onSkip={() => retryNext("skipped")}
                onRestart={(plies) => startRetry(retry.color, plies)}
                onExit={exitView}
              />
            ) : exploring ? (
              <ExploreCard
                explore={exploring}
                live={live}
                failed={liveFailed}
                grade={tryGrade}
                help={help}
                onJump={(index) => setExplore({ ...exploring, index })}
                onPlayLine={playMoves}
              />
            ) : short && moments[short.at] ? (
              <ShortCard
                moments={moments}
                at={short.at}
                fens={[phase.review.game.moves[ply - 1].fenAfter, phase.review.game.moves[ply - 1].fenBefore]}
                best={phase.review.moves[ply - 1].bestSan}
                onGo={goShort}
                onRetry={() => startRetry(shortSide, [ply])}
                onDone={() => {
                  setShort(null);
                  setTab("summary");
                }}
              />
            ) : (
              <CoachCard
                review={phase.review}
                ply={ply}
                line={line}
                preview={preview}
                onPreview={setPreview}
                busy={!!phase.busy}
                short={moments.length ? { count: moments.length, start: () => goShort(0) } : undefined}
                onRetry={() => startRetry(phase.review.game.moves[ply - 1].color, [ply])}
              />
            )}
            {!retry && (
              <>
                <EvalGraph
                  positions={phase.review.positions}
                  total={phase.review.game.moves.length + 1}
                  classes={phase.review.moves.map((m) => m.classification)}
                  ply={ply}
                  onSeek={seekHere}
                />
                <div className="segmented" role="group" aria-label="Panel view">
                  <button
                    type="button"
                    className="segmented-item"
                    aria-pressed={shownTab === "summary"}
                    disabled={!!phase.busy}
                    title={phase.busy ? "Ready when the whole game is analyzed" : undefined}
                    onClick={() => setTab("summary")}
                  >
                    Summary
                  </button>
                  <button type="button" className="segmented-item" aria-pressed={shownTab === "moves"} onClick={() => setTab("moves")}>
                    Moves
                  </button>
                </div>
                <div className="panel-scroll">
                {shownTab === "summary" ? (
                  <>
                    <Summary
                      review={phase.review}
                      onJump={(cls: Classification, color) => {
                        const i = phase.review.moves.findIndex((m, idx) => m.classification === cls && phase.review.game.moves[idx].color === color);
                        if (i >= 0) seekHere(i + 1);
                      }}
                    >
                      {you && <TakeawayCard review={phase.review} you={you} onShow={seekHere} />}
                      {you && (
                        <MiddlegameCard
                          review={phase.review}
                          you={you}
                          onShow={seekHere}
                          onPlan={(m) => {
                            seekHere(m.ply - 1);
                            help.show(m.fen, "plan");
                          }}
                        />
                      )}
                    </Summary>
                    <RetryStart review={phase.review} onStart={(c) => startRetry(c)} />
                    <button type="button" className="btn btn-primary btn-block" onClick={() => seekHere(Math.max(ply, 1))}>
                      {ply > 0 ? "Back to the moves" : "Start the move-by-move review"}
                    </button>
                    <button type="button" className="btn btn-plain btn-block" onClick={cancel}>
                      Review another game
                    </button>
                  </>
                ) : (
                  <MoveList moves={phase.review.game.moves} reviews={phase.review.moves} ply={ply} onSeek={seekHere} />
                )}
                </div>
              </>
            )}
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
  busy,
  ply,
  flipped,
  setFlipped,
  seek,
  view,
  nav,
  help,
  you,
  onMistake,
  mistake,
  onMove,
  children,
}: {
  game: ParsedGame;
  positions: PositionEval[];
  review: GameReview;
  busy: boolean; // still analyzing: the review holds the moves graded so far
  ply: number;
  flipped: boolean;
  setFlipped: (f: (v: boolean) => boolean) => void;
  seek: (p: number) => void;
  view?: BoardView;
  nav: Nav;
  help?: BoardHelpState;
  you: Color | null; // the side you played, when the page knows
  onMistake?: () => void; // goes to the next mistake; not while retrying
  mistake: { more: boolean; yours: boolean };
  onMove?: (from: string, to: string, promotion?: string) => void;
  children: React.ReactNode;
}) {
  const total = review.moves.length;
  const move = ply > 0 ? game.moves[ply - 1] : undefined;
  const r = ply > 0 ? review.moves[ply - 1] : undefined;
  const showArrow = r && r.bestUci && !["best", "book", "brilliant", "great"].includes(r.classification);
  const gameView: Omit<BoardView, "note" | "onExit"> = {
    fen: move ? move.fenAfter : game.startFen,
    lastMove: move ? { from: move.from, to: move.to } : undefined,
    cls: r?.classification,
    arrow: showArrow ? { from: r.bestUci!.slice(0, 2), to: r.bestUci!.slice(2, 4) } : undefined,
    score: positions[ply]?.score,
    label: move ? `Board after ${Math.ceil(ply / 2)}${move.color === "w" ? "." : "..."} ${move.san}` : "Starting position",
  };
  const shown = view ?? gameView;
  // The positions up to the one on the board. A line of its own leaves the game at this move or the one before.
  const path = [game.startFen, ...game.moves.slice(0, view ? Math.max(0, ply - 1) : ply).map((m) => m.fenAfter), shown.fen];

  const top = flipped ? "w" : "b";
  const bottom = flipped ? "b" : "w";

  return (
    <BoardNotes fen={shown.fen} about={helpShown(help)}>
      <div className="review">
        <div className="board-col">
          <PlayerStrip game={game} color={top} path={path} review={busy ? undefined : review} />
          <div className="board-wrap">
            <EvalBar score={shown.score} flipped={flipped} />
            <Board
              fen={shown.fen}
              flipped={flipped}
              lastMove={shown.lastMove}
              cls={shown.cls}
              // The game's green arrow is what should have been played instead: next to a threat or a plan it only confuses.
              arrow={planArrow(help) ?? (help?.open === "why" || (help?.open && !view) ? undefined : shown.arrow)}
              threat={theirArrow(help)}
              danger={inDanger(help)}
              hint={shown.hint}
              label={shown.label}
              onMove={onMove}
            />
          </div>
          <PlayerStrip game={game} color={bottom} path={path} review={busy ? undefined : review}>
            <DrawTools />
          </PlayerStrip>
          {view && (
            <p className="preview-note" role="status">
              {view.note}
              <button type="button" className="btn btn-quiet" onClick={view.onExit}>
                Back to the game
              </button>
            </p>
          )}
          <nav className={`controls ${onMistake ? "" : "controls-idle"}`} aria-label="Move navigation">
            <IconButton label="First move" disabled={!nav.canJump || (ply === 0 && !view)} onClick={() => seek(0)} d="M6 5v14M18 6l-8 6 8 6z" />
            <IconButton label="Previous move" disabled={!nav.canPrev} onClick={nav.prev} d="M15 6l-7 6 7 6" stroke />
            <IconButton label="Next move" disabled={!nav.canNext} onClick={nav.next} d="M9 6l7 6-7 6" stroke />
            <IconButton label="Last move" disabled={!nav.canJump || (ply === total && !view)} onClick={() => seek(total)} d="M18 5v14M6 6l8 6-8 6z" />
            <IconButton label="Flip board" onClick={() => setFlipped((f) => !f)} d="M7 4v14m0 0l-3-3m3 3l3-3M17 20V6m0 0l-3 3m3-3l3 3" stroke />
            {onMistake && (
              <button
                type="button"
                className="btn btn-plain next-mistake"
                disabled={!mistake.more}
                onClick={onMistake}
                title={mistake.more ? `Go to ${mistake.yours ? "your" : "the"} next mistake, miss or blunder (N)` : "No more mistakes after this move"}
              >
                Next mistake
              </button>
            )}
          </nav>
          {help && <BoardHelp state={help} you={you} />}
          <p className="fineprint kbd-hint">Drag a piece to try your own move, or drag with the right mouse button to draw an arrow. Keys: ← → to step, N for the next mistake, Home and End to jump, F to flip, X for what&apos;s in danger, T for the threat, P for a plan, W for what&apos;s wrong with a move you try, D to draw, Esc to go back to the game.</p>
        </div>
        <aside className="panel panel-review" aria-label="Review">
          {children}
        </aside>
      </div>
    </BoardNotes>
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

function PlayerStrip({ game, color, path, review, children }: { game: ParsedGame; color: "w" | "b"; path: string[]; review?: GameReview; children?: React.ReactNode }) {
  const name = color === "w" ? game.white : game.black;
  const elo = color === "w" ? game.whiteElo : game.blackElo;
  return (
    <div className="player">
      <span className={`player-swatch ${color === "w" ? "player-swatch-w" : "player-swatch-b"}`} aria-hidden="true" />
      <span className="player-name">{name}</span>
      {elo && <span className="muted player-more">({elo})</span>}
      <TakenPieces path={path} color={color} />
      {children}
      {review && (
        <span className="player-acc" title="Accuracy">
          {accuracyText(review, color)}
          <span className="sr-only"> accuracy</span>
        </span>
      )}
    </div>
  );
}
