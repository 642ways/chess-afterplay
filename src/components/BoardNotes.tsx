"use client";

import { createContext, useContext, useEffect, useId, useMemo, useState } from "react";
import { namesIn, toggleShape, type Shape } from "@/lib/board-notes";
import { isTyping } from "@/lib/typing";

/** What is pointed out on a board: the name selected in a text, and your own arrows and marks. */
interface Notes {
  shapes: Shape[]; // yours, for the position shown
  toggle: (s: Shape) => void;
  clear: () => void;
  drawing: boolean; // drag and tap draw instead of moving pieces
  setDrawing: (on: boolean) => void;
  pointed: { id: string; shape: Shape } | null;
  point: (id: string, shape: Shape) => void; // the same one again takes it off
  unpoint: () => void;
}

const NotesContext = createContext<Notes | null>(null);

/** Null outside a BoardNotes: such a board has nothing to point out and can't be drawn on. */
export const useNotes = () => useContext(NotesContext);

/**
 * Goes around a board and the texts about it. Both belong to the position (fen) shown: another
 * position starts clean, and your drawings are there again when you come back to this one.
 * about: what else the page shows on the board, such as a plan. When it changes, a selected name makes way for it.
 */
export function BoardNotes({ fen, about = "", children }: { fen: string; about?: string; children: React.ReactNode }) {
  const [drawn, setDrawn] = useState<Record<string, Shape[]>>({});
  const [drawing, setDrawing] = useState(false);
  const [at, setAt] = useState<{ on: string; id: string; shape: Shape } | null>(null);
  const on = `${fen} ${about}`;

  const notes = useMemo<Notes>(() => {
    const pointed = at?.on === on ? at : null;
    return {
      shapes: drawn[fen] ?? [],
      toggle: (s) => setDrawn((d) => ({ ...d, [fen]: toggleShape(d[fen] ?? [], s) })),
      clear: () => {
        setDrawn((d) => ({ ...d, [fen]: [] }));
        setAt(null);
      },
      drawing,
      setDrawing,
      pointed,
      point: (id, shape) => setAt(pointed?.id === id ? null : { on, id, shape }),
      unpoint: () => setAt(null),
    };
  }, [fen, on, drawn, drawing, at]);

  return <NotesContext value={notes}>{children}</NotesContext>;
}

/**
 * A text about the board. The moves and squares it names are buttons that show them there.
 * fens: the positions its moves can belong to, the likeliest first.
 * known: moves that belong to one position for certain.
 */
export function BoardText({ text, fens, known }: { text: string; fens: string[]; known?: { fen: string; sans: string[] } }) {
  const notes = useNotes();
  const id = useId();
  // Compared by content: callers build these lists while rendering.
  const key = JSON.stringify([text, fens, known]);
  const parts = useMemo(() => {
    const [t, f, k] = JSON.parse(key) as [string, string[], { fen: string; sans: string[] } | undefined];
    return namesIn(t, f, k ?? undefined);
  }, [key]);
  if (!notes) return text;
  // The full stop or comma after a name stays on its line: a browser may break right after a button.
  const mark = (p?: string | object) => (typeof p === "string" ? /^[^\s\w(]+/.exec(p)?.[0] : undefined) ?? "";
  return parts.map((p, i) =>
    typeof p === "string" ? (
      i ? p.slice(mark(p).length) : p
    ) : (
      <span key={i} className="on-board-name">
        <button type="button" className="on-board" aria-pressed={notes.pointed?.id === `${id}${i}`} title="Show on the board" onClick={() => notes.point(`${id}${i}`, p.shape)}>
          {p.name}
        </button>
        {mark(parts[i + 1])}
      </span>
    ),
  );
}

/** At the end of the strip under the board: the pencil, and Clear once something is drawn. */
export function DrawTools() {
  const notes = useNotes();
  const drawing = !!notes?.drawing;
  const setDrawing = notes?.setDrawing;

  // D switches the pencil. Escape puts it down first; only the next one does what the page does with it.
  useEffect(() => {
    if (!setDrawing) return;
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "d" || e.key === "D") setDrawing(!drawing);
      else if (e.key === "Escape" && drawing) setDrawing(false);
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [drawing, setDrawing]);

  if (!notes) return null;
  return (
    <span className={`draw-tools ${drawing ? "draw-on" : ""}`}>
      {drawing && <span className="draw-how">Drag an arrow or tap a square</span>}
      {notes.shapes.length > 0 && (
        <button type="button" className="draw-clear" onClick={notes.clear}>
          Clear
        </button>
      )}
      <button
        type="button"
        className="draw-btn"
        aria-pressed={drawing}
        aria-label="Draw on the board"
        title={drawing ? "Stop drawing (D)" : "Draw arrows on the board (D). With a mouse you can also drag with the right button."}
        onClick={() => notes.setDrawing(!drawing)}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path
            d="M4 20l1-4.5L16 4.5a2 2 0 0 1 2.8 0l.7.7a2 2 0 0 1 0 2.8L8.5 19 4 20zM13.5 7l3.5 3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </span>
  );
}
