import { useEffect, useState } from "react";
import type { HabitGame } from "@/lib/habits";
import { playstyle, STYLE_FROM, styleFacts, type Axis, type Playstyle, type Split, type StyleFacts } from "@/lib/playstyle";

const known = new WeakMap<HabitGame, StyleFacts | null>(); // null: a game that couldn't be read

/** Reads the games a few hundred at a time, so the page keeps answering; null until it's done. */
function useStyle(games: HabitGame[]): { style: Playstyle | null } | null {
  const [done, setDone] = useState<{ games: HabitGame[]; style: Playstyle | null } | null>(null);
  useEffect(() => {
    let gone = false;
    const read = async () => {
      const facts: StyleFacts[] = [];
      for (const [i, g] of games.entries()) {
        let f = known.get(g);
        if (f === undefined) {
          try {
            f = styleFacts(g);
          } catch {
            f = null;
          }
          known.set(g, f);
        }
        if (f) facts.push(f);
        if (i % 200 === 199) await new Promise((r) => setTimeout(r));
        if (gone) return;
      }
      const lines = await import("@/data/training-lines").then((m) => m.LINES, () => []); // without them, only the openings to train are missing
      if (!gone) setDone({ games, style: playstyle(games, facts, lines) });
    };
    void read();
    return () => {
      gone = true;
    };
  }, [games]);
  return done; // the last one stays while more games come in
}

/** How you play: against your opponents in the same games, and by kind of game. */
export function StyleSection({ games }: { games: HabitGame[] }) {
  const done = useStyle(games);
  if (!done)
    return (
      <p className="status" role="status">
        <span className="spinner" aria-hidden="true" /> Looking at how you play.
      </p>
    );
  const { style } = done;
  if (!style)
    return <p className="muted habits-empty">It takes at least {STYLE_FROM} games to see a style.</p>;

  return (
    <div className="style">
      <section className="style-head">
        <h2>{style.title}</h2>
        <p className="muted">
          {style.text} From {style.games.toLocaleString()} games.
        </p>
      </section>

      {style.axes.length > 0 && (
        <section>
          <h2>You and your opponents</h2>
          <ul className="style-axes">
            {style.axes.map((a) => (
              <AxisRow key={a.id} axis={a} />
            ))}
          </ul>
          <p className="fineprint">
            The middle is how your opponents play in the same games. A gray dot means the difference is too small to call a style. Your
            wins and losses count equally here, because whoever is winning gets to attack.
          </p>
        </section>
      )}

      {style.focus && (
        <section>
          <h2>One thing to work on</h2>
          <div className="coach" style={{ "--tone": "var(--c-mistake)" } as React.CSSProperties}>
            <h3 className="coach-title">{style.focus.title}</h3>
            <p className="coach-text">{style.focus.text}</p>
            {style.focus.link && (
              <a href={style.focus.link.href} className="btn btn-plain btn-small">
                {style.focus.link.label}
              </a>
            )}
          </div>
        </section>
      )}

      {style.splits.length > 0 && (
        <section>
          <h2>Games that suit you</h2>
          {style.splits.map((s) => (
            <SplitTable key={s.id} split={s} />
          ))}
          <p className="fineprint">
            A draw counts as half a win. Open means most center pawns are gone after 15 moves, closed that they are locked. Where one side
            is clearly better, it is in bold.
          </p>
        </section>
      )}

      {style.openings.length > 0 && (
        <section>
          <h2>Openings that fit you</h2>
          <ul className="gamelist home-list">
            {style.openings.map((o) => (
              <li key={o.when}>
                <a className="gamelist-item" href={`/train#line=${o.line.id}`}>
                  <span className="gamelist-players">
                    <span>
                      {o.when}: {o.opening}
                    </span>
                    <span className="muted home-tool-text">{o.why}</span>
                  </span>
                  <span className="home-go">Train</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function AxisRow({ axis }: { axis: Axis }) {
  return (
    <li>
      <div className="style-ends">
        <span className={axis.clear && axis.value < 0 ? "style-on" : undefined}>{axis.low}</span>
        <span className={axis.clear && axis.value > 0 ? "style-on" : undefined}>{axis.high}</span>
      </div>
      <div className="style-track" aria-hidden="true">
        <span className={axis.clear ? "style-dot" : "style-dot style-dot-off"} style={{ left: `${50 + axis.value * 50}%` }} />
      </div>
      <p className="muted">{axis.text}</p>
    </li>
  );
}

function SplitTable({ split }: { split: Split }) {
  return (
    <table className="habits-table">
      <thead>
        <tr>
          <th scope="col">{split.title}</th>
          <th scope="col">Games</th>
          <th scope="col">Score</th>
        </tr>
      </thead>
      <tbody>
        {split.sides.map((side, i) => (
          <tr key={side.label} className={split.weak !== undefined && split.weak !== i ? "style-better" : undefined}>
            <th scope="row">{side.label}</th>
            <td>{side.games.toLocaleString()}</td>
            <td>{Math.round(side.score)}%</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
