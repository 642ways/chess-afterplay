import { Chess, type Color as ChessColor, type Move, type PieceSymbol, type Square } from "chess.js";
import { PIECE_NAME, play, VALUE } from "./line";
import { ideaOf, phrase } from "./reasons";
import { colorName, other, winFor } from "./score";
import { planIn, structureOf } from "./structures";
import type { Threat } from "./threat";
import type { EngineLine } from "./types";

/*
 * "What's my plan?" for one position, in plain words. Two rules keep it honest: a move is
 * only suggested when the engine finds it as good as the best one, or nearly, and every
 * reason given for it is checked on the board. A move without a reason we can check is
 * left out rather than explained with a guess.
 */

export type IdeaKind =
  | "tactic" // wins something, or takes back
  | "defend"
  | "castle"
  | "develop"
  | "sacrifice"
  | "trade"
  | "passer"
  | "outpost"
  | "chase"
  | "break"
  | "storm"
  | "seventh"
  | "file"
  | "pawn" // goes after a weak one
  | "block"
  | "attack"
  | "reroute"
  | "king"
  | "room"
  | "space"
  | "stop"
  | "prepare"
  | "only";

export interface PlanIdea {
  kind: IdeaKind;
  san: string;
  move: { from: string; to: string };
  title: string;
  text: string;
}

export interface Advice {
  side: ChessColor;
  first?: string; // comes before any plan: a check, a threat, a mate
  ideas: PlanIdea[]; // at most two, the best first
  notes: string[]; // at most two things to know about the position
  picture?: { name: string; text: string }; // the pawn structure, and what this side usually does in it
}

const NEAR = 4; // win chance, in points, that a suggestion may be below the best move
const ALONE = 6; // when the second move is this much worse, there is only one
const IDEAS = 2;
const NOTES = 2;

/** lines: the engine's best few, best first. Null when the game is over. */
export function adviceFor(fen: string, lines: EngineLine[], threat: Threat | null): Advice | null {
  const c = new Chess(fen);
  const best = lines[0];
  if (!best || c.moves().length === 0) return null;
  const me = c.turn();
  const them = other(me);
  const win = (l: EngineLine) => winFor(l.score, me);
  const move = (l: EngineLine) => play(fen, l.pv.slice(0, 1))[0];
  const from = (m: Move) => ({ san: m.san, move: { from: m.from as string, to: m.to as string } });
  const m = move(best);
  if (!m) return null;

  if (best.score.kind === "mate") {
    const mine = best.score.value > 0 === (me === "w");
    const n = Math.abs(best.score.value);
    const idea: PlanIdea = mine
      ? { kind: "tactic", ...from(m), title: "Go for mate", text: n === 1 ? `${m.san} is checkmate.` : `${colorName(me)} can force mate in ${n}, starting with ${m.san}.` }
      : { kind: "only", ...from(m), title: "Hold out", text: `${m.san} lasts the longest.` };
    return { side: me, first: mine ? undefined : `${colorName(them)} can force mate in ${n}.`, ideas: [idea], notes: [] };
  }

  const tactic = ideaOf(fen, best);
  if (tactic && !(tactic.kind === "later" && tactic.gain < 2)) {
    const text = `${colorName(me)} can ${phrase(tactic, false)}. That comes before any plan.`;
    const back = material(new View(c, me)) < 0;
    const title =
      tactic.kind === "take" ? `Take the ${PIECE_NAME[tactic.targets[0].piece]}` : tactic.kind === "promote" ? "Get a new queen" : back ? "Win material back" : "Win material first";
    const [, reply, next] = play(fen, best.pv);
    const gives = tactic.kind !== "mate" && reply?.to === m.to && next && VALUE[m.piece] - VALUE[m.captured ?? "k"] >= 2;
    const said = gives
      ? { title: `Give up the ${PIECE_NAME[m.piece]}, for more`, text: `After ${m.san} ${reply.san} comes ${next.san}, and ${colorName(me)} ends up with more material.` }
      : { title, text };
    return { side: me, ideas: [{ kind: "tactic", ...from(m), ...said }], notes: [] };
  }

  const danger = threat?.real ? threat : null;
  const board = new View(c, me);
  if (c.isCheck()) {
    const idea: PlanIdea = { kind: "only", ...from(m), title: "Get out of check", text: `${m.san} is the best way out.` };
    return { side: me, first: `${colorName(me)} is in check, so that comes first.`, ideas: [idea], notes: [] };
  }
  const ideas: PlanIdea[] = [];
  const near = lines.filter((l) => win(best) - win(l) <= NEAR).map((l) => play(fen, l.pv)).filter((moves) => moves[0]);
  for (const moves of near) {
    if (ideas.length === IDEAS) break;
    // With a threat on the board, a move is about the threat or it isn't mentioned.
    let said = danger ? defends(board, moves, danger) : describe(board, moves);
    if (danger && !said && moves === near[0]) said = { kind: "only", title: "Answer the threat", text: `The engine's answer is ${m.san}.` };
    if (said && !ideas.some((i) => i.kind === said.kind || i.title === said.title)) ideas.push({ ...from(moves[0]), ...said });
  }
  if (lines[1] && win(best) - win(lines[1]) > ALONE && !ideas.length) {
    ideas.push({ kind: "only", ...from(m), title: "One good move", text: `Everything except ${m.san} is clearly worse here.` });
  }
  if (!ideas.length) {
    ideas.push({ kind: "only", ...from(m), title: "No clear plan", text: `Nothing stands out here. ${m.san} is a good move that keeps things together.` });
  }
  if (danger) return { side: me, first: danger.text, ideas, notes: [] };
  const notes = notesOf(board, ideas, near);
  return { side: me, ideas, notes, picture: pictureOf(board, ideas, notes, win(best)) };
}

/* ---------- The board ---------- */

const fileOf = (s: string) => s.charCodeAt(0) - 97;
const rankOf = (s: string) => Number(s[1]) - 1;
const at = (f: number, r: number) => (f < 0 || f > 7 || r < 0 || r > 7 ? null : ((String.fromCharCode(97 + f) + (r + 1)) as Square));
const apart = (a: string, b: string) => Math.max(Math.abs(fileOf(a) - fileOf(b)), Math.abs(rankOf(a) - rankOf(b)));
/** The rank as its own side counts it: 1 is home, 8 is where pawns promote. */
const rel = (s: string, color: ChessColor) => (color === "w" ? rankOf(s) + 1 : 8 - rankOf(s));
const up = (color: ChessColor) => (color === "w" ? 1 : -1);

const LINES: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAGONALS: [number, number][] = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const STEPS: Partial<Record<PieceSymbol, [number, number][]>> = {
  n: [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]],
  b: DIAGONALS,
  r: LINES,
  q: [...LINES, ...DIAGONALS],
  k: [...LINES, ...DIAGONALS],
};

interface Man {
  type: PieceSymbol;
  color: ChessColor;
  square: Square;
}

/** Questions about a position, for the side that wants a plan. */
class View {
  readonly men: Man[];
  constructor(
    readonly c: Chess,
    readonly me: ChessColor,
  ) {
    this.men = c.board().flat().filter((p) => p !== null);
  }
  after = (m: Move) => new View(new Chess(m.after), this.me);
  of = (color: ChessColor, ...types: PieceSymbol[]) => this.men.filter((p) => p.color === color && (!types.length || types.includes(p.type)));
  king = (color: ChessColor) => this.of(color, "k")[0].square;
  queens = () => this.men.filter((p) => p.type === "q").length;
  pieces = () => this.men.filter((p) => !"pk".includes(p.type)).length;

  /** The squares a piece looks at, up to and including the first one that is taken. */
  sees(square: string): Square[] {
    const p = this.c.get(square as Square)!;
    if (p.type === "p") return [-1, 1].map((d) => at(fileOf(square) + d, rankOf(square) + up(p.color))).filter((s) => s !== null);
    const out: Square[] = [];
    for (const [df, dr] of STEPS[p.type]!) {
      for (let n = 1; n < ("nk".includes(p.type) ? 2 : 8); n++) {
        const s = at(fileOf(square) + df * n, rankOf(square) + dr * n);
        if (!s) break;
        out.push(s);
        if (this.c.get(s)) break;
      }
    }
    return out;
  }
  /** Where a piece could go without being taken by a pawn. */
  room = (square: string) => {
    const p = this.c.get(square as Square)!;
    return this.sees(square).filter((s) => this.c.get(s)?.color !== p.color && !this.hitByPawn(s, other(p.color)));
  };
  hitByPawn = (square: string, by: ChessColor) =>
    [-1, 1].some((d) => {
      const s = at(fileOf(square) + d, rankOf(square) - up(by));
      const p = s && this.c.get(s);
      return !!p && p.type === "p" && p.color === by;
    });
  pawnsOn = (file: number, color?: ChessColor) => this.men.filter((p) => p.type === "p" && fileOf(p.square) === file && (!color || p.color === color));

  /** No enemy pawn can ever attack this square. */
  safeFromPawns = (square: string, color: ChessColor) =>
    [-1, 1].every((d) => this.pawnsOn(fileOf(square) + d, other(color)).every((p) => rel(p.square, color) <= rel(square, color)));
  passed = (square: string, color: ChessColor) =>
    this.safeFromPawns(square, color) && this.pawnsOn(fileOf(square), other(color)).every((p) => rel(p.square, color) < rel(square, color));
  /** No pawn can ever protect it, and it can't simply walk on: it stands alone, or the square in front is guarded by a pawn. */
  weak(square: string, color: ChessColor): boolean {
    if (this.passed(square, color) && rel(square, color) >= 5) return false; // a danger, not a weakness
    const near = [-1, 1].flatMap((d) => this.pawnsOn(fileOf(square) + d, color));
    if (near.some((p) => rel(p.square, color) < rel(square, color))) return false;
    if (!near.length) return true;
    const front = at(fileOf(square), rankOf(square) + up(color))!;
    return this.hitByPawn(front, other(color)) && !this.hitByPawn(front, color);
  }
  /** Pieces (not pawns) of this color that look at a square on or next to the other king. */
  hunters = (color: ChessColor) => {
    const king = this.king(other(color));
    return this.of(color, "n", "b", "r", "q").filter((p) => this.sees(p.square).some((s) => apart(s, king) <= 1));
  };
}

/** The squares strictly between two on one line; none for a knight's jump. */
function between(a: string, b: string): string[] {
  const [df, dr] = [fileOf(b) - fileOf(a), rankOf(b) - rankOf(a)];
  if (df && dr && Math.abs(df) !== Math.abs(dr)) return [];
  return Array.from({ length: Math.max(0, apart(a, b) - 1) }, (_, i) => at(fileOf(a) + Math.sign(df) * (i + 1), rankOf(a) + Math.sign(dr) * (i + 1))!);
}

const list = (v: string[]) => (v.length < 2 ? v.join("") : `${v.slice(0, -1).join(", ")} and ${v.at(-1)}`);
const HOME: Partial<Record<PieceSymbol, string>> = { n: "bg", b: "cf" };
const isHome = (p: { type: PieceSymbol; color: ChessColor; square: string }) => rel(p.square, p.color) === 1 && !!HOME[p.type]?.includes(p.square[0]);

/* ---------- What a move is for ---------- */

type Said = Pick<PlanIdea, "kind" | "title" | "text">;
type Rule = (v: View, m: Move, moves: Move[]) => Said | null;

/** The move answers the threat in a way that can be seen. */
function defends(v: View, moves: Move[], threat: Threat): Said | null {
  if (!threat.move) return null;
  const m = moves[0];
  const { target, move } = threat;
  const them = colorName(other(v.me));
  if (m.to === move.from) return { kind: "defend", title: "Take the attacker", text: `${m.san} takes the piece that makes the threat.` };
  const p = target ? v.c.get(target as Square) : undefined;
  const mine = p?.color === v.me ? p : undefined;
  if (mine && m.from === target) {
    return { kind: "defend", title: `Move the ${PIECE_NAME[mine.type]} away`, text: `The ${PIECE_NAME[mine.type]} on ${target} is the target. ${m.san} takes it out of danger.` };
  }
  if (m.to === move.to && !m.captured) return { kind: "defend", title: `Get to ${move.to} first`, text: `${them} wants to go to ${move.to}. With ${m.san} the square is taken.` };
  if (between(move.from, move.to).includes(m.to)) {
    return { kind: "defend", title: "Block the attack", text: `${m.san} stands between the ${PIECE_NAME[v.c.get(move.from as Square)!.type]} on ${move.from} and ${move.to}.` };
  }
  const now = new Chess(m.after);
  const more = (square: string) => now.attackers(square as Square, v.me).length > v.c.attackers(square as Square, v.me).length;
  const attacker = v.c.get(move.from as Square)!;
  if (more(move.from) && attacker.type !== "k") {
    return { kind: "defend", title: `Attack the ${PIECE_NAME[attacker.type]} on ${move.from}`, text: `That piece makes the threat, and ${m.san} attacks it.` };
  }
  if (mine && more(target!)) return { kind: "defend", title: `Protect the ${PIECE_NAME[mine.type]} on ${target}`, text: `${m.san} adds a defender.` };
  if (more(move.to)) return { kind: "defend", title: `Guard ${move.to}`, text: `${them} wants to go to ${move.to}. ${m.san} adds a guard there.` };
  const hit = chase(v, m, moves) ?? breaks(v, m, moves);
  if (hit) return { kind: "defend", title: "cdef".includes(m.to[0]) ? "Hit back in the center" : "Hit back", text: hit.text.split(". ")[0].replace(/\.$/, "") + "." };
  return null;
}

const castle: Rule = (v, m, moves) => {
  if (m.san.startsWith("O-O")) return { kind: "castle", title: "Castle", text: `${m.san} brings the king to safety and a rook toward the middle.` };
  if (moves[2]?.san.startsWith("O-O") && isHome({ type: m.piece, color: v.me, square: m.from }) && v.queens() > 0) {
    return { kind: "castle", title: "Get ready to castle", text: `${m.san} brings out the ${PIECE_NAME[m.piece]}, and next the king can castle.` };
  }
  return null;
};

const develop: Rule = (v, m) => {
  if (!isHome({ type: m.piece, color: v.me, square: m.from }) || rel(m.to, v.me) === 1 || v.pieces() < 8) return null;
  const rest = v.of(v.me, "n", "b").filter((p) => p.square !== m.from && isHome(p)).map((p) => `the ${PIECE_NAME[p.type]} on ${p.square}`);
  const after = rest.length ? `After that, ${list(rest)} still ${rest.length > 1 ? "need" : "needs"} to come out.` : "It is the last knight or bishop still at home.";
  return { kind: "develop", title: `Develop the ${PIECE_NAME[m.piece]}`, text: `${m.san} brings it into the game. ${after}` };
};

const material = (v: View) => v.men.reduce((s, p) => s + (p.color === v.me ? 1 : -1) * VALUE[p.type], 0);

/** A piece given up near the king, with a check to follow. */
const sacrifice: Rule = (v, m, moves) => {
  const [, taken, next] = moves;
  if ("pk".includes(m.piece) || taken?.to !== m.to || !next || !/[+#]/.test(next.san)) return null;
  if (VALUE[m.piece] - (m.captured ? VALUE[m.captured] : 0) < 2 || next.to === m.to || apart(m.to, v.king(other(v.me))) > 1) return null;
  return { kind: "sacrifice", title: `Give the ${PIECE_NAME[m.piece]} to open the king`, text: `After ${m.san} ${taken.san} the attack goes on with ${next.san}.` };
};

const trade: Rule = (v, m, moves) => {
  if (!m.captured || VALUE[m.captured] < 3 || moves[1]?.to !== m.to) return null;
  const same = m.captured === m.piece;
  const title = same ? `Trade ${PIECE_NAME[m.piece]}s` : `Trade the ${PIECE_NAME[m.piece]} for the ${PIECE_NAME[m.captured]}`;
  if (material(v) >= 2 && VALUE[m.piece] === VALUE[m.captured]) {
    return { kind: "trade", title, text: `${colorName(v.me)} is ahead, and every trade makes the extra material count for more.` };
  }
  if (moves[1].piece === "p") {
    const them = other(v.me);
    const now = new View(new Chess(moves[1].after), v.me);
    const file = fileOf(m.to);
    if (now.pawnsOn(file, them).length > 1) return { kind: "trade", title, text: `Taking back leaves ${colorName(them)} with two pawns on the ${m.to[0]}-file.` };
  }
  if (m.piece === "n" && m.captured === "b" && v.of(v.me, "b").length === 2 && v.of(other(v.me), "b").length === 2) {
    return { kind: "trade", title, text: `After ${m.san}, ${colorName(v.me)} has both bishops and ${colorName(other(v.me))} only one. Two bishops together are strong when the position opens.` };
  }
  return null;
};

const passer: Rule = (v, m) => {
  if (m.piece !== "p" || !v.passed(m.from, v.me) || rel(m.to, v.me) < 4) return null;
  const left = 8 - rel(m.to, v.me);
  return {
    kind: "passer",
    title: "Push the passed pawn",
    text: `No ${colorName(other(v.me))} pawn can stop it anymore. After ${m.san} it needs ${left} more ${left === 1 ? "move" : "moves"} to become a queen.`,
  };
};

const outpost: Rule = (v, m, moves) => {
  // The knight, now or a little later in the engine's line.
  const i = [0, 2, 4].find((n) => {
    const x = moves[n];
    if (!x || x.piece !== "n" || x.captured || rel(x.to, v.me) < 4 || rel(x.to, v.me) > 6) return false;
    if (n > 0 && moves[n - 2].to !== x.from) return false;
    const now = new View(new Chess(x.after), v.me);
    return now.hitByPawn(x.to, v.me) && now.safeFromPawns(x.to, v.me);
  });
  if (i === undefined || moves.slice(0, i).some((x, n) => n % 2 === 0 && x.piece !== "n")) return null;
  const spot = moves[i].to;
  const way = i === 0 ? "" : `The way there is ${list(moves.slice(0, i + 1).filter((_, n) => n % 2 === 0).map((x) => x.san))}. `;
  return { kind: "outpost", title: `Put the knight on ${spot}`, text: `${way}A pawn protects it there, and no ${colorName(other(v.me))} pawn can ever chase it away.` };
};

const chase: Rule = (v, m, moves) => {
  if (m.piece !== "p" || m.captured) return null;
  const hit = v.after(m).sees(m.to).map((s) => v.c.get(s)).find((p) => p && p.color !== v.me && VALUE[p.type] >= 3);
  const square = v.after(m).sees(m.to).find((s) => VALUE[v.c.get(s)?.type ?? "k"] >= 3);
  if (!hit || !square || moves[1]?.from !== square) return null;
  return { kind: "chase", title: `Chase the ${PIECE_NAME[hit.type]}`, text: `${m.san} attacks the ${PIECE_NAME[hit.type]} on ${square} with a pawn, so ${colorName(other(v.me))} has to spend a move on it.` };
};

const WING = (file: number) => (file <= 2 ? "q" : file >= 5 ? "k" : "c");

const storm: Rule = (v, m) => {
  if (m.piece !== "p" || m.captured || v.queens() === 0) return null;
  const [mine, theirs] = [v.king(v.me), v.king(other(v.me))];
  if (rel(theirs, other(v.me)) > 2 || WING(fileOf(theirs)) === "c" || WING(fileOf(m.to)) !== WING(fileOf(theirs)) || WING(fileOf(mine)) === WING(fileOf(theirs))) return null;
  if (rel(m.to, v.me) < 4) return null;
  return {
    kind: "storm",
    title: "Attack the king with pawns",
    text: `${m.san} runs at the king on ${theirs}. ${colorName(v.me)}'s own king is on ${mine}, so these pawns aren't needed at home.`,
  };
};

const breaks: Rule = (v, m) => {
  if (m.piece !== "p" || m.captured) return null;
  const hit = v.after(m).sees(m.to).find((s) => v.c.get(s)?.type === "p" && v.c.get(s)?.color !== v.me);
  if (!hit) return null;
  const middle = "de".includes(hit[0]) && "cdef".includes(m.to[0]);
  return {
    kind: "break",
    title: middle ? "Challenge the center" : `Play the pawn break ${m.san}`,
    text: `${m.san} attacks the pawn on ${hit}. ${middle ? "Whoever controls the center has more room for the pieces." : "If pawns come off, lines open for the pieces behind them."}`,
  };
};

const seventh: Rule = (v, m) => {
  if (m.piece !== "r" || m.captured || rel(m.to, v.me) !== 7 || rel(m.from, v.me) === 7) return null;
  const pawns = v.after(m).sees(m.to).filter((s) => s[1] === m.to[1] && v.c.get(s)?.type === "p" && v.c.get(s)?.color !== v.me);
  if (!pawns.length) return null;
  return { kind: "seventh", title: "Bring a rook behind their pawns", text: `On ${m.to} the rook attacks ${pawns.length > 1 ? "the pawns" : "the pawn"} on ${list(pawns)} from the side.` };
};

const file: Rule = (v, m) => {
  const castled = m.san.startsWith("O-O");
  if (castled || m.piece !== "r" || m.captured || m.from[0] === m.to[0]) return null;
  const f = fileOf(m.to);
  if (v.pawnsOn(f, v.me).length) return null;
  const targets = v.pawnsOn(f, other(v.me));
  const was = v.pawnsOn(fileOf(m.from));
  const now = v.after(m);
  const partner = v.of(v.me, "r", "q").find((p) => p.square !== m.from && p.square[0] === m.to[0]);
  if (!targets.length && !was.length && !partner) return null; // from one open file to another: that's about something else
  const name = `${m.to[0]}-file`;
  if (!targets.length) {
    if (partner) return { kind: "file", title: `Double on the open ${name}`, text: `${m.san} puts a second piece next to the ${PIECE_NAME[partner.type]} on ${partner.square}. Two on one open file are hard to push back.` };
    return { kind: "file", title: `Put a rook on the open ${name}`, text: `There are no pawns on the ${name}, so after ${m.san} the rook can move along the whole of it.` };
  }
  const hit = targets.find((p) => now.sees(m.to).includes(p.square));
  if (!hit) return null;
  return { kind: "file", title: `Put a rook on the ${name}`, text: `${colorName(v.me)} has no pawn on the ${name}, so after ${m.san} the rook looks straight at the pawn on ${hit.square}.` };
};

/** The move, or the same piece's next one, attacks a pawn that no pawn can protect. */
const weakPawn: Rule = (v, m, moves) => {
  if (m.piece === "p" || m.piece === "k" || m.captured) return null;
  const old = v.sees(m.from);
  const next = moves[2] && moves[2].from === m.to && !moves[2].captured ? moves[2] : null;
  for (const x of [m, next]) {
    if (!x) continue;
    const now = new View(new Chess(x.after), v.me);
    const hit = now.sees(x.to).find((s) => {
      const p = now.c.get(s);
      return p?.type === "p" && p.color !== v.me && now.weak(s, p.color) && !old.includes(s);
    });
    if (hit) {
      return { kind: "pawn", title: `Go after the pawn on ${hit}`, text: `No ${colorName(other(v.me))} pawn can protect it, so the pieces have to. ${x === m ? m.san : `${m.san} and then ${x.san}`} attacks it.` };
    }
  }
  return null;
};

/** A piece right in front of a pawn that is passed, or that can't get help. */
const block: Rule = (v, m) => {
  if ("pq".includes(m.piece) || m.captured) return null;
  const s = at(fileOf(m.to), rankOf(m.to) + up(v.me));
  const p = s && v.c.get(s);
  if (!p || p.type !== "p" || p.color === v.me || rel(s, p.color) < 4) return null;
  if (!v.passed(s, p.color) && !v.weak(s, p.color)) return null;
  return { kind: "block", title: `Block the pawn on ${s}`, text: `With the ${PIECE_NAME[m.piece]} on ${m.to} the pawn can't move any further.` };
};

const attack: Rule = (v, m) => {
  if ("pk".includes(m.piece) || m.captured || v.queens() < 2) return null;
  const before = v.hunters(v.me);
  const now = v.after(m).hunters(v.me);
  if (now.length <= before.length || now.length < 2 || !now.some((p) => p.square === m.to)) return null;
  const rest = now.filter((p) => p.square !== m.to).map((p) => `the ${PIECE_NAME[p.type]} on ${p.square}`);
  return {
    kind: "attack",
    title: "Bring another piece to the attack",
    text: `After ${m.san} the ${PIECE_NAME[m.piece]} aims at the squares around the king, together with ${list(rest)}.`,
  };
};

const reroute: Rule = (v, m, moves) => {
  const next = moves[2];
  if (!"nb".includes(m.piece) || m.captured || !next || next.from !== m.to || next.captured || next.to === m.from) return null;
  const end = new View(new Chess(next.after), v.me);
  const [was, is] = [v.room(m.from).length, end.room(next.to).length];
  if (is < was + 2) return null;
  return { kind: "reroute", title: `Bring the ${PIECE_NAME[m.piece]} to ${next.to}`, text: `${m.san} and then ${next.san}. From ${m.from} it reaches ${squares(was)}, from ${next.to} it reaches ${is}.` };
};

const kingWalk: Rule = (v, m) => {
  if (m.piece !== "k" || m.san.startsWith("O") || v.queens() > 0 || v.pieces() > 4) return null;
  const middle = (s: string) => Math.abs(fileOf(s) - 3.5) + Math.abs(rankOf(s) - 3.5);
  if (middle(m.to) >= middle(m.from)) return null;
  return { kind: "king", title: "Bring the king into the game", text: `The queens are gone, so the king can help like any other piece. ${m.san} takes it closer to the middle.` };
};

const squares = (n: number) => `${n} ${n === 1 ? "square" : "squares"}`;

const room: Rule = (v, m) => {
  if ("pk".includes(m.piece) || m.captured) return null;
  if (m.piece === "q" && v.pieces() > 10) return null; // an early queen move is about something else
  const [was, is] = [v.room(m.from).length, v.after(m).room(m.to).length];
  if (is < was + 3) return null;
  return { kind: "room", title: `Give the ${PIECE_NAME[m.piece]} more room`, text: `From ${m.from} it reaches ${squares(was)}, from ${m.to} it reaches ${is}.` };
};

/** A pawn move that takes a square away from an enemy knight, bishop or pawn. */
const stop: Rule = (v, m) => {
  if (m.piece !== "p" || m.captured) return null;
  for (const s of v.after(m).sees(m.to)) {
    if (rel(s, v.me) > 5 || v.c.get(s) || v.hitByPawn(s, v.me)) continue;
    const p = v.of(other(v.me), "n", "b").find((x) => v.sees(x.square).includes(s));
    if (p) return { kind: "stop", title: `Keep the ${PIECE_NAME[p.type]} out`, text: `The ${PIECE_NAME[p.type]} on ${p.square} could go to ${s}. After ${m.san} a pawn guards that square.` };
  }
  for (const s of v.after(m).sees(m.to)) {
    const them = other(v.me);
    const one = at(fileOf(s), rankOf(s) - up(them))!;
    const two = at(fileOf(s), rankOf(s) - 2 * up(them));
    const isPawn = (x: Square | null) => !!x && v.c.get(x)?.type === "p" && v.c.get(x)?.color === them;
    if (v.c.get(s) || v.hitByPawn(s, v.me) || !(isPawn(one) || (rel(s, them) === 4 && !v.c.get(one) && isPawn(two)))) continue;
    return { kind: "stop", title: `Stop ${s}`, text: `${colorName(them)} could push a pawn to ${s}. After ${m.san} a pawn guards that square.` };
  }
  return null;
};

const space: Rule = (v, m) => {
  if (m.piece !== "p" || m.captured) return null;
  if (["d4", "e4", "d5", "e5"].includes(m.to) && v.pieces() >= 8) return { kind: "space", title: "Take space in the center", text: `${m.san} puts a pawn in the middle and gives the pieces behind it more room.` };
  return null;
};

/** Nothing about the move itself, but the engine's next move is a pawn break, a rook on a file or castling. */
const prepare: Rule = (v, m, moves) => {
  const next = moves[2];
  if (!next || !moves[1] || m.captured || next.from === m.to) return null;
  const later = new View(new Chess(next.before), v.me);
  const said = breaks(later, next, moves.slice(2)) ?? file(later, next, moves.slice(2)) ?? outpost(later, next, [next]);
  if (!said) return null;
  return { kind: "prepare", title: `${said.title}, after ${m.san}`, text: `Start with ${m.san}. ${said.text}` };
};

const RULES: Rule[] = [castle, develop, sacrifice, trade, passer, outpost, chase, storm, breaks, seventh, file, weakPawn, block, attack, reroute, kingWalk, room, space, stop, prepare];

function describe(v: View, moves: Move[]): Said | null {
  for (const rule of RULES) {
    const said = rule(v, moves[0], moves);
    if (said) return said;
  }
  return null;
}

/* ---------- What to know about the position ---------- */

/** near: the good lines, as moves. A note that gives advice needs one of them to agree. */
function notesOf(v: View, ideas: PlanIdea[], near: Move[][]): string[] {
  const { me } = v;
  const them = other(me);
  const [Me, Them] = [colorName(me), colorName(them)];
  const said = ideas.map((i) => `${i.title} ${i.text}`).join(" ");
  const out: string[] = [];
  const add = (square: string | null, text: string) => {
    if (!square || !said.includes(square)) out.push(text);
  };
  const cover = (color: ChessColor) => {
    const k = v.king(color);
    return v.of(color, "p").filter((p) => Math.abs(fileOf(p.square) - fileOf(k)) <= 1 && rel(p.square, color) > rel(k, color) && rel(p.square, color) <= rel(k, color) + 2).length;
  };
  const late = Number(v.c.fen().split(" ")[5]) >= 9;
  const middle = (color: ChessColor) => rel(v.king(color), color) === 1 && WING(fileOf(v.king(color))) === "c";

  if (v.queens() === 2 && late) {
    const castles = near.some((moves) => moves.some((m, i) => i % 2 === 0 && m.san.startsWith("O-O")));
    if (middle(me) && castles && !ideas.some((i) => i.kind === "castle")) add(null, `${Me}'s king is still in the middle. Keep castling in mind.`);
    if (middle(them)) add(null, `${Them}'s king is still in the middle, so open lines there help ${Me}.`);
    else if (cover(them) <= 1) add(null, `${Them}'s king has ${cover(them) ? "only one pawn" : "no pawns"} in front of it.`);
  }
  const passers = (color: ChessColor) => v.of(color, "p").filter((p) => v.passed(p.square, color) && rel(p.square, color) >= 5).sort((a, b) => rel(b.square, color) - rel(a.square, color));
  const danger = passers(them)[0];
  if (danger) add(danger.square, `${Them} has a passed pawn on ${danger.square}. Keep a piece in front of it.`);
  const mine = passers(me)[0];
  if (mine) add(mine.square, `${Me} has a passed pawn on ${mine.square}. It gets stronger with every trade.`);

  if (late) {
    const target = v.of(them, "p").find((p) => v.weak(p.square, them) && !v.pawnsOn(fileOf(p.square), me).length);
    if (target) add(target.square, `${Them}'s pawn on ${target.square} is a target: no pawn can protect it.`);
    const stuck = v.of(me, "n", "b").find((p) => {
      const better = near[0].find((m, i) => i % 2 === 0 && m.from === p.square && m.piece === p.type);
      return v.room(p.square).length <= 2 && better && new View(new Chess(better.after), me).room(better.to).length >= 4;
    });
    if (stuck) add(stuck.square, `${Me}'s ${PIECE_NAME[stuck.type]} on ${stuck.square} has almost nowhere to go. Look for a better square for it.`);
    const own = v.of(me, "p").find((p) => v.weak(p.square, me) && !v.pawnsOn(fileOf(p.square), them).length);
    if (own) add(own.square, `Look after ${Me}'s pawn on ${own.square}: no pawn can protect it.`);
    if (v.of(me, "r").length && v.pieces() >= 6) {
      const free = [2, 3, 4, 5, 1, 6, 0, 7].find((f) => !v.pawnsOn(f).length && !v.men.some((p) => "rq".includes(p.type) && fileOf(p.square) === f));
      if (free !== undefined && !ideas.some((i) => i.kind === "file")) add(null, `The ${String.fromCharCode(97 + free)}-file is open, and no rook or queen is on it yet.`);
    }
  }
  return out.slice(0, NOTES);
}

/* ---------- The bigger picture ---------- */

const DECIDED = 30; // win chance, in points from even: past this the game is about the material, not the structure

/** What the pawn structure asks for, in a middlegame that is still a game. Leaves out what the ideas and notes say. */
function pictureOf(v: View, ideas: PlanIdea[], notes: string[], win: number): Advice["picture"] {
  const home = v.men.filter(isHome).length;
  const opening = home > 3 && Number(v.c.fen().split(" ")[5]) < 9;
  const endgame = v.pieces() < (v.queens() ? 6 : 8);
  if (opening || endgame || Math.abs(win - 50) > DECIDED || ideas.some((i) => i.kind === "sacrifice")) return undefined;
  const found = structureOf(v.c.fen(), { race: !ideas.some((i) => i.kind === "storm") });
  if (!found) return undefined;
  const gone = ideas.some((i) => i.kind === "trade" && /bishop/.test(i.title)) ? "bishops" : ""; // no praise for a bishop that is being traded
  const said = [...ideas.map((i) => `${i.title} ${i.text}`), ...notes, gone].join(" ");
  const text = planIn(found, v.me, said, notes.length === NOTES ? 2 : 3);
  return text ? { name: found.name, text } : undefined;
}
