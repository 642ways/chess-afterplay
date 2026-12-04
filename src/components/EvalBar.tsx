import { formatScore, whiteWin } from "@/lib/score";
import type { Score } from "@/lib/types";

/** Vertical bar: White's share grows from White's side of the board. */
export function EvalBar({ score, flipped }: { score?: Score; flipped: boolean }) {
  const white = score ? whiteWin(score) : 50;
  const text = score ? formatScore(score) : "";
  const whiteAhead = white >= 50;
  return (
    <div className={`evalbar ${flipped ? "evalbar-flipped" : ""}`} aria-label={score ? `Evaluation ${text}` : "Evaluation pending"} role="img">
      <div className="evalbar-white" style={{ height: `${white}%` }} />
      {score && (
        <span className={`evalbar-text ${whiteAhead ? "evalbar-text-white" : "evalbar-text-black"}`}>
          {text.replace("+", "").replace("−", "")}
        </span>
      )}
    </div>
  );
}
