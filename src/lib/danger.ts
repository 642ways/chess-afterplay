import { Chess, type Color, type Move, type PieceSymbol, type Square } from "chess.js";
import { PIECE_NAME, VALUE } from "./line";
import { colorName, other } from "./score";
import { passTurn } from "./threat";

/*
 * "Pieces in danger": which pieces and pawns could be taken right now with a gain, for both
 * sides. It counts only the captures on that one square, as you would at the board, so it needs
 * no engine. A fork or another trick is the job of "What's the threat?".
 */

export interface Danger {
  square: string;
  piece: PieceSymbol;
  color: Color;
  gain: number; // in pawns, for the side that takes
  by: string; // the square of the piece to take it with: the smallest one
}

export interface Dangers {
  side: Color; // whose side it is told from
  pieces: Danger[]; // the most to win first
  check: boolean; // the side to move is in check, so nobody knows what the other side would take next
  text: string;
}

const worth = (m: Move) => VALUE[m.captured!] + (m.promotion ? VALUE.q - VALUE.p : 0);

/** The capture on this square with the smallest piece. */
function takeOn(c: Chess, square: string): Move | undefined {
  if (!c.isAttacked(square as Square, c.turn())) return undefined; // much faster than listing the moves
  const takes = c.moves({ verbose: true }).filter((m) => m.to === square && m.captured && (!m.promotion || m.promotion === "q"));
  return takes.length ? takes.reduce((a, b) => (VALUE[b.piece] < VALUE[a.piece] ? b : a)) : undefined;
}

/** What the side to move wins by taking on this square, when both sides may stop taking at any time. */
function gainOn(c: Chess, square: string): number {
  const m = takeOn(c, square);
  if (!m) return 0;
  c.move(m);
  const gain = worth(m) - gainOn(c, square);
  c.undo();
  return Math.max(0, gain);
}

/** What the side to move could take with a gain. */
function loose(fen: string): Danger[] {
  const c = new Chess(fen);
  const them = other(c.turn());
  return c
    .board()
    .flat()
    .flatMap((p) => (p && p.color === them && p.type !== "k" ? [{ square: p.square as string, piece: p.type, color: them, gain: gainOn(c, p.square) }] : []))
    .filter((d) => d.gain > 0)
    .map((d) => ({ ...d, by: takeOn(c, d.square)!.from }));
}

const names = (list: Danger[], last: string) => {
  const all = list.map((d) => `the ${PIECE_NAME[d.piece]} on ${d.square}`);
  return all.length < 2 ? all.join("") : `${all.slice(0, -1).join(", ")} ${last} ${all.at(-1)}`;
};

/** you: the side to talk to, if there is one. */
export function dangersIn(fen: string, you?: Color | null): Dangers {
  const c = new Chess(fen);
  const passed = passTurn(fen);
  const check = c.isCheck();
  const pieces = [...loose(fen), ...(passed ? loose(passed) : [])].sort((a, b) => b.gain - a.gain || VALUE[b.piece] - VALUE[a.piece]);
  const side = you ?? c.turn();
  if (c.isGameOver()) return { side, pieces: [], check, text: "The game is over here." };

  const [mine, theirs] = [side, other(side)].map((s) => pieces.filter((p) => p.color === s));
  const who = you ? "You" : colorName(side);
  // In check, the side to move answers that first; what it could lose otherwise isn't known.
  const unknown = check && side === c.turn();
  if (!mine.length && !theirs.length && !check) return { side, pieces, check, text: "Nothing is in danger here, for either side." };
  const can = names(mine, "and").replace(/^t/, "T");
  const parts = [
    unknown ? `${you ? "You are" : `${who} is`} in check, so that comes first.` : mine.length ? `${can} can be taken.` : "",
    theirs.length ? `${who} can take ${names(theirs, "or")}.` : `There is nothing for ${you ? "you" : who} to take.`,
    unknown || mine.length ? "" : `Nothing of ${you ? "yours" : `${who}'s`} is loose.`,
  ];
  return { side, pieces, check, text: parts.filter(Boolean).join(" ") };
}
