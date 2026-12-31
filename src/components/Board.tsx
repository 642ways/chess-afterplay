"use client";

import { Chess } from "chess.js";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { slides } from "@/lib/board-moves";
import { isMark, type Shape } from "@/lib/board-notes";
import { playedBetween, say, spoken } from "@/lib/say";
import { playSound, soundFor } from "@/lib/sound";
import type { Classification, Color } from "@/lib/types";
import { getSettings, useSettings } from "@/lib/use-settings";
import { leaveField } from "@/lib/typing";
import { useNotes } from "./BoardNotes";
import { CLASS_META, ClassIcon } from "./ClassIcon";
import { Piece } from "./Pieces";

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
const PIECE_NAME: Record<string, string> = { P: "pawn", N: "knight", B: "bishop", R: "rook", Q: "queen", K: "king" };
const PROMOTIONS = ["q", "n", "r", "b"];
const SLIDE_MS = 180; // how long a piece takes to its new square

interface Props {
  fen: string;
  flipped: boolean;
  lastMove?: { from: string; to: string };
  cls?: Classification;
  arrow?: { from: string; to: string };
  threat?: { from: string; to: string }; // what the other side wants to play, in red
  danger?: { square: string; mine: boolean }[]; // pieces that can be taken, to mark: yours red, theirs green
  label: string;
  hint?: string; // a square to point out (retry hints)
  you?: Color; // the side you play, when there is another one: its moves sound softer
  /** When given, the side to move can play: drag a piece, click a piece then a square, or use the keyboard. */
  onMove?: (from: string, to: string, promotion?: string) => void;
  /** The other side is about to move: the arrow keys stay on the board meanwhile, instead of going to the page. */
  waiting?: boolean;
  /** Asking instead: selecting a square answers a question about the position. Nothing moves meanwhile. */
  onPick?: (square: string) => void;
  /** Editing a position instead: selecting a square (click, tap, or Enter) calls this. */
  onSquare?: (square: string) => void;
}

/**
 * The board, drawn as a CSS grid with the best-move arrow in an SVG layer on top.
 * Read-only unless onMove (playing) or onSquare (editing) is given. Inside a BoardNotes it can
 * also be drawn on: with the right mouse button, or with anything while the pencil is on.
 */
export function Board({ fen, flipped, lastMove, cls, arrow, threat, danger, label, hint, you, onMove, waiting, onPick, onSquare }: Props) {
  const placement = parsePlacement(fen);
  const ranks = flipped ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1];
  const files = flipped ? [...FILES].reverse() : FILES;
  const tint = cls ? CLASS_META[cls].color : undefined;
  const playing = !!onMove;
  const editing = !!onSquare && !onMove;
  const notes = useNotes();
  const drawing = !!notes?.drawing && !editing;
  const picking = !!onPick && !onMove && !drawing;
  const live = playing || editing || drawing || picking; // the board takes input
  const naming = !!useSettings().say && !editing; // the square a move went to shows its name for a moment

  // A sound for each move that lands on the board, yours or not. A new position without a move is silent.
  const heard = useRef(fen);
  const moved = !!lastMove;
  useEffect(() => {
    const before = heard.current;
    heard.current = fen;
    if (before === fen || !moved) return;
    const wants = getSettings();
    const s = wants.sound && soundFor(before, fen, you);
    if (s) playSound(s);
    const san = wants.say && playedBetween(before, fen);
    if (san) say(spoken(san));
  }, [fen, moved, you]);

  // Legal moves by starting square, for the side to move, and its king's square when that is in check.
  const { legal, checked } = useMemo(() => {
    const map = new Map<string, { to: string; promotion?: string; capture: boolean }[]>();
    if (!playing) return { legal: map, checked: undefined };
    const chess = new Chess(fen);
    for (const m of chess.moves({ verbose: true })) {
      const list = map.get(m.from) ?? [];
      list.push({ to: m.to, promotion: m.promotion, capture: !!m.captured });
      map.set(m.from, list);
    }
    return { legal: map, checked: chess.isCheck() ? chess.findPiece({ type: "k", color: chess.turn() })[0] : undefined };
  }, [fen, playing]);

  // Selection and promotion belong to one position: a new position drops them without an effect.
  const [sel, setSel] = useState<{ fen: string; sq: string } | null>(null);
  const selected = sel?.fen === fen ? sel.sq : null;
  const [promo, setPromo] = useState<{ fen: string; from: string; to: string } | null>(null);
  const promotion = promo?.fen === fen ? promo : null;
  const [dragging, setDragging] = useState<{ fen: string; sq: string } | null>(null);
  const dragFrom = dragging?.fen === fen ? dragging.sq : null;
  const [over, setOver] = useState<string | null>(null); // the square under the piece you drag
  const [cursor, setCursor] = useState<string | null>(null);

  const boardRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const cells = useRef(new Map<string, HTMLDivElement>());
  const dropped = useRef<string | null>(null); // where you let go of a piece: it is there already, so it doesn't glide
  const drag = useRef<{ fen: string; from: string; x0: number; y0: number; moved: boolean; wasSelected: boolean } | null>(null);
  const pointer = useRef({ x: 0, y: 0 });
  // The arrow being drawn, from its first square. From the keyboard it waits for the second one.
  const [draft, setDraft] = useState<Shape | null>(null);
  const penDown = useRef(false);

  // Pieces glide from the square they were on. Before the browser draws, so they never jump there first.
  const drawn = useRef(fen);
  useLayoutEffect(() => {
    const before = drawn.current;
    const put = dropped.current;
    drawn.current = fen;
    dropped.current = null;
    if (before === fen || editing || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const side = flipped ? -1 : 1;
    for (const { from, to } of slides(before, fen)) {
      if (to === put) continue;
      const x = (FILES.indexOf(from[0]) - FILES.indexOf(to[0])) * side * 100;
      const y = (Number(to[1]) - Number(from[1])) * side * 100;
      cells.current
        .get(to)
        ?.querySelector(".piece")
        ?.animate([{ transform: `translate(${x}%, ${y}%)`, zIndex: 3 }, { transform: "none", zIndex: 3 }], { duration: SLIDE_MS, easing: "ease-out" });
    }
  }, [fen, flipped, editing]);

  /** You are in check and tried something else: the king's square flashes. */
  const warn = () => {
    if (!checked) return;
    const red = { backgroundColor: "#e8594a" };
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    cells.current.get(checked)?.animate([red, still ? red : {}], { duration: still ? 780 : 260, iterations: still ? 1 : 3 });
    if (getSettings().sound) playSound("illegal");
  };
  /** One of your pieces that can't move, so it can't be picked up either. */
  const isStuck = (sq: string) => placement[sq]?.[0] === fen.split(" ")[1] && !legal.has(sq);

  // A name selected in the text: bring its squares into view if you had scrolled past them.
  const pointed = notes && !editing ? (notes.pointed?.shape ?? null) : null;
  useEffect(() => {
    if (!pointed) return;
    for (const sq of [pointed.from, pointed.to]) cells.current.get(sq)?.scrollIntoView({ block: "nearest" });
  }, [pointed]);

  const xy = (sq: string) => {
    const f = files.indexOf(sq[0]);
    const r = ranks.indexOf(Number(sq[1]));
    return { x: f + 0.5, y: r + 0.5, col: f, row: r };
  };

  const squareAt = (clientX: number, clientY: number): string | null => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const col = Math.floor(((clientX - rect.left) / rect.width) * 8);
    const row = Math.floor(((clientY - rect.top) / rect.height) * 8);
    if (col < 0 || col > 7 || row < 0 || row > 7) return null;
    return `${files[col]}${ranks[row]}`;
  };

  const placeGhost = () => {
    const rect = boardRef.current?.getBoundingClientRect();
    const g = ghostRef.current;
    if (!rect || !g) return;
    const size = rect.width / 8;
    g.style.transform = `translate(${pointer.current.x - rect.left - size / 2}px, ${pointer.current.y - rect.top - size / 2}px)`;
  };
  useLayoutEffect(placeGhost, [dragFrom]); // position the ghost as soon as it exists

  /** Plays from -> to if legal. Returns whether it was a legal move (a promotion asks for the piece first). */
  const tryMove = (from: string, to: string): boolean => {
    const options = legal.get(from)?.filter((m) => m.to === to);
    if (!onMove || !options?.length) return false;
    if (options.some((m) => m.promotion)) {
      setPromo({ fen, from, to });
      return true;
    }
    setSel(null);
    onMove(from, to);
    return true;
  };

  const activate = (sq: string) => {
    dropped.current = null;
    if (selected && selected !== sq && tryMove(selected, sq)) return;
    if (legal.has(sq)) return setSel(selected === sq ? null : { fen, sq });
    if (selected) warn();
    setSel(null);
  };

  const draw = (s: Shape) => {
    setDraft(null);
    notes?.toggle(s);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    leaveField();
    dropped.current = null;
    if (promotion || !e.isPrimary) return;
    const sq = squareAt(e.clientX, e.clientY);
    // The right button draws; on a Mac so does a click with Control.
    if (notes && !editing && (e.button === 2 || (e.button === 0 && (drawing || e.ctrlKey)))) {
      e.preventDefault();
      if (!sq) return;
      boardRef.current?.setPointerCapture(e.pointerId);
      penDown.current = true;
      setDraft({ from: sq, to: sq });
      return;
    }
    if (!live || e.button !== 0) return;
    if (editing) {
      e.preventDefault();
      if (sq) onSquare(sq);
      return;
    }
    if (picking) {
      e.preventDefault();
      if (sq) onPick(sq);
      return;
    }
    if (!sq || !legal.has(sq)) {
      drag.current = null;
      if (sq && !selected && isStuck(sq)) warn();
      return;
    }
    e.preventDefault();
    boardRef.current?.setPointerCapture(e.pointerId);
    pointer.current = { x: e.clientX, y: e.clientY };
    drag.current = { fen, from: sq, x0: e.clientX, y0: e.clientY, moved: false, wasSelected: selected === sq };
    setSel({ fen, sq });
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (penDown.current) {
      const sq = squareAt(e.clientX, e.clientY);
      if (sq) setDraft((d) => (d && d.to !== sq ? { ...d, to: sq } : d));
      return;
    }
    const d = drag.current;
    if (!d || d.fen !== fen) return; // the board went to another position under your hand
    pointer.current = { x: e.clientX, y: e.clientY };
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 5) return; // still a click
      d.moved = true;
      setDragging({ fen, sq: d.from });
    }
    setOver(squareAt(e.clientX, e.clientY));
    placeGhost();
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (penDown.current) {
      penDown.current = false;
      const to = squareAt(e.clientX, e.clientY);
      if (draft && to) draw({ from: draft.from, to });
      else setDraft(null); // let go outside the board: never mind
      return;
    }
    if (promotion || !e.isPrimary || (e.button !== 0 && !drag.current)) return;
    // A click that isn't about a piece wipes the board clean, as on other chess sites. A tap doesn't: that has a button.
    if (notes?.shapes.length && !editing && e.pointerType === "mouse" && e.button === 0 && !drag.current && !selected) notes.clear();
    const d = drag.current;
    drag.current = null;
    if (d?.moved) setDragging(null);
    if (!playing || (d && d.fen !== fen)) return;
    const sq = squareAt(e.clientX, e.clientY);
    if (d?.moved) {
      if (!sq || sq === d.from) return;
      dropped.current = sq;
      if (tryMove(d.from, sq)) return;
      dropped.current = null;
      warn();
      return;
    }
    if (d) {
      if (d.wasSelected) setSel(null); // second click on the same piece puts it down
      return;
    }
    if (sq) activate(sq);
  };

  const onPointerCancel = () => {
    drag.current = null;
    setDragging(null);
    penDown.current = false;
    setDraft(null);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if ((!live && !waiting) || promotion) return;
    const at = cursor ?? lastMove?.to ?? "e4";
    const { col, row } = xy(at);
    const step: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (step[e.key]) {
      const c = Math.max(0, Math.min(7, col + step[e.key][0]));
      const r = Math.max(0, Math.min(7, row + step[e.key][1]));
      const next = `${files[c]}${ranks[r]}`;
      setCursor(next);
      cells.current.get(next)?.focus();
    } else if (e.key === "Enter" || e.key === " ") {
      if (editing) onSquare(at);
      else if (picking) onPick(at);
      else if (drawing) {
        if (draft) draw({ from: draft.from, to: at });
        else setDraft({ from: at, to: at });
      }
      else {
        if (!e.repeat && !selected && isStuck(at)) warn();
        activate(at);
      }
    } else if (e.key === "Escape" && selected) {
      setSel(null);
    } else {
      return; // Escape with nothing selected, F and the rest go on to the page
    }
    e.preventDefault();
    e.stopPropagation(); // the page uses arrow keys to step through moves
  };

  const active = dragFrom ?? selected;
  const targets = new Map((active ? legal.get(active) ?? [] : []).map((m) => [m.to, m.capture]));
  const focusable = cursor ?? lastMove?.to ?? "e4";
  const marks = new Set(editing ? [] : [...(notes?.shapes ?? []), ...(draft ? [draft] : [])].filter(isMark).map((s) => s.from));

  return (
    <div
      ref={boardRef}
      className={`board ${live ? "board-live" : ""} ${editing ? "board-edit" : ""} ${picking ? "board-pick" : ""} ${drawing ? "board-draw" : ""}`}
      role={live ? "grid" : "img"}
      aria-label={
        editing
          ? `${label}. Select a square to put the chosen piece there.`
          : drawing
            ? `${label}. Drawing: select two squares for an arrow, or one square twice to mark it.`
            : picking
              ? `${label}. Select a square to answer.`
              : playing
              ? `${label}. Your move: drag a piece, or select a piece and then a square.`
              : label
      }
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onMouseDown={live ? (e) => e.preventDefault() : undefined} // a click shouldn't focus a square: arrow keys keep stepping moves
      onKeyDown={onKeyDown}
      onContextMenu={notes && !editing ? (e) => e.preventDefault() : undefined} // the right button draws
    >
      {ranks.map((rank, ri) => (
        <div key={rank} role={live ? "row" : undefined} className="board-row">
          {files.map((file, fi) => {
            const sq = `${file}${rank}`;
            const light = (FILES.indexOf(file) + rank) % 2 === 1;
            const piece = placement[sq];
            const highlighted = lastMove && (lastMove.from === sq || lastMove.to === sq);
            const target = targets.has(sq);
            const loose = danger?.find((d) => d.square === sq);
            return (
              <div
                key={sq}
                ref={(el) => {
                  if (el) cells.current.set(sq, el);
                  else cells.current.delete(sq);
                }}
                className={`sq ${light ? "sq-light" : "sq-dark"} ${live && !drawing && legal.has(sq) ? "sq-own" : ""}`}
                role={live ? "gridcell" : undefined}
                // Once you're on the board with the keyboard you stay there, also while the other side moves.
                tabIndex={live || cursor ? (sq === focusable ? 0 : -1) : undefined}
                aria-label={
                  live
                    ? `${sq}, ${piece ? `${piece[0] === "w" ? "white" : "black"} ${PIECE_NAME[piece[1]]}` : "empty"}${selected === sq ? ", selected" : ""}${target ? ", legal move" : ""}${loose ? ", can be taken" : ""}`
                    : undefined
                }
                aria-selected={live ? selected === sq : undefined}
                onFocus={live ? () => setCursor(sq) : undefined}
              >
                {highlighted ? (
                  <div className={tint ? "sq-hl sq-tint" : "sq-hl"} style={tint ? { background: tint } : undefined} />
                ) : (
                  selected === sq && <div className="sq-hl" />
                )}
                {marks.has(sq) && <div className="sq-mark" />}
                {hint === sq && <div className="sq-hint" />}
                {loose && <div className={`sq-danger ${loose.mine ? "sq-danger-mine" : ""}`} />}
                {fi === 0 && <span className="coord coord-rank">{rank}</span>}
                {ri === 7 && <span className="coord coord-file">{file}</span>}
                {piece && (
                  <div className={`piece ${dragFrom === sq ? "piece-lifted" : ""}`}>
                    <Piece name={piece} />
                  </div>
                )}
                {naming && lastMove?.to === sq && (
                  <div key={fen} className="sq-name" aria-hidden="true">
                    <span>{sq}</span>
                  </div>
                )}
                {dragFrom && over === sq && <div className="sq-over" />}
                {target && <div className={targets.get(sq) ? "sq-ring" : "sq-dot"} />}
              </div>
            );
          })}
        </div>
      ))}

      {/* A name you select in the text has the board to itself, next to what you drew. */}
      {arrow && !pointed && <Arrow from={xy(arrow.from)} to={xy(arrow.to)} />}
      {threat && !pointed && <Arrow from={xy(threat.from)} to={xy(threat.to)} color="var(--threat)" />}
      {!editing && notes?.shapes.map((s) => !isMark(s) && <Arrow key={s.from + s.to} from={xy(s.from)} to={xy(s.to)} color="var(--draw)" />)}
      {draft && !isMark(draft) && <Arrow from={xy(draft.from)} to={xy(draft.to)} color="var(--draw)" />}
      {pointed && (isMark(pointed) ? <Ring at={xy(pointed.from)} /> : <Arrow from={xy(pointed.from)} to={xy(pointed.to)} color="var(--point)" edge />)}

      {lastMove && cls && (
        <div
          className="sq-badge"
          style={{ left: `${(xy(lastMove.to).col + 1) * 12.5}%`, top: `${xy(lastMove.to).row * 12.5}%` }}
        >
          <ClassIcon cls={cls} size={26} />
        </div>
      )}

      {dragFrom && placement[dragFrom] && (
        <div ref={ghostRef} className="drag-ghost" aria-hidden="true">
          <Piece name={placement[dragFrom]} />
        </div>
      )}

      {promotion && (
        <PromotionPicker
          color={placement[promotion.from]?.[0] === "b" ? "b" : "w"}
          col={xy(promotion.to).col}
          fromTop={xy(promotion.to).row === 0}
          onPick={(p) => {
            setPromo(null);
            setSel(null);
            onMove?.(promotion.from, promotion.to, p);
          }}
          onCancel={() => setPromo(null)}
        />
      )}
    </div>
  );
}

function PromotionPicker({
  color,
  col,
  fromTop,
  onPick,
  onCancel,
}: {
  color: "w" | "b";
  col: number;
  fromTop: boolean;
  onPick: (piece: string) => void;
  onCancel: () => void;
}) {
  // On a touch screen the tap that opened this ends with a click on whatever is under the finger
  // by then: one of these pieces. Only a press that starts here counts (0: the keyboard).
  const pressed = useRef(false);
  return (
    <div
      className="promo-scrim"
      onPointerDown={(e) => {
        e.stopPropagation();
        pressed.current = true;
      }}
      onClickCapture={(e) => {
        if (!pressed.current && e.detail !== 0) e.stopPropagation();
      }}
      onClick={onCancel}
    >
      <div
        className={`promo ${fromTop ? "" : "promo-up"}`}
        role="dialog"
        aria-label="Promote the pawn to"
        style={{ left: `${col * 12.5}%`, ...(fromTop ? { top: 0 } : { bottom: 0 }) }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            onCancel();
          }
        }}
      >
        {PROMOTIONS.map((p, i) => {
          return (
            <button key={p} type="button" className="promo-btn" aria-label={PIECE_NAME[p.toUpperCase()]} autoFocus={i === 0} onClick={() => onPick(p)}>
              <Piece name={color + p.toUpperCase()} />
            </button>
          );
        })}
        <button type="button" className="promo-close" aria-label="Don't move the pawn" title="Don't move the pawn" onClick={onCancel}>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}

interface Spot {
  x: number;
  y: number;
}

/** A square named in the text, ringed, with a white rim to stand out on a board of the same color. */
function Ring({ at }: { at: Spot }) {
  return (
    <svg className="board-arrows" viewBox="0 0 8 8" aria-hidden="true">
      <rect x={at.x - 0.5} y={at.y - 0.5} width={1} height={1} fill="var(--point)" fillOpacity={0.35} />
      <circle cx={at.x} cy={at.y} r={0.43} fill="none" stroke="#fff" strokeWidth={0.14} />
      <circle cx={at.x} cy={at.y} r={0.43} fill="none" stroke="var(--point)" strokeWidth={0.1} />
    </svg>
  );
}

/** An arrow to the middle of a square. A knight's goes round the corner. edge: a white rim, as on the ring. */
function Arrow({ from, to, color = "var(--arrow)", edge }: { from: Spot; to: Spot; color?: string; edge?: boolean }) {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const knight = Math.abs(dx * dy) === 2;
  // The long way first, then the short one.
  const turn = !knight ? from : Math.abs(dx) > Math.abs(dy) ? { x: to.x, y: from.y } : { x: from.x, y: to.y };
  const toward = (a: Spot, b: Spot) => {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    return { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  };
  const first = toward(from, knight ? turn : to);
  const { x: ux, y: uy } = toward(turn, to);
  const start = { x: from.x + first.x * 0.36, y: from.y + first.y * 0.36 };
  const neck = { x: to.x - ux * 0.38, y: to.y - uy * 0.38 };
  const wing = (s: number) => `${neck.x - uy * 0.27 * s},${neck.y + ux * 0.27 * s}`;
  const shaft = `M${start.x} ${start.y}${knight ? `L${turn.x} ${turn.y}` : ""}L${neck.x} ${neck.y}`;
  const head = `${to.x},${to.y} ${wing(1)} ${wing(-1)}`;
  return (
    <svg className="board-arrows" viewBox="0 0 8 8" aria-hidden="true">
      {edge && (
        <g stroke="#fff" fill="#fff">
          <path d={shaft} fill="none" strokeWidth={0.3} />
          <polygon points={head} strokeWidth={0.08} strokeLinejoin="round" />
        </g>
      )}
      <path d={shaft} fill="none" stroke={color} strokeWidth={0.2} />
      <polygon points={head} fill={color} />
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
