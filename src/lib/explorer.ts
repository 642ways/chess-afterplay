import { Chess } from "chess.js";

/*
 * Opening explorer: which moves were played from a position, how often, and how the
 * games ended, from Lichess's free databases (https://lichess.org/api#tag/Opening-Explorer).
 * The app asks its own /api/explorer route, which asks Lichess and trims the answer to
 * what the panel shows (types below).
 */

export type ExplorerDb = "masters" | "lichess";

export const EXPLORER_HOST = "https://explorer.lichess.org";

/** The Lichess database is filtered to games most players can learn from. */
export const LICHESS_SPEEDS = "blitz,rapid,classical";
export const LICHESS_RATINGS = "1600,1800,2000,2200,2500";

export const DB_NOTE: Record<ExplorerDb, string> = {
  masters: "Over-the-board games between players rated 2200 and up, from 1952 on.",
  lichess: "Rated blitz, rapid and classical games on Lichess, players rated 1600 and up.",
};

export interface ExplorerMove {
  uci: string; // as the board plays it (castling e1g1, not e1h1)
  san: string;
  games: number;
  white: number;
  draws: number;
  black: number;
  averageRating?: number;
}

export interface ExplorerGame {
  id: string;
  white: string;
  black: string;
  whiteRating?: number;
  blackRating?: number;
  winner: "white" | "black" | null;
  year?: number;
  san?: string; // the move played next in that game
}

export interface ExplorerResult {
  games: number;
  white: number;
  draws: number;
  black: number;
  opening?: { eco: string; name: string };
  moves: ExplorerMove[];
  topGames: ExplorerGame[];
}

/** The Lichess URL for a position. */
export function upstreamUrl(db: ExplorerDb, fen: string): string {
  const q = new URLSearchParams({ fen, moves: "12", topGames: db === "masters" ? "4" : "0" });
  if (db === "lichess") {
    q.set("speeds", LICHESS_SPEEDS);
    q.set("ratings", LICHESS_RATINGS);
    q.set("recentGames", "0");
  }
  return `${EXPLORER_HOST}/${db}?${q}`;
}

interface RawPlayer {
  name?: string;
  rating?: number;
}
interface RawGame {
  id?: string;
  uci?: string;
  winner?: string | null;
  white?: RawPlayer;
  black?: RawPlayer;
  year?: number;
}
interface RawMove {
  uci?: string;
  san?: string;
  white?: number;
  draws?: number;
  black?: number;
  averageRating?: number;
}
interface Raw {
  white?: number;
  draws?: number;
  black?: number;
  opening?: { eco?: string; name?: string } | null;
  moves?: RawMove[];
  topGames?: RawGame[];
}

const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? Math.round(x) : 0);

/**
 * Lichess's answer, trimmed and checked. Each move is replayed from the position, so
 * the board gets a move it accepts (Lichess may write castling as king-takes-rook) and
 * anything unexpected is dropped rather than shown.
 */
export function summarize(raw: unknown, fen: string): ExplorerResult {
  const r = (raw ?? {}) as Raw;
  const moves: ExplorerMove[] = [];
  for (const m of r.moves ?? []) {
    if (typeof m.san !== "string") continue;
    let uci: string;
    try {
      uci = new Chess(fen).move(m.san).lan;
    } catch {
      continue;
    }
    const white = n(m.white);
    const draws = n(m.draws);
    const black = n(m.black);
    moves.push({ uci, san: m.san, games: white + draws + black, white, draws, black, averageRating: n(m.averageRating) || undefined });
  }

  const topGames: ExplorerGame[] = [];
  for (const g of r.topGames ?? []) {
    if (typeof g.id !== "string" || !/^[A-Za-z0-9]{8}$/.test(g.id)) continue;
    const next = moves.find((m) => m.uci === g.uci) ?? (g.uci ? sanOf(fen, g.uci) : undefined);
    topGames.push({
      id: g.id,
      white: g.white?.name ?? "?",
      black: g.black?.name ?? "?",
      whiteRating: n(g.white?.rating) || undefined,
      blackRating: n(g.black?.rating) || undefined,
      winner: g.winner === "white" || g.winner === "black" ? g.winner : null,
      year: n(g.year) || undefined,
      san: typeof next === "string" ? next : next?.san,
    });
  }

  const white = n(r.white);
  const draws = n(r.draws);
  const black = n(r.black);
  const opening = r.opening?.eco && r.opening.name ? { eco: r.opening.eco, name: r.opening.name } : undefined;
  return { games: white + draws + black, white, draws, black, opening, moves, topGames };
}

function sanOf(fen: string, uci: string): string | undefined {
  try {
    return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san;
  } catch {
    return undefined;
  }
}

/**
 * White wins, draws and Black wins as whole percentages that add up to 100
 * (largest remainder), so the bar and its labels always agree.
 */
export function shares(white: number, draws: number, black: number): [number, number, number] {
  const total = white + draws + black;
  if (total === 0) return [0, 0, 0];
  const exact = [white, draws, black].map((x) => (x / total) * 100);
  const out = exact.map(Math.floor);
  let left = 100 - out.reduce((a, b) => a + b, 0);
  const order = exact.map((x, i) => [x - Math.floor(x), i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, i] of order) {
    if (left-- <= 0) break;
    out[i]++;
  }
  return out as [number, number, number];
}

/** 950, 12k, 1.2M: game counts at a glance. */
export function formatGames(x: number): string {
  if (x < 1000) return String(x);
  if (x < 10_000) return `${(x / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  if (x < 1_000_000) return `${Math.round(x / 1000)}k`;
  if (x < 10_000_000) return `${(x / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  return `${Math.round(x / 1_000_000)}M`;
}
