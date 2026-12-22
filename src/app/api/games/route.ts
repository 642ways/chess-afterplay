import type { NextRequest } from "next/server";
import type { GameSummary } from "@/lib/import-types";

/*
 * Lists a player's recent standard games from chess.com or Lichess.
 * Runs on the server (a Vercel Function) so the browser avoids CORS issues
 * and both sites see one consistent client.
 */

const USER_AGENT = "game-review-app/0.1 (open-source chess game reviewer)";
const USERNAME = /^[A-Za-z0-9_-]{2,30}$/;
const LIMIT = 20;
const MAX = 50; // for the habits page: ?max=50

export async function GET(request: NextRequest) {
  const source = request.nextUrl.searchParams.get("source");
  const user = request.nextUrl.searchParams.get("user")?.trim() ?? "";
  const max = Math.min(MAX, Math.max(1, Math.floor(Number(request.nextUrl.searchParams.get("max"))) || LIMIT));

  if (source !== "chesscom" && source !== "lichess") {
    return error(400, "Choose chess.com or Lichess.");
  }
  if (!USERNAME.test(user)) {
    return error(400, "That doesn't look like a username. Use letters, numbers, - or _.");
  }

  try {
    const games = source === "chesscom" ? await fromChessCom(user, max) : await fromLichess(user, max);
    return Response.json({ games }, { headers: { "Cache-Control": "no-store" } });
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

async function get(url: string, accept = "application/json") {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: accept },
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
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

async function fromChessCom(user: string, max: number): Promise<GameSummary[]> {
  const archivesRes = await get(`https://api.chess.com/pub/player/${encodeURIComponent(user.toLowerCase())}/games/archives`);
  if (archivesRes.status === 404) throw new HttpError(404, `No chess.com player named ${user}.`);
  if (archivesRes.status === 429) throw new HttpError(429, "chess.com is rate limiting requests. Wait a minute and try again.");
  if (!archivesRes.ok) throw new HttpError(502, "chess.com didn't return the game list.");
  const { archives } = (await archivesRes.json()) as { archives: string[] };

  const games: ChessComGame[] = [];
  // Newest month first; read up to three months to collect enough games.
  for (const url of archives.slice(-3).reverse()) {
    const res = await get(url);
    if (!res.ok) continue;
    const month = (await res.json()) as { games: ChessComGame[] };
    games.push(...month.games.filter((g) => g.rules === "chess" && g.pgn).reverse());
    if (games.length >= max) break;
  }

  return games.slice(0, max).map((g) => ({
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

async function fromLichess(user: string, max: number): Promise<GameSummary[]> {
  const url = `https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=${max}&perfType=ultraBullet,bullet,blitz,rapid,classical,correspondence&pgnInJson=true&clocks=false&evals=false&opening=false`;
  const res = await get(url, "application/x-ndjson");
  if (res.status === 404) throw new HttpError(404, `No Lichess player named ${user}.`);
  if (res.status === 429) throw new HttpError(429, "Lichess is rate limiting requests. Wait a minute and try again.");
  if (!res.ok) throw new HttpError(502, "Lichess didn't return the game list.");
  const text = await res.text();
  const games = text
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as LichessGame)
    .filter((g) => g.variant === "standard" && g.pgn);

  const name = (p: LichessGame["players"]["white"]) => p.user?.name ?? (p.aiLevel ? `Stockfish level ${p.aiLevel}` : "Anonymous");
  return games.map((g) => ({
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
}
