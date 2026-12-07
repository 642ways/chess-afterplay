import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { terminalScore } from "./analyze";
import { Engine } from "./engine";
import type { Score } from "./types";

/*
 * Live evaluation for positions you try on the board: one engine, one position at a
 * time. Moving on stops the search for the old position; finished results are kept,
 * so stepping back to a position shows its score at once.
 */

export interface LiveEval {
  fen: string;
  score: Score;
  pv: string[]; // UCI, best line from this position
  depth: number;
  done: boolean; // false while the search is still deepening
}

const DEPTH = 20;
const MAX_MS = 8000;

// Finished results by position. Module-level: a position is the same position in any review.
const finished = new Map<string, LiveEval>();
// The deepest result of searches that were cut short (you played on before they finished).
const partial = new Map<string, LiveEval>();

/** The best live result for a position: finished, or a cut-short search that got deep enough to trust. */
export function knownEval(fen: string): LiveEval | undefined {
  const p = partial.get(fen);
  return finished.get(fen) ?? (p && p.depth >= 10 ? p : undefined);
}

export function useLiveEval(fen: string | null): { result: LiveEval | null; failed: boolean } {
  const [streamed, setStreamed] = useState<LiveEval | null>(null);
  const [failed, setFailed] = useState(false);
  const engine = useRef<Engine | null>(null);
  const wanted = useRef<string | null>(null);
  const busy = useRef(false);
  const stops = useRef(0); // bumped on every stop, so an interrupted search isn't stored as finished

  const over = useMemo(() => (fen ? terminalScore(fen) : null), [fen]);

  const stop = () => {
    stops.current++;
    engine.current?.stop();
  };

  const pump = useCallback(async () => {
    busy.current = true;
    try {
      engine.current ??= new Engine();
      for (;;) {
        const f = wanted.current;
        if (!f || finished.has(f) || terminalScore(f)) break;
        const before = stops.current;
        const lines = await engine.current.analyze(f, {
          depth: DEPTH,
          multiPv: 1,
          maxMs: MAX_MS,
          onUpdate: (ls) => {
            const top = ls[0];
            if (!top) return;
            const r: LiveEval = { fen: f, score: top.score, pv: top.pv, depth: top.depth, done: false };
            if ((partial.get(f)?.depth ?? -1) <= r.depth) partial.set(f, r);
            if (wanted.current === f) setStreamed(r);
          },
        });
        if (stops.current === before && lines[0]) {
          const r: LiveEval = { fen: f, score: lines[0].score, pv: lines[0].pv, depth: lines[0].depth, done: true };
          finished.set(f, r);
          setStreamed(r);
        }
      }
    } catch {
      setFailed(true);
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    wanted.current = fen;
    if (!fen || finished.has(fen) || terminalScore(fen)) {
      if (busy.current) stop(); // nothing to search here; free the CPU
      return;
    }
    if (busy.current) stop(); // the running loop picks up the new position
    else void pump();
  }, [fen, pump]);

  useEffect(
    () => () => {
      engine.current?.terminate();
      engine.current = null;
      busy.current = false;
    },
    [],
  );

  if (!fen) return { result: null, failed };
  if (over) return { result: { fen, score: over, pv: [], depth: 0, done: true }, failed };
  const result = finished.get(fen) ?? (streamed?.fen === fen ? streamed : null);
  return { result, failed };
}
