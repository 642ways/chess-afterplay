import { DEPTHS, type DepthPreset } from "./analyze";
import { START_FEN } from "./pgn";
import type { ParsedGame } from "./types";

/*
 * Share links carry the game itself in the URL fragment (after #), compressed:
 *   https://chessafterplay.vercel.app/#g=<data>&d=standard
 * The fragment never reaches the server, so nothing is stored anywhere; whoever
 * opens the link re-runs the analysis in their own browser.
 */

const KEEP_HEADERS = ["Event", "Date", "White", "Black", "Result", "WhiteElo", "BlackElo", "TimeControl"];

/** A minimal PGN: the headers worth showing, plus the moves. */
export function sharePgn(game: ParsedGame): string {
  const headers = KEEP_HEADERS.filter((k) => game.headers[k]).map((k) => `[${k} "${game.headers[k].replace(/"/g, "'")}"]`);
  if (game.startFen !== START_FEN) headers.push(`[SetUp "1"]`, `[FEN "${game.startFen}"]`);
  const parts: string[] = [];
  game.moves.forEach((m, i) => {
    const num = Number(m.fenBefore.split(" ")[5]);
    if (m.color === "w") parts.push(`${num}.`);
    else if (i === 0) parts.push(`${num}...`);
    parts.push(m.san);
  });
  return `${headers.join("\n")}\n\n${parts.join(" ")} ${game.result}`;
}

/** The fragment for a share link, without the leading "#". */
export async function encodeShare(game: ParsedGame, preset: DepthPreset): Promise<string> {
  const text = new TextEncoder().encode(sharePgn(game));
  let data: string;
  if (typeof CompressionStream !== "undefined") {
    const zipped = await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer();
    data = "z" + toBase64Url(new Uint8Array(zipped));
  } else {
    data = "p" + toBase64Url(text); // older browsers: plain, just longer
  }
  return `g=${data}&d=${preset}`;
}

/** Reads a fragment made by encodeShare. Returns null if it isn't one. */
export async function decodeShare(fragment: string): Promise<{ pgn: string; preset: DepthPreset; code: string } | null> {
  const params = new URLSearchParams(fragment.replace(/^#/, ""));
  const g = params.get("g");
  if (!g || g.length < 2) return null;
  const d = params.get("d");
  const preset: DepthPreset = d && d in DEPTHS ? (d as DepthPreset) : "standard";
  try {
    const bytes = fromBase64Url(g.slice(1));
    let text: string;
    if (g[0] === "z") {
      const out = await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer();
      text = new TextDecoder().decode(out);
    } else if (g[0] === "p") {
      text = new TextDecoder().decode(bytes);
    } else {
      return null;
    }
    return { pgn: text, preset, code: `g=${g}&d=${preset}` };
  } catch {
    return null;
  }
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string): Uint8Array {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
