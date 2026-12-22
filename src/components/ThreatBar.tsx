import { useMemo, useState } from "react";
import { useLiveEval, type LiveOptions } from "@/lib/live-eval";
import { passTurn, threatOf, type Threat } from "@/lib/threat";

/** Quick: a threat is something you'd see over the board, not at the end of a deep search. */
const LOOK: LiveOptions = { multiPv: 1, depth: 16, maxMs: 4000 };
const SURE = 12; // the depth from which the answer is worth showing

export interface ThreatState {
  open: boolean;
  toggle: () => void;
  threat: Threat | null; // null while the engine looks
  failed: boolean;
}

/**
 * "What's the threat?" for the position shown. It answers for that position only:
 * after a move it hides again, so you can look for the threat yourself first.
 */
export function useThreat(fen: string | null): ThreatState {
  const [asked, setAsked] = useState<string | null>(null);
  const open = !!fen && asked === fen;
  const passed = useMemo(() => (open ? passTurn(fen) : null), [open, fen]);
  const { result, failed } = useLiveEval(passed, LOOK);
  const threat = useMemo(() => {
    if (!open) return null;
    if (!passed) return threatOf(fen, undefined); // in check, or the game is over
    if (!result || (!result.done && result.depth < SURE)) return null;
    return threatOf(fen, { score: result.score, pv: result.pv, depth: result.depth });
  }, [open, fen, passed, result]);
  return { open, toggle: () => setAsked(open ? null : fen), threat, failed };
}

/** The button under the board, and its answer. */
export function ThreatBar({ state }: { state: ThreatState }) {
  const { open, toggle, threat, failed } = state;
  return (
    <div className="threat">
      <button type="button" className="btn btn-plain btn-small" aria-expanded={open} onClick={toggle} title="What the other side would do with a free move (T)">
        {open ? "Hide the threat" : "What's the threat?"}
      </button>
      <p className={`threat-text ${threat?.real ? "threat-real" : ""}`} role="status">
        {open && (threat?.text ?? (failed ? "The engine didn't start. Reload the page to try again." : "Looking for a threat…"))}
      </p>
    </div>
  );
}
