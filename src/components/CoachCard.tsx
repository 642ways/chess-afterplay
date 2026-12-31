import { pvToLine, uciToSan, type LineMove } from "@/lib/pgn";
import { RETRY_CLASSES } from "@/lib/retry";
import { formatScore } from "@/lib/score";
import type { Classification, GameReview } from "@/lib/types";
import { BoardText } from "./BoardNotes";
import { CLASS_META, ClassIcon } from "./ClassIcon";

export const PHRASE: Record<Classification, string> = {
  brilliant: "is brilliant",
  great: "is a great move",
  best: "is best",
  excellent: "is excellent",
  good: "is good",
  book: "is a book move",
  inaccuracy: "is an inaccuracy",
  mistake: "is a mistake",
  miss: "is a miss",
  blunder: "is a blunder",
};

/** Moves where the engine preferred something else: show what it wanted instead. */
const SHOW_LINE = new Set<Classification>(["excellent", "good", "inaccuracy", "mistake", "miss", "blunder"]);

/** The engine's line from the position before this move, when the move wasn't its choice. */
export function bestLineFor(review: GameReview, ply: number): LineMove[] {
  if (ply === 0) return [];
  const r = review.moves[ply - 1];
  const pv = review.positions[ply - 1]?.lines[0]?.pv;
  if (!r || !pv || !SHOW_LINE.has(r.classification)) return [];
  return pvToLine(review.game.moves[ply - 1].fenBefore, pv, 8);
}

interface Props {
  review: GameReview;
  ply: number;
  line: LineMove[];
  preview: number | null; // index into line being shown on the board
  onPreview: (index: number | null) => void;
  busy?: boolean; // the engines are still running
  onRetry?: () => void; // offered on mistakes, blunders and misses
  short?: { count: number; start: () => void }; // the short review, offered at the start of the game
}

/** What happened on the current move, in one heading and one or two sentences. */
export function CoachCard({ review, ply, line, preview, onPreview, busy, onRetry, short }: Props) {
  // "Back to the game" lives under the board, next to what it changes.
  if (ply === 0) {
    return (
      <section className="coach" aria-live="polite">
        <div className="coach-head">
          <h2 className="coach-title">{busy ? "Analyzing the game…" : "Start of the game"}</h2>
        </div>
        {short && (
          <div className="retry-actions">
            <button type="button" className="btn btn-primary btn-small" onClick={short.start}>
              {short.count === 1 ? "Short review: 1 moment" : `Short review: ${short.count} moments`}
            </button>
          </div>
        )}
        <p className="coach-text">
          {review.opening ? `Opening: ${review.opening}. ` : ""}
          {busy ? "You can already open each move as soon as it has a grade. " : ""}
          Step through the moves, or go straight to the next mistake. A green arrow shows what the engine would have
          played. To try your own idea, move a piece on the board.
        </p>
        <p className="coach-text">
          The number beside each move says who is better: + is White, − is Black. 1.0 is about one pawn, and M3 is
          checkmate in 3 moves.
        </p>
      </section>
    );
  }

  const move = review.game.moves[ply - 1];
  const r = review.moves[ply - 1];
  const meta = CLASS_META[r.classification];
  const score = review.positions[ply].score;
  // The played and the better move belong to the position before; an answer to the move, to the one after.
  const best = review.positions[ply - 1]?.lines[0]?.pv[0];
  const bestSan = best && uciToSan(move.fenBefore, best);
  const lineScore = review.positions[ply - 1]?.lines[0]?.score;

  return (
    <section className="coach" aria-live="polite" style={{ "--tone": meta.color } as React.CSSProperties}>
      <div className="coach-head">
        <ClassIcon cls={r.classification} size={28} />
        <h2 className="coach-title">
          <span className="coach-san">{move.san}</span> {PHRASE[r.classification]}
        </h2>
        <span className="chip" title="Engine evaluation after this move">
          {formatScore(score)}
        </span>
      </div>
      <p className="coach-text">
        <BoardText
          text={r.explanation}
          fens={[move.fenAfter, move.fenBefore]}
          known={{ fen: move.fenBefore, sans: bestSan ? [move.san, bestSan] : [move.san] }}
        />
      </p>
      {onRetry && RETRY_CLASSES.includes(r.classification) && (
        <div className="retry-actions">
          <button type="button" className="btn btn-plain btn-small" onClick={onRetry}>
            Retry this move
          </button>
        </div>
      )}

      {line.length > 0 && (
        <div className="line" aria-live="off">
          <div className="line-head">
            <span className="line-title">Best line</span>
            {lineScore && <span className="line-score">{formatScore(lineScore)}</span>}
          </div>
          <ol className="line-moves" aria-label="Engine's best line. Select a move to show it on the board.">
            {line.map((m, i) => (
              <li key={i}>
                {m.label && <span className="line-num">{m.label}</span>}
                <button
                  type="button"
                  className="line-move"
                  aria-current={preview === i ? "true" : undefined}
                  onClick={() => onPreview(i)}
                >
                  {m.san}
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
