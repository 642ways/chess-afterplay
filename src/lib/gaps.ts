import { play } from "./line";
import { tally, type HabitGame } from "./habits";
import { gamesAs, keyOf } from "./opponents";
import { fenAt, lineMoves, moveLabel, type TrainLine } from "./trainer";
import type { Color } from "./types";

/*
 * Where your opponents leave the lines you practice: the moves they really play against you that
 * none of those lines has an answer to. It reads your games as the habits page saved them.
 */

export interface Gap {
  sans: string[]; // the game up to and with their move
  usual: string; // what your line has there instead
  line: TrainLine; // that line
  games: number;
  score: number; // yours, in percent
  yours: { san: string; games: number; score: number }[]; // what you answered, the most common first
  known?: TrainLine; // a line of the trainer with an answer, which you haven't practiced
}

const ENOUGH = 3; // games, before a move is worth learning an answer to
const DEEPEST = 30; // moves of both sides together
const LONGEST = 5; // moves of an answer to practice: yours, theirs, yours, theirs, yours

/** Every position of these lines, by keyOf, with the move each one goes on with. */
function bookOf(lines: TrainLine[]): Map<string, Map<string, TrainLine>> {
  const book = new Map<string, Map<string, TrainLine>>();
  for (const line of lines) {
    line.sans.forEach((san, n) => {
      const key = keyOf(line.sans.slice(0, n));
      const next = book.get(key) ?? new Map<string, TrainLine>();
      if (!next.has(san)) next.set(san, line);
      book.set(key, next);
    });
  }
  return book;
}

/** practiced: your lines; with none for this color, all of them count. all: every line the trainer has. */
export function gapsIn(past: HabitGame[], side: Color, practiced: TrainLine[], all: TrainLine[]): Gap[] {
  const [mine, every] = [practiced, all].map((l) => l.filter((x) => x.side === side && !x.startFen));
  const book = bookOf(mine.length ? mine : every);
  const more = bookOf(every);
  const found = new Map<string, { sans: string[]; usual: string; line: TrainLine; list: { game: HabitGame; answer?: string }[] }>();

  const walk = (sans: string[], games: { game: HabitGame; moves: string[] }[]) => {
    const key = keyOf(sans);
    const known = book.get(key);
    if (!known || sans.length > DEEPEST) return; // your line ends here
    const n = sans.length;
    const next = new Map<string, typeof games>();
    for (const g of games) if (g.moves.length > n) next.set(g.moves[n], [...(next.get(g.moves[n]) ?? []), g]);
    const theirs = (n % 2 === 0 ? "w" : "b") !== side;
    for (const [san, list] of next) {
      const to = [...sans, san];
      if (known.has(san)) walk(to, list);
      else if (theirs && !book.has(keyOf(to))) {
        const id = keyOf(to);
        const [usual, line] = [...known][0];
        const gap = found.get(id) ?? { sans: to, usual, line, list: [] };
        gap.list.push(...list.map(({ game, moves }) => ({ game, answer: moves[n + 1] })));
        found.set(id, gap);
      } else if (theirs) walk(to, list); // your lines get there by another order of moves
    }
  };
  walk([], gamesAs(past, side).map((game) => ({ game, moves: game.moves.split(" ") })));

  return [...found.values()]
    .filter((g) => g.list.length >= ENOUGH && lineMoves(g.sans).length === g.sans.length)
    .map(({ sans, usual, line, list }) => {
      const answers = [...new Set(list.map((x) => x.answer))].filter((a) => a !== undefined);
      return {
        sans,
        usual,
        line,
        games: list.length,
        score: tally(list.map((x) => x.game)).score,
        yours: answers
          .map((san) => {
            const with_ = list.filter((x) => x.answer === san).map((x) => x.game);
            return { san, games: with_.length, score: tally(with_).score };
          })
          .sort((a, b) => b.games - a.games),
        ...(mine.length && { known: answered(more, sans) }),
      };
    })
    .sort((a, b) => b.games - a.games);
}

/** A line that goes on from here. */
const answered = (book: ReturnType<typeof bookOf>, sans: string[]) => book.get(keyOf(sans))?.values().next().value;

const numbered = (n: number, san: string) => `${moveLabel(n) || `${(n + 1) / 2}...`} ${san}`;

/** "4. d4 instead of 4. Nxc6" */
export function gapTitle({ sans, usual }: Gap): string {
  const n = sans.length - 1;
  return `${numbered(n, sans[n])} instead of ${numbered(n, usual)}`;
}

/** A line of your own with the engine's answer (its moves in UCI). Null when there is no answer. */
export function answerLine(gap: Gap, pv: string[], id: string): TrainLine | null {
  const goes = play(fenAt(gap.sans, gap.sans.length), pv.slice(0, LONGEST)).map((m) => m.san);
  if (goes.length % 2 === 0) goes.pop(); // it ends on your move
  if (!goes.length) return null;
  return { id, opening: "Your lines", name: `When they play ${gapTitle(gap)}`, side: gap.line.side, sans: [...gap.sans, ...goes], notes: {}, plan: "", own: true };
}
