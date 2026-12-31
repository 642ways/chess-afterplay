import { ELO_STEP, MAX_ELO, MIN_ELO } from "./bots";
import { openingRows, phaseRows, sansOf, tally, type Checked, type HabitGame, type Phase, type Tally } from "./habits";
import { readPlayer } from "./new-games";
import { colorName, other } from "./score";
import type { Color } from "./types";

/*
 * Preparing for one opponent, from their own games: what they open with, where they score badly,
 * and how you did against them. The bot can then open like them (opponents.ts).
 */

/** The opponent chosen last, for a bot that opens like them. */
export const FOE_KEY = "afterplay:play-foe";

export interface Foe {
  who: string; // "chesscom:ann", as their games are saved
  name: string;
}

export const isFoe = (v: unknown): v is Foe => {
  const f = v as Partial<Foe> | null;
  return typeof f?.who === "string" && !!readPlayer(f.who) && typeof f.name === "string" && /^[\w-]{1,40}$/.test(f.name);
};

export function readFoe(raw: string | null): (Foe & { rating?: number }) | null {
  try {
    const v = JSON.parse(raw ?? "null") as { rating?: unknown } | null;
    if (!isFoe(v)) return null;
    return { who: v.who, name: v.name, ...(Number.isFinite((v as { rating?: unknown }).rating) && { rating: (v as { rating: number }).rating }) };
  } catch {
    return null;
  }
}

const TURNED = { win: "loss", loss: "win", draw: "draw" } as const;

/** Their games as if you had been the one they played: your color, your result, and their moves as the replies. */
export const asFoe = (games: HabitGame[]): HabitGame[] => games.map((g) => ({ ...g, color: other(g.color), result: TURNED[g.result] }));

export interface Choice {
  san: string;
  games: number;
  share: number; // percent
  score: number; // theirs, in percent
}

export interface Weak extends Tally {
  color: Color; // theirs
  opening: string;
  list: HabitGame[];
}

export interface Scout {
  games: number;
  rating?: number; // their newest, at the speed they play most
  speed?: string;
  as: Record<Color, Tally>;
  white: Choice[]; // their first moves
  black: { to: string; games: number; choices: Choice[] }[]; // their answers to the first moves they meet most
  weak: Weak[]; // openings where they score clearly worse than usual
  onTime?: number; // percent of their losses that were on time, when that is a lot
}

const SMALL = 5; // percent: a move they play less often isn't worth preparing for
const ENOUGH = 8; // games, before a score says something
const WORSE = 8; // points below their usual score with that color
const LATE = 20; // percent of losses

function choices(games: HabitGame[], n: number): Choice[] {
  const by = new Map<string, HabitGame[]>();
  for (const g of games) {
    const san = sansOf(g)[n];
    if (san) by.set(san, [...(by.get(san) ?? []), g]);
  }
  return [...by]
    .map(([san, list]) => ({ san, games: list.length, share: (list.length / games.length) * 100, score: tally(list).score }))
    .filter((c) => c.share >= SMALL)
    .sort((a, b) => b.games - a.games);
}

/** games: theirs, newest first. */
export function scoutOf(games: HabitGame[]): Scout {
  const usual = games.filter((g) => !g.startFen);
  const [w, b] = (["w", "b"] as const).map((c) => usual.filter((g) => g.color === c));
  const as = { w: tally(w), b: tally(b) };

  const speeds = new Map<string, number>();
  for (const g of games) if (g.rating) speeds.set(g.timeClass, (speeds.get(g.timeClass) ?? 0) + 1);
  const speed = [...speeds].sort((x, y) => y[1] - x[1])[0]?.[0];
  const losses = games.filter((g) => g.result === "loss");
  const late = losses.length >= ENOUGH ? (losses.filter((g) => g.lostOnTime).length / losses.length) * 100 : 0;

  return {
    games: games.length,
    ...(speed && { speed, rating: games.find((g) => g.timeClass === speed && g.rating)!.rating }),
    as,
    white: choices(w, 0).slice(0, 3),
    black: choices(b, 0)
      .slice(0, 2)
      .map(({ san, games: n }) => ({ to: san, games: n, choices: choices(b.filter((g) => sansOf(g)[0] === san), 1).slice(0, 3) })),
    weak: openingRows(usual)
      .filter((r) => r.games >= ENOUGH && r.opening !== "Other openings" && r.score <= as[r.color].score - WORSE)
      .sort((x, y) => (as[y.color].score - y.score) * Math.sqrt(y.games) - (as[x.color].score - x.score) * Math.sqrt(x.games))
      .slice(0, 3),
    ...(late >= LATE && { onTime: late }),
  };
}

/** Your own games against them. */
export const against = (yours: HabitGame[], name: string): HabitGame[] => yours.filter((g) => g.opponent.toLowerCase() === name.toLowerCase());

/** The bot's rating for someone with this one. */
export const eloFor = (rating: number): number => Math.max(MIN_ELO, Math.min(MAX_ELO, Math.round(rating / ELO_STEP) * ELO_STEP));

const percent = (n: number) => `${Math.round(n)}%`;
const listed = (all: string[]) => (all.length < 2 ? all.join("") : `${all.slice(0, -1).join(", ")} or ${all.at(-1)}`);

/** What to expect with this color, in a sentence. Empty when they have no games with the other one. */
export function expectText(s: Scout, you: Color): string {
  if (you === "b") return s.white.length ? `They start with ${listed(s.white.map((c) => `${c.san} (${percent(c.share)})`))}.` : "";
  return s.black.map(({ to, choices: c }) => `Against ${to} they answer ${listed(c.map((x) => `${x.san} (${percent(x.share)})`))}.`).join(" ");
}

const WHERE: Record<Phase, string> = { opening: "in the opening", middlegame: "in the middlegame", endgame: "in the endgame" };
const PLENTY = 30; // moves in a part of the game, before its mistakes say something

/** The part of the game where they slip most, from the games the engine checked. */
export function phaseText(checked: Checked[]): string {
  const rows = phaseRows(checked);
  const most = rows.filter((r) => r.moves >= PLENTY && r.slips > 0).sort((a, b) => b.slips / b.moves - a.slips / a.moves)[0];
  if (!rows.some((r) => r.slips)) return "The engine found no serious mistakes in these games.";
  if (!most) return "There are too few moves here to say where they slip most.";
  return `They slip most ${WHERE[most.phase]}: about once every ${Math.round(most.moves / most.slips)} moves.`;
}

export const weakText = (w: Weak): string => `They score ${percent(w.score)} as ${colorName(w.color)} in ${w.games} games.`;
