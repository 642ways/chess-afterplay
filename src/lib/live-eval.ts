import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { terminalScore } from "./analyze";
import { Engine } from "./engine";
import type { Score } from "./types";

/*
 * Live evaluation for positions on the board: one engine, one position at a time.
 * Moving on stops the search for the old position; finished results are kept, so
 * stepping back to a position shows its score at once.
 */

export interface LiveLine {
  score: Score;
  pv: string[]; // UCI
}

export interface LiveEval {
  fen: string;
  score: Score; // of the best line
  pv: string[]; // UCI, best line from this position
  lines: LiveLine[]; // best first; more than one when asked for several
  depth: number;
  done: boolean; // false while the search is still deepening
}

export interface LiveOptions {
  multiPv: number; // how many lines
  depth: number;
  maxMs: number;
}

/** Trying moves in a review, and Retry: one line, quick. */
export const QUICK: LiveOptions = { multiPv: 1, depth: 20, maxMs: 8000 };

// Results by search (options and position). Module-level: a position is the same position in any review.
const finished = new Map<string, LiveEval>();
// The deepest result of searches that were cut short (you played on before they finished).
const partial = new Map<string, LiveEval>();

const SHOW_MS = 100; // the engine reports many times a second: more than anyone can read, and each one redraws the page

const keyOf = (fen: string, o: LiveOptions) => `${o.multiPv}/${o.depth}/${o.maxMs} ${fen}`;

/** The best quick result for a position: finished, or a cut-short search that got deep enough to trust. */
export function knownEval(fen: string): LiveEval | undefined {
  const k = keyOf(fen, QUICK);
  const p = partial.get(k);
  return finished.get(k) ?? (p && p.depth >= 10 ? p : undefined);
}

/** A finished search for a position, if there was one with these options. */
export const finishedEval = (fen: string, opts: LiveOptions): LiveEval | undefined => finished.get(keyOf(fen, opts));

export function useLiveEval(fen: string | null, opts: LiveOptions = QUICK): { result: LiveEval | null; failed: boolean } {
  const [streamed, setStreamed] = useState<{ key: string; r: LiveEval } | null>(null);
  const [failed, setFailed] = useState(false);
  const engine = useRef<Engine | null>(null);
  const wanted = useRef<{ fen: string; opts: LiveOptions; key: string } | null>(null);
  const busy = useRef(false);
  const stops = useRef(0); // bumped on every stop, so an interrupted search isn't stored as finished

  const { multiPv, depth, maxMs } = opts;
  const key = fen ? keyOf(fen, { multiPv, depth, maxMs }) : null;
  const over = useMemo(() => (fen ? terminalScore(fen) : null), [fen]);

  const stop = () => {
    stops.current++;
    engine.current?.stop();
  };

  const pump = useCallback(async () => {
    busy.current = true;
    try {
      if (!engine.current) {
        // Loading takes a moment, and what is wanted can change meanwhile, so that is read after it.
        engine.current = new Engine();
        await engine.current.newGame();
      }
      for (;;) {
        const w = wanted.current;
        if (!w || finished.has(w.key) || terminalScore(w.fen)) break;
        const before = stops.current;
        const toLive = (ls: { score: Score; pv: string[]; depth: number }[], done: boolean): LiveEval => ({
          fen: w.fen,
          score: ls[0].score,
          pv: ls[0].pv,
          lines: ls.map((l) => ({ score: l.score, pv: l.pv })),
          depth: ls[0].depth,
          done,
        });
        let newest: LiveEval | undefined;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const show = () => {
          timer = undefined;
          if (wanted.current?.key === w.key) setStreamed({ key: w.key, r: newest! });
        };
        const lines = await engine.current!.analyze(w.fen, {
          ...w.opts,
          onUpdate: (ls) => {
            if (!ls[0]) return;
            newest = toLive(ls, false);
            if ((partial.get(w.key)?.depth ?? -1) <= newest.depth) partial.set(w.key, newest);
            timer ??= setTimeout(show, SHOW_MS);
          },
        });
        clearTimeout(timer);
        if (stops.current === before && lines[0]) {
          const r = toLive(lines, true);
          finished.set(w.key, r);
          setStreamed({ key: w.key, r });
        }
      }
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    wanted.current = fen && key ? { fen, opts: { multiPv, depth, maxMs }, key } : null;
    if (!fen || !key || finished.has(key) || terminalScore(fen)) {
      if (busy.current) stop(); // nothing to search here; free the CPU
      return;
    }
    if (busy.current) stop(); // the running loop picks up the new position
    else void pump();
  }, [fen, key, multiPv, depth, maxMs, pump]);

  useEffect(
    () => () => {
      engine.current?.terminate();
      engine.current = null;
      busy.current = false;
    },
    [],
  );

  if (!fen || !key) return { result: null, failed };
  if (over) return { result: { fen, score: over, pv: [], lines: [], depth: 0, done: true }, failed };
  const result = finished.get(key) ?? (streamed?.key === key ? streamed.r : null);
  return { result, failed };
}
