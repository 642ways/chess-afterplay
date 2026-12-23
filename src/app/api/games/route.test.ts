import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

afterEach(() => vi.unstubAllGlobals());

const ask = async (query: string) => {
  const res = await GET(new NextRequest(`http://localhost/api/games?${query}`));
  return { status: res.status, body: (await res.json()) as { games: { id: string }[]; next: string | null; error?: string } };
};
/** Answers by the end of the address; anything else is a 500. */
const serve = (pages: Record<string, () => Response>) => {
  const asked: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    asked.push(url);
    const hit = Object.keys(pages).find((end) => url.endsWith(end));
    return hit ? pages[hit]() : new Response("", { status: 500 });
  });
  return asked;
};

describe("chess.com history", () => {
  const side = (username: string) => ({ username, rating: 1000, result: "win" });
  const g = (id: string, rules = "chess") => ({ url: id, pgn: "1. e4 *", end_time: 1, time_class: "blitz", rules, white: side("ann"), black: side("bob") });
  const month = (...games: unknown[]) => () => Response.json({ games });
  const site = (over: Record<string, () => Response> = {}) =>
    serve({
      "/archives": () => Response.json({ archives: ["2020/01", "2020/05", "2024/02"].map((m) => `https://api.chess.com/pub/player/ann/games/${m}`) }),
      "/2024/02": month(g("f"), g("odd", "chess960"), g("e")),
      "/2020/05": month(g("d"), g("c"), g("b")),
      "/2020/01": month(g("a")),
      ...over,
    });

  it("goes back page by page to the first game, without skipping or repeating one", async () => {
    site();
    const seen: string[][] = [];
    let next: string | null = "";
    while (next !== null) {
      const { body } = await ask(`source=chesscom&user=ann&max=2${next && `&before=${next}`}`);
      seen.push(body.games.map((x) => x.id));
      next = body.next;
    }
    expect(seen).toEqual([["e", "f"], ["b", "c"], ["d", "a"]]);
  });
  it("isn't thrown off by a game played in between", async () => {
    site();
    const first = await ask("source=chesscom&user=ann&max=1");
    site({ "/2024/02": month(g("f"), g("odd", "chess960"), g("e"), g("new")) });
    const second = await ask(`source=chesscom&user=ann&max=1&before=${first.body.next}`);
    expect([...first.body.games, ...second.body.games].map((x) => x.id)).toEqual(["e", "f"]);
  });
  it("comes back for a month that didn't load instead of leaving it out", async () => {
    site({ "/2020/05": () => new Response("", { status: 500 }) });
    const { body } = await ask("source=chesscom&user=ann&max=10");
    expect(body.games).toHaveLength(2);
    site();
    expect((await ask(`source=chesscom&user=ann&max=10&before=${body.next}`)).body.games.map((x) => x.id)).toEqual(["b", "c", "d", "a"]);
    site({ "/2024/02": () => new Response("", { status: 429 }) });
    expect((await ask("source=chesscom&user=ann")).status).toBe(429);
  });
  it("only takes a place in the history it could have given", async () => {
    const asked = site();
    expect((await ask("source=chesscom&user=ann&before=../../x")).status).toBe(400);
    expect(asked).toEqual([]);
  });
});

describe("Lichess history", () => {
  const line = (id: string, createdAt: number, variant = "standard") =>
    JSON.stringify({ id, variant, speed: "blitz", createdAt, status: "mate", players: { white: {}, black: {} }, pgn: "1. e4 *" });
  const reply = (...lines: string[]) => () => new Response(lines.join("\n") + "\n");

  it("continues just before the oldest game of the page, also when that one isn't shown", async () => {
    const asked = serve({ "opening=false": reply(line("b", 500), line("odd", 400, "fromPosition")), "until=399": reply(line("a", 300)) });
    const first = await ask("source=lichess&user=ann&max=2");
    expect(first.body).toMatchObject({ games: [{ id: "b" }], next: "399" });
    const second = await ask("source=lichess&user=ann&max=2&before=399");
    expect(second.body).toMatchObject({ games: [{ id: "a" }], next: null });
    expect(asked[1]).toContain("max=2");
  });
});
