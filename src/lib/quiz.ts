import { Chess, type Square } from "chess.js";
import { dangersIn, type Danger } from "./danger";
import { PIECE_NAME } from "./line";
import { START_FEN } from "./position";
import { other } from "./score";
import { passTurn } from "./threat";
import type { LineStep } from "./trainer";
import type { Color } from "./types";

/*
 * The coach asks before it tells: now and then, one short question about the position, which you
 * answer on the board. It asks when there is something to see, and sometimes when there is not, so
 * the question itself gives nothing away. It counts captures and squares and needs no engine.
 */

export type QuizKind = "mate" | "danger" | "free" | "idle";

/** One you were asked, kept with the game. */
export interface Asked {
  at: number; // how many moves were on the board
  kind: QuizKind;
  how: "right" | "later" | "shown" | "skipped"; // the first time; the second time; not at all; you didn't want to
}

export interface Quiz {
  kind: QuizKind;
  title: string;
  text: string;
  right: string[]; // the squares that are right; empty when there is nothing
  nothing?: string; // the button for that, when it is a possible answer
  answer: string; // what to say afterwards
  marks: { square: string; mine: boolean }[];
  arrow?: { from: string; to: string };
}

const PAUSE = 4; // of your turns between two questions
const CALM = 6; // before one where nothing is going on, or only a pawn is at stake
const OPENING = 12; // moves of both sides
const STUCK = 3; // squares a piece can go to
const FREER = 2; // how many more the others have, at least

const nameOf = (c: Chess, square: string) => `the ${PIECE_NAME[c.get(square as Square)!.type]} on ${square}`;
const Cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const list = (all: string[], last: string) => (all.length < 2 ? all.join("") : `${all.slice(0, -1).join(", ")} ${last} ${all.at(-1)}`);

/** Where a knight or bishop can go without a pawn taking it. */
function room(c: Chess, square: Square): number {
  const them = other(c.turn());
  return c.moves({ square, verbose: true }).filter((m) => !c.attackers(m.to, them).some((s) => c.get(s)!.type === "p")).length;
}

const minors = (c: Chess, you: Color) => c.board().flat().filter((p) => p !== null && p.color === you && "nb".includes(p.type)).map((p) => p!.square);

/** The knight or bishop that clearly has the least to do. */
function idleOf(c: Chess, you: Color): Square | null {
  const all = minors(c, you).map((square) => ({ square, room: room(c, square) })).sort((a, b) => a.room - b.room);
  return all.length >= 2 && all[0].room <= STUCK && all[1].room >= all[0].room + FREER ? all[0].square : null;
}

const squares = (n: number) => (n === 0 ? "nowhere to go" : n === 1 ? "only one square to go to" : `only ${n} squares to go to`);

function build(kind: QuizKind, c: Chess, found: Danger[], mates: { from: string; to: string; san: string }[], idle: Square | null): Quiz {
  const right = found.map((d) => d.square);
  // With what matters as much: the wrong piece can lose what the right one wins.
  const all = found.map((d) => `${nameOf(c, d.square)} with ${nameOf(c, d.by)}`);
  switch (kind) {
    case "mate":
      return {
        kind,
        title: "Where can the bot checkmate you?",
        text: "It could mate you with its next move if you do nothing. Tap the square its piece would go to.",
        right: mates.map((m) => m.to),
        answer: `The bot wants to play ${mates[0].san}. Stop that first.`,
        marks: [],
        arrow: { from: mates[0].from, to: mates[0].to },
      };
    case "danger":
      return {
        kind,
        title: "What can the bot win by taking it?",
        text: "Tap a piece or pawn of yours that isn't protected well enough.",
        right,
        nothing: "Nothing",
        answer: right.length
          ? `The bot can take ${list(all, "and")}. ${right.length > 1 ? "Look after the most important one" : "Move it, protect it"}, or do something bigger.`
          : "Nothing of yours can be taken for free. You can follow your own plan.",
        marks: right.map((square) => ({ square, mine: true })),
      };
    case "free":
      return {
        kind,
        title: "What can you win by taking it?",
        text: "Tap a piece or pawn of the bot that isn't protected well enough.",
        right,
        nothing: "Nothing",
        answer: right.length ? `You can take ${list(all, "or")}. Before you do, look at what the bot plays next.` : "Everything the bot has is protected well enough. Improve a piece instead.",
        marks: right.map((square) => ({ square, mine: false })),
      };
    case "idle":
      return {
        kind,
        title: "Which knight or bishop does the least?",
        text: "Count the good squares each of yours can go to, and tap the one with the fewest.",
        right: [idle!],
        answer: `${Cap(nameOf(c, idle!))} has ${squares(room(c, idle!))}. When nothing else is going on, find it a better place.`,
        marks: [{ square: idle!, mine: false }],
      };
  }
}

/**
 * The question for this position, with you to move, or null when it isn't the time for one.
 * steps: the moves so far; asked: the questions so far; from: how many moves were played for you.
 */
export function quizAt(steps: LineStep[], you: Color, asked: Asked[], { startFen = START_FEN, from = 0 } = {}): Quiz | null {
  const at = steps.length;
  const last = steps.at(-1);
  if (!last || at - from < 2 || (startFen === START_FEN && at < OPENING)) return null;
  const c = new Chess(last.fen);
  if (c.turn() !== you || c.isCheck() || c.moves().length < 2) return null;

  const before = asked.filter((a) => a.at < at).at(-1);
  const turns = before ? (at - before.at) / 2 : PAUSE;
  const calm = (at - (before?.at ?? Math.max(from, startFen === START_FEN ? OPENING : 0))) / 2 >= CALM;
  if (asked.some((a) => a.at === at) || turns < 2) return null;

  const passed = passTurn(last.fen);
  const mates = passed ? new Chess(passed).moves({ verbose: true }).filter((m) => m.san.endsWith("#")) : [];
  if (mates.length) return build("mate", c, [], mates, null);
  if (turns < PAUSE) return null;

  const { pieces } = dangersIn(last.fen, you);
  const mine = pieces.filter((p) => p.color === you);
  const theirs = pieces.filter((p) => p.color !== you);
  // What was there on your last turn too, you have seen or left. Taking back is plain to see.
  const old = pieces.length ? dangersIn(steps[at - 3]?.fen ?? startFen, you).pieces : [];
  const isNew = (p: Danger) => !old.some((o) => o.square === p.square && o.piece === p.piece) && !(p.square === last.to && last.san.includes("x"));
  const news = pieces.filter((p) => calm || p.piece !== "p").filter(isNew)[0]; // the most to win first
  if (news) return build(news.color === you ? "danger" : "free", c, news.color === you ? mine : theirs, [], null);

  if (!calm) return null;
  const idle = idleOf(c, you);
  if (idle && before?.kind !== "idle") return build("idle", c, [], [], idle);
  const kind = before?.kind === "danger" ? "free" : "danger";
  const found = kind === "danger" ? mine : theirs;
  return found.length ? null : build(kind, c, [], [], null);
}

/** What to say about a wrong square, or null when tapping it can't have been an answer. */
export function wrongAt(q: Quiz, fen: string, you: Color, square: string): string | null {
  const c = new Chess(fen);
  const p = c.get(square as Square);
  if (q.kind === "mate") return `There is no checkmate on ${square}. Look at the checks the bot can give.`;
  if (!p || (p.color === you) !== (q.kind !== "free")) return null;
  const name = Cap(nameOf(c, square));
  if (q.kind === "idle") {
    if (!"nb".includes(p.type)) return null;
    return `${name} has ${room(c, square as Square)} squares to go to. Another one has fewer.`;
  }
  if (p.type === "k") return null;
  const hit = c.attackers(square as Square, other(p.color)).length > 0;
  const by = q.kind === "danger" ? "Nothing attacks" : "You don't attack";
  return hit ? `${name} is attacked, but protected well enough.` : `${by} ${name[0].toLowerCase()}${name.slice(1)}.`;
}

/** At the end of the game; null when you weren't asked, or didn't answer. */
export function quizSummary(asked: Asked[] = []): string | null {
  const done = asked.filter((a) => a.how !== "skipped");
  const n = done.length;
  if (!n) return null;
  const first = done.filter((a) => a.how === "right").length;
  const score = n === 1 ? `The coach asked you one question, and you ${first ? "got it right" : "missed it"}.` : `The coach asked you ${n} questions, and you got ${first === n ? "all of them" : first || "none"} right the first time.`;
  const TIP: Record<QuizKind, string> = {
    mate: "Look at every check the bot has before you move.",
    danger: "After each move of the bot, ask yourself what it attacks now.",
    free: "Before each move, look for pieces of the bot that nothing protects.",
    idle: "In a quiet position, find the piece that does the least and move that one.",
  };
  const wrong = done.filter((a) => a.how !== "right").map((a) => a.kind);
  const most = wrong.sort((a, b) => wrong.filter((k) => k === b).length - wrong.filter((k) => k === a).length)[0];
  return most ? `${score} ${TIP[most]}` : score;
}
