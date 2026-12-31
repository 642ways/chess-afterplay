import { PIECE_NAME, VALUE } from "./line";
import { phaseOf } from "./habits";
import { openingOver } from "./middlegame";
import { planIn, structureOf } from "./structures";
import type { Color } from "./types";

/*
 * The middlegame guide in a game against a bot. When the opening is over the coach says what kind
 * of position you have and what to aim for, and it speaks up again only when that changes: the
 * queens come off, a piece is won or lost, an endgame begins, or the pawns take another shape.
 *
 * Everything follows from the moves, so a reload or a move taken back can't make it say things twice.
 */

export interface Guide {
  title: string;
  text: string;
  fresh: boolean; // said for the first time at this turn
  first: boolean; // and the first thing it says in this game
}

interface Stage {
  id: string;
  part: string; // a change of this is always news; within one part, the coach waits a little
  title: string;
  text: string;
  plain?: boolean; // nothing special: only worth saying when it is the first thing, or the queens just came off
}

const WAIT = 4; // your turns between two shapes of the pawns, so it doesn't talk all the time
const PAUSE = 2; // and between any two things
const SETTLED = 3; // your turns the material has to stay: in the middle of a trade it says nothing
const PIECE = 3; // this much material decides what to aim for, whatever the pawns look like

const men = (fen: string) => fen.split(" ")[0].replace(/[^a-z]/gi, "");
const has = (fen: string, type: string, color: Color) => men(fen).includes(color === "w" ? type.toUpperCase() : type);

function lead(fen: string, you: Color): number {
  return [...men(fen)].reduce((sum, p) => sum + VALUE[p.toLowerCase()] * ((p === p.toUpperCase()) === (you === "w") ? 1 : -1), 0);
}

/** turns: the positions at your turns, up to the one it is about. */
function stageOf(turns: string[], you: Color): Stage {
  const fen = turns.at(-1)!;
  const leads = turns.slice(-SETTLED).map((f) => lead(f, you));
  const ahead = Math.max(0, Math.min(...leads)) + Math.min(0, Math.max(...leads));
  const queens = has(fen, "q", "w") || has(fen, "q", "b");

  if (phaseOf(fen, 99) === "endgame") {
    const king = queens ? "Keep your king safe while there are queens." : "Bring your king to the middle: it is a strong piece now.";
    const rook = has(fen, "r", you) ? " Rooks belong behind passed pawns." : "";
    if (ahead > 0) {
      return { id: "end-ahead", part: "end", title: "An endgame, and you are ahead", text: `${king} Trade pieces, but keep your pawns. Then make a passed pawn and push it.${rook}` };
    }
    if (ahead < 0) {
      return { id: "end-behind", part: "end", title: "An endgame, and you are behind", text: `${king} Trade pawns, but keep your pieces: with few pawns left, it is hard for the bot to win.${rook}` };
    }
    return { id: "end", part: "end", title: "An endgame", text: `${king} Look for a pawn that nothing protects, and for a way to get a passed pawn.${rook}` };
  }
  if (ahead >= PIECE) {
    return { id: "ahead", part: "ahead", title: "You are ahead", text: "Trade pieces when you can, but keep your pawns. You don't need to attack: every even trade makes your extra material count for more." };
  }
  if (ahead <= -PIECE) {
    return { id: "behind", part: "behind", title: "You are behind", text: "Keep your pieces on the board and say no to even trades. Make threats and set the bot problems: it makes mistakes too." };
  }

  const shape = structureOf(fen);
  const plan = shape && planIn(shape, you);
  const off = queens ? "" : "The queens are off, so the kings are safer and can help sooner. ";
  const part = queens ? "middle" : "no queens";
  if (shape && plan) return { id: `${part} ${shape.id}`, part, title: shape.name, text: off + plan };
  return {
    id: part,
    part,
    plain: true,
    ...plainOf(fen, you, queens),
  };
}

const POINTS = 2;

/** Without a shape to go by: what is still undone at home, a file for a rook, a better square. */
function plainOf(fen: string, you: Color, queens: boolean): { title: string; text: string } {
  const [board, , castling] = fen.split(" ");
  const rows = board.split("/").map((r) => r.replace(/\d/g, (n) => " ".repeat(Number(n))));
  const [home, row] = you === "w" ? [rows[7], 1] : [rows[0], 8];
  const mine = (type: string) => (you === "w" ? type.toUpperCase() : type);
  const files = [3, 4, 2, 5, 1, 6, 0, 7]; // from the middle out
  const on = (f: number, p: string) => rows.some((r) => r[f] === p);
  const name = (f: number) => String.fromCharCode(97 + f);

  const undone: string[] = [];
  if (queens && home[4] === mine("k") && new RegExp(you === "w" ? "[KQ]" : "[kq]").test(castling)) undone.push("Castle: your king is still in the middle.");
  const late = [1, 6, 2, 5].find((f, i) => home[f] === mine(i < 2 ? "n" : "b"));
  if (late !== undefined) undone.push(`Bring out the ${PIECE_NAME[home[late].toLowerCase()]} on ${name(late)}${row}.`);

  const points = [...undone];
  if (has(fen, "r", you)) {
    const free = files.filter((f) => !on(f, mine("p")) && !on(f, mine("r")));
    const open = free.find((f) => !on(f, you === "w" ? "p" : "P"));
    if (open !== undefined) points.push(`There are no pawns on the ${name(open)}-file, so a rook belongs there.`);
    else if (free.length) points.push(`You have no pawn on the ${name(free[0])}-file, so a rook belongs there.`);
  }
  if (["n", "b", "r"].some((t) => has(fen, t, you))) points.push("Find your worst piece, and give it a better square.");
  const text = points.slice(0, POINTS).join(" ");
  if (!queens) return { title: "The queens are off", text: `Now the kings are safer, and can help sooner. ${text}`.trim() };
  return { title: undone.length ? "Finish your setup first" : "No set plan here", text: text || "Look for checks and captures, and keep your king safe." };
}

/**
 * The guide at your last turn, or null while the opening goes on.
 * fens: every position of the game, from its start. from: how many of its moves were played for you.
 * told: a plan for that first position is on the screen already.
 */
export function guideOf(fens: string[], you: Color, { from = 0, told = false } = {}): Guide | null {
  const turns = fens.slice(from).filter((fen) => (fen.split(" ")[1] === "b" ? "b" : "w") === you);
  const said = new Set<string>();
  let last: { part: string; turn: number } | null = null;
  let guide: Guide | null = null;
  turns.forEach((fen, i) => {
    if (!last && !openingOver(fen) && phaseOf(fen, 99) !== "endgame") return;
    const stage = stageOf(turns.slice(0, i + 1), you);
    const news = !last || (last.part === stage.part ? !stage.plain && i - last.turn >= WAIT : !(stage.plain && stage.part === "middle") && i - last.turn >= PAUSE);
    const fresh = news && !said.has(stage.id);
    if (fresh) {
      said.add(stage.id);
      last = { part: stage.part, turn: i };
    }
    guide = { title: stage.title, text: stage.text, fresh: fresh && !(told && i === 0), first: said.size === 1 };
  });
  return guide;
}
