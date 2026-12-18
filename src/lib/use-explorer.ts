import { useEffect, useState } from "react";
import type { ExplorerDb, ExplorerResult } from "./explorer";

// Answers by database and position, for this visit: stepping back and forth is instant.
const cache = new Map<string, ExplorerResult>();

/** How long to wait after a move before asking, so clicking through a line sends one request, not ten. */
const SETTLE_MS = 250;

/**
 * The opening explorer for a position. One request at a time, as Lichess asks:
 * moving on cancels the request for the old position.
 */
export function useExplorer(fen: string | null, db: ExplorerDb | null) {
  const key = fen && db ? `${db} ${fen}` : null;
  const [answer, setAnswer] = useState<{ key: string; error: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [, setLoaded] = useState(0); // re-render when a result lands in the cache

  useEffect(() => {
    if (!key || !fen || !db || cache.has(key)) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/explorer?db=${db}&fen=${encodeURIComponent(fen)}`, { signal: ctrl.signal });
        const body = await res.json();
        if (!res.ok) {
          setAnswer({ key, error: typeof body?.error === "string" ? body.error : "The opening explorer isn't available right now." });
          return;
        }
        cache.set(key, body as ExplorerResult);
        setLoaded((n) => n + 1);
      } catch {
        if (!ctrl.signal.aborted) setAnswer({ key, error: "Couldn't reach the opening explorer. Check your connection." });
      }
    }, SETTLE_MS);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [key, fen, db, attempt]);

  const result = key ? (cache.get(key) ?? null) : null;
  const error = !result && answer?.key === key ? answer.error : null;
  return {
    result,
    error,
    loading: !!key && !result && !error,
    retry: () => {
      setAnswer(null);
      setAttempt((a) => a + 1);
    },
  };
}
