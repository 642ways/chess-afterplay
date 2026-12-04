"use client";

import { defaultPieces } from "react-chessboard";
import type { Classification } from "@/lib/types";
import { CLASS_META, ClassIcon } from "./ClassIcon";

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];

interface Props {
  fen: string;
  flipped: boolean;
  lastMove?: { from: string; to: string };
  cls?: Classification;
  arrow?: { from: string; to: string };
  label: string;
}

/**
 * Read-only board for stepping through a game. Renders squares and pieces as a
 * CSS grid and draws the best-move arrow in an SVG layer on top.
 */
export function Board({ fen, flipped, lastMove, cls, arrow, label }: Props) {
  const placement = parsePlacement(fen);
  const ranks = flipped ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1];
  const files = flipped ? [...FILES].reverse() : FILES;
  const tint = cls ? CLASS_META[cls].color : undefined;

  const xy = (sq: string) => {
    const f = files.indexOf(sq[0]);
    const r = ranks.indexOf(Number(sq[1]));
    return { x: f + 0.5, y: r + 0.5, col: f, row: r };
  };

  return (
    <div className="board" role="img" aria-label={label}>
      {ranks.map((rank, ri) =>
        files.map((file, fi) => {
          const sq = `${file}${rank}`;
          const light = (FILES.indexOf(file) + rank) % 2 === 1;
          const piece = placement[sq];
          const Piece = piece ? defaultPieces[piece] : null;
          const highlighted = lastMove && (lastMove.from === sq || lastMove.to === sq);
          return (
            <div key={sq} className={`sq ${light ? "sq-light" : "sq-dark"}`}>
              {highlighted && <div className="sq-hl" style={tint ? { background: tint } : undefined} />}
              {fi === 0 && <span className="coord coord-rank">{rank}</span>}
              {ri === 7 && <span className="coord coord-file">{file}</span>}
              {Piece && (
                <div className="piece">
                  <Piece />
                </div>
              )}
            </div>
          );
        }),
      )}

      {arrow && <Arrow from={xy(arrow.from)} to={xy(arrow.to)} />}

      {lastMove && cls && (
        <div
          className="sq-badge"
          style={{ left: `${(xy(lastMove.to).col + 1) * 12.5}%`, top: `${xy(lastMove.to).row * 12.5}%` }}
        >
          <ClassIcon cls={cls} size={26} />
        </div>
      )}
    </div>
  );
}

function Arrow({ from, to }: { from: { x: number; y: number }; to: { x: number; y: number } }) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const head = 0.42;
  const start = { x: from.x + ux * 0.2, y: from.y + uy * 0.2 };
  const tip = { x: to.x - ux * 0.08, y: to.y - uy * 0.08 };
  const base = { x: tip.x - ux * head, y: tip.y - uy * head };
  const px = -uy;
  const py = ux;
  return (
    <svg className="board-arrows" viewBox="0 0 8 8" aria-hidden="true">
      <line x1={start.x} y1={start.y} x2={base.x} y2={base.y} stroke="var(--arrow)" strokeWidth={0.17} strokeLinecap="round" />
      <polygon
        points={`${tip.x},${tip.y} ${base.x + px * 0.22},${base.y + py * 0.22} ${base.x - px * 0.22},${base.y - py * 0.22}`}
        fill="var(--arrow)"
      />
    </svg>
  );
}

function parsePlacement(fen: string): Record<string, string> {
  const out: Record<string, string> = {};
  const rows = fen.split(" ")[0].split("/");
  rows.forEach((row, i) => {
    const rank = 8 - i;
    let f = 0;
    for (const ch of row) {
      if (/\d/.test(ch)) f += Number(ch);
      else {
        const color = ch === ch.toUpperCase() ? "w" : "b";
        out[`${FILES[f]}${rank}`] = color + ch.toUpperCase();
        f++;
      }
    }
  });
  return out;
}
