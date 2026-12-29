"use client";

import { useMemo, useState } from "react";
import type { HabitGame } from "@/lib/habits";
import { byMonth, ratingChart, ratingLines, SETTLE } from "@/lib/ratings";

const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
const month = (t: number) => new Date(t).toLocaleDateString(undefined, { month: "long", year: "numeric" });
const speed = (s: string) => s[0].toUpperCase() + s.slice(1).replace(/B/, " b"); // ultraBullet
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

/** Your rating at each speed, over the games in the chosen period. `site` is where the games come from. */
export function RatingSection({ everything, games, now, site }: { everything: HabitGame[]; games: HabitGame[]; now: number; site: string }) {
  const [at, setAt] = useState<number | null>(null); // the time pointed at
  const from = games.length ? games[games.length - 1].playedAt : now;
  const lines = useMemo(() => ratingLines(everything, now), [everything, now]);
  const chart = useMemo(() => ratingChart(lines, from), [lines, from]);
  const months = useMemo(() => byMonth(chart?.lines ?? [], from), [chart, from]);
  if (!chart) return null;

  const { times, values, low, high } = chart;
  const last = times.length - 1;
  const x = (i: number) => (i / last) * 100;
  const y = (v: number) => 100 - ((v - low) / (high - low)) * 100;
  const key = (slot: number) => ({ "--line": `var(--line-${slot + 1})` }) as React.CSSProperties;

  const point = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setAt(Math.max(0, Math.min(last, Math.round(((e.clientX - r.left) / r.width) * last))));
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") setAt(null);
    const jump = Math.round(last / 40);
    const to = { ArrowLeft: at === null ? last : at - jump, ArrowRight: (at ?? last) + jump, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setAt(Math.max(0, Math.min(last, to)));
  };

  return (
    <section className="trend">
      <h2>Your rating</h2>
      <table className="habits-table rating-table">
        <thead>
          <tr>
            <th scope="col">Speed</th>
            <th scope="col">Now</th>
            <th scope="col">3 months</th>
            <th scope="col">Highest</th>
          </tr>
        </thead>
        <tbody>
          {chart.lines.map((l) => (
            <tr key={l.timeClass}>
              <th scope="row">
                <span className="rating-key" style={key(l.slot)} aria-hidden="true" />
                {speed(l.timeClass)}
              </th>
              <td>
                <strong>{l.now}</strong>
              </td>
              <td>{l.change === null ? "–" : signed(l.change)}</td>
              <td>{l.highest?.rating ?? "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="trend-chart rating-chart">
        <div className="trend-body">
          <div className="trend-axis" aria-hidden="true">
            {[high, (low + high) / 2, low].map((t) => (
              <span key={t} style={{ top: `${y(t)}%` }}>
                {t}
              </span>
            ))}
          </div>
          <div
            className="trend-plot"
            role="img"
            tabIndex={0}
            aria-label={`Rating from ${day(times[0])} to ${day(times[last])}. ${chart.lines.map((l) => `${speed(l.timeClass)}: ${l.now} now`).join(", ")}.`}
            onPointerMove={point}
            onPointerDown={point}
            onPointerLeave={(e) => e.pointerType === "mouse" && setAt(null)}
            onKeyDown={onKey}
            onBlur={() => setAt(null)}
          >
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {[0, 50, 100].map((g) => (
                <line key={g} x1="0" x2="100" y1={g} y2={g} className="trend-grid" vectorEffect="non-scaling-stroke" />
              ))}
              {chart.lines.map((l, k) => (
                <polyline
                  key={l.timeClass}
                  points={values[k].flatMap((v, i) => (v === null ? [] : [`${x(i)},${y(v)}`])).join(" ")}
                  className="trend-line rating-line"
                  style={key(l.slot)}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>
            {chart.lines.map((l, k) => {
              // A dot where you point, otherwise on the latest game.
              const i = at ?? values[k].findLastIndex((v) => v !== null);
              const v = values[k][i];
              return v === null ? null : (
                <span key={l.timeClass} className="trend-dot trend-dot-on rating-dot" style={{ ...key(l.slot), left: `${x(i)}%`, top: `${y(v)}%` }} />
              );
            })}
            {at !== null && (
              <>
                <div className="trend-cursor" style={{ left: `${x(at)}%` }} />
                <div className="trend-tip" style={{ left: `clamp(64px, ${x(at)}%, calc(100% - 64px))` }}>
                  {chart.lines.map(
                    (l, k) =>
                      values[k][at] !== null && (
                        <span key={l.timeClass} className="rating-tip">
                          <span className="rating-key" style={key(l.slot)} />
                          {speed(l.timeClass)} <strong>{values[k][at]}</strong>
                        </span>
                      ),
                  )}
                  <span>{day(times[at])}</span>
                </div>
              </>
            )}
          </div>
        </div>
        <div className="trend-dates" aria-hidden="true">
          <span>{day(times[0])}</span>
          <span>{day(times[last])}</span>
        </div>
      </div>
      <p className="fineprint">
        The rating {site} lists with each of your games, at the speeds you play most. &ldquo;3 months&rdquo; is how much it changed in that time. &ldquo;Highest&rdquo; leaves out
        your first {SETTLE} games at a speed, when the rating is still finding its place.
      </p>
      <details className="trend-table">
        <summary>Show the numbers by month</summary>
        <div className="trend-scroll" tabIndex={0} role="region" aria-label="Rating at the end of each month">
          <table className="habits-table">
            <thead>
              <tr>
                <th scope="col">Month</th>
                {chart.lines.map((l) => (
                  <th key={l.timeClass} scope="col">
                    {speed(l.timeClass)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.at}>
                  <th scope="row">{month(m.at)}</th>
                  {m.ratings.map((r, k) => (
                    <td key={chart.lines[k].timeClass}>{r ?? "–"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
