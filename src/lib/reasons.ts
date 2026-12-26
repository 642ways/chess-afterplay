import { Chess, type Color as ChessColor, type Move, type Square } from "chess.js";
import { PIECE_NAME, play, VALUE } from "./line";
import { positionalReason, type PositionalWhy } from "./positional";
import { colorName, other } from "./score";
import type { Color, EngineLine, GameMove, PositionEval, Score } from "./types";

/*
 * Why a move was bad: what the engine's line wins, and how. Nothing here is a guess from
 * the look of the position. A reason needs the engine's own moves to win something, and
 * a mistake is only blamed for what the better move would have avoided.
 */

const LOOK = 8; // how many moves of the line to follow
const SEEN = 5; // a longer way to win something, or to mate, is more than a person can be expected to see

export interface Target {
  piece: string;
  square: string;
}

export interface Idea {
  /*
   * take:       the first move wins a piece or pawn at once
   * fork:       one piece attacks two or more targets
   * skewer:     the attacked piece moves away and the one behind it falls
   * discovered: moving one piece opens the attack of another
   * pin:        the piece can't leave, because of what stands behind it
   * trap:       the attacked piece has no safe square
   * later:      material falls after a few moves, in some other way
   */
  kind: "mate" | "take" | "fork" | "skewer" | "discovered" | "pin" | "trap" | "promote" | "later";
  san: string; // the first move
  gain: number; // in pawns, when the line has settled
  soon?: number; // in pawns, when the trade around the winning move is over; some of it can come back later
  targets: Target[];
  line: string[]; // the moves up to the one that wins it
  free?: boolean; // take: nothing could take back
  mateIn?: number;
  swap?: [won: string, given: string]; // one piece for one smaller piece, once the even trades are left out
}

const worth = (m: Move) => (m.captured ? VALUE[m.captured] : 0) + (m.promotion ? VALUE[m.promotion] - 1 : 0);

/** Material won by the side to move after each move of the line, cut where the captures have settled. */
function balance(moves: Move[]): number[] {
  let end = Math.min(LOOK, moves.length);
  while (end < moves.length && moves[end].captured) end++;
  let sum = 0;
  const out = moves.slice(0, end).map((m, i) => (sum += i % 2 ? -worth(m) : worth(m)));
  // The line ends on a capture: count on the piece being taken back if it can be.
  const last = moves[end - 1];
  if (last?.captured && end === moves.length && canTake(last.after, last.to)) {
    out.push(sum + (end % 2 ? -1 : 1) * VALUE[last.promotion ?? last.piece]);
  }
  return out;
}

const canTake = (fen: string, square: string) => new Chess(fen).moves({ verbose: true }).some((m) => m.to === square);

/** Material the side to move ends up with from the line; negative when it loses some. */
export function materialOf(fen: string, line: EngineLine | undefined): number {
  return balance(play(fen, line?.pv ?? [])).at(-1) ?? 0;
}

/** What the first moves of a line come down to when it is one piece for a smaller one. n: how many moves, one more when the last piece is taken back. */
function swapOf(moves: Move[], n: number): Idea["swap"] {
  if (moves.slice(0, n).some((m) => m.promotion)) return undefined;
  const [won, given]: string[][] = [[], []];
  moves.slice(0, n).forEach((m, i) => m.captured && (i % 2 ? given : won).push(m.captured));
  if (n > moves.length) (moves.length % 2 ? given : won).push(moves.at(-1)!.piece);
  for (const p of [...won]) if (given.includes(p)) [won, given].forEach((l) => l.splice(l.indexOf(p), 1));
  const [a, b] = [won[0], given[0]];
  return won.length === 1 && given.length === 1 && b !== "p" && VALUE[a] - VALUE[b] >= 2 ? [a, b] : undefined;
}

/** The squares strictly between two on the same rank, file or diagonal; empty when they aren't. */
function between(a: string, b: string): string[] {
  const [ax, ay, bx, by] = [a.charCodeAt(0), +a[1], b.charCodeAt(0), +b[1]];
  const [dx, dy] = [bx - ax, by - ay];
  if (dx && dy && Math.abs(dx) !== Math.abs(dy)) return [];
  const n = Math.max(Math.abs(dx), Math.abs(dy));
  return Array.from({ length: Math.max(0, n - 1) }, (_, i) => String.fromCharCode(ax + Math.sign(dx) * (i + 1)) + (ay + Math.sign(dy) * (i + 1)));
}

/**
 * What the side to move wins with this line, or null when it wins nothing.
 * owed: what the opponent took on the move before, so taking back isn't a gain.
 */
export function ideaOf(fen: string, line: EngineLine | undefined, owed = 0): Idea | null {
  const moves = play(fen, line?.pv ?? []);
  const first = moves[0];
  if (!line || !first) return null;
  const me = first.color;

  if (line.score.kind === "mate") {
    if (line.score.value > 0 !== (me === "w")) return null;
    if (Math.abs(line.score.value) > SEEN) return null;
    return { kind: "mate", san: first.san, gain: 0, targets: [], line: [first.san], mateIn: Math.abs(line.score.value) };
  }

  const sums = balance(moves).map((s) => s - owed);
  // Points where no trade is going on, so the material says something.
  const settled = sums.map((_, i) => i === sums.length - 1 || (i + 1 < moves.length && !moves[i + 1].captured));
  let gain = sums.at(-1)!;
  // A piece taken at once is the reason even when some of it comes back much later.
  const soon = sums[settled.indexOf(true)];
  const early = !!first.captured && VALUE[first.captured] >= 3 && soon >= 2 && soon > gain;
  if (early) gain = soon;
  if (gain < 1) return null;
  // The move that wins it: from there on, half of the gain or more is never given back.
  const kept = (i: number) =>
    sums[i] >= gain * 0.5 &&
    !(moves[i + 1]?.to === moves[i].to && sums[i + 1] < gain * 0.5) && // taken back at once: a trade
    sums.every((s, j) => j < i || !settled[j] || s >= gain * 0.5);
  const at = early ? 0 : moves.findIndex((m, i) => i % 2 === 0 && worth(m) > 0 && kept(i));
  if (at < 0) return null;
  const won = moves[at];
  const base = { san: first.san, gain, soon: sums.find((_, i) => i >= at && settled[i]), line: moves.slice(0, at + 1).map((m) => m.san) };
  if (won.promotion && VALUE[won.captured ?? "k"] < 3) return { ...base, kind: "promote", targets: [] };
  if (!won.captured) return null;
  const target = { piece: won.captured as string, square: won.to as string };

  if (at === 0) return { ...base, kind: "take", targets: [target], free: owed === 0 && !canTake(first.after, first.to) };
  if (gain < 2 && at >= SEEN) return null; // a pawn that far away is no reason
  if (at === 2) {
    const how = tactic(moves, me, target);
    if (how) return { ...base, ...how };
  }
  const caught = moves.map((m, i) => (i > 2 && i >= at && i % 2 === 0 && m.captured ? trapped(moves, i, me) : null)).find((t) => t);
  if (caught) return { ...base, kind: "trap", targets: [caught] };
  return { ...base, kind: "later", targets: [target], swap: owed ? undefined : swapOf(moves, sums.length) };
}

/** How the first move of three wins the piece that the third one takes. */
function tactic(moves: Move[], me: ChessColor, target: Target): Pick<Idea, "kind" | "targets"> | null {
  const [first, reply, won] = moves;
  const them = other(me);
  const c = new Chess(first.after);
  // Where the piece stood when it was attacked: it may have moved, and been taken there.
  const square = (reply.to === won.to ? reply.from : won.to) as Square;
  const at = { ...target, square: square as string };
  if (c.get(square)?.type !== target.piece) return null;
  const hit = (sq: Square) => c.attackers(sq, me);

  if (won.from === first.to) {
    const attacked = c
      .board()
      .flat()
      .filter((p) => p !== null && p.color === them && hit(p.square).includes(first.to))
      .map((p) => ({ piece: p!.type as string, square: p!.square as string }))
      .filter(
        (t) =>
          t.piece === "k" ||
          VALUE[t.piece] > VALUE[first.promotion ?? first.piece] ||
          (VALUE[t.piece] >= 3 && c.attackers(t.square as Square, them).length === 0),
      )
      .sort((a, b) => (b.piece === "k" ? 99 : VALUE[b.piece]) - (a.piece === "k" ? 99 : VALUE[a.piece]));
    if (attacked.length >= 2 && attacked.some((t) => t.square === square)) return { kind: "fork", targets: attacked };

    if (!hit(square).includes(first.to) && between(first.to, square).includes(reply.from)) {
      return { kind: "skewer", targets: [{ piece: reply.piece, square: reply.from }, at] };
    }
  } else if (between(won.from, square).includes(first.from) && hit(square).includes(won.from)) {
    return { kind: "discovered", targets: [at] };
  }

  const behind = VALUE[target.piece] >= 3 ? pinnedTo(c, square, me) : null;
  if (behind) return { kind: "pin", targets: [at, behind] };
  if (VALUE[target.piece] >= 3 && hit(square).length > 0 && !c.isCheck() && !hasSafeSquare(c, square, me)) {
    return { kind: "trap", targets: [at] };
  }
  return null;
}

/** The piece taken after some moves, when the first move attacked it and it had nowhere to go. */
function trapped(moves: Move[], at: number, me: ChessColor): Target | null {
  const [first] = moves;
  const won = moves[at];
  // Back from where it was taken to where it stood after the first move.
  let square = won.to as Square;
  for (let i = at - 1; i > 0; i -= 2) if (moves[i].to === square) square = moves[i].from;
  const c = new Chess(first.after);
  const p = c.get(square);
  if (!p || p.type !== won.captured || p.color === me || VALUE[p.type] < 3 || VALUE[p.type] <= VALUE[first.piece]) return null;
  if (!c.attackers(square, me).includes(first.to) || c.isCheck() || hasSafeSquare(c, square, me)) return null;
  return { piece: p.type, square };
}

/** The king, or a more valuable piece, right behind this one on the line of an attacker. */
function pinnedTo(c: Chess, square: Square, attacker: ChessColor): Target | null {
  const piece = c.get(square)!;
  const without = new Chess(c.fen());
  without.remove(square);
  for (const from of c.attackers(square, attacker)) {
    if (!"brq".includes(c.get(from)!.type)) continue;
    for (const p of c.board().flat()) {
      if (!p || p.color === attacker || p.square === square) continue;
      if (p.type !== "k" && VALUE[p.type] <= VALUE[piece.type]) continue;
      if (between(from, p.square).includes(square) && without.attackers(p.square, attacker).includes(from)) {
        return { piece: p.type, square: p.square };
      }
    }
  }
  return null;
}

function hasSafeSquare(c: Chess, square: Square, attacker: ChessColor): boolean {
  return c.moves({ square, verbose: true }).some((m) => {
    const after = new Chess(m.after);
    const hunters = after.attackers(m.to, attacker);
    const lost = VALUE[m.piece] - (m.captured ? VALUE[m.captured] : 0);
    if (hunters.length === 0 || lost < 1) return true;
    if (after.attackers(m.to, other(attacker)).length === 0) return false;
    return lost - Math.min(...hunters.map((h) => VALUE[after.get(h)!.type])) < 1;
  });
}

/* ---------- One move ---------- */

/** The reason behind a mistake, for counting. "missed-" means the better move won something. */
export type Why = "mate" | "piece" | "pawn" | "fork" | "line" | "trap" | "later" | "missed-mate" | "missed-piece" | "missed-tactic" | PositionalWhy | "quiet";

export interface Reason {
  why: Why;
  text?: string; // what the move allows, as a sentence
  better?: string; // what the better move does, to follow "Nd4 was stronger: "
  reply?: string; // the opponent's best answer
}

const LINE_KINDS = ["skewer", "discovered", "pin"];

/** Why the move was worse than the engine's choice. */
export function moveReason(move: GameMove, before: PositionEval, after: PositionEval, prev?: GameMove): Reason {
  const taken = (move.captured ? VALUE[move.captured] : 0) + (move.promotion ? VALUE[move.promotion] - 1 : 0);
  const best = before.lines[0];
  const reply = after.lines[0];
  const bestGain = materialOf(before.fen, best);
  const played = taken - materialOf(after.fen, reply);
  const drop = pawns(before.score, move.color) - pawns(after.score, move.color);
  const differs = bestGain - played >= 1; // the better move ends with more material
  const [next, answer] = [play(before.fen, best?.pv.slice(0, 2) ?? []), play(after.fen, reply?.pv.slice(0, 2) ?? [])];
  const avoided = next[1]?.lan !== answer[0]?.lan; // the reply isn't there anyway after the better move
  const gone = answer[1]?.lan !== next[0]?.lan; // the better move can't simply be played next
  // The reason has to be big enough for the damage: a lost pawn doesn't explain a lost game, a lost piece does.
  // A line that breaks off mid-fight can hide the difference in material; then the evaluation has to show it.
  const explains = (i: Idea, only: boolean) => {
    const piece = i.kind === "take" && VALUE[i.targets[0].piece] >= 3; // a whole piece, even if a pawn came back for it
    if (i.kind === "later" && i.gain < 2 && !differs) return false;
    if (i.gain >= Math.min(piece ? 2 : 3, 0.4 * drop) && (differs || drop >= 0.75 * i.gain)) return true;
    // A fork, a pin or a trap that wins a piece explains a big loss, even when some of it comes back later.
    const soon = i.soon ?? 0;
    const whole = i.kind === "pin" || i.kind === "trap" ? VALUE[i.targets[0].piece] - soon <= 1 : i.kind === "fork" || i.kind === "skewer";
    return only && whole && soon >= 2 && drop >= 2;
  };

  // A pawn that explains some of it, but not all.
  const partly = (i: Idea | null) => !!i && differs && i.gain === 1 && drop <= 4 && ["take", "later"].includes(i.kind) && i.targets[0].piece === "p";

  const theirs = ideaOf(after.fen, farMate(reply, other(move.color)), taken);
  const mine = ideaOf(before.fen, farMate(best, move.color));
  let allowed = theirs;
  if (allowed && allowed.kind !== "mate" && !explains(allowed, avoided)) allowed = null;
  let missed = mine;
  // On the way to a mate, only what is won with the first moves is worth naming.
  if (allowed?.kind === "later" && reply?.score.kind === "mate") allowed = null;
  if (missed?.kind === "later" && best?.score.kind === "mate") missed = null;
  if (missed?.kind === "mate") {
    if (after.score.kind === "mate" && after.score.value > 0 === (move.color === "w")) missed = null; // still mating
  } else if (missed && (!explains(missed, gone) || (missed.kind === "take" && move.captured && missed.targets[0].square === move.to))) {
    missed = null; // too small, or you took the same piece another way
  }

  const san = answer[0]?.san;
  const takesBack = prev?.captured && missed?.kind === "take" && missed.targets[0].square === prev.to;
  const why = whyOf(allowed, missed);
  const plan = why === "quiet" ? positionalReason(move, before, after, drop) : null;
  if (plan) return { ...plan, reply: san };
  if (why === "quiet" && avoided && partly(theirs)) {
    return { why: theirs!.kind === "take" ? "pawn" : "later", text: `It lets ${colorName(other(move.color))} ${phrase(theirs!, false)}. That is only part of the damage.`, reply: san };
  }
  if (why === "quiet" && gone && partly(mine) && mine!.targets[0].square !== move.to) {
    return { why: mine!.kind === "take" ? "missed-piece" : "missed-tactic", better: `it ${phrase(mine!, true)}, and that is only part of the difference`, reply: san };
  }
  return {
    why,
    text: allowed ? `It lets ${colorName(other(move.color))} ${phrase(allowed, false)}.` : undefined,
    better: missed ? (takesBack ? `it takes back on ${prev.to}` : `it ${phrase(missed, true)}`) : undefined,
    reply: san,
  };
}

/** A mate too far away to see is left out, so what the line wins on the way can be named. */
function farMate(line: EngineLine | undefined, color: Color): EngineLine | undefined {
  if (line?.score.kind !== "mate" || Math.abs(line.score.value) <= SEEN || line.score.value > 0 !== (color === "w")) return line;
  return { ...line, score: { kind: "cp", value: color === "w" ? 1000 : -1000 } };
}

/** The evaluation in pawns for one side, a mate counting as ten. */
function pawns(score: Score, color: Color): number {
  const white = score.kind === "cp" ? Math.max(-10, Math.min(10, score.value / 100)) : score.kind === "mate" ? Math.sign(score.value) * 10 : score.result === "1-0" ? 10 : score.result === "0-1" ? -10 : 0;
  return color === "w" ? white : -white;
}

function whyOf(allowed: Idea | null, missed: Idea | null): Why {
  if (allowed?.kind === "mate") return "mate";
  if (missed?.kind === "mate") return "missed-mate";
  if (allowed && allowed.gain * 2 >= (missed?.gain ?? 0)) {
    if (allowed.kind === "take") return allowed.targets[0].piece === "p" ? "pawn" : "piece";
    if (allowed.kind === "fork" || allowed.kind === "trap") return allowed.kind;
    return LINE_KINDS.includes(allowed.kind) ? "line" : "later";
  }
  if (!missed) return "quiet";
  return missed.kind === "take" ? "missed-piece" : "missed-tactic";
}

/** What the engine's choice wins, as a sentence about the move just played. Null for taking back. */
export function strength(before: PositionEval, color: Color, prev?: GameMove): string | null {
  const i = ideaOf(before.fen, before.lines[0]);
  if (!i || i.kind === "mate" || i.gain < 2) return null;
  if (prev?.captured && i.line.length === 1 && i.targets[0]?.square === prev.to) return null;
  return `It ${phrase(i, true)}.`;
}

const the = (t: Target) => `the ${PIECE_NAME[t.piece]}`;
const list = (v: string[]) => (v.length < 2 ? v.join("") : `${v.slice(0, -1).join(", ")} and ${v.at(-1)}`);

/** says: "forks the king and rook" about a move already named; otherwise "fork the king and rook with Nc2+". */
export function phrase(i: Idea, says: boolean): string {
  const s = says ? "s" : "";
  const [a, b] = i.targets;
  const by = says ? "" : ` with ${i.san}`;
  switch (i.kind) {
    case "mate":
      if (i.mateIn === 1) return says ? "is checkmate" : `checkmate${by}`;
      return `force${s} mate in ${i.mateIn}${says ? "" : `, starting with ${i.san}`}`;
    case "take":
      return `take${s} ${the(a)} on ${a.square}${i.free ? " for free" : by}`;
    case "fork":
      return `fork${s} the ${list(i.targets.map((t) => PIECE_NAME[t.piece]))}${by}`;
    case "skewer":
      return `attack${s} ${the(a)}${by} and take${s} ${the(b)} behind it`;
    case "discovered":
      return `uncover${s} an attack on ${the(a)}${by}`;
    case "pin":
      return `win${s} ${the(a)} on ${a.square}${by}, because it is pinned to ${the(b)}`;
    case "trap":
      return `trap${s} ${the(a)} on ${a.square}${by}`;
    case "promote":
      return `get${s} a new queen${says && i.line.length === 1 ? "" : way(i, says)}`;
    case "later":
      return `win${s} ${prize(i)}${way(i, says)}`;
  }
}

/** The moves, when there are few enough to follow. */
const way = (i: Idea, says: boolean) =>
  i.line.length <= SEEN ? `: ${i.line.join(" ")}` : says ? " in a few moves" : ` in a few moves, starting with ${i.san}`;

/** What a longer line wins, without claiming a whole piece when something was given for it. */
function prize(i: Idea): string {
  const [t] = i.targets;
  if (i.gain === 1) return "a pawn";
  if (t.piece === "p") return i.gain === 2 ? "two pawns" : "material";
  if (VALUE[t.piece] - i.gain <= 1) return `${the(t)} on ${t.square}`;
  if (i.swap) return `a ${PIECE_NAME[i.swap[0]]} for a ${PIECE_NAME[i.swap[1]]}`;
  return "material";
}
