import type { NextRequest } from "next/server";
import { summarize, upstreamUrl, type ExplorerDb } from "@/lib/explorer";
import { checkPosition } from "@/lib/position";

/*
 * Opening explorer: asks Lichess's free database which moves were played from a
 * position. Runs on the server so that:
 *   - Lichess gets the User-Agent it asks every client to send (browsers can't set it);
 *   - answers are cached by Vercel's CDN, so a popular position is one request to
 *     Lichess no matter how many people look at it;
 *   - if Lichess ever requires a login, a token can be added as the LICHESS_TOKEN
 *     environment variable without changing the app.
 */

const USER_AGENT = "Afterplay chess review (https://chessafterplay.vercel.app)";

// Masters games are added rarely; the Lichess database grows every day.
const CACHE: Record<ExplorerDb, string> = {
  masters: "public, s-maxage=604800, stale-while-revalidate=2592000",
  lichess: "public, s-maxage=86400, stale-while-revalidate=604800",
};

export async function GET(request: NextRequest) {
  const db = request.nextUrl.searchParams.get("db");
  if (db !== "masters" && db !== "lichess") return error(400, "Choose the masters or Lichess database.");
  const checked = checkPosition(request.nextUrl.searchParams.get("fen") ?? "");
  if (!checked.ok) return error(400, checked.error);

  const headers: Record<string, string> = { "User-Agent": USER_AGENT, Accept: "application/json" };
  const token = process.env.LICHESS_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(upstreamUrl(db, checked.fen), { headers, cache: "no-store", signal: AbortSignal.timeout(8000) });
  } catch {
    return error(502, "Lichess didn't answer. Try again in a moment.");
  }
  if (res.status === 429) return error(429, "Lichess is getting a lot of requests. Wait a minute and try again.");
  if (res.status === 401 || res.status === 403) {
    // As of December 2026 the Lichess (players) database answers 401 without a token; Masters doesn't.
    console.error(`Lichess explorer refused the ${db} request (${res.status}). Set LICHESS_TOKEN to enable it.`);
    return error(
      503,
      db === "lichess"
        ? "Lichess's player database needs a Lichess login, which this site isn't set up with yet. Masters works without one."
        : "The opening explorer isn't available right now.",
    );
  }
  if (!res.ok) return error(502, "Lichess couldn't look up this position.");

  try {
    const result = summarize(await res.json(), checked.fen);
    return Response.json(result, { headers: { "Cache-Control": CACHE[db] } });
  } catch {
    return error(502, "Lichess sent an answer this site couldn't read.");
  }
}

function error(status: number, message: string) {
  return Response.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}
