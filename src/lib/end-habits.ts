import type { Checked, Finding, HabitGame } from "./habits";
import { winFor } from "./score";
import type { Color, GameReview, Score } from "./types";

/*
 * Your endgames across all your games: how you stood when each one began, and what you made of it.
 * One game can go through several, such as a rook ending and then a pawn ending.
 */

export type EndKind = "pawn" | "rook" | "minor" | "queen" | "mixed";
export type Standing = "won" | "even" | "lost"; // for you, by the engine

export interface EndPart {
  kind: EndKind;
  ply: number; // the first move in it
  was: Standing; // when it began
  now: Standing; // when the next one began, or how the game ended
  slip?: { ply: number; san: string; lost: number }; // your most costly move in it, when it ended worse than it began
}

const PIECES = 6; // as in phaseOf
const WON = 75; // win chance, about three pawns ahead
const LASTS = 4; // moves of both sides together: a shorter one was only a trade going on

const KINDS: Record<EndKind, { label: string; name: string; tip: string; ending?: string }> = {
  rook: { label: "Rook endings", name: "rook endings", tip: "Keep your rook active, behind a passed pawn if you can, and use your king.", ending: "bridge" },
  pawn: { label: "Pawn endings", name: "pawn endings", tip: "Walk with the king first and push the pawns later.", ending: "king-first" },
  minor: { label: "Bishops and knights", name: "endings with bishops and knights", tip: "Bring your king to the middle early, and put your pawns where their bishop can't take them.", ending: "wrong-corner" },
  queen: { label: "Queen endings", name: "queen endings", tip: "Look at every check first, yours and theirs. A far passed pawn counts for more than an extra one.", ending: "queen-pawn" },
  mixed: { label: "Several pieces left", name: "endings with several pieces", tip: "When you are ahead, trade the pieces that are left and keep your pawns." },
};

/** What kind of endgame this is, or null before the endgame. */
export function kindOf(fen: string): EndKind | null {
  const men = fen.split(" ")[0].match(/[nbrq]/gi) ?? [];
  if (men.length > PIECES) return null;
  if (!men.length) return "pawn";
  const only = (types: string) => men.every((p) => types.includes(p.toLowerCase()));
  const both = men.some((p) => p === p.toUpperCase()) && men.some((p) => p === p.toLowerCase());
  if (only("bn")) return "minor";
  if (both && only("r")) return "rook";
  if (both && only("q")) return "queen";
  return "mixed";
}

const standing = (score: Score, you: Color): Standing => {
  const win = winFor(score, you);
  return win >= WON ? "won" : win <= 100 - WON ? "lost" : "even";
};
const RANK: Standing[] = ["lost", "even", "won"];
const worse = (p: Pick<EndPart, "was" | "now">) => RANK.indexOf(p.now) < RANK.indexOf(p.was);

export function endOf({ game, moves, positions }: GameReview, you: Color, result: HabitGame["result"]): EndPart[] {
  // from: the index of the position it began in; the move after it is the first one played there.
  const parts: { kind: EndKind; from: number; to: number }[] = [];
  positions.forEach(({ fen }, i) => {
    const kind = kindOf(fen);
    if (!kind) return;
    const last = parts.at(-1);
    if (last?.kind === kind) last.to = i;
    else parts.push({ kind, from: i, to: i });
  });
  // The short ones go, and the same kind before and after one is one endgame.
  const kept: typeof parts = [];
  for (const p of parts) {
    if (p.to - p.from < LASTS - 1) continue;
    const last = kept.at(-1);
    if (last?.kind === p.kind) last.to = p.to;
    else kept.push({ ...p });
  }
  return kept.flatMap((p, k) => {
    if (p.from >= game.moves.length) return []; // the game ended as it began
    const next = kept[k + 1];
    const was = standing(positions[p.from].score, you);
    const now: Standing = next ? standing(positions[next.from].score, you) : result === "win" ? "won" : result === "loss" ? "lost" : "even";
    const part: EndPart = { kind: p.kind, ply: p.from + 1, was, now };
    if (!worse(part)) return [part];
    const mine = moves.slice(p.from, next?.from).filter((m) => game.moves[m.ply - 1].color === you);
    const slip = mine.map((m) => ({ ply: m.ply, san: game.moves[m.ply - 1].san, lost: Math.round(Math.max(0, m.winBefore - m.winAfter)) })).reduce((a, b) => (b.lost > a.lost ? b : a), { ply: 0, san: "", lost: 0 });
    return [slip.lost > 0 ? { ...part, slip } : part]; // without one, the clock or a draw offer decided
  });
}

interface Count {
  of: number;
  ok: number;
}

export interface EndRow {
  kind: EndKind;
  label: string;
  games: number;
  won: Count; // you were winning, and won
  even: Count; // it was even, and you didn't lose
  lost: Count; // you were losing, and got away with it
  link?: { href: string; label: string };
}

const linkOf = (kind: EndKind) => {
  const { ending } = KINDS[kind];
  return ending ? { href: `/endgame#e=${ending}`, label: `Practice ${KINDS[kind].name}` } : undefined;
};
const bad = (r: EndRow) => r.won.of - r.won.ok + r.even.of - r.even.ok;

/** What you made of each kind, the one that cost you most first. */
export function endRows(checked: Checked[]): EndRow[] {
  const all = checked.flatMap((c) => c.end ?? []);
  return (Object.keys(KINDS) as EndKind[])
    .map((kind): EndRow => {
      const mine = all.filter((p) => p.kind === kind);
      const count = (was: Standing): Count => {
        const list = mine.filter((p) => p.was === was);
        return { of: list.length, ok: list.filter((p) => (was === "lost" ? p.now !== "lost" : !worse(p))).length };
      };
      return { kind, label: KINDS[kind].label, games: mine.length, won: count("won"), even: count("even"), lost: count("lost"), link: linkOf(kind) };
    })
    .filter((r) => r.games > 0)
    .sort((a, b) => bad(b) - bad(a) || b.games - a.games);
}

const ENOUGH = 8; // endgames, before they say something about you
const OFTEN = 0.4;

/** The kind of endgame you let slip most, when that happens often enough. */
export function endFinding(checked: Checked[]): Finding | null {
  const rows = endRows(checked);
  if (rows.reduce((n, r) => n + r.games, 0) < ENOUGH) return null;
  const [top] = rows
    .flatMap((row) => (["won", "even"] as const).map((was) => ({ row, was, let: row[was].of - row[was].ok, of: row[was].of })))
    .filter((x) => x.let >= 4 && x.let / x.of >= OFTEN)
    .sort((a, b) => b.let - a.let);
  if (!top) return null;
  const { name, tip } = KINDS[top.row.kind];
  const [title, what] =
    top.was === "won"
      ? [`Won ${name} slip away`, `You were winning ${top.of} ${name} and let ${top.let} of them go.`]
      : [`You lose even ${name}`, `${top.of} ${name} were even when they began, and you lost ${top.let} of them.`];
  return { id: "endgame", title, text: `${what} ${tip}`, link: top.row.link };
}

/** The endgames that got away, the most costly first and at most one from each game. */
export function lostEnds(games: HabitGame[], checked: Checked[], max: number): { game: HabitGame; part: EndPart & { slip: NonNullable<EndPart["slip"]> } }[] {
  const byId = new Map(checked.map((c) => [c.id, c]));
  return games
    .flatMap((game) => {
      const parts = (byId.get(game.id)?.end ?? []).flatMap((p) => (p.slip ? [{ ...p, slip: p.slip }] : []));
      const part = parts.sort((a, b) => b.slip.lost - a.slip.lost)[0];
      return part ? [{ game, part }] : [];
    })
    .sort((a, b) => b.part.slip.lost - a.part.slip.lost)
    .slice(0, max);
}

export const endLabel = (p: EndPart): string => KINDS[p.kind].label;

/** Checked before endgames were looked at: another check would add them. */
export const lacksEnds = (c: Checked) => !c.end;
