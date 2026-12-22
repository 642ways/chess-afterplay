"use client";

import { useEffect, useRef } from "react";
import type { GameMove, MoveReview } from "@/lib/types";
import { CLASS_META, ClassIcon } from "./ClassIcon";

const SHOW_ICON = new Set(["brilliant", "great", "book", "inaccuracy", "mistake", "miss", "blunder"]);

export function MoveList({
  moves,
  reviews,
  ply,
  onSeek,
}: {
  moves: GameMove[];
  reviews: MoveReview[]; // while the game is analyzed: the moves graded so far; the rest can't be opened yet
  ply: number;
  onSeek: (ply: number) => void;
}) {
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    // Scroll only the list's own container, so the coach card above stays in view.
    const el = listRef.current?.querySelector<HTMLElement>("[aria-current='true']");
    const box = listRef.current?.closest<HTMLElement>(".panel-scroll");
    if (!el || !box || box.scrollHeight <= box.clientHeight) return;
    const e = el.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    if (e.top < b.top) box.scrollTop -= b.top - e.top + 8;
    else if (e.bottom > b.bottom) box.scrollTop += e.bottom - b.bottom + 8;
  }, [ply]);

  const offset = moves[0]?.color === "b" ? 1 : 0; // game starting with Black to move
  const rows: { num: number; white?: GameMove; black?: GameMove }[] = [];
  moves.forEach((m, i) => {
    const idx = Math.floor((i + offset) / 2);
    rows[idx] ??= { num: Number(m.fenBefore.split(" ")[5]) || idx + 1 };
    if (m.color === "w") rows[idx].white = m;
    else rows[idx].black = m;
  });

  const cell = (m?: GameMove) => {
    if (!m) return <span className="move-empty" />;
    const r = reviews[m.ply - 1];
    const label = r ? `${m.san}, ${CLASS_META[r.classification].label}` : `${m.san}, not graded yet`;
    return (
      <button
        type="button"
        className="move"
        disabled={!r}
        aria-current={m.ply === ply ? "true" : undefined}
        aria-label={label}
        onClick={() => onSeek(m.ply)}
      >
        {r && SHOW_ICON.has(r.classification) ? <ClassIcon cls={r.classification} size={16} /> : <span className="move-icon-gap" />}
        <span className="move-san">{m.san}</span>
      </button>
    );
  };

  return (
    <ol className="movelist" ref={listRef} aria-label="Moves">
      {rows.map((row, i) => (
        <li key={i} className="movelist-row">
          <span className="movelist-num">{row.num}.</span>
          {cell(row.white)}
          {cell(row.black)}
        </li>
      ))}
    </ol>
  );
}
