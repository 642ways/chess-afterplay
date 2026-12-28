import { Chess } from "chess.js";
import { checkPosition, START_FEN } from "./position";
import type { Color } from "./types";

/*
 * Opening trainer: you play one side of a known line, the app plays the other.
 * Everything here is plain data in, plain data out; the screen is Trainer.tsx and
 * the built-in lines are in src/data/training-lines.ts.
 */

export interface TrainLine {
  id: string;
  opening: string; // the group it's listed under
  name: string;
  side: Color; // the side you play
  sans: string[];
  notes: Record<number, string>; // why you play a move, by its index in sans
  plan: string; // what to do once the line ends
  own?: boolean; // added by you
  startFen?: string; // where the moves begin, when that isn't the usual start: only for a bot game (spot.ts)
}

export interface LineStep {
  san: string;
  uci: string;
  from: string;
  to: string;
  fen: string; // after the move
  color: Color;
}

/** Moves with notes: text in {braces} explains the move before it, and is kept under that move's index. */
export function movesAndNotes(text: string): { sans: string[]; notes: Record<number, string> } {
  const sans: string[] = [];
  const notes: Record<number, string> = {};
  for (const [token] of text.matchAll(/\{[^}]*\}|\S+/g)) {
    if (token.startsWith("{")) notes[sans.length - 1] = token.slice(1, -1);
    else sans.push(token);
  }
  return { sans, notes };
}

/** A line's moves with the position after each; stops at the first move that can't be played. */
export function lineMoves(sans: string[], startFen?: string): LineStep[] {
  const c = new Chess(startFen);
  const out: LineStep[] = [];
  for (const san of sans) {
    try {
      const m = c.move(san);
      out.push({ san: m.san, uci: m.lan, from: m.from, to: m.to, fen: c.fen(), color: m.color });
    } catch {
      break;
    }
  }
  return out;
}

/** What goes before move `i` of a list: "12." for White, "12..." when Black moves first, else nothing. */
export function moveLabel(i: number, startFen = START_FEN): string {
  const [, turn, , , , num] = startFen.split(" ");
  const ply = turn === "b" ? i + 1 : i;
  if (ply % 2 === 0) return `${Number(num) + ply / 2}.`;
  return i === 0 ? `${num}...` : "";
}

/** "1. e4 e5 2. Nf3", cut after `max` moves of either side. */
export function movesText(sans: string[], max = Infinity, startFen?: string): string {
  const text = sans.slice(0, max).map((san, i) => `${moveLabel(i, startFen)} ${san}`.trim()).join(" ");
  return sans.length > max ? `${text}…` : text;
}

/** A line that ends in checkmate: there is nothing to plan or play after it. */
export const endsInMate = (line: TrainLine) => !!line.sans.at(-1)?.endsWith("#");

/** The heading a line is listed under: its first move, from your side of the board. */
export function sectionOf(line: TrainLine): string {
  if (line.own) return "Your lines";
  const first = line.sans[0] === "e4" || line.sans[0] === "d4" ? `1.${line.sans[0]}` : null;
  if (line.side === "w") return first ? `You play ${first}` : "Other first moves";
  return first ? `Against ${first}` : "Against other first moves";
}

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Search: every word is in the opening or line name, or the text is a run of the line's moves. */
export function matches(line: TrainLine, query: string): boolean {
  const words = plain(query).split(/\s+/).filter(Boolean);
  const names = plain(`${line.opening} ${line.name}`);
  if (words.every((w) => names.includes(w))) return true;
  const moves = words.map((w) => w.replace(/^\d+\.+/, "")).filter(Boolean);
  return ` ${plain(line.sans.join(" "))} `.includes(` ${moves.join(" ")} `);
}

/** The position before move `at` (0 = the starting position). */
export function fenAt(sans: string[], at: number, startFen = START_FEN): string {
  return lineMoves(sans.slice(0, at), startFen).at(-1)?.fen ?? startFen;
}

// ---------- One run through a line ----------

export interface Drill {
  mode: "learn" | "test"; // learn: the move is shown; test: from memory
  at: number; // the move to play next, as an index into sans
  wrong: string | null; // the wrong move just tried
  tries: number; // wrong moves at this position
  help: 0 | 1 | 2; // nothing, the piece to move, the whole move
  missed: number[]; // moves that needed help or went wrong
  done: boolean;
}

export function startDrill(mode: Drill["mode"]): Drill {
  return { mode, at: 0, wrong: null, tries: 0, help: 0, missed: [], done: false };
}

export function isMyTurn(line: TrainLine, d: Drill): boolean {
  return !d.done && (d.at % 2 === 0 ? "w" : "b") === line.side;
}

const miss = (d: Drill) => (d.mode === "learn" || d.missed.includes(d.at) ? d.missed : [...d.missed, d.at]);

function advance(line: TrainLine, d: Drill): Drill {
  const at = d.at + 1;
  return { ...d, at, wrong: null, tries: 0, help: 0, done: at >= line.sans.length };
}

/** Your move (UCI). The line's move steps forward; any other legal move stays put and counts as a miss. */
export function answer(line: TrainLine, d: Drill, uci: string): Drill {
  if (!isMyTurn(line, d)) return d;
  const c = new Chess(fenAt(line.sans, d.at));
  let played;
  try {
    played = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  } catch {
    return d;
  }
  if (played.san === line.sans[d.at]) return advance(line, d);
  const tries = d.tries + 1;
  return { ...d, wrong: played.san, tries, help: tries >= 2 ? 2 : d.help, missed: miss(d) };
}

/** The opponent's move, from the line. */
export function playReply(line: TrainLine, d: Drill): Drill {
  return d.done || isMyTurn(line, d) ? d : advance(line, d);
}

export function askHelp(d: Drill, help: 1 | 2): Drill {
  return { ...d, help, wrong: null, missed: miss(d) };
}

/** Another line for the same side that plays this move here: a good move, just not this line's. */
export function otherLine(lines: TrainLine[], line: TrainLine, at: number, uci: string): TrainLine | undefined {
  const before = line.sans.slice(0, at).join(" ");
  return lines.find(
    (l) => l.id !== line.id && l.side === line.side && l.sans.slice(0, at).join(" ") === before && lineMoves(l.sans.slice(0, at + 1))[at]?.uci === uci,
  );
}

// ---------- When to review ----------

const DAY = 86_400_000;
/** Days until the next review after each clean run in a row; the last one repeats. */
const GAPS = [1, 3, 7, 14, 30, 60];

export interface Entry {
  level: number; // clean runs in a row
  due: number; // ms since 1970
}
export type Progress = Record<string, Entry>;

/** The result of a run from memory. A clean run waits longer each time; a miss is due again now. */
export function record(p: Progress, id: string, clean: boolean, now: number): Progress {
  if (!clean) return { ...p, [id]: { level: 0, due: now } };
  if (p[id] && daysLeft(p[id], now) > 0) return p; // extra practice: the review date stands
  const level = (p[id]?.level ?? 0) + 1;
  return { ...p, [id]: { level, due: now + GAPS[Math.min(level, GAPS.length) - 1] * DAY } };
}

/** When an entry was made: its review date without the wait. Tells which of two devices played the line last. */
export const recordedAt = (e: Entry) => e.due - (e.level ? GAPS[Math.min(e.level, GAPS.length) - 1] * DAY : 0);

/** Whole days until a review. Rounded, so a line trained in the evening is due the next morning. */
export const daysLeft = (e: Entry, now: number) => Math.round((e.due - now) / DAY);

/** Lines to review now, longest overdue first. Lines never trained aren't due, they're new. */
export function dueLines(lines: TrainLine[], p: Progress, now: number): TrainLine[] {
  return lines.filter((l) => p[l.id] && daysLeft(p[l.id], now) <= 0).sort((a, b) => p[a.id].due - p[b.id].due);
}

export function statusText(e: Entry | undefined, now: number): string {
  if (!e) return "New";
  const days = daysLeft(e, now);
  return days <= 0 ? "Review now" : days === 1 ? "Review tomorrow" : `Review in ${days} days`;
}

// ---------- Your own lines, and saved data ----------

/** Where the browser keeps your progress. */
export const PROGRESS_KEY = "afterplay:trainer-progress";
export const OWN_KEY = "afterplay:trainer-lines";

/** 20 moves each: past any opening, and short enough to remember. */
const MAX_OWN_PLIES = 40;

/** Moves you typed or pasted: "1. e4 e5 2. Nf3", "e4 e5 Nf3", or a whole PGN (its first 20 moves). */
export function readUserLine(text: string): { ok: true; sans: string[] } | { ok: false; error: string } {
  if (!text.trim()) return { ok: false, error: "Type or paste the moves first." };
  const c = new Chess();
  try {
    c.loadPgn(text.trim());
  } catch (e) {
    const move = /Invalid move in PGN: (\S+)/.exec(e instanceof Error ? e.message : "")?.[1];
    return {
      ok: false,
      error: move ? `${move} can't be played there. Check the moves before it.` : "Those moves couldn't be read. Write them like 1. e4 e5 2. Nf3 Nc6.",
    };
  }
  const moves = c.history({ verbose: true });
  if (!moves.length) return { ok: false, error: "There are no moves in that text. Write them like 1. e4 e5 2. Nf3 Nc6." };
  if (moves[0].before !== START_FEN) return { ok: false, error: "Lines have to begin from the normal starting position." };
  return { ok: true, sans: moves.slice(0, MAX_OWN_PLIES).map((m) => m.san) };
}

function parseJson(raw: string | null): unknown {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Saved progress, dropping anything damaged. */
export function readProgress(raw: string | null): Progress {
  const v = parseJson(raw);
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const out: Progress = {};
  for (const [id, e] of Object.entries(v as Record<string, Partial<Entry> | null>)) {
    if (Number.isFinite(e?.level) && Number.isFinite(e?.due)) out[id] = { level: e!.level!, due: e!.due! };
  }
  return out;
}

/** Whether a saved start position is whole and possible, as this site writes them. */
export function isStartFen(v: unknown): v is string {
  const r = typeof v === "string" && checkPosition(v);
  return r && r.ok && r.fen === v;
}

/** Lines you added, dropping any that can't be played. */
export function readOwnLines(raw: string | null): TrainLine[] {
  const v = parseJson(raw);
  if (!Array.isArray(v)) return [];
  return (v as Partial<TrainLine>[]).flatMap((l) => {
    if (typeof l?.id !== "string" || typeof l.name !== "string" || (l.side !== "w" && l.side !== "b") || !Array.isArray(l.sans)) return [];
    const { startFen } = l;
    if (startFen === undefined ? !l.sans.length : !isStartFen(startFen)) return [];
    if (lineMoves(l.sans, startFen).length !== l.sans.length) return [];
    const line = { id: l.id, opening: typeof l.opening === "string" ? l.opening : "Your lines", name: l.name, side: l.side, sans: l.sans, notes: {}, plan: "", own: true };
    return [startFen === undefined ? line : { ...line, startFen }];
  });
}
