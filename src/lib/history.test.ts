import { describe, expect, it } from "vitest";
import type { HabitGame } from "./habits";
import type { GameSummary } from "./import-types";
import { readHistory, type History, type Page } from "./history";

const game = (n: number) => ({ id: String(n), playedAt: n }) as HabitGame;
const ids = (h: { games: { id: string }[] }) => h.games.map((g) => Number(g.id));

/** A site with games 1 to `total`, newest first, a few per page. */
function site(total: number, { perPage = 3, failAt = -1 } = {}) {
  const asked: (string | null)[] = [];
  const saves: { added: number[]; next: string | null }[] = [];
  const shown: History[] = [];
  const io = {
    fetchPage: async (cursor: string | null): Promise<Page> => {
      if (asked.length === failAt) throw new Error("busy");
      asked.push(cursor);
      const from = cursor === null ? total : Number(cursor);
      const games = Array.from({ length: Math.min(perPage, from) }, (_, i) => game(from - i) as unknown as GameSummary);
      return { games, next: from > perPage ? String(from - perPage) : null };
    },
    read: async (list: GameSummary[]) => list as unknown as HabitGame[],
    save: async (added: HabitGame[], next: string | null) => void saves.push({ added: ids({ games: added }), next }),
    onGames: (h: History) => void shown.push(h),
  };
  return { io, asked, saves, shown, last: () => shown[shown.length - 1] };
}
const none: History = { games: [], next: null };
const live = () => new AbortController().signal;

describe("readHistory", () => {
  it("reads every page, showing and saving what it has so far", async () => {
    const s = site(8);
    await readHistory(none, s.io, live());
    expect(s.shown.map((h) => h.games.length)).toEqual([3, 6, 8]);
    expect(ids(s.last())).toEqual([8, 7, 6, 5, 4, 3, 2, 1]);
    expect(s.last().next).toBeNull();
    expect(s.saves).toEqual([
      { added: [8, 7, 6], next: "5" },
      { added: [5, 4, 3], next: "2" },
      { added: [2, 1], next: null },
    ]);
  });
  it("only fetches the new games the next time", async () => {
    const s = site(8);
    await readHistory({ games: [7, 6, 5, 4, 3, 2, 1].map(game), next: null }, s.io, live());
    expect(s.asked).toEqual([null]);
    expect(ids(s.last())).toEqual([8, 7, 6, 5, 4, 3, 2, 1]);
    expect(s.saves).toEqual([{ added: [8], next: null }]);
  });
  it("carries on with the older games where it was interrupted", async () => {
    const s = site(9);
    await readHistory({ games: [8, 7, 6, 5].map(game), next: "4" }, s.io, live());
    expect(s.asked).toEqual([null, "4", "1"]);
    expect(ids(s.last())).toEqual([9, 8, 7, 6, 5, 4, 3, 2, 1]);
    expect(s.last().next).toBeNull();
  });
  it("saves many new games only once they join up with the known ones, so no gap is left", async () => {
    const saved = { games: [2, 1].map(game), next: null };
    const cut = site(12, { failAt: 2 });
    await expect(readHistory(saved, cut.io, live())).rejects.toThrow("busy");
    expect(cut.saves).toEqual([]);
    const s = site(12);
    await readHistory(saved, s.io, live());
    expect(s.saves).toEqual([{ added: [12, 11, 10, 9, 8, 7, 6, 5, 4, 3], next: null }]);
    expect(ids(s.last())).toHaveLength(12);
  });
  it("says when it has caught up even if there is nothing new", async () => {
    const s = site(3);
    await readHistory({ games: [3, 2, 1].map(game), next: null }, s.io, live());
    expect(s.shown).toHaveLength(1);
  });
  it("ends for a player without games", async () => {
    const s = site(0);
    await readHistory(none, s.io, live());
    expect(s.last()).toEqual(none);
  });
  it("stops when asked", async () => {
    const s = site(30);
    const abort = new AbortController();
    const onGames = (h: History) => {
      s.io.onGames(h);
      abort.abort();
    };
    await readHistory(none, { ...s.io, onGames }, abort.signal);
    expect(s.shown).toHaveLength(1);
  });
});
