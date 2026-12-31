import type { LiveEval } from "@/lib/live-eval";
import { pvToLine } from "@/lib/pgn";
import { colorName, describeScore, formatScore } from "@/lib/score";
import type { Classification, Color, Score } from "@/lib/types";
import { WhyNotHelp, type BoardHelpState } from "./BoardHelp";
import { BoardText } from "./BoardNotes";
import { CLASS_META, ClassIcon } from "./ClassIcon";
import { PHRASE } from "./CoachCard";

export interface TryMove {
  san: string;
  uci: string;
  from: string;
  to: string;
  fen: string; // after the move
  color: Color;
}

export interface Exploration {
  ply: number; // the game move it branches from
  before: string[]; // the moves (SAN) that lead to baseFen: the game's, or the game's and then the engine's
  baseFen: string;
  baseEval: { score: Score; best?: string; pv?: string[] }; // the review's evaluation of the starting position, to grade the first move
  moves: TryMove[];
  index: number; // how many of the moves the board shows (0 = the starting position)
}

export interface TryGrade {
  cls: Classification;
  bestSan?: string; // what the engine wanted instead, when it wasn't this move
}

interface Props {
  explore: Exploration;
  live: LiveEval | null;
  failed: boolean;
  grade: TryGrade | null;
  help: BoardHelpState; // for "Why not?"
  onJump: (index: number) => void;
  onPlayLine: (uci: string[]) => void;
}

/** Your own moves from a game position, graded and evaluated as you play them. */
export function ExploreCard({ explore, live, failed, grade, help, onJump, onPlayLine }: Props) {
  const fen = explore.index > 0 ? explore.moves[explore.index - 1].fen : explore.baseFen;
  const last = explore.index > 0 ? explore.moves[explore.index - 1] : undefined;
  const meta = grade ? CLASS_META[grade.cls] : undefined;
  const line = live && live.pv.length ? pvToLine(fen, live.pv, 6) : [];
  const toMove: Color = fen.split(" ")[1] === "b" ? "b" : "w";

  let text: string;
  if (failed) text = "Live evaluation isn't available: the engine didn't start. Reload the page to try again.";
  else if (!last) text = "Drag a piece to try a move from here. The engine evaluates every position as you play.";
  else if (!live) text = "Evaluating…";
  else if (live.score.kind === "over") text = live.score.result === "1/2-1/2" ? "The game is drawn here." : `Checkmate. ${colorName(last.color)} wins.`;
  else {
    text = `The position is ${describeScore(live.score, last.color)}.`;
    if (grade?.bestSan) text += ` The engine preferred ${grade.bestSan}.`;
  }

  return (
    <section
      className="coach"
      aria-live="polite"
      aria-label="Your moves"
      style={meta ? ({ "--tone": meta.color } as React.CSSProperties) : undefined}
    >
      <div className="coach-head">
        {grade && <ClassIcon cls={grade.cls} size={28} />}
        <h2 className="coach-title">
          {last ? (
            <>
              <span className="coach-san">{last.san}</span> {grade ? PHRASE[grade.cls] : ""}
            </>
          ) : (
            "Try your own moves"
          )}
        </h2>
        <span className="chip" aria-live="off" title={live ? `Engine evaluation, depth ${live.depth}` : "Engine evaluation"}>
          {live ? formatScore(live.score) : "…"}
        </span>
      </div>
      <p className="coach-text">
        <BoardText text={text} fens={[explore.index > 1 ? explore.moves[explore.index - 2].fen : explore.baseFen]} />
      </p>
      {live?.score.kind !== "over" && <WhyNotHelp state={help} />}

      {explore.moves.length > 0 && (
        <div className="line" aria-live="off">
          <div className="line-head">
            <span className="line-title">Your moves</span>
          </div>
          <ol className="line-moves" aria-label="Your moves. Select one to go back to it.">
            {explore.moves.map((m, i) => (
              <li key={i}>
                {moveNumber(i === 0 ? explore.baseFen : explore.moves[i - 1].fen, i === 0) && (
                  <span className="line-num">{moveNumber(i === 0 ? explore.baseFen : explore.moves[i - 1].fen, i === 0)}</span>
                )}
                <button
                  type="button"
                  className="line-move"
                  aria-current={explore.index === i + 1 ? "true" : undefined}
                  onClick={() => onJump(i + 1)}
                >
                  {m.san}
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}

      {line.length > 0 && (
        <div className="line" aria-live="off">
          <div className="line-head">
            <span className="line-title">Engine&apos;s line for {colorName(toMove)}</span>
            {live && <span className="line-score">depth {live.depth}{live.done ? "" : ", thinking"}</span>}
          </div>
          <ol className="line-moves" aria-label="Engine's line from here. Select a move to play the line up to it.">
            {line.map((m, i) => (
              <li key={i}>
                {m.label && <span className="line-num">{m.label}</span>}
                <button type="button" className="line-move" onClick={() => onPlayLine(live!.pv.slice(0, i + 1))}>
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

/** "12." before a White move, "12..." before Black's first move in a list, else nothing. */
export function moveNumber(fenBefore: string, first: boolean): string {
  const [, turn, , , , num] = fenBefore.split(" ");
  if (turn === "w") return `${num}.`;
  return first ? `${num}...` : "";
}
