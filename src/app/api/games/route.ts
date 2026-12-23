import type { NextRequest } from "next/server";
import type { GameSummary } from "@/lib/import-types";

/*
 * Lists a player's standard games from chess.com or Lichess, newest first, a page at a time:
 * ?max=100 sets the size, and ?before=<next of the last page> goes on with older games.
 * Runs on the server (a Vercel Function) so the browser avoids CORS issues
 * and both sites see one consistent client.
 */

const USER_AGENT = "game-review-app/0.1 (open-source chess game reviewer)";
const USERNAME = /^[A-Za-z0-9_-]{2,30}$/;
const LIMIT = 20;
const MAX = 300; // about 1 MB: Vercel allows answers up to 4.5 MB
const BUDGET = 8000; // ms to look through the months of someone who plays rarely
const BEFORE = { chesscom: /^\d{4}\/\d{2}(:\d{1,5})?$/, lichess: /^\d{1,15}$/ };

interface Page {
  games: GameSummary[];
  next: string | null; // null when there are no older games
}

export async function GET(request: NextRequest) {
  const source = request.nextUrl.searchParams.get("source");
  const user = request.nextUrl.searchParams.get("user")?.trim() ?? "";
  const before = request.nextUrl.searchParams.get("before");
  const max = Math.min(MAX, Math.max(1, Math.floor(Number(request.nextUrl.searchParams.get("max"))) || LIMIT));

  if (source !== "chesscom" && source !== "lichess") {
    return error(400, "Choose chess.com or Lichess.");
  }
  if (!USERNAME.test(user)) {
    return error(400, "That doesn't look like a username. Use letters, numbers, - or _.");
  }
  if (before !== null && !BEFORE[source].test(before)) {
    return error(400, "That's not a place in this player's games.");
  }

  try {
    const page = await (source === "chesscom" ? fromChessCom : fromLichess)(user, max, before);
    return Response.json(page, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof HttpError) return error(e.status, e.message);
    return error(502, "The game site didn't answer. Try again in a minute.");
  }
}

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function error(status: number, message: string) {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

async function get(url: string, accept = "application/json", timeout = 10000) {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: accept },
    cache: "no-store",
    signal: AbortSignal.timeout(timeout),
  });
  return res;
}

interface ChessComGame {
  url: string;
  pgn?: string;
  end_time: number;
  time_class: string;
  rules: string;
  white: { username: string; rating: number; result: string };
  black: { username: string; rating: number; result: string };
}

/** chess.com keeps a list per month, oldest game first. `before` is a month, and how many of its games are left. */
async function fromChessCom(user: string, max: number, before: string | null): Promise<Page> {
  const start = Date.now();
  const archivesRes = await get(`https://api.chess.com/pub/player/${encodeURIComponent(user.toLowerCase())}/games/archives`);
  if (archivesRes.status === 404) throw new HttpError(404, `No chess.com player named ${user}.`);
  if (archivesRes.status === 429) throw new HttpError(429, "chess.com is rate limiting requests. Wait a minute and try again.");
  if (!archivesRes.ok) throw new HttpError(502, "chess.com didn't return the game list.");
  const { archives } = (await archivesRes.json()) as { archives: string[] };

  const monthOf = (url: string) => url.slice(-7); // "2024/05"
  const [from, left] = before?.split(":") ?? [];
  const months = archives.filter((url) => !from || monthOf(url) <= from).reverse(); // newest first

  const games: ChessComGame[] = [];
  let next: string | null = null;
  for (const [i, url] of months.entries()) {
    if (i > 0 && (games.length >= max || Date.now() - start > BUDGET)) {
      next = monthOf(url);
      break;
    }
    const res = await get(url).catch(() => null);
    if (!res?.ok) {
      // Come back for this month rather than leave a hole in the history.
      if (i > 0) {
        next = monthOf(url);
        break;
      }
      if (res?.status === 429) throw new HttpError(429, "chess.com is rate limiting requests. Wait a minute and try again.");
      throw new HttpError(502, "chess.com didn't return the games.");
    }
    const month = ((await res.json()) as { games: ChessComGame[] }).games.filter((g) => g.rules === "chess" && g.pgn);
    // New games are added at the end, so counting from the start still works when one was just played.
    const end = left !== undefined && monthOf(url) === from ? Math.min(Number(left), month.length) : month.length;
    const first = Math.max(0, end - (max - games.length));
    games.push(...month.slice(first, end).reverse());
    if (first > 0) {
      next = `${monthOf(url)}:${first}`;
      break;
    }
  }

  const list = games.map((g) => ({
    id: g.url,
    url: g.url,
    white: g.white.username,
    black: g.black.username,
    whiteRating: g.white.rating,
    blackRating: g.black.rating,
    result: chessComResult(g),
    timeClass: g.time_class,
    playedAt: g.end_time * 1000,
    pgn: g.pgn!,
  }));
  return { games: list, next };
}

function chessComResult(g: ChessComGame): string {
  if (g.white.result === "win") return "1-0";
  if (g.black.result === "win") return "0-1";
  return "½-½";
}

interface LichessGame {
  id: string;
  variant: string;
  speed: string;
  createdAt: number;
  winner?: "white" | "black";
  status: string;
  players: {
    white: { user?: { name: string }; rating?: number; aiLevel?: number };
    black: { user?: { name: string }; rating?: number; aiLevel?: number };
  };
  pgn?: string;
}

/** `before` is the newest time (ms) a game may have started. */
async function fromLichess(user: string, max: number, before: string | null): Promise<Page> {
  const url = `https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=${max}&perfType=ultraBullet,bullet,blitz,rapid,classical,correspondence&pgnInJson=true&clocks=true&evals=false&opening=false${before ? `&until=${before}` : ""}`;
  const res = await get(url, "application/x-ndjson", 30000);
  if (res.status === 404) throw new HttpError(404, `No Lichess player named ${user}.`);
  if (res.status === 429) throw new HttpError(429, "Lichess is rate limiting requests. Wait a minute and try again.");
  if (!res.ok) throw new HttpError(502, "Lichess didn't return the game list.");
  const text = await res.text();
  const sent = text
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as LichessGame);
  const games = sent.filter((g) => g.variant === "standard" && g.pgn);
  const next = sent.length < max ? null : String(Math.min(...sent.map((g) => g.createdAt)) - 1);

  const name = (p: LichessGame["players"]["white"]) => p.user?.name ?? (p.aiLevel ? `Stockfish level ${p.aiLevel}` : "Anonymous");
  const list = games.map((g) => ({
    id: g.id,
    url: `https://lichess.org/${g.id}`,
    white: name(g.players.white),
    black: name(g.players.black),
    whiteRating: g.players.white.rating,
    blackRating: g.players.black.rating,
    result: g.winner === "white" ? "1-0" : g.winner === "black" ? "0-1" : "½-½",
    timeClass: g.speed,
    playedAt: g.createdAt,
    pgn: g.pgn!,
  }));
  return { games: list, next };
}
