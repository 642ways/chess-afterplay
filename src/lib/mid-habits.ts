import { adviceFor, type IdeaKind } from "./advice";
import { phaseOf, type Checked, type Finding, type HabitGame } from "./habits";
import { DECIDED, hasPlan, openingOver, SMALL } from "./middlegame";
import type { Color, GameReview } from "./types";

/*
 * Your middlegame across all your games: which kinds of plans you find and which you miss, and
 * around which move it goes wrong. The plans are the ones of "What's my plan?" (advice.ts).
 */

export interface MidPlan {
  kind: IdeaKind;
  ply: number; // your move where it was there first
  san: string;
  found: boolean;
  lost: number; // win chance, in points, that playing something else cost
}

/** What a check keeps of one game's middlegame. */
export interface Mid {
  plans: MidPlan[];
  slip?: number; // the number of your first mistake after the opening
}

const COSTLY = 5; // win chance, in points: not playing the plan mattered
const TURNS = 2; // or it stayed the best move for this many of your turns
const SLIPS = ["mistake", "miss", "blunder"];

export function midOf(review: GameReview, you: Color): Mid {
  const { game, moves, positions } = review;
  const plans = new Map<string, MidPlan & { turns: number }>();
  let slip: number | undefined;
  for (const m of game.moves) {
    const r = moves[m.ply - 1];
    if (m.color !== you || r.classification === "book" || !openingOver(m.fenBefore)) continue;
    if (phaseOf(m.fenBefore, m.ply) === "endgame") break;
    if (Math.abs(r.winBefore - 50) > DECIDED) continue;
    if (slip === undefined && SLIPS.includes(r.classification)) slip = Number(m.fenBefore.split(" ")[5]);

    const lost = Math.round(Math.max(0, r.winBefore - r.winAfter));
    const advice = adviceFor(m.fenBefore, positions[m.ply - 1].lines, null);
    const idea = hasPlan(advice) && !SMALL.includes(advice.ideas[0].kind) ? advice.ideas[0] : null;
    if (idea) {
      const key = idea.move.from + idea.move.to;
      const p = plans.get(key) ?? { kind: idea.kind, ply: m.ply, san: idea.san, found: false, lost: 0, turns: 0 };
      plans.set(key, { ...p, turns: p.turns + 1, lost: Math.max(p.lost, lost) });
    }
    const played = plans.get(m.from + m.to);
    if (played) played.found = true;
  }
  const kept = [...plans.values()].filter((p) => p.found || p.lost >= COSTLY || p.turns >= TURNS);
  return { plans: kept.map(({ kind, ply, san, found, lost }) => ({ kind, ply, san, found, lost })), ...(slip !== undefined && { slip }) };
}

interface Group {
  id: string;
  kinds: IdeaKind[];
  label: string;
  title: string; // of the finding
  tip: string;
}

const GROUPS: Group[] = [
  { id: "break", kinds: ["break", "prepare"], label: "Pawn breaks", title: "You miss pawn breaks", tip: "When you don't know what to do, look for a pawn move that attacks one of their pawns." },
  { id: "file", kinds: ["file", "seventh"], label: "Open files for your rooks", title: "Your rooks stay off the open files", tip: "After every pawn trade, look for a file without pawns and put a rook on it." },
  { id: "piece", kinds: ["outpost", "reroute"], label: "Better squares for your pieces", title: "Your pieces stay on poor squares", tip: "Find your worst piece, and ask where it would do the most." },
  { id: "king", kinds: ["storm", "attack", "sacrifice"], label: "Attacks on their king", title: "You miss attacks on the king", tip: "Count the pieces near their king. With more attackers than defenders, look there first." },
  { id: "weak", kinds: ["pawn", "block"], label: "Weak pawns", title: "You let weak pawns off the hook", tip: "A pawn that no other pawn can protect is a target. Attack it with more than one piece." },
  { id: "trade", kinds: ["trade"], label: "Good trades", title: "You miss good trades", tip: "Before you move a piece away, ask which side the trade would help." },
  { id: "space", kinds: ["space", "chase"], label: "Gaining space", title: "You miss chances to push them back", tip: "Look for a pawn move that takes room or attacks a piece." },
  { id: "passer", kinds: ["passer"], label: "Passed pawns", title: "Your passed pawns stay put", tip: "A passed pawn gets stronger with every step. Push it when it is safe." },
];

const groupOf = (p: MidPlan) => GROUPS.find((g) => g.kinds.includes(p.kind));

/** What a missed plan was about: "Pawn breaks". */
export const planLabel = (p: MidPlan): string => groupOf(p)?.label ?? "A plan";

export interface MidRow {
  id: string;
  label: string;
  found: number;
  total: number;
}

/** The plans you had, per kind: the ones missed most often first. */
export function midRows(checked: Checked[]): MidRow[] {
  const all = checked.flatMap((c) => c.mid?.plans ?? []);
  return GROUPS.map(({ id, kinds, label }) => {
    const mine = all.filter((p) => kinds.includes(p.kind));
    return { id, label, found: mine.filter((p) => p.found).length, total: mine.length };
  })
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - b.found - (a.total - a.found) || b.total - a.total);
}

const GAMES = 8; // fewer say nothing about habits

/** Around which move it goes wrong: the middle one of all the first mistakes after the opening. */
export function turnOf(checked: Checked[]): { move: number; games: number; of: number } | null {
  const games = checked.filter((c) => c.mid);
  const at = games.flatMap((c) => c.mid!.slip ?? []).sort((a, b) => a - b);
  return at.length < GAMES ? null : { move: at[Math.floor((at.length - 1) / 2)], games: at.length, of: games.length };
}

/** The kind of plan you miss in the most games, when that happens often enough. */
export function midFinding(checked: Checked[]): Finding | null {
  const games = checked.filter((c) => c.mid?.plans.length);
  if (games.length < GAMES) return null;
  const missed = (g: Group) => games.filter((c) => c.mid!.plans.some((p) => !p.found && g.kinds.includes(p.kind))).length;
  const [top] = GROUPS.map((g) => ({ g, n: missed(g) })).sort((a, b) => b.n - a.n);
  const row = midRows(checked).find((r) => r.id === top.g.id);
  if (!row || top.n < Math.max(4, games.length / 4) || row.found >= row.total / 2) return null;
  return {
    id: "middlegame",
    title: top.g.title,
    text: `In ${top.n} of ${games.length} games you had this plan and played something else. ${top.g.tip}`,
    link: { href: "/middlegame", label: "Practice middlegame plans" },
  };
}

/** The missed plans that cost the most, at most one from each game. */
export function missedPlans(games: HabitGame[], checked: Checked[], max: number): { game: HabitGame; plan: MidPlan }[] {
  const byId = new Map(checked.map((c) => [c.id, c]));
  return games
    .flatMap((game) => {
      const plan = byId.get(game.id)?.mid?.plans.filter((p) => !p.found).sort((a, b) => b.lost - a.lost)[0];
      return plan ? [{ game, plan }] : [];
    })
    .sort((a, b) => b.plan.lost - a.plan.lost)
    .slice(0, max);
}

/** Checked before plans were looked for: another check would add them. */
export const lacksPlans = (c: Checked) => !c.mid;
