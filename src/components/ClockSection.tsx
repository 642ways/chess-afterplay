import { clockLeft, clockRows, type Pace } from "@/lib/clock";
import type { Checked, HabitGame } from "@/lib/habits";

const PACE: Record<Pace, string> = {
  quick: "Quick, with time to spare",
  steady: "Took your time",
  low: "Low on time",
};

/** Mistakes by the time you took and had, and your clock against your opponents'. */
export function ClockSection({ games, checked }: { games: HabitGame[]; checked: Checked[] }) {
  const rows = clockRows(games, checked);
  const left = clockLeft(games);
  if (!rows && left.length === 0)
    return <p className="muted habits-empty">Not enough games with clock times yet. Daily games aren&apos;t counted.</p>;

  return (
    <section>
      <h2>Your clock</h2>
      {left.length > 0 && (
        <table className="habits-table">
          <caption>Time left on average</caption>
          <thead>
            <tr>
              <th scope="col">After</th>
              <th scope="col">You</th>
              <th scope="col">Opponents</th>
            </tr>
          </thead>
          <tbody>
            {left.map((r) => (
              <tr key={r.move}>
                <th scope="row">
                  {r.move} moves <span className="muted">({r.games} games)</span>
                </th>
                <td>{r.you}%</td>
                <td>{r.them}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {rows && (
        <table className="habits-table">
          <caption>Mistakes after move 10</caption>
          <thead>
            <tr>
              <th scope="col">How you played the move</th>
              <th scope="col">Moves</th>
              <th scope="col">Mistakes</th>
              <th scope="col">One every</th>
            </tr>
          </thead>
          <tbody>
            {(Object.keys(PACE) as Pace[]).map((p) => (
              <tr key={p}>
                <th scope="row">{PACE[p]}</th>
                <td>{rows[p].moves}</td>
                <td>{rows[p].slips}</td>
                <td>{rows[p].slips ? `${Math.round(rows[p].moves / rows[p].slips)} moves` : "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="fineprint">
        {rows
          ? "Quick is under half the time you can afford per move: about 2 seconds in a 3-minute game, 7 in a 10-minute game. Low is under a tenth of the starting time. "
          : "Check games with the engine to see how your clock and your mistakes go together. "}
        Daily games aren&apos;t counted.
      </p>
    </section>
  );
}
