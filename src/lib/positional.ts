import { Chess, type Color as ChessColor, type Move, type Square } from "chess.js";
import { PIECE_NAME, play, VALUE } from "./line";
import { colorName, other } from "./score";
import type { Color, GameMove, PositionEval } from "./types";

/*
 * Reasons that aren't about material: a piece chased away, a king without cover, the
 * center, a passed pawn, a trade, a piece still at home. Each needs the engine's own next moves to show it,
 * and the better move to avoid it. Otherwise nothing is said.
 */

export type PositionalWhy = "king" | "chased" | "space" | "passer" | "trade" | "develop";

export interface Positional {
  why: PositionalWhy;
  text?: string; // what the move allows, as a sentence
  better?: string; // what the better move does, to follow "d4 was stronger: "
}

const SMALL = 1.5; // pawns: the most that a bit of space or development can explain
const ENDGAME = 6; // pieces besides kings and pawns

/** Why the move was worse, when nothing is won or lost. drop: pawns of evaluation lost. */
export function positionalReason(move: GameMove, before: PositionEval, after: PositionEval, drop: number): Positional | null {
  return plainReason(move, before, after, drop) ?? furtherReason(move, before, after, drop);
}

function plainReason(move: GameMove, before: PositionEval, after: PositionEval, drop: number): Positional | null {
  const best = play(before.fen, before.lines[0]?.pv ?? []);
  const reply = play(after.fen, after.lines[0]?.pv ?? []);
  if (!best[0] || !reply[0]) return null;
  const them = colorName(other(move.color));
  // Blamed only for what the better move avoids, and missed only if it can't simply be played next.
  const avoided = best[1]?.lan !== reply[0].lan;
  const gone = reply[1]?.lan !== best[0].lan;

  if (drop <= 8) {
    const cover = coverOf(move);
    if (cover && checks(reply) >= 1 && checks(best.slice(1)) === 0) {
      return { why: "king", text: `It weakens the pawns in front of the king, and ${them} can use that: ${upToCheck(reply)}.` };
    }
    if (avoided && checks(reply) >= 2 && checks(best.slice(1)) === 0 && queens(after.fen)) {
      return { why: "king", text: `It lets ${them} go after the king, starting with ${reply[0].san}.` };
    }
    if (checks(best) >= 2 && checks(reply.slice(1)) === 0 && queens(before.fen)) return { why: "king", better: "it goes after the king" };
  }
  if (drop <= 4) {
    const chased = avoided ? chase(reply) : null;
    if (chased) {
      return {
        why: "chased",
        text:
          chased.square === move.to
            ? `The ${PIECE_NAME[chased.type]} can't stay on ${move.to}: ${them} attacks it with ${reply[0].san}.`
            : `It lets ${them} gain time by attacking the ${PIECE_NAME[chased.type]} on ${chased.square} with ${reply[0].san}.`,
      };
    }
  }
  if (drop > 2.5) return null;

  if (givesUpCastling(move) && queens(after.fen)) return { why: "king", text: "It gives up castling, so the king stays in the middle." };
  if (gone && best[0].san.startsWith("O-O") && queens(before.fen)) return { why: "king", better: "it brings the king to safety" };
  if (avoided) {
    if (passer(reply)) return { why: "passer", text: `It lets ${them} push the passed pawn to ${reply[0].to}.` };
    if (drop <= SMALL && center(reply[0])) return { why: "space", text: `It lets ${them} take space in the center with ${reply[0].san}.` };
  }
  if (gone) {
    const hit = chase(best);
    if (hit) return { why: "chased", better: `it gains time by attacking the ${PIECE_NAME[hit.type]} on ${hit.square}` };
    if (passer(best)) return { why: "passer", better: "it pushes the passed pawn" };
    if (drop <= SMALL && center(best[0])) return { why: "space", better: "it takes space in the center" };
  }
  return null;
}

/** Reasons that are less common, or say less: looked for when the ones above find nothing. */
function furtherReason(move: GameMove, before: PositionEval, after: PositionEval, drop: number): Positional | null {
  const best = play(before.fen, before.lines[0]?.pv ?? []);
  const reply = play(after.fen, after.lines[0]?.pv ?? []);
  if (!best[0] || !reply[0]) return null;
  const them = colorName(other(move.color));
  // Not blamed for what comes a little later after the better move as well.
  const avoided = !best.slice(1, 6).some((m) => m.lan === reply[0].lan);
  const gone = reply[1]?.lan !== best[0].lan;
  const mates = (p: PositionEval, by: Color) => p.score.kind === "mate" && p.score.value > 0 === (by === "w");

  if (mates(after, other(move.color)) && !mates(before, other(move.color)) && checks(reply) >= 2) {
    return { why: "king", text: `It lets ${them} go after the king, starting with ${reply[0].san}, and that ends in mate.` };
  }
  if (mates(before, move.color) && !mates(after, move.color) && checks(best) >= 2) return { why: "king", better: "it goes after the king, and that ends in mate" };
  if (drop <= 8) {
    // One queen is enough for an attack. Without one, two checks happen by the way.
    const hunt = (moves: Move[]) => checks(moves) >= (hasQueen(moves[0]) ? 2 : 3);
    if (avoided && hunt(reply) && checks(best.slice(1)) === 0) {
      return { why: "king", text: `It lets ${them} ${hasQueen(reply[0]) ? "go after the king" : "chase the king with checks"}, starting with ${reply[0].san}.` };
    }
    if (gone && hunt(best) && checks(reply.slice(1)) === 0) return { why: "king", better: hasQueen(best[0]) ? "it goes after the king" : "it chases the king with checks" };
  }
  if (drop <= 6 && pieces(before.fen) <= ENDGAME) {
    // In a pawn race every move counts, so the same push a few moves later is another matter.
    if (best[1]?.lan !== reply[0].lan && passer(reply)) return { why: "passer", text: `It lets ${them} push the passed pawn to ${reply[0].to}.` };
    if (gone && passer(best)) return { why: "passer", better: "it pushes the passed pawn" };
  }
  if (drop > 2.5) return null;

  if (avoided) {
    const hit = hitAndTake(reply);
    if (hit) {
      const target = `the ${PIECE_NAME[hit.type]} on ${hit.square}`;
      const how = hit.takes ? `take the pawn on ${reply[0].to} and attack ${target}` : `gain time by attacking ${target}`;
      return { why: "chased", text: `It lets ${them} ${how} with ${reply[0].san}.` };
    }
    if (losesCastling(reply) && !kingWalks(best)) {
      return { why: "king", text: `It lets ${them} play ${reply[0].san}, and after ${reply[1].san} ${colorName(move.color)} can't castle anymore.` };
    }
    const bare = opensKing(reply);
    if (bare) return { why: "king", text: `It lets ${them} play ${reply[0].san}, and after ${reply[1].san} ${colorName(move.color)}'s king has no pawn on the ${bare}-file.` };
  }
  if (gone) {
    const hit = hitAndTake(best);
    if (hit) {
      const target = `the ${PIECE_NAME[hit.type]} on ${hit.square}`;
      return { why: "chased", better: hit.takes ? `it takes the pawn on ${best[0].to} and attacks ${target}` : `it gains time by attacking ${target}` };
    }
    const bare = opensKing(best);
    if (bare) return { why: "king", better: `after ${best[1].san} ${them}'s king has no pawn on the ${bare}-file` };
    if (losesCastling(best) && !kingWalks(reply)) return { why: "king", better: `after ${best[1].san} ${them} can't castle anymore` };
    const what = goodTrade(best);
    if (what) return { why: "trade", better: `it trades ${what}, which usually helps the side with more material` };
  }
  if (avoided) {
    const what = goodTrade(reply);
    if (what) return { why: "trade", text: `It lets ${them} trade ${what} with ${reply[0].san}, which usually helps the side with more material.` };
  }
  if (drop > SMALL) return null;

  const pawnHit = avoided ? hitsCenter(reply[0]) : null;
  if (pawnHit) return { why: "space", text: `It lets ${them} attack the pawn on ${pawnHit} in the center with ${reply[0].san}.` };
  const mine = gone ? hitsCenter(best[0]) : null;
  if (mine) return { why: "space", better: `it attacks the pawn on ${mine} in the center` };
  const played = play(move.fenBefore, [move.uci])[0];
  if (gone && develops(best[0]) && !develops(played) && !played.captured && !played.san.startsWith("O-O") && !new Chess(move.fenBefore).isCheck()) {
    return { why: "develop", better: `it brings the ${PIECE_NAME[best[0].piece]} into the game` };
  }
  return null;
}

/** A check by the side that starts the line. One that takes a piece is about the piece. */
const isCheck = (m: Move, i: number) => i % 2 === 0 && /[+#]$/.test(m.san) && VALUE[m.captured ?? "p"] < 3;
/** How many of its first three moves are checks. */
const checks = (moves: Move[]) => moves.slice(0, 5).filter(isCheck).length;
const upToCheck = (moves: Move[]) => moves.slice(0, moves.findIndex(isCheck) + 1).map((m) => m.san).join(" ");
const queens = (fen: string) => /q/.test(fen.split(" ")[0]) && /Q/.test(fen.split(" ")[0]);
/** The side that makes this move has a queen. */
const hasQueen = (m: Move) => (m.color === "w" ? /Q/ : /q/).test(m.before.split(" ")[0]);
const pieces = (fen: string) => fen.split(" ")[0].match(/[nbrq]/gi)?.length ?? 0;
const men = (fen: string) => new Chess(fen).board().flat().filter((p) => p !== null);
/** The rank as its own side counts it: 1 is home. */
const rel = (square: string, color: ChessColor) => (color === "w" ? +square[1] : 9 - +square[1]);

const kingOf = (c: Chess, color: ChessColor) => c.findPiece({ type: "k", color })[0];

/** A pawn moved away from in front of its own castled king. */
function coverOf(move: GameMove): boolean {
  const c = new Chess(move.fenBefore);
  if (c.get(move.from as Square)?.type !== "p" || !queens(move.fenBefore)) return false;
  const king = kingOf(c, move.color);
  const home = move.color === "w" ? "1" : "8";
  if (king[1] !== home || "de".includes(king[0])) return false;
  return Math.abs(king.charCodeAt(0) - move.from.charCodeAt(0)) <= 1 && Math.abs(+move.from[1] - +home) <= 2;
}

/** The second move is by a king that could still castle and now can't. */
function losesCastling([hit, back]: Move[]): boolean {
  if (back?.piece !== "k" || back.san.startsWith("O-O") || !queens(back.after)) return false;
  const mine = back.color === "w" ? /[KQ]/ : /[kq]/;
  return mine.test(hit.before.split(" ")[2]);
}

/** The side that starts this line moves its king within three moves, and doesn't castle. */
const kingWalks = (moves: Move[]) => moves.slice(0, 5).some((m, i) => i % 2 === 0 && m.piece === "k" && !m.san.startsWith("O-O"));

function givesUpCastling(move: GameMove): boolean {
  if (move.san.startsWith("O-O")) return false;
  const rights = (fen: string) => fen.split(" ")[2].replace(move.color === "w" ? /[^KQ]/g : /[^kq]/g, "").length;
  return rights(move.fenBefore) > 0 && rights(move.fenAfter) === 0;
}

/** The piece the first move attacks, when the second move has to take it away. */
function chase(moves: Move[]): { type: string; square: string } | null {
  const [hit, away] = moves;
  if (!away || away.captured || hit.captured || away.piece === "k" || away.piece === "p" || /[+#]/.test(hit.san)) return null;
  const c = new Chess(hit.after);
  const square = away.from;
  if (!c.attackers(square, hit.color).includes(hit.to)) return null;
  const threatened = (d: Chess) => {
    const by = d.attackers(square, hit.color);
    if (!by.length) return false;
    return d.attackers(square, away.color).length === 0 || by.some((s) => VALUE[d.get(s)!.type] < VALUE[away.piece] && d.get(s)!.type !== "k");
  };
  return threatened(c) && !threatened(new Chess(hit.before)) ? { type: away.piece, square } : null;
}

/** Like chase(), for a first move that takes a pawn, or when a trade comes before the piece has to go. */
function hitAndTake(moves: Move[]): { type: string; square: string; takes: boolean } | null {
  const [hit, took, back, late] = moves;
  if (VALUE[hit.captured ?? "p"] > 1 || /[+#]/.test(hit.san)) return null;
  const traded = !!took?.captured && back?.to === took.to && VALUE[took.piece] === VALUE[took.captured];
  const away = traded ? late : took;
  if (!away || away.captured || "kp".includes(away.piece)) return null;
  const square = away.from;
  const threatened = (fen: string) => {
    const c = new Chess(fen);
    const p = c.get(square);
    if (p?.type !== away.piece || p.color !== away.color) return false;
    const by = c.attackers(square, hit.color);
    return by.length > 0 && (c.attackers(square, away.color).length === 0 || by.some((s) => c.get(s)!.type !== "k" && VALUE[c.get(s)!.type] < VALUE[away.piece]));
  };
  const by = (fen: string) => new Chess(fen).attackers(square, hit.color).includes(hit.to);
  if (threatened(hit.before) || !threatened(hit.after) || !by(hit.after) || (traded && (!threatened(back.after) || !by(back.after)))) return null;
  return { type: away.piece, square, takes: !!hit.captured };
}

/** A trade right in front of a castled king that leaves a file there without its pawn: the file. */
function opensKing([hit, back]: Move[]): string | null {
  if (!hit.captured || back?.to !== hit.to || back.piece !== "p" || !queens(back.after)) return null;
  const king = kingOf(new Chess(back.after), back.color);
  const file = back.from[0];
  if (rel(king, back.color) !== 1 || "de".includes(king[0]) || rel(back.from, back.color) > 3) return null;
  if (Math.abs(king.charCodeAt(0) - file.charCodeAt(0)) > 1) return null;
  return men(back.after).some((p) => p.type === "p" && p.color === back.color && p.square[0] === file) ? null : file;
}

/** An even trade by the side that is two pawns of material ahead or more: what is traded. */
function goodTrade([hit, back]: Move[]): string | null {
  if (hit.captured !== hit.piece || hit.piece === "p" || back?.to !== hit.to) return null;
  const ahead = men(hit.before).reduce((s, p) => s + (p.color === hit.color ? 1 : -1) * VALUE[p.type], 0);
  return ahead >= 2 ? `${PIECE_NAME[hit.piece]}s` : null;
}

/** A pawn move, in the opening, that attacks an enemy pawn on one of the four middle squares: that square. */
function hitsCenter(m: Move): string | null {
  if (m.piece !== "p" || m.captured || +m.before.split(" ")[5] > 20 || !queens(m.before)) return null;
  const c = new Chess(m.after);
  const target = ["d4", "e4", "d5", "e5"].find((s) => {
    const p = c.get(s as Square);
    return p?.type === "p" && p.color !== m.color && c.attackers(s as Square, m.color).includes(m.to);
  });
  return target ?? null;
}

/** A knight or bishop leaving its first square, in the first twelve moves. */
function develops(m: Move): boolean {
  const home = m.piece === "n" ? "bg" : m.piece === "b" ? "cf" : "";
  return home.includes(m.from[0]) && !!home && rel(m.from, m.color) === 1 && rel(m.to, m.color) > 1 && !m.captured && +m.before.split(" ")[5] <= 12;
}

/** A pawn move to the four middle squares while the opening is still on. */
function center(m: Move): boolean {
  return m.piece === "p" && !m.captured && ["d4", "e4", "d5", "e5"].includes(m.to) && +m.before.split(" ")[5] <= 20 && queens(m.before);
}

/** A passed pawn stepping to its fifth rank or further, and not taken there. */
function passer([m, next]: Move[]): boolean {
  if (next?.to === m.to) return false;
  if (m.piece !== "p" || m.captured || m.promotion) return false;
  const [f, r] = [m.to.charCodeAt(0), +m.to[1]];
  const up = m.color === "w" ? 1 : -1;
  if ((m.color === "w" ? r : 9 - r) < 5) return false;
  return new Chess(m.after)
    .board()
    .flat()
    .every((p) => !p || p.type !== "p" || p.color === m.color || Math.abs(p.square.charCodeAt(0) - f) > 1 || (+p.square[1] - r) * up <= 0);
}
