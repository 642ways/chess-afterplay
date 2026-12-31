import { Chess, type Color, type Move, type Square } from "chess.js";
import { VALUE } from "./line";
import { other, winFor } from "./score";
import type { EngineLine } from "./types";

/*
 * What a bot likes to do, apart from how strong it is. A style never looks for better moves: it
 * chooses between moves that are about as good, so a rating means the same with any style.
 */

export type BotStyle = "balanced" | "attacker" | "solid" | "trader";

export const STYLES: { id: BotStyle; label: string; about: string }[] = [
  { id: "balanced", label: "Balanced", about: "Plays a bit of everything." },
  { id: "attacker", label: "Attacker", about: "Brings its pieces toward your king, gives checks and keeps the queens on." },
  { id: "solid", label: "Solid", about: "Castles, protects its pieces and waits for you to go too far." },
  { id: "trader", label: "Trader", about: "Trades pieces whenever it can, so you reach the endgame sooner." },
];

export const isStyle = (v: unknown): v is BotStyle => STYLES.some((s) => s.id === v);

// Win chance, in points: how much a move may differ from the one it takes the place of. Most moves are
// worse than the bot's own, so without the difference between these two a style would cost it strength.
const WORSE = 2.5;
const BETTER = 6;
const MORE = 0.3; // and how much more the style has to like it

const file = (s: string) => s.charCodeAt(0) - 97;
const rank = (s: string, c: Color) => (c === "w" ? Number(s[1]) : 9 - Number(s[1])); // 1 is home
const apart = (a: string, b: string) => Math.max(Math.abs(file(a) - file(b)), Math.abs(Number(a[1]) - Number(b[1])));

/** How much a style likes a move: 0 for no opinion, about 2 for the most. */
export function taste(style: BotStyle, m: Move): number {
  if (style === "balanced") return 0;
  const after = new Chess(m.after);
  const [me, them] = [m.color, other(m.color)];
  const [mine, theirs] = [me, them].map((color) => after.findPiece({ type: "k", color })[0] as string);
  const piece = m.piece !== "p" && m.piece !== "k";
  const quiet = !m.captured;
  const trade = piece && !!m.captured && VALUE[m.captured] === VALUE[m.piece];
  const forward = rank(m.to, me) - rank(m.from, me);
  const byKing = (s: string, king: string) => Math.abs(file(s) - file(king)) <= 1;

  if (style === "attacker") {
    if (trade) return m.piece === "q" ? -1.5 : -0.7;
    let v = after.isCheck() ? 1 : 0;
    if (piece) v += 0.4 * (apart(m.from, theirs) - apart(m.to, theirs)) + (apart(m.to, theirs) <= 2 ? 0.7 : 0) - (forward < 0 ? 0.4 : 0);
    // Pawns go at the king, unless its own king stands behind them.
    if (m.piece === "p" && quiet) v += byKing(m.to, mine) ? -0.5 : byKing(m.to, theirs) && rank(m.to, me) >= 4 ? 0.9 : 0;
    return v;
  }

  if (style === "solid") {
    if (m.isKingsideCastle() || m.isQueensideCastle()) return 1.5;
    let v = 0;
    if (m.piece === "p" && quiet && rank(mine, me) === 1 && (file(mine) >= 6 || file(mine) <= 2) && byKing(m.to, mine)) v -= 1;
    if (piece) v += after.isAttacked(m.to, me) ? 0.4 : -0.6;
    if (piece && quiet && rank(m.to, me) >= 5) v -= 0.6;
    return v;
  }

  if (trade) return m.piece === "q" ? 2 : 1.5;
  // An offer: the piece now looks at one of the same worth.
  const offers = piece && after.board().flat().some((p) => p && p.color === them && VALUE[p.type] === VALUE[m.piece] && after.attackers(p.square, me).includes(m.to as Square));
  const offered = piece && new Chess(m.before).attackers(m.from, them).some((s) => VALUE[after.get(s)?.type ?? "k"] === VALUE[m.piece]);
  return (offers ? (m.piece === "q" ? 1.2 : 0.8) : 0) - (offered && quiet ? 0.8 : 0);
}

/** The move the style prefers to `uci`, among the lines that are about as good. */
export function styleMove(style: BotStyle, fen: string, lines: EngineLine[], uci: string): string {
  const chess = new Chess(fen);
  const me = chess.turn();
  const now = lines.find((l) => l.pv[0] === uci);
  if (style === "balanced" || !now || now.score.kind === "mate") return uci;
  const legal = new Map(chess.moves({ verbose: true }).map((m) => [m.from + m.to + (m.promotion ?? ""), m]));
  const win = winFor(now.score, me);
  let best = { uci, taste: taste(style, legal.get(uci)!) + MORE };
  for (const l of lines) {
    const m = legal.get(l.pv[0]);
    const gain = winFor(l.score, me) - win;
    if (!m || l.score.kind === "mate" || gain < -WORSE || gain > BETTER) continue;
    const t = taste(style, m);
    if (t > best.taste) best = { uci: l.pv[0], taste: t };
  }
  return best.uci;
}
