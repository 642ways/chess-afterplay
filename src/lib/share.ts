import { DEPTHS, type DepthPreset } from "./analyze";
import { START_FEN } from "./pgn";
import { packGame, unpackGame, type ShareGame } from "./share-codec";
import type { ParsedGame } from "./types";

/*
 * Share links carry the game itself in the URL fragment (after #):
 *   https://chessafterplay.vercel.app/#m<code>
 * The fragment never reaches the server, so nothing is stored anywhere; whoever
 * opens the link re-runs the analysis in their own browser. The code holds the
 * moves, both names and ratings, the result and the depth (see share-codec.ts).
 *
 * The first share links looked like #g=<compressed PGN>&d=<depth>; those still open.
 */

const LEVELS: DepthPreset[] = ["fast", "standard", "deep"];
const RESULTS = ["1-0", "0-1", "1/2-1/2"];

function name(v: string | undefined): string | undefined {
  if (!v || v === "?" || v === "-") return undefined;
  return v.replace(/["\\]/g, "'"); // safe inside a PGN header
}

function rating(v: string | undefined): number | undefined {
  const n = v && /^\d{1,4}$/.test(v) ? Number(v) : 0;
  return n > 0 && n < 4096 ? n : undefined;
}

function toShare(game: ParsedGame, preset: DepthPreset): ShareGame {
  return {
    level: Math.max(0, LEVELS.indexOf(preset)),
    result: RESULTS.includes(game.result) ? game.result : "*",
    white: name(game.headers.White),
    black: name(game.headers.Black),
    whiteElo: rating(game.headers.WhiteElo),
    blackElo: rating(game.headers.BlackElo),
    startFen: game.startFen !== START_FEN ? game.startFen : undefined,
    sans: game.moves.map((m) => m.san),
  };
}

/** The PGN a share link stands for. Same game in, same text out, so two can be compared. */
function toPgn(g: ShareGame): string {
  const h: string[] = [];
  if (g.white) h.push(`[White "${g.white}"]`);
  if (g.black) h.push(`[Black "${g.black}"]`);
  h.push(`[Result "${g.result}"]`);
  if (g.whiteElo) h.push(`[WhiteElo "${g.whiteElo}"]`);
  if (g.blackElo) h.push(`[BlackElo "${g.blackElo}"]`);
  if (g.startFen) h.push(`[SetUp "1"]`, `[FEN "${g.startFen}"]`);

  const fields = (g.startFen ?? START_FEN).split(" ");
  let white = fields[1] === "w";
  let num = Number(fields[5]) || 1;
  const parts: string[] = [];
  g.sans.forEach((san, i) => {
    if (white) parts.push(`${num}.`);
    else if (i === 0) parts.push(`${num}...`);
    parts.push(san);
    if (!white) num++;
    white = !white;
  });
  return `${h.join("\n")}\n\n${parts.join(" ")} ${g.result}`;
}

/** The game as a share link would carry it, for checking whether a link is a game already reviewed here. */
export function sharePgn(game: ParsedGame): string {
  return toPgn(toShare(game, "standard"));
}

/** The fragment for a share link, without the leading "#". */
export async function encodeShare(game: ParsedGame, preset: DepthPreset): Promise<string> {
  return "m" + packGame(toShare(game, preset));
}

/** Reads a fragment made by encodeShare (or the older format). Returns null if it isn't one, or is damaged. */
export async function decodeShare(fragment: string): Promise<{ pgn: string; preset: DepthPreset; code: string } | null> {
  const code = fragment.replace(/^#/, "");
  if (code.startsWith("m")) {
    try {
      const g = unpackGame(code.slice(1));
      return { pgn: toPgn(g), preset: LEVELS[g.level] ?? "standard", code };
    } catch {
      return null;
    }
  }
  return decodeLegacy(code);
}

/** The first format: #g=<z: deflate-raw | p: plain><base64url PGN>&d=<preset>. */
async function decodeLegacy(code: string): Promise<{ pgn: string; preset: DepthPreset; code: string } | null> {
  const params = new URLSearchParams(code);
  const g = params.get("g");
  if (!g || g.length < 2) return null;
  const d = params.get("d");
  const preset: DepthPreset = d && d in DEPTHS ? (d as DepthPreset) : "standard";
  try {
    const bin = atob(g.slice(1).replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    let text: string;
    if (g[0] === "z") {
      const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      text = new TextDecoder().decode(await new Response(stream).arrayBuffer());
    } else if (g[0] === "p") {
      text = new TextDecoder().decode(bytes);
    } else {
      return null;
    }
    return { pgn: text, preset, code };
  } catch {
    return null;
  }
}
