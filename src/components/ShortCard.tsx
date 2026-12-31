import type { ShortMoment } from "@/lib/short-review";
import { BoardText } from "./BoardNotes";
import { ClassIcon } from "./ClassIcon";

interface Props {
  moments: ShortMoment[];
  at: number;
  fens: string[]; // the positions after and before the move
  best?: string; // the engine's move, for the text
  onGo: (at: number) => void;
  onRetry: () => void;
  onDone: () => void;
}

/** One moment of the short review. The board shows the move it is about. */
export function ShortCard({ moments, at, fens, best, onGo, onRetry, onDone }: Props) {
  const m = moments[at];
  const last = at === moments.length - 1;
  const played = m.move.replace(/^\d+\.+ /, "");
  return (
    <section className="coach short-review" aria-live="polite" aria-label="Short review">
      <div className="coach-head">
        <ClassIcon cls={m.cls} size={28} />
        <h2 className="coach-title">{m.title}</h2>
        <span className="chip">
          {at + 1} of {moments.length}
        </span>
      </div>
      <p className="coach-text">
        <strong>{m.move}.</strong> <BoardText text={m.text} fens={fens} known={{ fen: fens[1], sans: best ? [played, best] : [played] }} />
      </p>
      <div className="retry-actions">
        {/* Each moment has its own buttons, so a second Enter can't skip one. */}
        <button key={`next ${at}`} type="button" className="btn btn-primary btn-small" onClick={() => (last ? onDone() : onGo(at + 1))}>
          {last ? "Done" : "Next moment"}
        </button>
        {m.retry && (
          <button type="button" className="btn btn-plain btn-small" onClick={onRetry}>
            Find a better move
          </button>
        )}
        {at > 0 && (
          <button type="button" className="btn btn-quiet btn-small" onClick={() => onGo(at - 1)}>
            Back
          </button>
        )}
      </div>
    </section>
  );
}
