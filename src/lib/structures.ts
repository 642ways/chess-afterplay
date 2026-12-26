import { Chess, type Color as ChessColor, type PieceSymbol } from "chess.js";
import { colorName, other } from "./score";

/*
 * Pawn structures: the shape the pawns make in the middle, and what each side usually does there.
 * A name is only given when the pawns match exactly; a wrong plan is worse than none. Every
 * sentence that names a square, a file or a push has its own check, and is left out when it isn't true.
 *
 * Each structure is written once, for the side that has it (`v.me`), with the squares as they are
 * when that side is White. For Black the board is turned around, so d4 stands for d5.
 */

export type StructureId =
  | "opposite"
  | "doubled-c"
  | "backward-d"
  | "benko"
  | "benoni"
  | "closed-center"
  | "chain"
  | "stonewall"
  | "triangle"
  | "carlsbad"
  | "hanging"
  | "isolated"
  | "hedgehog"
  | "maroczy"
  | "sicilian"
  | "closed-sicilian"
  | "quiet-center"
  | "tension"
  | "big-center"
  | "small-center"
  | "ruy-exchange"
  | "majority"
  | "queens-gambit"
  | "open-e"
  | "half-open"
  | "open-cd";

/** about: the square, file or subject of the sentence, in small letters, so that it isn't said twice; empty when there is none. */
export interface Point {
  about: string;
  text: string;
}
export interface SidePlan {
  wants: Point[]; // the most important first
  watch: Point[]; // what the other side is after
}
export interface Structure {
  id: StructureId;
  name: string;
  white: SidePlan;
  black: SidePlan;
}

/** The structure on the board, or null. With race: false, kings on opposite sides don't count. */
export function structureOf(fen: string, { race = true } = {}): Structure | null {
  const men = new Chess(fen).board().flat().filter((p) => p !== null);
  const white = new View(men, "w");
  for (const shape of SHAPES) {
    if (!race && shape.id === "opposite") continue;
    for (const v of [white, white.turned()]) {
      if (!shape.when(v)) continue;
      const [mine, theirs] = [clean(shape.mine(v)), clean((shape.theirs ?? ((x) => shape.mine(x.turned())))(v))];
      const name = typeof shape.name === "string" ? shape.name : shape.name(v);
      return { id: shape.id, name, white: v.color === "w" ? mine : theirs, black: v.color === "w" ? theirs : mine };
    }
  }
  return null;
}

/** What one side does there, in at most `max` points. said: a text shown next to it; what that covers is left out. */
export function planIn(s: Structure, color: ChessColor, said = "", max = 3): string {
  const { wants, watch } = color === "w" ? s.white : s.black;
  const fresh = (points: Point[]) => points.filter((p) => !p.about || !said.toLowerCase().includes(p.about));
  const last = fresh(watch).slice(0, 1);
  const first = fresh(wants).slice(0, max - last.length);
  if (!first.length) return ""; // only a warning isn't a plan
  return [...first, ...last].map((p) => p.text).join(" ");
}

/* ---------- The board, seen from one side ---------- */

interface Man {
  type: PieceSymbol;
  color: ChessColor;
  square: string;
}

const turn = (s: string) => s[0] + (9 - Number(s[1]));

class View {
  readonly me: string;
  readonly them: string;
  constructor(
    private readonly men: Man[], // squares as White sees them
    readonly color: ChessColor,
  ) {
    this.me = colorName(color);
    this.them = colorName(other(color));
  }
  turned = () => new View(this.men, other(this.color));

  /** The real name of a square written for White. */
  at = (s: string) => (this.color === "w" ? s : turn(s));
  private on = (color: ChessColor, type: PieceSymbol, s: string) => this.men.some((p) => p.color === color && p.type === type && p.square === this.at(s));
  private ranks = (color: ChessColor, file: string) =>
    this.men.filter((p) => p.type === "p" && p.color === color && p.square[0] === file).map((p) => Number(this.at(p.square)[1]));

  /** A pawn on every one of these squares. */
  mine = (...list: string[]) => list.every((s) => this.on(this.color, "p", s));
  theirs = (...list: string[]) => list.every((s) => this.on(other(this.color), "p", s));
  /** How many pawns on these files, as in "abc". */
  my = (files: string) => [...files].reduce((n, f) => n + this.ranks(this.color, f).length, 0);
  their = (files: string) => [...files].reduce((n, f) => n + this.ranks(other(this.color), f).length, 0);
  empty = (s: string) => !this.mine(s) && !this.theirs(s);

  /** A pawn could get to this square by walking straight on: no other pawn is in its way. */
  push = (s: string) => {
    const [r, all] = [Number(s[1]), [...this.ranks(this.color, s[0]), ...this.ranks(other(this.color), s[0])]];
    const from = Math.max(0, ...this.ranks(this.color, s[0]).filter((x) => x < r));
    return from > 0 && !all.some((x) => x > from && x <= r);
  };
  theirPush = (s: string) => this.turned().push(turn(s));

  has = (type: PieceSymbol) => this.men.some((p) => p.color === this.color && p.type === type);
  count = (type: PieceSymbol) => this.men.filter((p) => p.color === this.color && p.type === type).length;
  piece = (type: PieceSymbol, s: string) => this.on(this.color, type, s);
  /** The file of the king, when it is still on its first two ranks. */
  king = () => {
    const s = this.at(this.men.find((p) => p.color === this.color && p.type === "k")!.square);
    return Number(s[1]) <= 2 ? s[0] : "";
  };
  short = () => !!this.king() && "fgh".includes(this.king());
  long = () => !!this.king() && "abc".includes(this.king());

  /** A knight could stand here: no pawn is on the square, and none of theirs attacks it now. */
  hole = (s: string) => {
    const [f, r] = [s.charCodeAt(0), Number(s[1])];
    return this.empty(s) && ![-1, 1].some((d) => this.theirs(`${String.fromCharCode(f + d)}${r + 1}`));
  };
  /** The same, and one of my pawns protects it. */
  post = (s: string) => {
    const [f, r] = [s.charCodeAt(0), Number(s[1])];
    return this.has("n") && this.hole(s) && [-1, 1].some((d) => this.mine(`${String.fromCharCode(f + d)}${r - 1}`));
  };
}

/* ---------- The structures ---------- */

type Maybe = Point | false;
interface Said {
  wants: Maybe[];
  watch: Maybe[];
}
interface Shape {
  id: StructureId;
  name: string | ((v: View) => string);
  when: (v: View) => boolean;
  mine: (v: View) => Said;
  theirs?: (v: View) => Said; // left out when both sides have the same plan
}

const clean = (s: Said): SidePlan => ({ wants: s.wants.filter((p) => p !== false), watch: s.watch.filter((p) => p !== false) });
const point = (about: string, text: string): Point => ({ about, text });
const either = (v: string[], word = "or") => (v.length < 2 ? v.join("") : `${v.slice(0, -1).join(", ")} ${word} ${v.at(-1)}`);
/** The other side's possible breaks out of these, by their real names. */
const theirBreaks = (v: View, ...list: string[]) => list.filter(v.theirPush).map(v.at);
const knightOn = (v: View, s: string, why: string): Maybe => v.post(s) && point(v.at(s), `A knight is strong on ${v.at(s)}, ${why}.`);

/** The first that fits is the one. */
const SHAPES: Shape[] = [
  {
    id: "opposite",
    name: "Kings on opposite sides",
    when: (v) => v.has("q") && v.turned().has("q") && v.long() && v.turned().short(),
    mine: (v) => race(v, "gh", v.turned(), "ab"),
    theirs: (v) => race(v.turned(), "ab", v, "gh"),
  },
  {
    id: "doubled-c",
    name: "Doubled c-pawns",
    when: (v) => v.mine("c3", "c4") && v.my("b") === 0 && (v.mine("d4") || v.mine("d3")) && v.their("c") === 1 && v.their("b") > 0 && !v.theirs("d5"),
    mine: (v) => ({
      wants: [
        v.count("b") === 2 && v.turned().count("b") < 2 && point("bishops", `${v.me} has both bishops, and they get stronger when the position opens.`),
        v.mine("d4") && v.push("e4") && point(v.at("e4"), `The extra c-pawn helps to hold the center, so ${v.me} often aims to push the e-pawn to ${v.at("e4")}.`),
        v.has("r") && point("b-file", `The b-file is half open for ${v.me}'s rooks.`),
      ],
      watch: [point(v.at("c4"), `The pawn on ${v.at("c4")} is the one ${v.them} will go after.`)],
    }),
    theirs: (v) => ({
      wants: [
        point(v.at("c4"), v.mine("d3") ? `The doubled pawns can't move freely, so ${v.them} wants to block them and attack them with pieces.` : `No pawn can protect ${v.at("c4")}, so ${v.them} attacks it with pieces.`),
        v.count("b") === 2 && v.turned().count("b") < 2 && point("bishops", `${v.me} has both bishops, so ${v.them} is happier when the center stays closed.`),
      ],
      watch: [v.mine("d4") && v.push("e4") && point(v.at("e4"), `Watch out for ${v.me}'s pawn coming to ${v.at("e4")}, which builds a big center.`)],
    }),
  },
  {
    id: "backward-d",
    name: "Weak pawn on the d-file",
    when: (v) => v.mine("e4") && v.my("d") === 0 && v.theirs("d6", "e5") && v.their("c") === 0 && v.their("de") === 2,
    mine: (v) => ({
      wants: [
        point(v.at("d5"), `No ${v.them === "White" ? "white" : "black"} pawn can ever guard ${v.at("d5")}, so ${v.me} wants a piece there, best of all a knight.`),
        point(v.at("d6"), `The pawn on ${v.at("d6")} is weak too: only pieces can protect it.`),
      ],
      watch: [point(v.at("d5"), `${v.them} is happy if the d-pawn gets to ${v.at("d5")}, so keep that square under control.`)],
    }),
    theirs: (v) => ({
      wants: [
        point(v.at("d5"), `${v.them} would like to push the d-pawn to ${v.at("d5")}, which gets rid of the weak pawn. Until then the pieces have to guard that square.`),
        v.my("c") > 0 && v.turned().has("r") && point("c-file", `The c-file is half open for ${v.them}'s rooks.`),
      ],
      watch: [v.has("n") && point(v.at("d5"), `A knight on ${v.at("d5")} can't be chased away by a pawn, so be ready to trade it.`)],
    }),
  },
  {
    id: "benko",
    name: "Benko Gambit pawns",
    when: (v) => v.mine("d5") && v.my("c") === 0 && v.my("a") === 1 && v.my("b") === 1 && v.theirs("c5", "d6") && v.their("ab") === 0,
    mine: (v) => ({
      wants: [
        v.my("abcdefgh") > v.their("abcdefgh") && point("", `${v.me} is a pawn up, and it counts for more once the pieces are out and the a- and b-pawns are safe.`),
        v.mine("e4") && v.push("e5") && v.theirs("d6") && point(v.at("e5"), `The way to hit back is in the center, with a push to ${v.at("e5")}.`),
      ],
      watch: [v.turned().has("r") && point("a-file", `${v.them}'s rooks press on the open a- and b-files for a long time.`)],
    }),
    theirs: (v) => ({
      wants: [
        v.turned().has("r") && point("a-file", `${v.them} puts the rooks on the a- and b-files, where they press on ${v.me}'s two pawns.`),
        v.my("abcdefgh") > v.their("abcdefgh") && point("", `${v.them} has open lines for the missing pawn, so there is no hurry to win it back.`),
      ],
      watch: [v.mine("e4") && v.push("e5") && point(v.at("e5"), `Watch out for ${v.me}'s push to ${v.at("e5")}.`)],
    }),
  },
  {
    id: "benoni",
    name: "Benoni pawns",
    when: (v) => v.mine("d5") && v.my("c") === 0 && v.my("e") === 1 && v.theirs("c5", "d6") && v.their("e") === 0 && v.their("ab") === 2 && v.my("ab") === 2,
    mine: (v) => ({
      wants: [
        v.push("e5") && point(v.at("e5"), `${v.me} has more pawns in the center and wants to push the e-pawn to ${v.at("e5")}, when enough pieces support it.`),
        v.has("n") && v.hole("c4") && point(v.at("c4"), `A knight is good on ${v.at("c4")}, where it attacks the pawn on ${v.at("d6")}.`),
      ],
      watch: [v.theirPush("b5") && point(v.at("b5"), `${v.them} wants to push the b-pawn to ${v.at("b5")} and use the extra pawn on the queenside.`), v.theirs("b5") && v.theirPush("b4") && point(v.at("b4"), `${v.them} plays on the queenside, where the b-pawn can go on to ${v.at("b4")}.`)],
    }),
    theirs: (v) => ({
      wants: [
        v.theirPush("b5") && point(v.at("b5"), `${v.them} has three pawns against two on the queenside and wants to push the b-pawn to ${v.at("b5")}.`),
        v.theirs("b5") && point(v.at("b5"), `${v.them} has three pawns against two on the queenside, and the pawn on ${v.at("b5")} has already taken space.`),
        v.turned().has("r") && point("e-file", `The e-file is half open, so a rook there ${v.mine("e4") ? `presses on ${v.at("e4")}` : "is well placed"}.`),
      ],
      watch: [v.push("e5") && point(v.at("e5"), `Watch out for ${v.me}'s push to ${v.at("e5")}, which breaks up the center.`)],
    }),
  },
  {
    id: "closed-center",
    name: "Closed center",
    when: (v) => v.mine("d5", "e4") && v.theirs("d6", "e5"),
    mine: (v) => ({
      wants: [
        v.push("c5") && point(v.at("c5"), `The center is locked, so the play is on the sides. ${v.me} has more room on the queenside and wants to push the c-pawn to ${v.at("c5")}, against ${v.at("d6")}.`),
        !v.push("c5") && v.theirs("c5") && v.push("b4") && point(v.at("b4"), `The center is locked, so the play is on the sides. ${v.me} can open the queenside by pushing the b-pawn to ${v.at("b4")}.`),
        v.mine("c5") && v.theirs("c7") && point(v.at("c5"), `The center is locked, so the play is on the sides. ${v.me}'s pawn on ${v.at("c5")} attacks ${v.at("d6")}, and a trade there opens the c-file for the rooks.`),
        !v.push("c5") && !(v.theirs("c5") && v.push("b4")) && !(v.mine("c5") && v.theirs("c7")) && point("", `The center is locked, so the play is on the sides, and there is time to bring pieces to better squares.`),
      ],
      watch: [v.theirPush("f5") && point(v.at("f5"), `${v.them} usually pushes the f-pawn to ${v.at("f5")}${v.short() ? " and goes for the king" : ""}.`), v.theirs("f4") && v.theirPush("g4") && point(v.at("g4"), `${v.them} wants to push the g-pawn to ${v.at("g4")}${v.short() ? " and go for the king" : ""}.`)],
    }),
    theirs: (v) => ({
      wants: [
        v.theirPush("f5") && point(v.at("f5"), `The center is locked, so the play is on the sides. ${v.them} wants to push the f-pawn to ${v.at("f5")}, against ${v.at("e4")}.`),
        v.theirs("f5") && point(v.at("f5"), `The center is locked, so the play is on the sides. ${v.them}'s is on the kingside, where the pawn on ${v.at("f5")} already attacks ${v.at("e4")}.`),
        v.theirs("f4") && v.theirPush("g4") && point(v.at("g4"), `The center is locked, so the play is on the sides. ${v.them}'s is on the kingside, usually with a push of the g-pawn to ${v.at("g4")}.`),
        !v.theirPush("f5") && !v.theirs("f5") && !(v.theirs("f4") && v.theirPush("g4")) && point("", `The center is locked, so the play is on the sides, and there is time to bring pieces to better squares.`),
        v.theirPush("f5") && v.turned().piece("n", "f3") && point("", `The knight on ${v.at("f6")} has to step aside for that.`),
      ],
      watch: [
        v.push("c5") && point(v.at("c5"), `${v.me} comes on the queenside, with a pawn to ${v.at("c5")}.`),
        v.theirs("c5") && v.push("b4") && point(v.at("b4"), `${v.me} will try to open the queenside with a pawn to ${v.at("b4")}.`),
      ],
    }),
  },
  {
    id: "chain",
    name: "Pawn chain",
    when: (v) => v.mine("d4", "e5") && v.theirs("d5", "e6"),
    mine: (v) => ({
      wants: [
        point("", `The pawn on ${v.at("e5")} gives ${v.me} more room on the kingside, so that is the side to play on.`),
        v.push("f5") && point(v.at("f5"), `The f-pawn can help there: on ${v.at("f5")} it attacks ${v.at("e6")}.`),
      ],
      watch: [
        point(v.at("d4"), v.theirPush("c5") ? `${v.them} will attack ${v.at("d4")}, the pawn that holds up ${v.at("e5")}, with a pawn on ${v.at("c5")}.` : `Keep ${v.at("d4")} protected: it holds up the pawn on ${v.at("e5")}.`),
      ],
    }),
    theirs: (v) => ({
      wants: [
        v.theirPush("c5") && point(v.at("c5"), `${v.them} attacks the chain from the side: a pawn on ${v.at("c5")} hits ${v.at("d4")}, which holds up ${v.at("e5")}.`),
        !v.theirPush("c5") && point(v.at("d4"), `The pawn on ${v.at("d4")} holds up ${v.at("e5")}, so ${v.them} aims pieces at it.`),
        v.theirPush("f6") && point(v.at("f6"), `A push of the f-pawn to ${v.at("f6")} attacks the chain too, at ${v.at("e5")}.`),
        ...["c1", "d2"].map((s) => v.turned().piece("b", s) && point(`bishop on ${v.turned().at(s)}`, `The bishop on ${v.turned().at(s)} is behind its own pawns, so look for a way out or a trade for it.`)),
      ],
      watch: [v.turned().short() && point("", `${v.me} has more room on the kingside, so keep the king safe.`)],
    }),
  },
  {
    id: "stonewall",
    name: "Stonewall",
    when: (v) => v.mine("d4", "e3", "f4") && v.theirs("d5") && v.my("def") === 3 && !v.theirs("e5"),
    mine: (v) => ({
      wants: [
        knightOn(v, "e5", "where two pawns protect it"),
        v.turned().short() && point("", `${v.me} usually attacks on the kingside.`),
        ...["c1", "d2"].map((s) => v.piece("b", s) && point(`bishop on ${v.at(s)}`, `The bishop on ${v.at(s)} is stuck behind its own pawns and needs a better place.`)),
      ],
      watch: [v.turned().has("n") && v.empty("e4") && point(v.at("e4"), `No ${v.color === "w" ? "white" : "black"} pawn can guard ${v.at("e4")} anymore, so ${v.them} would like a knight there.`)],
    }),
    theirs: (v) => ({
      wants: [
        v.empty("e4") && v.turned().has("n") && point(v.at("e4"), `No ${v.color === "w" ? "white" : "black"} pawn can guard ${v.at("e4")} anymore, so ${v.them} would like a knight there.`),
        v.theirPush("c5") && point(v.at("c5"), `A pawn on ${v.at("c5")} attacks ${v.at("d4")} and opens the queenside.`),
      ],
      watch: [v.post("e5") && point(v.at("e5"), `${v.me} wants a knight on ${v.at("e5")}${v.turned().short() ? " and an attack on the king" : ""}.`)],
    }),
  },
  {
    id: "triangle",
    name: "Pawn triangle",
    when: (v) => v.mine("c3", "d4", "e3") && v.theirs("d5") && v.their("d") === 1 && v.their("c") === 1 && (v.theirs("e6") || v.theirs("e7")),
    mine: (v) => ({
      wants: [
        v.push("e4") && point(v.at("e4"), `The pawns on ${v.at("c3")} and ${v.at("e3")} make ${v.at("d4")} very solid. When the pieces are ready, ${v.me} can open the center with a push to ${v.at("e4")}.`),
        knightOn(v, "e5", `with the pawn on ${v.at("d4")} behind it`),
      ],
      watch: [
        v.theirPush("e5") && !v.theirPush("c5") && point(v.at("e5"), `${v.them} would like to push the e-pawn to ${v.at("e5")} first.`),
        v.theirPush("c5") && point(v.at("c5"), `${v.them} usually attacks ${v.at("d4")} with a pawn on ${v.at("c5")}.`),
      ],
    }),
    theirs: (v) => ({
      wants: [
        v.theirPush("c5") && point(v.at("c5"), `${v.them} usually pushes the c-pawn to ${v.at("c5")}, to attack ${v.at("d4")} and get room on the queenside.`),
        v.theirPush("e5") && point(v.at("e5"), `${v.theirPush("c5") ? `${v.them} can also open the center with a push` : `${v.them} wants to open the center with a push`} to ${v.at("e5")}, when the pieces support it.`),
      ],
      watch: [v.push("e4") && point(v.at("e4"), `${v.me} is waiting for a good moment to push the e-pawn to ${v.at("e4")}.`)],
    }),
  },
  {
    id: "carlsbad",
    name: "Carlsbad pawns",
    when: (v) => v.mine("d4") && (v.mine("e3") || v.mine("e2")) && v.my("d") === 1 && v.my("c") === 0 && v.my("b") === 1 && v.theirs("c6", "d5") && v.their("e") === 0 && v.their("b") === 1,
    mine: (v) => ({
      wants: [
        v.push("b5") && point(v.at("b5"), `${v.me} often walks the b-pawn to ${v.at("b5")}. It attacks ${v.at("c6")}, and after a trade ${v.them} often has a weak pawn left.`),
        v.mine("f2") && v.push("e4") && point(v.at("e4"), `${v.me} can also take the center with pawns on ${v.at("f3")} and ${v.at("e4")}.`),
      ],
      watch: [v.turned().post("e5") && point(v.at("e4"), `${v.them} likes a knight on ${v.at("e4")}${v.short() ? " and an attack on the kingside" : ""}.`)],
    }),
    theirs: (v) => ({
      wants: [
        v.turned().has("r") && point("e-file", `The e-file is half open for ${v.them}'s rooks${v.turned().post("e5") ? `, and a knight is strong on ${v.at("e4")}` : ""}.`),
        v.short() && point("", `${v.them} usually looks for an attack on the kingside.`),
      ],
      watch: [v.push("b5") && point(v.at("b5"), `${v.me} may walk the b-pawn to ${v.at("b5")}, to leave a weak pawn on ${v.at("c6")}.`)],
    }),
  },
  {
    id: "hanging",
    name: "Hanging pawns",
    when: (v) => v.mine("c4", "d4") && v.my("cd") === 2 && v.my("b") === 0 && v.my("e") === 0 && v.their("cd") === 0,
    mine: (v) => ({
      wants: [
        point(v.at("c4"), `The pawns on ${v.at("c4")} and ${v.at("d4")} take a lot of space, and ${v.me} keeps them side by side.`),
        v.push("d5") && point(v.at("d5"), `At the right moment a push to ${v.at("d5")} opens lines for the pieces.`),
      ],
      watch: [point("", `No other pawn can protect them, so ${v.them} will attack them with pieces.`)],
    }),
    theirs: (v) => {
      const hits = theirBreaks(v, "b5", "e5");
      return {
        wants: [
          point(v.at("c4"), `No other pawn can protect the pawns on ${v.at("c4")} and ${v.at("d4")}, so ${v.them} aims the rooks and other pieces at them.`),
          hits.length > 0 && point(hits[0], `A pawn on ${either(hits)} can force one of them to move, and then the other is easier to attack.`),
        ],
        watch: [v.push("d5") && point(v.at("d5"), `Watch out for the push to ${v.at("d5")}, which opens lines for ${v.me}.`)],
      };
    },
  },
  {
    id: "isolated",
    name: "Isolated d-pawn",
    when: (v) => v.mine("d4") && v.my("d") === 1 && v.my("ce") === 0 && v.their("d") === 0 && v.their("ce") > 0,
    mine: (v) => ({
      wants: [
        v.push("d5") && point(v.at("d5"), `The pawn on ${v.at("d4")} gives ${v.me} room for active pieces, and a push to ${v.at("d5")} can open lines for them.`),
        knightOn(v, "e5", `where the pawn on ${v.at("d4")} protects it`),
        point("trade", `${v.me} avoids trades, because the lone pawn gets harder to protect with fewer pieces.`),
      ],
      watch: [v.empty("d5") && point(v.at("d5"), `${v.them} wants a piece on ${v.at("d5")}, right in front of the pawn.`)],
    }),
    theirs: (v) => ({
      wants: [
        v.empty("d5") && point(v.at("d5"), `${v.them} wants a piece on ${v.at("d5")}, right in front of the lone pawn. No pawn can chase it away.`),
        point("trade", `Trades help ${v.them}: with fewer pieces the pawn on ${v.at("d4")} is harder to protect.`),
      ],
      watch: [v.push("d5") && point(v.at("d5"), `Watch out for the push to ${v.at("d5")}, which opens lines for ${v.me}'s pieces.`)],
    }),
  },
  {
    id: "hedgehog",
    name: "Hedgehog",
    when: (v) => bind(v) && v.theirs("a6", "b6", "d6", "e6"),
    mine: (v) => ({
      wants: [point("trade", `${v.me} has more space, so there is no need to trade pieces or to hurry.`)],
      watch: [point(v.at("b5"), `${v.them} waits for a chance to push a pawn to ${v.at("b5")} or ${v.at("d5")}. Keep both squares under control.`)],
    }),
    theirs: (v) => ({
      wants: [point(v.at("b5"), `${v.them} has little space and waits for the right moment. The plan is to get the pieces ready behind the pawns, then push to ${v.at("b5")} or ${v.at("d5")}.`)],
      watch: [point("", `If neither push ever comes, ${v.me} slowly takes more space.`)],
    }),
  },
  {
    id: "maroczy",
    name: "Maroczy Bind",
    when: (v) => bind(v),
    mine: (v) => {
      const hits = theirBreaks(v, "b5", "f5");
      return {
        wants: [
          point("trade", `The pawns on ${v.at("c4")} and ${v.at("e4")} hold back ${v.them}'s d-pawn. ${v.me} has more space, so there is no need to trade pieces.`),
          knightOn(v, "d5", "with two pawns behind it"),
        ],
        watch: [hits.length > 0 && point(hits[0], `${v.them} will try to break out with a pawn to ${either(hits)}.`)],
      };
    },
    theirs: (v) => {
      const hits = theirBreaks(v, "b5", "f5");
      return {
        wants: [
          point("trade", `${v.them} has less space, so trading a pair of pieces or two helps.`),
          hits.length > 0 && point(hits[0], `The way to break out is a pawn to ${either(hits)}, which attacks ${v.me}'s pawns from the side.`),
          v.turned().has("r") && point("c-file", `The c-file is half open for ${v.them}'s rooks.`),
        ],
        watch: [v.post("d5") && point(v.at("d5"), `${v.me} likes a knight on ${v.at("d5")}, with two pawns behind it.`)],
      };
    },
  },
  {
    id: "sicilian",
    name: (v) => (v.color === "w" ? "Sicilian pawns" : "Sicilian pawns, colors reversed"),
    when: (v) => v.mine("e4") && v.my("d") === 0 && (v.mine("c2") || v.mine("c3")) && v.their("c") === 0 && v.their("d") === 1 && (v.theirs("d6") || v.theirs("d7")) && (v.theirs("e6") || v.theirs("e7")),
    mine: (v) => ({
      wants: [
        v.push("f4") && v.push("g4") && point("", `${v.me} usually plays in the center and on the kingside, often by pushing the f- or g-pawn.`),
        (v.mine("f4") || v.mine("f5")) && point("", `${v.me} usually plays in the center and on the kingside, where the f-pawn has already taken space.`),
        v.theirs("d6") && v.has("r") && point(v.at("d6"), `The d-file is half open, so a rook there looks at the pawn on ${v.at("d6")}.`),
      ],
      watch: [
        v.theirPush("b5") && point(v.at("b5"), `${v.them} plays on the queenside, with a pawn to ${v.at("b5")} and rooks on the c-file.`),
        !v.theirPush("b5") && v.turned().has("r") && point("c-file", `${v.them} plays on the queenside, with rooks on the c-file.`),
      ],
    }),
    theirs: (v) => ({
      wants: [
        v.turned().has("r") && point("c-file", `${v.them} plays on the queenside: rooks go to the half-open c-file${v.theirPush("b5") ? `, and a pawn on ${v.at("b5")} takes space` : ""}.`),
        v.theirPush("d5") && point(v.at("d5"), `If the d-pawn can safely get to ${v.at("d5")}, ${v.them} usually has a good game.`),
      ],
      watch: [v.turned().short() && v.push("g4") && point("", `${v.me} often attacks on the kingside, so don't be too slow.`)],
    }),
  },
  {
    id: "closed-sicilian",
    name: (v) => (v.color === "w" ? "Closed Sicilian pawns" : "Closed Sicilian pawns, colors reversed"),
    when: (v) => v.mine("d3", "e4") && (v.mine("c2") || v.mine("c3")) && v.theirs("c5") && v.their("c") === 1 && (v.theirs("d6") || v.theirs("d7")) && (v.theirs("e6") || v.theirs("e7")),
    mine: (v) => ({
      wants: [
        v.push("f4") && point(v.at("f4"), `${v.me} usually plays on the kingside, starting with a pawn to ${v.at("f4")}.`),
        v.mine("f4") && point(v.at("f4"), `${v.me} plays on the kingside, where the pawn on ${v.at("f4")} has already taken space.`),
        v.mine("c3") && v.push("d4") && point(v.at("d4"), `With the pawn on ${v.at("c3")}, a push to ${v.at("d4")} is possible too.`),
      ],
      watch: [v.theirPush("b4") && point(v.at("b4"), `${v.them} walks the b-pawn down to ${v.at("b4")} to open the queenside.`)],
    }),
    theirs: (v) => ({
      wants: [
        v.theirPush("b4") && point(v.at("b4"), `${v.them} has more room on the queenside and usually walks the b-pawn to ${v.at("b4")}.`),
        v.theirs("b4") && point(v.at("b4"), `${v.them} plays on the queenside, where the pawn on ${v.at("b4")} has already taken space.`),
        v.turned().post("d5") && point(v.at("d4"), `A knight is well placed on ${v.at("d4")}, where the pawn on ${v.at("c5")} protects it.`),
      ],
      watch: [v.push("f4") && point(v.at("f4"), `${v.me} plays on the kingside, often with a pawn to ${v.at("f4")}.`), v.mine("f4") && point(v.at("f4"), `${v.me} plays on the kingside, where the pawn on ${v.at("f4")} has already taken space.`)],
    }),
  },
  {
    id: "quiet-center",
    name: "Quiet center",
    when: (v) => v.mine("d3", "e4") && v.theirs("d6", "e5") && [v, v.turned()].every((x) => x.my("c") === 1 && (x.mine("c2") || x.mine("c3"))),
    mine: (v) => ({
      wants: [
        point(v.at("d4"), v.mine("c3") ? `With the pawn on ${v.at("c3")} ready, ${v.me} wants to push to ${v.at("d4")} and take over the center.` : `${v.me} usually prepares a push to ${v.at("d4")}, often with a pawn to ${v.at("c3")} first.`),
        v.has("n") && v.hole("f5") && point(v.at("f5"), `A knight is well placed on ${v.at("f5")}, close to ${v.them}'s ${v.turned().short() ? "king" : "kingside"}.`),
      ],
      watch: [v.theirPush("d5") && point(v.at("d5"), `${v.them} wants the same thing, with a pawn to ${v.at("d5")}.`)],
    }),
  },
  {
    id: "tension",
    name: "Tension in the center",
    when: (v) => v.mine("d4", "e4") && v.theirs("d6", "e5") && v.my("c") === 1 && v.their("c") === 1 && !v.theirs("c5"),
    mine: (v) => ({
      wants: [
        point(v.at("e5"), `The pawns on ${v.at("d4")} and ${v.at("e5")} can take each other. ${v.me} doesn't have to decide yet: while they stay, ${v.them} has to keep protecting ${v.at("e5")}.`),
        point(v.at("d5"), `Pushing to ${v.at("d5")} instead closes the center and moves the play to the sides.`),
      ],
      watch: [!v.mine("c3") && point(v.at("d4"), `${v.them} can take on ${v.at("d4")} and then put a rook on the e-file, against ${v.at("e4")}.`)],
    }),
    theirs: (v) => ({
      wants: [
        point(v.at("e5"), `${v.them} keeps ${v.at("e5")} protected, so that the center holds.`),
        !v.mine("c3") && point(v.at("d4"), `Taking on ${v.at("d4")} gives up some space, but opens the e-file against ${v.at("e4")}.`),
      ],
      watch: [point(v.at("d5"), `If ${v.me} pushes to ${v.at("d5")}, the center closes and the play moves to the sides.`)],
    }),
  },
  {
    id: "big-center",
    name: "Big pawn center",
    when: (v) => v.mine("d4", "e4") && v.my("de") === 2 && (v.their("d") === 0 || (v.theirs("d6") && v.their("c") === 1 && !v.theirs("c5"))) && (v.theirs("e6") || v.theirs("e7")) && v.their("e") === 1,
    mine: (v) => {
      const go = [v.push("d5") && "d5", v.push("e5") && "e5"].filter((s) => s !== false).map(v.at);
      return {
        wants: [
          point(v.at("d4"), `The pawns on ${v.at("d4")} and ${v.at("e4")} control the center. ${v.me} keeps them protected and gets the pieces out behind them.`),
          go.length > 0 && point(go[0], `Later a push to ${either(go)} can take more space.`),
        ],
        watch: [
          v.their("c") > 0 && !v.theirs("c5") && strike(v).length > 0 && point(strike(v)[0], `${v.them} will hit ${v.at("d4")} with a pawn on ${either(strike(v))}.`),
          v.theirs("c5") && point(v.at("c5"), `${v.them}'s pawn on ${v.at("c5")} already attacks ${v.at("d4")}.`),
          v.their("c") === 0 && point("", `${v.them} will aim the pieces at the center.`),
        ],
      };
    },
    theirs: (v) => ({
      wants: [
        v.their("c") > 0 && !v.theirs("c5") && strike(v).length > 0 && point(strike(v)[0], `${v.them} lets ${v.me} have the center for now, then attacks it with a pawn on ${either(strike(v))}.`),
        v.theirs("c5") && point(v.at("c5"), `${v.them}'s pawn on ${v.at("c5")} already attacks ${v.at("d4")}. The pieces should join in.`),
        v.their("d") === 0 && v.turned().has("r") && point("d-file", `The d-file is half open, so a rook there looks at ${v.at("d4")}.`),
      ],
      watch: [point("", `If nothing attacks the center, ${v.me} simply has more space.`)],
    }),
  },
  {
    id: "small-center",
    name: "Small, solid center",
    when: (v) => v.mine("d4") && v.my("d") === 1 && v.their("d") === 0 && v.theirs("e6") && v.their("e") === 1 && v.their("c") === 1 && (v.theirs("c6") || v.theirs("c7")) && (v.my("c") === 0) !== (v.my("e") === 0) && !v.mine("e4"),
    mine: (v) => ({
      wants: [
        point("trade", `The pawn on ${v.at("d4")} gives ${v.me} more space, so there is no need to trade pieces.`),
        v.my("e") > 0 && v.push("e4") && point(v.at("e4"), `${v.me} would like to get the e-pawn to ${v.at("e4")} as well.`),
        knightOn(v, "e5", `with the pawn on ${v.at("d4")} behind it`),
      ],
      watch: [strike(v).length > 0 && point(strike(v)[0], `${v.them} wants to trade off that pawn with a push to ${either(strike(v))}.`)],
    }),
    theirs: (v) => ({
      wants: [
        strike(v).length > 0 && point(strike(v)[0], `${v.them} is solid but has less space. A push to ${either(strike(v))} attacks ${v.at("d4")} and frees the pieces.`),
        v.turned().has("r") && point("d-file", `The d-file is half open, so a rook there looks at the pawn on ${v.at("d4")}.`),
      ],
      watch: [v.post("e5") && point(v.at("e5"), `${v.me} likes a knight on ${v.at("e5")}.`)],
    }),
  },
  {
    id: "ruy-exchange",
    name: "Four pawns against three",
    when: (v) => v.my("d") === 0 && v.their("d") === 0 && v.my("c") === 1 && v.their("c") === 2 && v.my("efgh") === 4 && v.their("efgh") === 3 && v.my("ab") === 2 && v.their("ab") === 2,
    mine: (v) => ({
      wants: [point("trade", `${v.me} has four pawns against three on the kingside and can make a passed pawn there. Every trade brings that closer, so trades help.`)],
      watch: [v.turned().count("b") === 2 && v.count("b") < 2 && point("bishops", `${v.them}'s two bishops are strong while the position is open.`)],
    }),
    theirs: (v) => ({
      wants: [
        point("trade", `${v.them}'s doubled c-pawns make it hard to get a passed pawn, so ${v.them} keeps pieces on the board.`),
        v.turned().count("b") === 2 && v.count("b") < 2 && point("bishops", `The two bishops are the strong point, and they want open lines.`),
      ],
      watch: [point("", `In an endgame ${v.me}'s four kingside pawns against three can decide.`)],
    }),
  },
  {
    id: "majority",
    name: "Queenside majority",
    when: (v) => v.my("d") === 0 && v.their("d") === 0 && v.my("c") === 1 && v.their("c") === 0 && v.my("ab") === 2 && v.their("ab") === 2 && v.my("efgh") === 3 && v.their("efgh") === 4 && v.my("e") === 0,
    mine: (v) => ({
      wants: [
        point("passed pawn", `${v.me} has three pawns against two on the queenside. Pushing them together makes a passed pawn, which counts most after trades.`),
        v.has("r") && point("d-file", `The d-file is open, so that is where the rooks go first.`),
      ],
      watch: [point("", `${v.them} has the extra pawn in the center and on the kingside, and can push there.`)],
    }),
    theirs: (v) => ({
      wants: [
        point("", `${v.them} has four pawns against three in the center and on the kingside, and can push them to take space.`),
        v.turned().has("r") && point("d-file", `The d-file is open, so that is where the rooks go first.`),
      ],
      watch: [point("passed pawn", `${v.me} can make a passed pawn on the queenside, and it gets more dangerous with every trade.`)],
    }),
  },
  {
    id: "queens-gambit",
    name: "Queen's Gambit pawns",
    when: (v) => v.mine("c4", "d4") && v.my("cd") === 2 && v.my("e") === 1 && !v.mine("e4") && v.theirs("d5", "e6") && v.their("cd") === 2 && (v.theirs("c7") || v.theirs("c5")),
    mine: (v) => ({
      wants: [
        point(v.at("c4"), `The pawn on ${v.at("c4")} presses on ${v.at("d5")}. ${v.me} can keep it there, or trade on ${v.at("d5")} and use the c-file.`),
        v.push("e4") && point(v.at("e4"), `If the pieces support it, a push to ${v.at("e4")} opens the center.`),
      ],
      watch: [
        v.theirPush("c5") && point(v.at("c5"), `${v.them} wants to push the c-pawn to ${v.at("c5")}, to get an equal share of the center.`),
        v.theirs("c5") && point(v.at("c5"), `${v.them}'s pawn on ${v.at("c5")} attacks ${v.at("d4")} in the same way.`),
      ],
    }),
    theirs: (v) => ({
      wants: [
        v.theirPush("c5") && point(v.at("c5"), `${v.them} usually wants to push the c-pawn to ${v.at("c5")}. It attacks ${v.at("d4")} and gives the pieces room.`),
        v.theirs("c5") && point(v.at("c5"), `The pawns on ${v.at("c5")} and ${v.at("d5")} give ${v.them} an equal share of the center.`),
        ...["c1", "d2"].map((s) => v.turned().piece("b", s) && point(`bishop on ${v.turned().at(s)}`, `The bishop on ${v.turned().at(s)} is behind the pawn on ${v.at("e6")} and needs a way out.`)),
      ],
      watch: [v.push("e4") && point(v.at("e4"), `Keep an eye on ${v.at("e4")}: a pawn there would open the center for ${v.me}.`)],
    }),
  },
  {
    id: "open-e",
    name: "Open e-file",
    when: (v) => v.mine("d4") && v.theirs("d5") && v.my("e") === 0 && v.their("e") === 0 && v.my("abcdfgh") === v.their("abcdfgh") && [v, v.turned()].every((x) => x.my("c") === 1 && (x.mine("c2") || x.mine("c3"))),
    mine: (v) => ({
      wants: [
        v.has("r") && point("e-file", `Both sides have the same pawns and the e-file is open, so ${v.me} wants a rook on it.`),
        knightOn(v, "e5", `with the pawn on ${v.at("d4")} behind it`),
        v.mine("c2") && v.push("c4") && point(v.at("c4"), `For a sharper game ${v.me} can push the c-pawn to ${v.at("c4")}, against ${v.at("d5")}.`),
      ],
      watch: [v.turned().post("e5") && point(v.at("e4"), `${v.them} would like a knight on ${v.at("e4")} in the same way.`)],
    }),
  },
  {
    id: "half-open",
    name: "Half-open center",
    when: (v) => v.mine("e4") && v.my("d") === 0 && v.my("c") === 1 && v.theirs("d6") && v.their("d") === 1 && v.their("e") === 0 && v.their("c") === 1,
    mine: (v) => ({
      wants: [
        point("", `The pawn on ${v.at("e4")} gives ${v.me} more space${v.theirs("c5") ? "" : `, and the d-file is half open toward ${v.at("d6")}`}.`),
        v.theirs("c5") && point(v.at("d5"), `No ${v.color === "w" ? "black" : "white"} pawn can guard ${v.at("d5")}, so a piece is strong there.`),
        v.push("e5") && point(v.at("e5"), `With enough support a push to ${v.at("e5")} opens lines.`),
      ],
      watch: [v.turned().has("r") && point(v.at("e4"), `${v.them} puts a rook on the e-file, against ${v.at("e4")}.`)],
    }),
    theirs: (v) => {
      const hits = theirBreaks(v, "d5", "f5");
      return {
        wants: [
          v.turned().has("r") && point(v.at("e4"), `The e-file is half open, so ${v.them} puts a rook on it, against the pawn on ${v.at("e4")}.`),
          hits.length > 0 && point(hits[0], `If the pieces support it, a pawn to ${either(hits)} attacks ${v.at("e4")} and frees the game.`),
        ],
        watch: [v.has("r") && point(v.at("d6"), `${v.me} has the d-file, so keep ${v.at("d6")} protected.`)],
      };
    },
  },
  {
    id: "open-cd",
    name: "Open c- and d-files",
    when: (v) => v.my("cd") === 0 && v.their("cd") === 0 && v.my("e") === 1 && v.their("e") === 1 && v.my("ab") === v.their("ab") && v.my("fgh") === v.their("fgh"),
    mine: (v) => ({
      wants: [
        v.has("r") && point("", `The c- and d-files are open and the pawns are balanced. ${v.me} wants the rooks on those two files before ${v.them}'s get there.`),
        point("", `With so few pawns in the middle, active pieces count for more than pawn moves.`),
      ],
      watch: [v.turned().has("r") && point(v.at("c2"), `Guard ${v.at("c2")} and ${v.at("d2")}, where ${v.them}'s rooks would like to get in.`)],
    }),
  },
];

/** Pawns on c4 and e4 against a d-pawn that has no c-pawn to help it. */
function bind(v: View): boolean {
  return v.mine("c4", "e4") && v.my("d") === 0 && v.their("c") === 0 && v.their("d") === 1 && (v.theirs("d6") || v.theirs("d7")) && (v.theirs("e6") || v.theirs("e7"));
}

/** Where their pawns can attack the one on d4. */
const strike = (v: View) => theirBreaks(v, "c5", "e5");

/** Castled on opposite sides: `files` are the pawns in front of the other king, theirs are the ones in front of mine. */
function race(v: View, files: string, foe: View, foeFiles: string): Said {
  const aim = (x: View, y: View, list: string) => {
    const pawns = [...list].filter((f) => x.my(f) > 0);
    return { pawns, text: `the ${pawns.map((f) => `${f}-`).join(" and ")}${pawns.length > 1 ? "pawns" : "pawn"}`, files: `the ${[...list].map((f) => `${f}-`).join(" and ")}files`, king: `${y.me}'s king` };
  };
  const [mine, theirs] = [aim(v, foe, files), aim(foe, v, foeFiles)];
  return {
    wants: [
      mine.pawns.length > 0 && point("", `${v.me} can push ${mine.text} at ${mine.king}, since ${v.me}'s own king is on the other side. The aim is to trade a pawn there and open a file for the rooks.`),
      !mine.pawns.length && v.has("r") && point("", `${v.me} has no pawns left on ${mine.files}, so the rooks can use them against ${mine.king}.`),
      point("", `Be quick: whoever opens lines first usually gets the better attack.`),
    ],
    watch: [
      theirs.pawns.length > 0 && point("", `${v.them} can do the same with ${theirs.text}.`),
      !theirs.pawns.length && foe.has("r") && point("", `${v.them}'s rooks can use ${theirs.files} in the same way.`),
    ],
  };
}
