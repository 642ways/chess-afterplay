import { timeControl } from "./clock";
import { openingRows, sansOf, tally, type HabitGame, type OpeningRow } from "./habits";
import { VALUE } from "./line";
import { readBoard, replay, type Squares } from "./replay";
import { START_FEN } from "./pgn";
import type { TrainLine } from "./trainer";

/*
 * Playstyle: how you play, from the moves alone (no engine). You are compared with your own
 * opponents in the same games: they have about your rating and the same clock, so "you attack
 * more" needs no outside numbers. A difference is only named when it is too big to be chance.
 * Plain data in, plain data out; the screen is StyleSection.tsx.
 */

type Pair = [you: number, them: number];

/** What one game says about style. */
export interface StyleFacts {
  score: number; // 1, 0.5 or 0
  attack?: Pair; // share of moves that land near the enemy king; moves 6 to 30, while neither side is winning
  pawns?: Pair; // share of the same moves played a pawn or two down
  castled?: Pair; // the move it happened on; LATE when later or never
  trades?: Pair; // trades started
  clock?: Pair; // share of the time left after move 20
  center?: "open" | "closed"; // after move 15; missing when in between
  queens?: "off" | "on"; // after move 20
  kings?: "same" | "opposite"; // where both castled
  end: "endgame" | "before";
  lead?: "you" | "them"; // who was first a piece ahead
}

const LATE = 20;
const FULL = 40; // plies a game needs for the comparisons that take a whole opening
const LEAD = 3; // a piece
const HOLD = 4; // plies the lead must last, so half a trade isn't one

const distance = (a: number, b: number) => Math.max(Math.abs((a % 8) - (b % 8)), Math.abs((a >> 3) - (b >> 3)));
const isWhite = (p: string) => p !== "" && p === p.toUpperCase();

function material(board: Squares): { diff: number; pieces: number; queens: number } {
  let diff = 0;
  let pieces = 0;
  let queens = 0;
  for (const p of board) {
    if (!p) continue;
    const kind = p.toLowerCase();
    diff += isWhite(p) ? VALUE[kind] : -VALUE[kind];
    if (kind !== "p" && kind !== "k") pieces++;
    if (kind === "q") queens++;
  }
  return { diff, pieces, queens };
}

/** Open: at most two of the four center pawns are left and none face each other. Closed: two or more pairs are locked. */
function centerOf(board: Squares): StyleFacts["center"] {
  let locked = 0;
  let left = 0;
  for (let sq = 0; sq < 64; sq++) {
    const file = sq % 8;
    if (board[sq].toLowerCase() === "p" && (file === 3 || file === 4)) left++;
    if (file >= 2 && file <= 5 && board[sq] === "P" && board[sq + 8] === "p") locked++;
  }
  if (locked >= 2) return "closed";
  return locked === 0 && left <= 2 ? "open" : undefined;
}

export function styleFacts(g: HabitGame): StyleFacts {
  const me = g.color === "w" ? 0 : 1;
  const side = (color: "w" | "b") => (color === g.color ? 0 : 1);
  const sans = sansOf(g);
  const moves = [0, 0];
  const near = [0, 0];
  const down = [0, 0];
  const castled = [LATE, LATE];
  const kings: (string | undefined)[] = [undefined, undefined];
  const trades = [0, 0];
  const facts: StyleFacts = { score: g.result === "win" ? 1 : g.result === "draw" ? 0.5 : 0, end: "before" };
  const first = readBoard(g.startFen ?? START_FEN);
  const kingAt = g.color === "w" ? [first.indexOf("K"), first.indexOf("k")] : [first.indexOf("k"), first.indexOf("K")];
  let before = material(first);
  let taken: { to: number; value: number; by: number } | null = null; // the last capture, if a trade may follow
  let ahead = 0; // plies in a row someone is a piece up: positive for White

  replay(sans, g.startFen, (m, board) => {
    const who = side(m.color);
    const now = m.captured || m.promotion ? material(board) : before;
    if (m.piece === "k") kingAt[who] = m.to;

    if (m.ply > 10 && m.ply <= 60 && Math.abs(before.diff) < LEAD) {
      moves[who]++;
      if (distance(m.to, kingAt[1 - who]) <= 2) near[who]++;
      const sign = m.color === "w" ? 1 : -1;
      if (before.diff * sign < 0 && now.diff * sign < 0) down[who]++; // still down after the move, so not just taking back
    }
    if (m.san.startsWith("O-O")) {
      kings[who] = m.san.startsWith("O-O-O") ? "long" : "short";
      castled[who] = Math.min(LATE, Math.ceil(m.ply / 2));
    }

    const value = m.captured ? VALUE[m.captured] : 0;
    if (taken && m.captured && m.to === taken.to && Math.abs(value - taken.value) <= 1) {
      trades[taken.by]++;
      taken = null;
    } else {
      taken = m.captured && value >= 3 ? { to: m.to, value, by: who } : null;
    }

    if (!facts.lead) {
      const sign = Math.abs(now.diff) >= LEAD ? Math.sign(now.diff) : 0;
      ahead = sign === 0 ? 0 : Math.sign(ahead) === sign ? ahead + sign : sign;
      if (Math.abs(ahead) >= HOLD) facts.lead = (ahead > 0 ? 0 : 1) === me ? "you" : "them";
    }
    if (m.ply === 30) facts.center = centerOf(board);
    if (m.ply === FULL) facts.queens = now.queens === 0 ? "off" : "on";
    if (now.pieces <= 6 && m.ply < sans.length - 4) facts.end = "endgame";
    before = now;
  });

  if (moves[0] >= 8 && moves[1] >= 8) {
    facts.attack = [near[0] / moves[0], near[1] / moves[1]];
    facts.pawns = [down[0] / moves[0], down[1] / moves[1]];
  }
  if (sans.length >= FULL) {
    facts.castled = [castled[0], castled[1]];
    facts.trades = [trades[0], trades[1]];
    const control = timeControl(g);
    const [white, black] = [g.clocks[FULL - 2], g.clocks[FULL - 1]];
    if (control && white != null && black != null) {
      const left = [white / control.base, black / control.base];
      facts.clock = [left[me], left[1 - me]];
    }
  }
  if (kings[0] && kings[1]) facts.kings = kings[0] === kings[1] ? "same" : "opposite";
  return facts;
}

type PairKey = "attack" | "pawns" | "trades" | "castled" | "clock";

export interface Axis {
  id: PairKey;
  low: string; // the label at -1
  high: string; // and at 1
  value: number; // -1..1, 0 is just like your opponents
  clear: boolean; // more than chance
  text: string;
}

export interface Side {
  label: string;
  games: number;
  score: number; // percent
}

export interface Split {
  id: "center" | "queens" | "kings" | "end" | "lead";
  title: string;
  sides: [Side, Side];
  weak?: 0 | 1; // the clearly weaker one
}

export interface Suggestion {
  when: string; // "As White"
  opening: string; // as the trainer calls it
  line: TrainLine; // its first line
  why: string;
}

export interface Playstyle {
  games: number;
  title: string;
  text: string;
  axes: Axis[];
  splits: Split[];
  focus?: { title: string; text: string; link?: { href: string; label: string } };
  openings: Suggestion[];
}

export const STYLE_FROM = 20; // games
const SURE = 2.5; // standard errors; several things are compared at once, so a bit more than the usual two
const pct = (v: number) => `${Math.round(v * 100)}%`;
const tenth = (v: number) => `${(v * 100).toFixed(1)}%`;
const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
const variance = (v: number[], m: number) => v.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, v.length - 1);

/**
 * You against your opponents, game by game. Wins and losses count equally however many there
 * are of each: the winner gets near the king and has more time left, so without this every
 * strong player would look like an attacker. `spread` is the difference that fills the scale.
 */
function compare(facts: StyleFacts[], key: PairKey, spread: number, notable: number) {
  const group = (score: number) =>
    facts.flatMap((f) => {
      const pair = f[key];
      return pair && f.score === score ? [pair] : [];
    });
  const groups = [group(1), group(0)];
  if (groups.some((g) => g.length < STYLE_FROM / 2)) return null;
  const middle = (of: (p: Pair) => number) => mean(groups.map((g) => mean(g.map(of))));
  const gap = ([you, them]: Pair) => you - them;
  const diff = middle(gap);
  const error = Math.sqrt(groups.reduce((s, g) => s + variance(g.map(gap), mean(g.map(gap))) / g.length, 0)) / 2;
  return {
    you: middle((p) => p[0]),
    them: middle((p) => p[1]),
    value: Math.max(-1, Math.min(1, diff / spread)),
    clear: Math.abs(diff) > SURE * error && Math.abs(diff) >= notable,
  };
}

export function axesOf(facts: StyleFacts[]): Axis[] {
  const out: Axis[] = [];
  const attack = compare(facts, "attack", 0.035, 0.01);
  if (attack)
    out.push({
      id: "attack",
      low: "Quiet",
      high: "Attacking",
      value: attack.value,
      clear: attack.clear,
      text: `${tenth(attack.you)} of your moves land near the enemy king, against ${tenth(attack.them)} of theirs.`,
    });
  const pawns = compare(facts, "pawns", 0.12, 0.03);
  if (pawns)
    out.push({
      id: "pawns",
      low: "Holds on to pawns",
      high: "Gives up pawns",
      value: pawns.value,
      clear: pawns.clear,
      text: `You play ${pct(pawns.you)} of your moves a pawn or two down, your opponents ${pct(pawns.them)}.`,
    });
  const trades = compare(facts, "trades", 1, 0.15);
  if (trades)
    out.push({
      id: "trades",
      low: "Keeps pieces on",
      high: "Trades pieces",
      value: trades.value,
      clear: trades.clear,
      text: `You start ${trades.you.toFixed(1)} piece trades a game, your opponents ${trades.them.toFixed(1)}.`,
    });
  const castled = compare(facts, "castled", 4, 0.6);
  if (castled)
    out.push({
      id: "castled",
      low: "Castles early",
      high: "Castles late",
      value: castled.value,
      clear: castled.clear,
      text: `On average you castle on move ${castled.you.toFixed(1)}, your opponents on move ${castled.them.toFixed(1)}. Never castling counts as move ${LATE}.`,
    });
  const clock = compare(facts, "clock", 0.25, 0.04);
  if (clock)
    out.push({
      id: "clock",
      low: "Takes time",
      high: "Plays fast",
      value: clock.value,
      clear: clock.clear,
      text: `After 20 moves you have ${pct(clock.you)} of your time left, your opponents ${pct(clock.them)}.`,
    });
  return out;
}

const SIDE_MIN = 10; // games on each side of a split

export function splitsOf(facts: StyleFacts[]): Split[] {
  const split = (id: Split["id"], title: string, labels: [string, string], scores: [number[], number[]]): Split[] => {
    if (scores.some((s) => s.length < SIDE_MIN)) return [];
    const means = scores.map(mean);
    const error = Math.sqrt(scores.reduce((s, v, i) => s + variance(v, means[i]) / v.length, 0));
    const gap = means[0] - means[1];
    // Long games are the close ones, so a score nearer to 50% in endgames says nothing.
    const closer = id === "end" && (means[0] - 0.5) * (means[1] - 0.5) > 0 && Math.abs(means[0] - 0.5) < Math.abs(means[1] - 0.5);
    const clear = !closer && Math.abs(gap) > SURE * error && Math.abs(gap) >= 0.05;
    const side = (i: 0 | 1): Side => ({ label: labels[i], games: scores[i].length, score: means[i] * 100 });
    return [{ id, title, sides: [side(0), side(1)], weak: clear ? (gap < 0 ? 0 : 1) : undefined }];
  };
  const by = <K extends "center" | "queens" | "kings" | "end" | "lead">(key: K, a: StyleFacts[K], b: StyleFacts[K]): [number[], number[]] => [
    facts.filter((f) => f[key] === a).map((f) => f.score),
    facts.filter((f) => f[key] === b).map((f) => f.score),
  ];
  const [ahead, behind] = by("lead", "you", "them");
  return [
    ...split("center", "The center", ["Open", "Closed"], by("center", "open", "closed")),
    ...split("queens", "Queens after 20 moves", ["Traded", "Still on"], by("queens", "off", "on")),
    ...split("kings", "Kings", ["Castled on the same side", "On opposite sides"], by("kings", "same", "opposite")),
    ...split("end", "How far it goes", ["Reached an endgame", "Decided before that"], by("end", "endgame", "before")),
    ...split("lead", "A piece ahead", ["You, when ahead", "Opponents, when ahead"], [ahead, behind.map((s) => 1 - s)]),
  ];
}

const MIDDLEGAME = { href: "/middlegame", label: "Practice middlegame plans" };

/** What to work on when this side of a split is the weak one. */
const FOCUS: Record<Split["id"], [NonNullable<Playstyle["focus"]>, NonNullable<Playstyle["focus"]>]> = {
  center: [
    { title: "Open positions", text: "When the center pawns are gone, every piece counts at once. Finish developing and castle before you start anything else." },
    { title: "Closed positions", text: "When the pawns are locked you have time. Find your worst piece, bring it to a better square, then prepare one pawn push.", link: MIDDLEGAME },
  ],
  queens: [
    { title: "Games without queens", text: "Don't trade queens just to simplify. Once they're gone, bring your king toward the center and put your rooks on open lines." },
    { title: "Games with the queens on", text: "Look at your king's safety before every plan. When you're under attack or ahead, a queen trade is your friend.", link: MIDDLEGAME },
  ],
  kings: [
    { title: "Kings on the same side", text: "Pushing the pawns in front of your own king opens it up. Attack with pieces here, and play in the center.", link: MIDDLEGAME },
    { title: "Kings on opposite sides", text: "This is a race. Push the pawns in front of their king right away, and only stop for a real threat.", link: MIDDLEGAME },
  ],
  end: [
    { title: "Endgames", text: "Use your king as a fighting piece, and push your passed pawns. If you're behind, keep pieces on instead of trading down." },
    { title: "Winning before the endgame", text: "You get stronger as the board empties, so don't rush. Stay solid early, and trade pieces when nothing is wrong.", link: MIDDLEGAME },
  ],
  lead: [
    { title: "Holding on to a lead", text: "A piece ahead, trade pieces but not pawns, and look for your opponent's threat before every move." },
    { title: "Fighting back", text: "" }, // the opponents' weak side is your strength
  ],
};

/** Points a game the weak side falls short: of your average, or for leads, of what your opponents make of theirs. */
function shortfall({ id, sides, weak }: Split): number {
  if (weak === undefined || (id === "lead" && weak === 1)) return 0;
  const target = id === "lead" ? sides[1].score : (sides[0].score * sides[0].games + sides[1].score * sides[1].games) / (sides[0].games + sides[1].games);
  return target - sides[weak].score;
}

function focusOf(splits: Split[]): Playstyle["focus"] {
  const worst = splits
    .filter((s) => shortfall(s) >= 3) // your usual kind of game is close to your average, so it isn't a weak spot
    .sort((a, b) => shortfall(b) * b.sides[b.weak!].games - shortfall(a) * a.sides[a.weak!].games)[0];
  if (!worst) return undefined;
  const weak = worst.sides[worst.weak!];
  const other = worst.sides[1 - worst.weak!];
  const { title, text, link } = FOCUS[worst.id][worst.weak!];
  const against = worst.id === "lead" ? `your opponents score ${Math.round(other.score)}% from there` : `against ${Math.round(other.score)}% otherwise`;
  return { title, text: `You score ${Math.round(weak.score)}% in ${weak.games.toLocaleString()} of these games, ${against}. ${text}`, link };
}

/** How sharp and how open an opening usually gets, -1 to 1. Families are the names in the opening book. */
interface Kind {
  opening: string;
  families: string[];
  attack: number;
  open: number;
}

const KINDS: { when: string; side: "w" | "b"; list: Kind[] }[] = [
  {
    when: "As White",
    side: "w",
    list: [
      { opening: "King's Gambit", families: ["King's Gambit"], attack: 1, open: 1 },
      { opening: "Vienna Game", families: ["Vienna Game"], attack: 1, open: 0.1 },
      { opening: "Scotch Game", families: ["Scotch Game"], attack: 0.1, open: 1 },
      { opening: "King's Indian Attack", families: ["King's Indian Attack"], attack: 0.6, open: -1 },
      { opening: "English Opening", families: ["English Opening"], attack: -0.6, open: -0.8 },
      { opening: "London System", families: ["London System"], attack: -1, open: -0.1 },
      { opening: "Catalan Opening", families: ["Catalan Opening"], attack: -0.7, open: 0.7 },
      { opening: "Ruy Lopez", families: ["Ruy Lopez"], attack: 0, open: -1 },
    ],
  },
  {
    when: "Against 1.e4",
    side: "b",
    list: [
      { opening: "Sicilian Defense", families: ["Sicilian Defense"], attack: 1, open: 0.3 },
      { opening: "Pirc Defense", families: ["Pirc Defense"], attack: 0.8, open: -0.7 },
      { opening: "1.e4 e5", families: ["Italian Game", "Ruy Lopez", "Scotch Game", "Vienna Game", "Four Knights Game", "King's Gambit", "Bishop's Opening"], attack: 0.2, open: 1 },
      { opening: "French Defense", families: ["French Defense"], attack: 0, open: -1 },
      { opening: "Caro-Kann Defense", families: ["Caro-Kann Defense"], attack: -1, open: -0.1 },
      { opening: "Petroff Defense", families: ["Petrov's Defense"], attack: -0.7, open: 0.8 },
    ],
  },
  {
    when: "Against 1.d4",
    side: "b",
    list: [
      { opening: "King's Indian Defense", families: ["King's Indian Defense"], attack: 1, open: -0.7 },
      { opening: "Dutch Defense", families: ["Dutch Defense"], attack: 1, open: -0.1 },
      { opening: "Grünfeld Defense", families: ["Grünfeld Defense"], attack: 0.6, open: 1 },
      { opening: "Queen's Gambit Accepted", families: ["Queen's Gambit Accepted"], attack: -0.2, open: 1 },
      { opening: "Slav Defense", families: ["Slav Defense"], attack: -0.8, open: 0.4 },
      { opening: "Queen's Gambit Declined", families: ["Queen's Gambit Declined"], attack: -1, open: -0.1 },
      { opening: "Queen's Indian Defense", families: ["Queen's Indian Defense"], attack: -0.6, open: -0.7 },
      { opening: "Nimzo-Indian Defense", families: ["Nimzo-Indian Defense"], attack: 0, open: -1 },
    ],
  },
];

function openingsFor(attack: number, open: number, rows: OpeningRow[], average: number, lines: TrainLine[]): Suggestion[] {
  if (attack === 0 && open === 0) return [];
  const kind = [attack > 0 ? "sharp" : attack < 0 ? "solid" : "", open > 0 ? "open" : open < 0 ? "closed" : ""].filter(Boolean).join(" and ");
  const fits = [attack ? "how you play" : "", open ? "where you score best" : ""].filter(Boolean).join(" and ");
  return KINDS.flatMap(({ when, side, list }) => {
    const fit = (k: Kind) => (attack * k.attack + open * k.open) / Math.hypot(k.attack, k.open);
    for (const k of [...list].sort((a, b) => fit(b) - fit(a)).slice(0, 3)) {
      const line = lines.find((l) => l.side === side && l.opening === k.opening);
      if (!line) continue;
      const played = tally(rows.filter((r) => r.color === side && k.families.includes(r.opening)).flatMap((r) => r.list));
      const known = played.games >= SIDE_MIN;
      if (known && played.score < average - 5) continue; // it fits on paper, but it didn't work
      const why = known
        ? `Usually ${kind}, and you score ${Math.round(played.score)}% with it in ${played.games.toLocaleString()} games. Keep it.`
        : `Usually ${kind}. That fits ${fits}.`;
      return [{ when, opening: k.opening, line, why }];
    }
    return [];
  });
}

const list = (parts: string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);

/** Null when there are too few games to say anything. */
export function playstyle(games: HabitGame[], facts: StyleFacts[], lines: TrainLine[]): Playstyle | null {
  if (facts.length < STYLE_FROM) return null;
  const axes = axesOf(facts);
  const splits = splitsOf(facts);
  const lean = (id: Axis["id"]) => {
    const a = axes.find((x) => x.id === id);
    return a?.clear ? a.value : 0;
  };
  const attack = lean("attack");
  const trades = lean("trades");
  const pawns = lean("pawns");
  const noun =
    attack > 0 ? "an attacking player" : attack < 0 ? "a quiet player" : pawns > 0 ? "a risk-taker" : pawns < 0 ? "a careful player" : "an all-round player";
  const who = trades > 0 ? " who likes to trade pieces" : trades < 0 ? " who keeps the pieces on" : "";
  const habits = [
    pawns > 0 ? "give up pawns more often" : pawns < 0 ? "give up pawns less often" : "",
    lean("castled") > 0 ? "castle later" : lean("castled") < 0 ? "castle earlier" : "",
    lean("clock") > 0 ? "play faster" : lean("clock") < 0 ? "take more time" : "",
  ].filter(Boolean);
  const center = splits.find((s) => s.id === "center");
  const open = center?.weak === undefined ? 0 : center.weak === 1 ? 1 : -1;
  return {
    games: facts.length,
    title: `You're ${noun}${who}`,
    text: habits.length ? `You ${list(habits)} than your opponents.` : "Your castling and your clock look much like your opponents'.",
    axes,
    splits,
    focus: focusOf(splits),
    openings: openingsFor(Math.max(-1, Math.min(1, attack + pawns)), open, openingRows(games), tally(games).score, lines),
  };
}
