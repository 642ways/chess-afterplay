import { Chess } from "chess.js";
import type { GameSummary } from "./import-types";
import type { EndPart } from "./end-habits";
import type { Mid } from "./mid-habits";
import { openingName } from "./openings";
import { parsePgn, readPgn, START_FEN } from "./pgn";
import type { Why } from "./reasons";
import { colorName, other } from "./score";
import type { TrainLine } from "./trainer";
import type { Color, GameReview, ParsedGame } from "./types";

/*
 * Habits: patterns across a player's games. Results and openings come straight
 * from the games; where the mistakes happen needs the engine (checkGame).
 * Plain data in, plain data out; the screen is Habits.tsx.
 */

export type Phase = "opening" | "middlegame" | "endgame";
export const PHASES: Phase[] = ["opening", "middlegame", "endgame"];

/** One game, kept small: a whole history of them is in memory and saved in the browser (game-store.ts). */
export interface HabitGame {
  id: string; // the site's id and your side: both players can look at the same game
  url: string;
  color: Color; // your side
  result: "win" | "draw" | "loss"; // yours
  me: string;
  opponent: string;
  rating?: number; // yours in this game
  timeClass: string;
  playedAt: number;
  opening: string; // the family, e.g. "Sicilian Defense"
  lostOnTime: boolean;
  moves: string; // "e4 c5 Nf3"
  clocks: (number | null)[]; // seconds left after each move; empty without clocks
  timeControl: string; // as the site writes it: "180+2"
  startFen?: string; // only when it isn't the usual one
}

/** The games from the player's side. Call loadOpenings() first. */
export function readGames(list: GameSummary[], user: string): HabitGame[] {
  const me = user.trim().toLowerCase();
  return list.flatMap((g) => {
    const color: Color | null = g.white.toLowerCase() === me ? "w" : g.black.toLowerCase() === me ? "b" : null;
    if (!color) return [];
    const { headers, sans, clocks } = readPgn(g.pgn);
    if (sans.length === 0) return []; // abandoned before the first move
    const startFen = headers.FEN && headers.FEN !== START_FEN ? headers.FEN : undefined;
    let opening: string;
    try {
      opening = familyOf(sans, startFen);
    } catch {
      return []; // damaged
    }
    const rating = color === "w" ? g.whiteRating : g.blackRating;
    const result = g.result === "1-0" || g.result === "0-1" ? ((g.result === "1-0") === (color === "w") ? "win" : "loss") : "draw";
    return [
      {
        id: `${g.id}#${color}`,
        url: g.url,
        color,
        result,
        me: color === "w" ? g.white : g.black,
        opponent: color === "w" ? g.black : g.white,
        timeClass: g.timeClass,
        playedAt: g.playedAt,
        opening,
        // chess.com: "Ann won on time"; Lichess: "Time forfeit"
        lostOnTime: result === "loss" && /\bon time\b|time forfeit/i.test(headers.Termination ?? ""),
        moves: sans.join(" "),
        clocks: clocks.some((c) => c !== null) ? clocks : [],
        timeControl: headers.TimeControl ?? "",
        ...(startFen && { startFen }),
        ...(rating && { rating }),
      },
    ];
  });
}

/** The deepest named opening the game reached, without the variation. */
function familyOf(sans: string[], startFen?: string): string {
  const chess = new Chess(startFen);
  let family = "Other openings";
  for (const san of sans.slice(0, 30)) {
    chess.move(san);
    const name = openingName(chess.fen());
    if (name) family = name.split(":")[0];
  }
  return family;
}

/** Reads a page of games with pauses, so the page keeps answering on a slow phone. */
export async function readInParts(list: GameSummary[], name: string): Promise<HabitGame[]> {
  const out: HabitGame[] = [];
  for (let i = 0; i < list.length; i += 20) {
    out.push(...readGames(list.slice(i, i + 20), name));
    await new Promise((r) => setTimeout(r));
  }
  return out;
}

export const sansOf = (g: HabitGame): string[] => g.moves.split(" ");

/** The game with every position, for the engine. */
export function toParsed(g: HabitGame): ParsedGame {
  const [white, black] = g.color === "w" ? [g.me, g.opponent] : [g.opponent, g.me];
  const setup = g.startFen ? `[SetUp "1"]\n[FEN "${g.startFen}"]\n` : "";
  return { ...parsePgn(`${setup}\n${g.moves}`), white, black };
}

export type Period = "all" | "year" | "last";
export const LAST = 50;

/** The games (newest first) of a period: what you did years ago may not be a habit any more. */
export function inPeriod<T extends { playedAt: number }>(games: T[], period: Period, now: number): T[] {
  if (period === "last") return games.slice(0, LAST);
  return period === "year" ? games.filter((g) => g.playedAt > now - 365 * 86_400_000) : games;
}

export interface Tally {
  games: number;
  wins: number;
  draws: number;
  losses: number;
  score: number; // percent, a draw counting half
}

export function tally(games: Pick<HabitGame, "result">[]): Tally {
  const n = (r: HabitGame["result"]) => games.filter((g) => g.result === r).length;
  const wins = n("win");
  const draws = n("draw");
  return { games: games.length, wins, draws, losses: n("loss"), score: games.length ? ((wins + draws / 2) / games.length) * 100 : 0 };
}

export interface OpeningRow extends Tally {
  color: Color;
  opening: string;
  list: HabitGame[];
}

export function openingRows(games: HabitGame[]): OpeningRow[] {
  const groups = new Map<string, HabitGame[]>();
  for (const g of games) {
    const list = groups.get(g.color + g.opening);
    if (list) list.push(g);
    else groups.set(g.color + g.opening, [g]);
  }
  return [...groups.values()]
    .map((list) => ({ color: list[0].color, opening: list[0].opening, list, ...tally(list) }))
    .sort((a, b) => b.games - a.games);
}

/** Moves 1 to 10 are the opening; the endgame starts at six pieces or fewer besides kings and pawns. */
export function phaseOf(fen: string, ply: number): Phase {
  const pieces = fen.split(" ")[0].match(/[nbrq]/gi)?.length ?? 0;
  if (pieces <= 6) return "endgame";
  return ply <= 20 ? "opening" : "middlegame";
}

export interface Slip {
  ply: number;
  san: string;
  best?: string;
  phase: Phase;
  why?: Why; // the reason; missing in checks saved before reasons existed, which have a rougher one:
  kind?: "mate" | "piece" | "chance" | "quiet";
  lost: number; // win chance given up, in points out of 100
}

/** What the engine check keeps from one game. */
export interface Checked {
  id: string;
  accuracy: number;
  letGo: boolean; // was winning, didn't win
  phases: Record<Phase, { moves: number; slips: number }>;
  slips: Slip[];
  mid?: Mid; // the plans in your middlegame; missing in checks saved before those were looked for
  end?: EndPart[]; // your endgames; missing in checks saved before those were looked at
  // For progress over time (see stampChecked); missing in checks saved before it existed.
  who?: string; // "chesscom:ann"
  playedAt?: number;
  timeClass?: string;
  v?: number; // REASONS when it was checked
}

const REASONS = 3; // goes up when the reasons get better, so older checks can be offered again

const SLIPS = ["mistake", "miss", "blunder"];
const WINNING = 85; // win chance, about +4.7 pawns

export function checkGame(review: GameReview, color: Color, result: HabitGame["result"], id: string): Checked {
  const phases: Checked["phases"] = { opening: { moves: 0, slips: 0 }, middlegame: { moves: 0, slips: 0 }, endgame: { moves: 0, slips: 0 } };
  const slips: Slip[] = [];
  let winning = false;

  review.game.moves.forEach((move, i) => {
    if (move.color !== color) return;
    const r = review.moves[i];
    const phase = phaseOf(move.fenBefore, move.ply);
    phases[phase].moves++;
    if (r.winBefore >= WINNING) winning = true;
    if (!SLIPS.includes(r.classification)) return;
    phases[phase].slips++;

    slips.push({ ply: move.ply, san: move.san, best: r.bestSan, phase, why: r.why, lost: Math.round(Math.max(0, r.winBefore - r.winAfter)) });
  });

  return { id, accuracy: review.accuracy[color], letGo: winning && result !== "win", phases, slips, v: REASONS };
}

/** Checked when fewer reasons were known, or none: another check would add some. */
export const lacksReasons = (c: Checked) => c.v !== REASONS && c.slips.some((s) => !s.why || s.why === "quiet");

/** The reasons behind the mistakes, most common first; the ones without a clear reason last. */
export function reasonRows(checked: Checked[]): { why: Why; count: number }[] {
  const n = new Map<Why, number>();
  for (const { why } of checked.flatMap((c) => c.slips)) if (why) n.set(why, (n.get(why) ?? 0) + 1);
  return [...n]
    .map(([why, count]) => ({ why, count }))
    .sort((a, b) => Number(a.why === "quiet") - Number(b.why === "quiet") || b.count - a.count);
}

export interface PhaseRow {
  phase: Phase;
  moves: number;
  slips: number;
}

export function phaseRows(checked: Checked[]): PhaseRow[] {
  return PHASES.map((phase) => ({
    phase,
    moves: checked.reduce((s, c) => s + c.phases[phase].moves, 0),
    slips: checked.reduce((s, c) => s + c.phases[phase].slips, 0),
  }));
}

export interface Finding {
  id: string;
  good?: boolean;
  title: string;
  text: string;
  link?: { href: string; label: string };
  row?: OpeningRow; // for a link to a matching trainer line
}

type Pattern = "mate" | "piece" | "pawn" | "fork" | "line" | "trap" | "later" | "chance" | "king" | "chased" | "space" | "passer" | "trade" | "develop";

const PATTERNS: Record<Pattern, { title: string; tip: string }> = {
  mate: { title: "You walk into checkmates", tip: "Before each move, look at every check your opponent would have after it." },
  piece: { title: "You leave pieces where they can be taken", tip: "Before you let go of a piece, look at every capture your opponent would have." },
  pawn: { title: "You give pawns away", tip: "Before each move, count what attacks and what protects the pawns near it." },
  fork: { title: "You walk into forks", tip: "Before each move, look for a square where one enemy piece could attack two of yours. Check the knights first." },
  line: { title: "Your pieces get caught on one line", tip: "Look for your king or queen on the same line as another of your pieces, with an enemy bishop, rook or queen aiming along it." },
  trap: { title: "Your pieces get trapped", tip: "Before a piece goes deep into enemy territory, make sure it has a way back." },
  later: { title: "You lose pieces a few moves later", tip: "Look one step further: after your opponent's best check or capture, find their next one too." },
  chance: { title: "You miss chances to win material", tip: "After each of your opponent's moves, look at every capture and check you have first." },
  king: { title: "Your king ends up unsafe", tip: "Castle early, and think twice before you move the pawns in front of your king." },
  chased: { title: "Your pieces get chased around", tip: "Before you put a piece somewhere, check that a pawn or a smaller piece can't attack it there." },
  space: { title: "You give up the center", tip: "In the opening, look first at whether you or your opponent can push a pawn to d4, e4, d5 or e5." },
  passer: { title: "Passed pawns decide your games", tip: "In the endgame, push your own passed pawn, and stop your opponent's before it gets far." },
  trade: { title: "Trades go the wrong way", tip: "When you have more material, look for even trades. When you have less, avoid them." },
  develop: { title: "Your pieces stay at home too long", tip: "In the opening, bring out all your knights and bishops before you move the same piece twice." },
};

function patternOf({ why, kind }: Slip): Pattern | null {
  if (!why) return kind && kind !== "quiet" ? kind : null;
  if (why === "quiet") return null;
  return why === "missed-mate" || why === "missed-piece" || why === "missed-tactic" ? "chance" : why;
}

/** What happened, for each kind of mistake. */
export const WHY: Record<Why, string> = {
  piece: "Left a piece to be taken",
  pawn: "Left a pawn to be taken",
  fork: "Allowed a fork",
  line: "Allowed a pin or an attack along a line",
  trap: "Got a piece trapped",
  mate: "Allowed checkmate",
  later: "Lost material a few moves later",
  "missed-piece": "Didn't take what you could",
  "missed-tactic": "Missed a way to win material",
  "missed-mate": "Missed a checkmate",
  king: "Left the king unsafe, or missed an attack on theirs",
  chased: "Let a piece be chased, or didn't chase one",
  space: "Lost out on the center",
  passer: "Let a passed pawn run, or didn't push yours",
  trade: "Missed a good trade, or allowed one",
  develop: "Left a knight or bishop at home",
  quiet: "Got a worse position, no single reason",
};

/** What to do about one kind of mistake; undefined for one without a clear reason. */
export function tipFor(why: Why): string | undefined {
  const p = patternOf({ why } as Slip);
  return p ? PATTERNS[p].tip : undefined;
}

const every = (r: PhaseRow) => Math.max(1, Math.round(r.moves / r.slips));

/**
 * What stands out, problems first. Each one needs enough games behind it, so a few bad
 * days don't read as a habit.
 */
export function findings(games: HabitGame[], allChecked: Checked[]): Finding[] {
  const shown = new Set(games.map((g) => g.id));
  const checked = allChecked.filter((c) => shown.has(c.id));
  const all = tally(games);
  const out: Finding[] = [];

  if (checked.length >= 5) {
    // Where: the phase with the most slips per move, if clearly above the next one.
    const [worst, second] = phaseRows(checked)
      .filter((r) => r.moves >= 30)
      .sort((a, b) => b.slips / b.moves - a.slips / a.moves);
    if (second && worst.slips >= 5) {
      if (worst.slips / worst.moves >= 1.4 * (second.slips / second.moves)) {
        const compare = second.slips ? `, against one every ${every(second)} in the ${second.phase}` : ", and none in the rest of the game";
        out.push({
          id: "phase",
          title: `You slip most in the ${worst.phase}`,
          text: `There you make a mistake every ${every(worst)} moves${compare}.`,
          link:
            worst.phase === "middlegame"
              ? { href: "/middlegame", label: "Practice middlegame plans" }
              : worst.phase === "opening"
                ? { href: "/train", label: "Train your openings" }
                : undefined,
        });
      }
    }

    // Why: the reason that keeps coming back.
    const slips = checked.flatMap((c) => c.slips);
    const count = (p: Pattern) => slips.filter((s) => patternOf(s) === p).length;
    const top = (Object.keys(PATTERNS) as Pattern[]).sort((a, b) => count(b) - count(a))[0];
    const explained = slips.filter(patternOf).length;
    if (slips.length >= 8 && count(top) >= 4 && count(top) / explained >= 0.35) {
      out.push({ id: "why", title: PATTERNS[top].title, text: `That was ${count(top)} of your ${slips.length} mistakes. ${PATTERNS[top].tip}` });
    }

    const letGo = checked.filter((c) => c.letGo).length;
    if (letGo >= Math.max(3, checked.length * 0.06)) {
      out.push({
        id: "let-go",
        title: "Winning games get away from you",
        text: `In ${letGo} of ${checked.length} checked games you were clearly winning and didn't win. When you're ahead, trade pieces and keep your king safe.`,
      });
    }
  }

  const timeouts = games.filter((g) => g.lostOnTime).length;
  if (games.length >= 8 && timeouts >= 3 && timeouts / all.losses >= 0.25) {
    out.push({
      id: "time",
      title: "The clock costs you games",
      text: `${timeouts} of your ${all.losses} losses were on time. Try a slower time control, or one with extra seconds per move.`,
    });
  }

  // In a long history nearly everyone has lost four of four somewhere, so it takes more games there.
  const enough = Math.max(4, Math.ceil(games.length / 50));
  const rows = openingRows(games).filter((r) => r.games >= enough && r.opening !== "Other openings");
  const bad = [...rows].sort((a, b) => a.score - b.score)[0];
  if (bad && bad.score <= 40 && bad.score <= all.score - 10) {
    out.push({ id: "opening-bad", title: `The ${bad.opening} goes badly as ${colorName(bad.color)}`, text: `You scored ${Math.round(bad.score)}% in ${bad.games} games. Your average is ${Math.round(all.score)}%.`, row: bad });
  }

  const side = (c: Color) => tally(games.filter((g) => g.color === c));
  const w = side("w");
  const b = side("b");
  if (w.games >= 10 && b.games >= 10 && Math.abs(w.score - b.score) >= 25) {
    const weak: Color = w.score < b.score ? "w" : "b";
    const [low, high] = weak === "w" ? [w, b] : [b, w];
    out.push({
      id: "color",
      title: `You do worse as ${colorName(weak)}`,
      text: `${Math.round(low.score)}% as ${colorName(weak)}, ${Math.round(high.score)}% as ${colorName(other(weak))}.`,
      link: { href: "/train", label: `Train an opening for ${colorName(weak)}` },
    });
  }

  const best = [...rows].sort((a, b) => b.score - a.score)[0];
  if (best && best.score >= 60 && best.score >= all.score + 10) {
    out.push({ id: "opening-good", good: true, title: `The ${best.opening} works for you as ${colorName(best.color)}`, text: `You scored ${Math.round(best.score)}% in ${best.games} games. Keep playing it.` });
  }
  return out;
}

/** The trainer line these games follow the longest, if they share at least four moves with it. */
export function lineFor(games: HabitGame[], lines: TrainLine[]): TrainLine | undefined {
  let best: TrainLine | undefined;
  let most = 0;
  const played = games.map(sansOf);
  for (const line of lines) {
    if (line.side !== games[0]?.color) continue;
    let shared = 0;
    for (const sans of played) {
      let i = 0;
      while (i < line.sans.length && sans[i] === line.sans[i]) i++;
      shared += i;
    }
    if (shared > most) [best, most] = [line, shared];
  }
  return most >= 4 * games.length ? best : undefined;
}

export function worstSlips(games: HabitGame[], checked: Checked[], max: number): { game: HabitGame; slip: Slip }[] {
  const byId = new Map(checked.map((c) => [c.id, c]));
  return games
    .flatMap((game) => {
      return [...(byId.get(game.id)?.slips ?? [])].sort((a, b) => b.lost - a.lost).slice(0, 2).map((slip) => ({ game, slip }));
    })
    .sort((a, b) => b.slip.lost - a.slip.lost)
    .slice(0, max);
}

/** The moves up to the position where a slip was made. */
export const boardMoves = (g: HabitGame, ply: number) => sansOf(g).slice(0, ply - 1);

/** Saved engine checks: the newest ones, in localStorage. All of them are in game-store.ts. */
export function readChecked(raw: string | null): Checked[] {
  try {
    const v: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.filter(isChecked) : [];
  } catch {
    return [];
  }
}

export function isChecked(v: unknown): v is Checked {
  const c = v as Partial<Checked> | null;
  return typeof c?.id === "string" && Array.isArray(c.slips) && !!c.phases && PHASES.every((p) => typeof c.phases?.[p]?.moves === "number") && (c.mid === undefined || Array.isArray(c.mid?.plans)) && (c.end === undefined || Array.isArray(c.end));
}

export const QUICK_KEEP = 300; // checks in localStorage, for the home page; IndexedDB has them all

/** Every check once; the first list wins. */
export function mergeChecked(first: Checked[], rest: Checked[]): Checked[] {
  const ids = new Set(first.map((c) => c.id));
  return [...first, ...rest.filter((c) => !ids.has(c.id))];
}

/** The checks of the games played last. The home page finds your new games with them. */
export const newestChecked = (checked: Checked[], max: number): Checked[] =>
  checked.length <= max ? checked : [...checked].sort((a, b) => (b.playedAt ?? 0) - (a.playedAt ?? 0)).slice(0, max);
