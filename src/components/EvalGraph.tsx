"use client";

import { whiteWin } from "@/lib/score";
import type { Classification, PositionEval } from "@/lib/types";
import { CLASS_META } from "./ClassIcon";

const MARKED: Classification[] = ["brilliant", "great", "miss", "mistake", "blunder"];

interface Props {
  positions: PositionEval[];
  total: number; // number of positions the graph spans (moves + 1)
  classes: Classification[]; // per move
  ply: number;
  onSeek: (ply: number) => void;
}

/** Win chance for White across the game. Click anywhere to jump to that move. */
export function EvalGraph({ positions, total, classes, ply, onSeek }: Props) {
  const span = Math.max(total - 1, 1);
  const pts = positions.map((p, i) => `${(i / span) * 100},${100 - whiteWin(p.score)}`);
  const area = pts.length > 1 ? `0,100 ${pts.join(" ")} ${((positions.length - 1) / span) * 100},100` : "";

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    onSeek(Math.max(0, Math.min(total - 1, Math.round(x * span))));
  };

  return (
    <div className="graph" onClick={seek} title="Click to jump to a move">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <rect x="0" y="0" width="100" height="100" className="graph-black" />
        {area && <polygon points={area} className="graph-white" />}
        <line x1="0" y1="50" x2="100" y2="50" className="graph-mid" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="graph-cursor" style={{ left: `${(ply / span) * 100}%` }} />
      {classes.map((c, i) => {
        if (!MARKED.includes(c) || !positions[i + 1]) return null;
        return (
          <span
            key={i}
            className="graph-dot"
            style={{
              left: `${((i + 1) / span) * 100}%`,
              top: `${100 - whiteWin(positions[i + 1].score)}%`,
              background: CLASS_META[c].color,
            }}
          />
        );
      })}
    </div>
  );
}
