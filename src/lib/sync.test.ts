import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { fakeRedis } from "@/app/api/progress/fake-redis";
import * as route from "@/app/api/progress/route";
import { GAME_KEY, readGame } from "./bot-game";
import { RECORD_KEY } from "./bot-record";
import { ENDINGS_KEY } from "./endings";
import { loadOpenings } from "./openings";
import { SAMPLE_PGN } from "./pgn";
import { loadReviews, REVIEWS_KEY } from "./saved-reviews";
import { fakeReview } from "./test-helpers";
import { ME_KEY } from "./me";
import { CHECKED_KEY, USER_KEY } from "./new-games";
import { SOLVED_KEY } from "./plans";
import { readSettings, SETTINGS_KEY } from "./settings";
import { changeCode, deleteSync, joinSync, leaveSync, listCopies, openCopy, restoreCopy, startSync, syncNow } from "./sync";
import { readLink, setSameLook, SYNC_DIRTY, SYNC_KEY, SYNCED_KEYS } from "./sync-link";
import { OWN_KEY, PROGRESS_KEY } from "./trainer";

/** Two browsers, one server: the real code on both ends, with only the database made up. */
type Device = Map<string, string>;
let db: ReturnType<typeof fakeRedis>;
let device: Device;
let calls: string[];
let during: (() => Promise<void>) | undefined; // something that happens on the way to the next save
let offline = false;

const on = <T>(d: Device, work: () => T): T => {
  device = d;
  return work();
};
const has = (d: Device, key: string) => JSON.parse(d.get(key) ?? "null") as unknown;
const solve = (d: Device, key: string, value: object) => {
  d.set(key, JSON.stringify({ ...(has(d, key) as object), ...value }));
  d.set(SYNC_DIRTY, "1");
};

beforeEach(() => {
  db = fakeRedis();
  calls = [];
  during = undefined;
  offline = false;
  vi.stubEnv("KV_REST_API_URL", "https://db.test");
  vi.stubEnv("KV_REST_API_TOKEN", "secret");
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("navigator", {});
  vi.stubGlobal("localStorage", { getItem: (k: string) => device.get(k) ?? null, setItem: (k: string, v: string) => void device.set(k, v), removeItem: (k: string) => void device.delete(k) });
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url === "https://db.test") return db.answer(init.body as string);
    if (offline) throw new TypeError("Failed to fetch");
    calls.push(init.method!);
    if (init.method === "PUT" && during) {
      const [first, me] = [during, device];
      during = undefined;
      await first();
      device = me;
    }
    return route[init.method as "POST" | "PUT" | "DELETE"](new NextRequest(`http://localhost${url}`, { method: init.method, body: init.body as string }));
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const past = (id: number) => ({ at: id, outcome: "won", game: { id, elo: 1200, you: "w", sans: ["e4", "e5", "Qh5", "Nc6", "Bc4", "Nf6", "Qxf7#"], resigned: false, coach: false } });

async function pair(phone: Device = new Map()): Promise<[Device, Device, string]> {
  const desk: Device = new Map([[SOLVED_KEY, '{"a":true,"b":false}'], [ME_KEY, "chesscom:ann"]]);
  expect(await on(desk, startSync)).toBe(true);
  const { code } = on(desk, readLink)!;
  expect(await on(phone, () => joinSync(code))).toBe(true);
  return [desk, phone, code];
}

describe("saving online", () => {
  test("the keys that start a save are the ones that are saved", () => {
    expect([...SYNCED_KEYS].sort()).toEqual([PROGRESS_KEY, OWN_KEY, SOLVED_KEY, ENDINGS_KEY, RECORD_KEY, CHECKED_KEY, USER_KEY, ME_KEY, SETTINGS_KEY, GAME_KEY, REVIEWS_KEY].sort());
  });

  test("a second device gets the progress, and both add to it", async () => {
    const [desk, phone] = await pair(new Map([[ENDINGS_KEY, '{"e":true}']]));
    expect([has(phone, SOLVED_KEY), phone.get(ME_KEY)]).toEqual([{ a: true, b: false }, "chesscom:ann"]);
    solve(phone, SOLVED_KEY, { b: true, c: false });
    solve(desk, SOLVED_KEY, { d: true });
    await on(phone, syncNow);
    await on(desk, syncNow);
    await on(phone, syncNow);
    for (const d of [desk, phone]) expect([has(d, SOLVED_KEY), has(d, ENDINGS_KEY)]).toEqual([{ a: true, b: true, c: false, d: true }, { e: true }]);
  });

  test("both saving at the same moment loses nothing", async () => {
    const [desk, phone] = await pair();
    solve(desk, SOLVED_KEY, { desk: true });
    solve(phone, SOLVED_KEY, { phone: true });
    during = async () => void (await on(phone, syncNow));
    expect(await on(desk, syncNow)).toBe(true);
    await on(phone, syncNow);
    for (const d of [desk, phone]) expect(has(d, SOLVED_KEY)).toMatchObject({ desk: true, phone: true });
  });

  test("a line removed on one device is removed on the other", async () => {
    const line = { id: "own-1", opening: "Your lines", name: "Mine", side: "w", sans: ["e4"], notes: {}, plan: "", own: true };
    const [desk, phone] = await pair(new Map([[OWN_KEY, JSON.stringify([line])]]));
    await on(desk, syncNow);
    expect(has(desk, OWN_KEY)).toHaveLength(1);
    desk.set(OWN_KEY, "[]").set(SYNC_DIRTY, "1");
    await on(desk, syncNow);
    await on(phone, syncNow);
    expect([has(desk, OWN_KEY), has(phone, OWN_KEY)]).toEqual([[], []]);
  });

  test("with nothing new it only asks, and doesn't save", async () => {
    const [desk, phone] = await pair();
    await on(desk, syncNow);
    calls = [];
    await on(desk, syncNow);
    await on(phone, syncNow);
    expect(calls).toEqual(["POST", "POST"]);
  });

  test("without a connection it is saved the next time", async () => {
    const [desk, phone] = await pair();
    solve(desk, SOLVED_KEY, { later: true });
    offline = true;
    expect(await on(desk, syncNow)).toBe(false);
    offline = false;
    expect(desk.has(SYNC_DIRTY)).toBe(true);
    await on(desk, syncNow);
    await on(phone, syncNow);
    expect(has(phone, SOLVED_KEY)).toMatchObject({ later: true });
  });

  test("a wrong code connects nothing", async () => {
    const [, phone] = await pair();
    const other: Device = new Map([[SOLVED_KEY, '{"z":true}']]);
    expect(await on(other, () => joinSync("Z".repeat(25)))).toBe(false);
    expect([other.size, db.hashes.size]).toEqual([1, 1]);
    expect(on(phone, readLink)).not.toBeNull();
  });

  test("the server never sees the code or what is in the progress", async () => {
    const [, , code] = await pair();
    const kept = JSON.stringify([...db.hashes]);
    for (const secret of [code, "ann", "chesscom", "plans"]) expect(kept).not.toContain(`"${secret}`);
    expect(Buffer.from([...db.hashes.values()][0].d, "base64").toString("latin1")).not.toContain("chesscom");
  });

  test("deleting the online copy disconnects every device and keeps their progress", async () => {
    const [desk, phone] = await pair();
    expect(await on(desk, deleteSync)).toBe(true);
    expect(db.hashes.size).toBe(0);
    solve(phone, SOLVED_KEY, { mine: true });
    expect(await on(phone, syncNow)).toBe(false);
    for (const d of [desk, phone]) expect([on(d, readLink), (has(d, SOLVED_KEY) as object)]).toMatchObject([null, { a: true }]);
    expect(db.hashes.size).toBe(0);
  });

  test("a new code takes everything along, and the old one stops working", async () => {
    const [desk, phone, old] = await pair();
    solve(desk, SOLVED_KEY, { new: true });
    expect(await on(desk, changeCode)).toBe(true);
    const { code } = on(desk, readLink)!;
    expect(code).not.toBe(old);
    expect(db.hashes.size).toBe(1); // only the new one
    expect(await on(new Map(), () => joinSync(old))).toBe(false);

    solve(phone, SOLVED_KEY, { phone: true });
    expect(await on(phone, syncNow)).toBe(false); // disconnected, with its progress
    expect(on(phone, readLink)).toBeNull();
    expect(await on(phone, () => joinSync(code))).toBe(true);
    await on(desk, syncNow);
    for (const d of [desk, phone]) expect(has(d, SOLVED_KEY)).toMatchObject({ a: true, new: true, phone: true });
  });

  test("an old code that couldn't be turned off is tried again; without a connection nothing changes", async () => {
    const [desk, , old] = await pair();
    offline = true;
    expect(await on(desk, changeCode)).toBe(false);
    expect(on(desk, readLink)!.code).toBe(old);
    offline = false;

    const real = fetch;
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      if (init.method === "DELETE") throw new TypeError("Failed to fetch");
      return real(url, init);
    });
    expect(await on(desk, changeCode)).toBe(false); // changed, but it says the old one still works
    expect(on(desk, readLink)!.code).not.toBe(old);
    expect(db.hashes.size).toBe(2);
    vi.stubGlobal("fetch", real);
    expect(await on(desk, syncNow)).toBe(true);
    expect(db.hashes.size).toBe(1);
    expect(on(desk, readLink)).not.toHaveProperty("old");
  });

  test("going back to an earlier copy brings back your training on every device, and can be undone", async () => {
    const day = Date.UTC(2027, 0, 5, 12);
    vi.useFakeTimers({ toFake: ["Date"], now: day });
    const [desk, phone] = await pair();
    await on(desk, syncNow);
    vi.setSystemTime(day + 24 * 3600_000);
    desk.set(SOLVED_KEY, '{"b":true}').set(RECORD_KEY, JSON.stringify([past(3)])).set(SYNC_DIRTY, "1"); // "a" is gone
    await on(desk, syncNow);
    await on(phone, syncNow);
    expect(has(phone, SOLVED_KEY)).toEqual({ b: true });

    const [copy] = await on(desk, listCopies);
    expect(copy).toBe(day);
    const { then, now } = await on(desk, () => openCopy(copy));
    expect([then.plans, now.plans]).toEqual([1, 1]); // solved ones
    vi.setSystemTime(day + 25 * 3600_000);
    expect(await on(desk, () => restoreCopy(copy))).toBe(true);
    await on(phone, syncNow);
    for (const d of [desk, phone]) {
      expect(has(d, SOLVED_KEY)).toEqual({ a: true, b: false });
      expect(has(d, RECORD_KEY)).toHaveLength(1); // games stay
    }

    const [undo] = await on(desk, listCopies); // what was there just before
    expect(undo).toBe(day + 24 * 3600_000);
    expect(await on(desk, () => restoreCopy(undo))).toBe(true);
    expect(has(desk, SOLVED_KEY)).toEqual({ b: true });
  });

  test("going back while another device saves loses nothing of that", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.UTC(2027, 0, 5, 12) });
    const [desk, phone] = await pair();
    await on(desk, syncNow);
    vi.setSystemTime(Date.UTC(2027, 0, 6, 12));
    solve(desk, SOLVED_KEY, { c: true });
    await on(desk, syncNow);
    const [copy] = await on(desk, listCopies);
    phone.set(RECORD_KEY, JSON.stringify([past(9)])).set(SYNC_DIRTY, "1");
    during = async () => void (await on(phone, syncNow));
    expect(await on(desk, () => restoreCopy(copy))).toBe(true);
    expect(has(desk, SOLVED_KEY)).toEqual({ a: true, b: false });
    expect(has(desk, RECORD_KEY)).toHaveLength(1);
  });

  const paint = (d: Device, board: string, at: number) => d.set(SETTINGS_KEY, JSON.stringify({ theme: "dark", board, sound: true, at })).set(SYNC_DIRTY, "1");
  const board = (d: Device) => readSettings(d.get(SETTINGS_KEY) ?? null).board;

  test("a bot game goes on on the other device, and back", async () => {
    const [desk, phone] = await pair();
    const play = (d: Device, sans: string, at: number) => {
      d.set(GAME_KEY, JSON.stringify({ id: 1, elo: 1200, you: "w", sans: sans.split(" "), resigned: false, coach: true, at }));
      d.set(SYNC_DIRTY, "1");
    };
    const moves = (d: Device) => readGame(d.get(GAME_KEY)!)?.sans.join(" ");
    play(desk, "e4 e5", 100);
    await on(desk, syncNow);
    await on(phone, syncNow);
    expect(moves(phone)).toBe("e4 e5");
    play(phone, "e4 e5 Nf3 Nc6", 200);
    await on(phone, syncNow);
    await on(desk, syncNow);
    expect(moves(desk)).toBe("e4 e5 Nf3 Nc6");
  });

  test("a review opens on the other device without the engine", async () => {
    await loadOpenings();
    const [desk, phone] = await pair();
    const review = { ...fakeReview(SAMPLE_PGN), at: 50 };
    desk.set(REVIEWS_KEY, JSON.stringify([review]));
    desk.set(SYNC_DIRTY, "1");
    await on(desk, syncNow);
    await on(phone, syncNow);
    const got = on(phone, () => loadReviews(localStorage));
    expect(got).toEqual(JSON.parse(JSON.stringify([review])));

    // Both have it now: nothing more is sent.
    calls = [];
    desk.set(SYNC_DIRTY, "1");
    await on(desk, syncNow);
    await on(phone, syncNow);
    expect(calls).toEqual(["POST", "POST"]);

    // And the phone's own newer one comes first on both.
    phone.set(REVIEWS_KEY, JSON.stringify([{ ...fakeReview("1. e4 e5 2. Nf3 *"), at: 90 }, ...got]));
    phone.set(SYNC_DIRTY, "1");
    await on(phone, syncNow);
    await on(desk, syncNow);
    expect(on(desk, () => loadReviews(localStorage)).map((r) => r.at)).toEqual([90, 50]);
  });

  test("the look follows you, and the last choice counts", async () => {
    const [desk, phone] = await pair();
    paint(desk, "brown", 1);
    await on(desk, syncNow);
    await on(phone, syncNow);
    expect(board(phone)).toBe("brown");
    paint(phone, "gray", 2);
    await on(phone, syncNow);
    await on(desk, syncNow);
    expect([board(desk), board(phone)]).toEqual(["gray", "gray"]);
  });

  test("a device can keep its own look, and take the shared one again", async () => {
    const [desk, phone] = await pair();
    paint(desk, "brown", 1);
    await on(desk, syncNow);
    await on(phone, syncNow);
    on(phone, () => setSameLook(false));
    paint(phone, "green", 5);
    await on(phone, syncNow);
    paint(desk, "gray", 3);
    await on(desk, syncNow);
    await on(phone, syncNow);
    await on(desk, syncNow);
    expect([board(desk), board(phone)]).toEqual(["gray", "green"]);
    on(phone, () => setSameLook(true));
    await on(phone, syncNow);
    await on(desk, syncNow);
    expect([board(desk), board(phone)]).toEqual(["gray", "gray"]);
  });

  test("a device connected before looks were saved keeps working", async () => {
    const [desk, phone] = await pair();
    const old = has(desk, SYNC_KEY) as { base: { look?: unknown } };
    delete old.base.look;
    desk.set(SYNC_KEY, JSON.stringify(old));
    paint(desk, "brown", 1);
    expect(await on(desk, syncNow)).toBe(true);
    await on(phone, syncNow);
    expect(board(phone)).toBe("brown");
  });

  test("leaving stops one device only", async () => {
    const [desk, phone] = await pair();
    on(phone, leaveSync);
    solve(desk, SOLVED_KEY, { more: true });
    await on(desk, syncNow);
    await on(phone, syncNow);
    expect(has(phone, SOLVED_KEY)).toEqual({ a: true, b: false });
  });
});
