import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { MAX_DATA } from "@/lib/sync-limits";

/*
 * Keeps people's progress for their other devices, in a small database (Upstash Redis, over HTTP).
 * What arrives is already locked with a code that never leaves the browser (sync-code.ts), and is
 * filed under an id made from it. So there is no login: knowing the id is the permission.
 *
 *   GET     whether saving is set up here: { ready }
 *   POST    { id, have? }        reads: { version, data }, without data when `have` is the newest version
 *           { id, copies }       the earlier copies, newest first: { copies }, the times they were saved
 *           { id, copy }         one of them, by its time: { data }
 *   PUT     { id, base, data }   saves over version `base` (0: the first time); 409 when another device was first
 *           { ..., keep }        and keeps what was there as an earlier copy
 *   DELETE  { id }               with its earlier copies
 *
 * Vercel adds the database's address and key as environment variables when it is connected.
 */

const KEEP = 400 * 24 * 3600; // seconds after the last save
const COPIES = 7; // the last save of each day, for this many days
const KEEP_COPIES = 90 * 24 * 3600; // seconds after the newest one
const DAY = 24 * 3600_000;
const ID = /^[0-9a-f]{64}$/;
const DATA = /^[A-Za-z0-9+/]+={0,2}$/;
const PER_MINUTE = 60; // requests from one address
const NEW_PER_DAY = 30; // and new codes

// Both run inside the database, so two devices can't save at the same moment.
const SAVE = `if (redis.call('HGET',KEYS[1],'v') or '0') ~= ARGV[1] then return 0 end
local v = tonumber(ARGV[1]) + 1
redis.call('HSET',KEYS[1],'v',v,'d',ARGV[2],'t',ARGV[4])
redis.call('EXPIRE',KEYS[1],ARGV[3])
return v`;
const COUNT = `local n = redis.call('INCR',KEYS[1])
if n == 1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end
return n`;

const database = () => {
  const { KV_REST_API_URL, KV_REST_API_TOKEN, UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN } = process.env;
  const [url, token] = [KV_REST_API_URL || UPSTASH_REDIS_REST_URL, KV_REST_API_TOKEN || UPSTASH_REDIS_REST_TOKEN];
  return url && token ? { url, token } : null;
};

async function redis<T>(...command: (string | number)[]): Promise<T> {
  const db = database()!;
  const res = await fetch(db.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${db.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  const { result, error } = (await res.json()) as { result: T; error?: string };
  if (!res.ok || error) throw new Error(`Database: ${res.status} ${error ?? ""}`);
  return result;
}

const answer = (status: number, body: object) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Counts a request of this address. The address itself isn't kept, only a hash of it, and not for long. */
async function tooMany(request: NextRequest, what: string, seconds: number, most: number): Promise<boolean> {
  const from = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0] ?? "";
  const who = createHash("sha256").update(from).digest("hex").slice(0, 32);
  return (await redis<number>("EVAL", COUNT, 1, `${what}:${who}`, seconds)) > most;
}

/** Keeps a save as an earlier copy, and drops the oldest ones. The new save is already in, so a problem here is only logged. */
async function keepCopy(key: string, at: number, data: string): Promise<void> {
  try {
    await redis("HSET", key, at, data);
    const times = (await redis<string[]>("HKEYS", key)).map(Number).sort((a, b) => b - a);
    if (times.length > COPIES) await redis("HDEL", key, ...times.slice(COPIES));
    await redis("EXPIRE", key, KEEP_COPIES);
  } catch (e) {
    console.error(e);
  }
}

type Body = { id: string } & Record<string, unknown>;

/** The checks every request goes through before it may touch the database. */
async function handle(request: NextRequest, work: (body: Body, key: string, copies: string) => Promise<Response>): Promise<Response> {
  if (!database()) return answer(503, { error: "Saving online isn't set up yet." });
  if (Number(request.headers.get("content-length") ?? 0) > MAX_DATA + 1000) return answer(413, { error: "That's too much to save." });
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return answer(400, { error: "That request can't be read." });
  }
  if (typeof body?.id !== "string" || !ID.test(body.id)) return answer(400, { error: "That request can't be read." });
  try {
    if (await tooMany(request, "asks", 60, PER_MINUTE)) return answer(429, { error: "That's a lot of requests. Wait a minute and try again." });
    return await work(body, `progress:${body.id}`, `copies:${body.id}`);
  } catch (e) {
    console.error(e);
    return answer(502, { error: "Your progress couldn't be reached. Try again in a moment." });
  }
}

export function GET(request: NextRequest) {
  void request.headers; // asked each time, not once when the site is built
  return answer(200, { ready: !!database() });
}

export const POST = (request: NextRequest) =>
  handle(request, async ({ have, copies, copy }, key, kept) => {
    if (copies) return answer(200, { copies: (await redis<string[]>("HKEYS", kept)).map(Number).sort((a, b) => b - a) });
    if (copy !== undefined) return answer(200, { data: Number.isSafeInteger(copy) ? await redis<string | null>("HGET", kept, copy as number) : null });
    if (have) {
      const version = Number(await redis<string | null>("HGET", key, "v"));
      if (version === have) return answer(200, { version });
    }
    const [version, data] = await redis<(string | null)[]>("HMGET", key, "v", "d");
    return answer(200, { version: Number(version ?? 0), data });
  });

export const PUT = (request: NextRequest) =>
  handle(request, async ({ base, data, keep }, key, kept) => {
    if (!Number.isSafeInteger(base) || (base as number) < 0 || typeof data !== "string" || !DATA.test(data)) return answer(400, { error: "That request can't be read." });
    if (data.length > MAX_DATA) return answer(413, { error: "That's too much to save." });
    if (base === 0 && (await tooMany(request, "new", 24 * 3600, NEW_PER_DAY))) return answer(429, { error: "Too many new codes today. Try again tomorrow." });
    const now = Date.now();
    // The first save of a day replaces the last one of an earlier day: that one is kept. Saves from before there were times have none.
    let old: { at: number; data: string | null } | null = null;
    if (base) {
      const at = Number(await redis<string | null>("HGET", key, "t")) || (keep ? now - 1 : 0);
      if (at && (keep || Math.floor(at / DAY) !== Math.floor(now / DAY))) old = { at, data: await redis<string | null>("HGET", key, "d") };
    }
    const version = await redis<number>("EVAL", SAVE, 1, key, String(base), data, KEEP, now);
    if (version && old?.data) await keepCopy(kept, old.at, old.data); // version `base` was still there, so this was it
    return version ? answer(200, { version }) : answer(409, { error: "Another device saved first." });
  });

export const DELETE = (request: NextRequest) =>
  handle(request, async (_, key, kept) => {
    await redis("DEL", key, kept);
    return answer(200, {});
  });
