"use client";

import { useMemo, useState } from "react";
import type { Checked } from "@/lib/habits";
import { average, averageOf, change, COMPARE_FROM, MIN_GAMES, progressPoints, spread, timeClasses, type ProgressPoint } from "@/lib/progress";

const DOTS = 300; // more would be one gray band, and slow on a phone
const ROWS = 100;

const pct = (v: number) => `${v.toFixed(1)}%`;
const count = (v: number) => v.toFixed(1);
const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const speed = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Accuracy and mistakes in every checked game, oldest to newest, one time control at a time. */
export function ProgressSection({ checked, who }: { checked: Checked[]; who: string }) {
  const all = useMemo(() => progressPoints(checked, who), [checked, who]);
  const classes = timeClasses(all).slice(0, 4);
  const [picked, setPicked] = useState<string | null>(null);
  const [at, setAt] = useState<number | null>(null); // the game pointed at, in both charts
  if (classes.length === 0) return null;

  const current = classes.find((c) => c.timeClass === picked) ?? classes[0];
  const points = all.filter((p) => p.timeClass === current.timeClass);
  const missing = COMPARE_FROM - points.length;
  const shown = at !== null && at < points.length ? at : null;

  return (
    <section className="trend">
      <h2>Your progress</h2>
      {classes.length > 1 && (
        <div className="segmented" role="group" aria-label="Time control">
          {classes.map((c) => (
            <button
              key={c.timeClass}
              type="button"
              className="segmented-item"
              aria-pressed={c === current}
              onClick={() => {
                setPicked(c.timeClass);
                setAt(null);
              }}
            >
              {speed(c.timeClass)} <span className="segmented-hint">{c.games}</span>
            </button>
          ))}
        </div>
      )}
      {points.length < MIN_GAMES ? (
        <p className="muted">
          {points.length} checked {current.timeClass} {points.length === 1 ? "game" : "games"} so far. The chart starts at{" "}
          {MIN_GAMES}.
        </p>
      ) : (
        <>
          <Chart title="Accuracy" points={points} value={(p) => p.accuracy} good="up" format={pct} at={shown} onPoint={setAt} />
          <Chart title="Mistakes per game" points={points} value={(p) => p.mistakes} good="down" format={count} at={shown} onPoint={setAt} />
          <p className="fineprint">
            {points.length <= DOTS ? "Each dot is a game; the" : "The"} line is the average of the last {averageOf(points.length)}{" "}
            games. Games under 10 moves are left out.
            {missing > 0 && ` After ${missing} more checked ${missing === 1 ? "game" : "games"}, this also says whether you're improving.`}
          </p>
          <details className="trend-table">
            <summary>Show the numbers{points.length > ROWS && ` of the last ${ROWS} games`}</summary>
            <div className="trend-scroll" tabIndex={0} role="region" aria-label="Accuracy and mistakes per game">
              <table className="habits-table">
                <thead>
                  <tr>
                    <th scope="col">Played</th>
                    <th scope="col">Accuracy</th>
                    <th scope="col">Mistakes</th>
                  </tr>
                </thead>
                <tbody>
                  {points.slice(-ROWS).reverse().map((p) => (
                    <tr key={p.id}>
                      <th scope="row">{day(p.playedAt)}</th>
                      <td>{pct(p.accuracy)}</td>
                      <td>{p.mistakes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
}

function Chart({
  title,
  points,
  value,
  good,
  format,
  at,
  onPoint,
}: {
  title: string;
  points: ProgressPoint[];
  value: (p: ProgressPoint) => number;
  good: "up" | "down";
  format: (v: number) => string;
  at: number | null;
  onPoint: (i: number | null) => void;
}) {
  const values = points.map(value);
  const averages = average(values, averageOf(values.length));
  const c = change(values, good);
  const now = c ? c.recent : values.reduce((s, v) => s + v, 0) / values.length;
  const last = values.length - 1;

  // Accuracy never gets near 0, so its axis starts at the ten below the lowest game.
  const [low, high] = good === "up" ? [Math.min(90, Math.floor(Math.min(...values) / 10) * 10), 100] : [0, Math.max(2, Math.ceil(Math.max(...values) / 2) * 2)];
  const x = (i: number) => (i / last) * 100;
  const y = (v: number) => 100 - ((v - low) / (high - low)) * 100;
  const line = spread(values.length, DOTS)
    .flatMap((i) => {
      const a = averages[i];
      return a === null ? [] : [`${x(i)},${y(a)}`];
    })
    .join(" ");

  let sentence = `Average of ${values.length} games.`;
  if (c) {
    const than = `${format(c.before)} in the ${c.games} games before`;
    sentence =
      c.verdict === "same"
        ? `Last ${c.games} games. No clear change from ${than}.`
        : `Last ${c.games} games. ${c.verdict === "better" ? "Better" : "Worse"}: ${c.recent > c.before ? "up" : "down"} from ${than}.`;
  }

  const point = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onPoint(Math.max(0, Math.min(last, Math.round(((e.clientX - r.left) / r.width) * last))));
  };
  const onKey = (e: React.KeyboardEvent) => {
    const from = at ?? last;
    const to = { ArrowLeft: at === null ? last : from - 1, ArrowRight: from + 1, Home: 0, End: last }[e.key];
    if (e.key === "Escape") onPoint(null);
    if (to === undefined) return;
    e.preventDefault();
    onPoint(Math.max(0, Math.min(last, to)));
  };

  return (
    <div className="trend-chart">
      <h3>{title}</h3>
      <p className="trend-now">
        <strong>{format(now)}</strong> <span>{sentence}</span>
      </p>
      <div className="trend-body">
        <div className="trend-axis" aria-hidden="true">
          {[high, (low + high) / 2, low].map((t) => (
            <span key={t} style={{ top: `${y(t)}%` }}>
              {good === "up" ? `${t}%` : t}
            </span>
          ))}
        </div>
        <div
          className="trend-plot"
          role="img"
          tabIndex={0}
          aria-label={`${title}, ${values.length} games: ${format(now)}. ${sentence}`}
          onPointerMove={point}
          onPointerDown={point}
          onPointerLeave={(e) => e.pointerType === "mouse" && onPoint(null)}
          onKeyDown={onKey}
          onBlur={() => onPoint(null)}
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {[0, 50, 100].map((g) => (
              <line key={g} x1="0" x2="100" y1={g} y2={g} className="trend-grid" vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
          {values.length <= DOTS &&
            values.map((v, i) => <span key={points[i].id} className="trend-dot" style={{ left: `${x(i)}%`, top: `${y(v)}%` }} />)}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <polyline points={line} className="trend-line" vectorEffect="non-scaling-stroke" />
          </svg>
          {at !== null && (
            <>
              <div className="trend-cursor" style={{ left: `${x(at)}%` }} />
              <span className="trend-dot trend-dot-on" style={{ left: `${x(at)}%`, top: `${y(values[at])}%` }} />
              <div className="trend-tip" style={{ left: `clamp(64px, ${x(at)}%, calc(100% - 64px))` }}>
                <strong>{good === "up" ? pct(values[at]) : `${values[at]} ${values[at] === 1 ? "mistake" : "mistakes"}`}</strong>
                {averages[at] !== null && <span>average {format(averages[at])}</span>}
                <span>{day(points[at].playedAt)}</span>
              </div>
            </>
          )}
        </div>
      </div>
      <div className="trend-dates" aria-hidden="true">
        <span>{day(points[0].playedAt)}</span>
        <span>{day(points[last].playedAt)}</span>
      </div>
    </div>
  );
}
