import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { MAX_DATA } from "@/lib/sync-limits";
import { fakeRedis } from "./fake-redis";
import { DELETE, GET, POST, PUT } from "./route";

const ID = "a".repeat(64);
let db: ReturnType<typeof fakeRedis>;

beforeEach(() => {
  db = fakeRedis();
  vi.stubEnv("KV_REST_API_URL", "https://db.test");
  vi.stubEnv("KV_REST_API_TOKEN", "secret");
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    expect([url, (init.headers as Record<string, string>).Authorization]).toEqual(["https://db.test", "Bearer secret"]);
    return db.answer(init.body as string);
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const ask = async (to: typeof POST, body: unknown, ip = "1.1.1.1") => {
  const res = await to(new NextRequest("http://localhost/api/progress", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers: { "x-real-ip": ip } }));
  return { status: res.status, ...((await res.json()) as { version?: number; data?: string | null; error?: string; copies?: number[] }) };
};

describe("saving progress", () => {
  test("says whether a database is connected", async () => {
    const ready = async () => (await GET(new NextRequest("http://localhost/api/progress")).json()) as unknown;
    expect(await ready()).toEqual({ ready: true });
    vi.stubEnv("KV_REST_API_TOKEN", "");
    expect(await ready()).toEqual({ ready: false });
    expect((await ask(POST, { id: ID })).status).toBe(503);
  });

  test("save, read, read again without the data, delete", async () => {
    expect(await ask(POST, { id: ID })).toEqual({ status: 200, version: 0, data: null });
    expect(await ask(PUT, { id: ID, base: 0, data: "AAAA" })).toEqual({ status: 200, version: 1 });
    expect(await ask(POST, { id: ID })).toEqual({ status: 200, version: 1, data: "AAAA" });
    expect(await ask(POST, { id: ID, have: 1 })).toEqual({ status: 200, version: 1 });
    expect(await ask(DELETE, { id: ID })).toEqual({ status: 200 });
    expect(await ask(POST, { id: ID, have: 1 })).toEqual({ status: 200, version: 0, data: null });
  });

  test("never saves over a version the device hasn't seen", async () => {
    await ask(PUT, { id: ID, base: 0, data: "AAAA" });
    for (const base of [0, 2]) expect((await ask(PUT, { id: ID, base, data: "BBBB" })).status).toBe(409);
    expect((await ask(POST, { id: ID })).data).toBe("AAAA");
  });

  const DAY = 24 * 3600_000;
  const NOON = Date.UTC(2027, 0, 5, 12);
  const save = (base: number, data: string, more = {}) => ask(PUT, { id: ID, base, data, ...more });
  const copies = async () => (await ask(POST, { id: ID, copies: true })).copies;

  test("keeps the last save of each day you saved something, for a week of them", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOON });
    await save(0, "AAAA");
    vi.setSystemTime(NOON + 1000);
    await save(1, "BBBB");
    expect(await copies()).toEqual([]); // the same day
    vi.setSystemTime(NOON + DAY);
    await save(2, "CCCC");
    expect(await copies()).toEqual([NOON + 1000]);
    expect(await ask(POST, { id: ID, copy: NOON + 1000 })).toEqual({ status: 200, data: "BBBB" });
    for (let i = 2; i < 12; i++) {
      vi.setSystemTime(NOON + i * DAY);
      await save(i + 1, "DDDD");
    }
    const list = (await copies())!;
    expect(list).toHaveLength(7);
    expect([list[0], list[6]]).toEqual([NOON + 10 * DAY, NOON + 4 * DAY]); // newest first
  });

  test("keeps what is there now when asked to, and nothing for a save that came too late", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOON });
    await save(0, "AAAA");
    vi.setSystemTime(NOON + 5);
    await save(1, "BBBB", { keep: true });
    expect(await copies()).toEqual([NOON]);
    expect((await save(1, "CCCC", { keep: true })).status).toBe(409);
    expect(await copies()).toEqual([NOON]);
  });

  test("a copy that can't be kept doesn't stop the save", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOON });
    vi.spyOn(console, "error").mockImplementation(() => {});
    await save(0, "AAAA");
    vi.setSystemTime(NOON + DAY);
    const real = fetch;
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => ((init.body as string).startsWith('["HSET"') ? Response.json({ error: "full" }, { status: 400 }) : real(url, init)));
    expect(await save(1, "BBBB")).toEqual({ status: 200, version: 2 });
  });

  test("deletes the copies with the rest, and has none for a wrong time", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: NOON });
    await save(0, "AAAA");
    await save(1, "BBBB", { keep: true });
    for (const copy of [5, "d", {}, -1]) expect((await ask(POST, { id: ID, copy })).data ?? null).toBeNull();
    await ask(DELETE, { id: ID });
    expect(db.hashes.size).toBe(0);
  });

  test("refuses what isn't a save", async () => {
    for (const body of ["{", "null", {}, { id: "x" }, { id: ID.toUpperCase() }, { id: ID, base: -1, data: "AAAA" }, { id: ID, base: "0", data: "AAAA" }, { id: ID, base: 0, data: "<b>" }, { id: ID, base: 0 }])
      expect((await ask(PUT, body)).status).toBe(400);
    expect((await ask(PUT, { id: ID, base: 0, data: "A".repeat(MAX_DATA + 1) })).status).toBe(413);
    expect(db.hashes.size).toBe(0);
  });

  test("stops one address that asks too much, and doesn't keep the address", async () => {
    for (let i = 0; i < 60; i++) expect((await ask(POST, { id: ID })).status).toBe(200);
    expect((await ask(POST, { id: ID })).status).toBe(429);
    expect((await ask(POST, { id: ID }, "2.2.2.2")).status).toBe(200);
    expect([...db.counts.keys()].join()).not.toContain("1.1.1.1");
  });

  test("a database that doesn't answer is a plain message", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", async () => Response.json({ error: "WRONGPASS secret" }, { status: 401 }));
    const { status, error } = await ask(POST, { id: ID });
    expect([status, error]).toEqual([502, "Your progress couldn't be reached. Try again in a moment."]);
  });
});
