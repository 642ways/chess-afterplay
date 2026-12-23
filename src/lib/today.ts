import type { Solved } from "./plans";
import { daysLeft, type Progress } from "./trainer";

export interface Today {
  tasks: { id: string; title: string; href: string }[];
  note?: string; // when there's nothing to do
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What's waiting for you, from saved results and your new games. Null for someone who hasn't used either yet. */
export function today(progress: Progress, solved: Solved, now: number, newGames = 0, endings: Solved = {}): Today | null {
  const days = Object.values(progress).map((e) => daysLeft(e, now));
  const results = Object.values(solved);
  const played = Object.values(endings);
  if (!days.length && !results.length && !played.length && !newGames) return null;

  const due = days.filter((d) => d <= 0).length;
  const missed = results.filter((ok) => !ok).length;
  const tasks: Today["tasks"] = [];
  if (due) tasks.push({ id: "openings", title: `${plural(due, "opening line", "opening lines")} to review`, href: "/train#review" });
  if (missed) tasks.push({ id: "middlegame", title: `${plural(missed, "middlegame position", "middlegame positions")} you missed`, href: "/middlegame#missed" });
  const again = played.filter((ok) => !ok).length;
  if (again) tasks.push({ id: "endgame", title: `${plural(again, "endgame", "endgames")} to try again`, href: "/endgame#missed" });
  if (newGames) tasks.push({ id: "games", title: `${plural(newGames, "new game", "new games")} to check`, href: "/habits#check" });
  if (tasks.length) return { tasks };

  if (!days.length) return { tasks, note: "All done. No missed positions left." };
  const next = Math.min(...days);
  return { tasks, note: `All done. Your next opening review is ${next === 1 ? "tomorrow" : `in ${next} days`}.` };
}
