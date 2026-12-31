"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { analyzeGames, engineCount } from "@/lib/analyze";
import { boardUrl } from "@/lib/board-url";
import { clockFindings, moveTime } from "@/lib/clock";
import { Engine } from "@/lib/engine";
import {
  boardMoves,
  checkGame,
  findings,
  inPeriod,
  lacksReasons,
  LAST,
  lineFor,
  mergeChecked,
  newestChecked,
  openingRows,
  phaseRows,
  QUICK_KEEP,
  readChecked,
  readGames,
  reasonRows,
  tally,
  toParsed,
  worstSlips,
  type Checked,
  type Finding,
  type HabitGame,
  type Period,
  type Tally,
} from "@/lib/habits";
import { readChecks, readSaved, saveChecks, saveGames } from "@/lib/game-store";
import { fetchGames, readHistory } from "@/lib/history";
import type { GameSummary } from "@/lib/import-types";
import { endFinding, endLabel, endOf, endRows, lacksEnds, lostEnds } from "@/lib/end-habits";
import { lacksPlans, midFinding, midOf, midRows, missedPlans, planLabel, turnOf } from "@/lib/mid-habits";
import { CHECKED_KEY, newGames, nextToCheck, playerId, readPlayer, USER_KEY, type Player, type Source } from "@/lib/new-games";
import type { GameReview } from "@/lib/types";
import { loadOpenings } from "@/lib/openings";
import { START_FEN } from "@/lib/pgn";
import { progressPoints, stampChecked } from "@/lib/progress";
import type { Why } from "@/lib/reasons";
import { colorName } from "@/lib/score";
import { readStored, writeStored } from "@/lib/stored";
import { useSynced } from "@/lib/sync-link";
import type { TrainLine } from "@/lib/trainer";
import { ClockSection } from "./ClockSection";
import { ProgressSection } from "./ProgressChart";
import { RatingSection } from "./RatingChart";
import { StyleSection } from "./StyleSection";
import { Topbar } from "./Topbar";

const BATCH = 20; // games to check in one go
const FEW = 8; // fewer games than this say nothing about habits

const SITE: Record<Source, string> = { chesscom: "chess.com", lichess: "Lichess" };

/** What is still coming in: the games since last time, the older ones, or nothing because it failed. */
type Reading = { kind: "new" } | { kind: "older" } | { kind: "stopped"; message: string } | null;

type State =
  | { kind: "idle" }
  | { kind: "loading"; user: string }
  | { kind: "error"; message: string }
  | { kind: "done"; user: string; who: string; games: HabitGame[]; reading: Reading }; // who: the player and the site, as saved in a check

interface Run {
  done: number; // games finished
  total: number;
  part: number; // 0..1 of all the positions
  left?: number; // ms to go, once there is something to go by
}

/**
 * Your habits. Once you've loaded a player, the page opens with their games:
 *   /habits         the report, on its first tab
 *   /habits#clock   the report on that tab
 *   /habits#check   starts the engine on the games played since the last check
 */
export function Habits() {
  const [source, setSource] = useState<Source>("chesscom");
  const [user, setUser] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });
  const [asking, setAsking] = useState(true); // the username form is open
  const [checked, setChecked] = useState<Checked[]>([]);
  const [run, setRun] = useState<Run | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const enginesRef = useRef<Engine[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const readRef = useRef<AbortController | null>(null); // only the newest search may show its games
  const inputId = useId();

  const stop = useCallback(() => {
    abortRef.current?.abort();
    enginesRef.current.forEach((e) => e.terminate());
    enginesRef.current = [];
    setRun(null);
  }, []);

  useEffect(
    () => () => {
      readRef.current?.abort();
      abortRef.current?.abort();
      enginesRef.current.forEach((e) => e.terminate());
    },
    [],
  );

  const remember = useCallback(
    (update: (old: Checked[]) => Checked[]) =>
      setChecked((old) => {
        const next = update(old);
        if (next === old) return old;
        writeStored(CHECKED_KEY, JSON.stringify(newestChecked(next, QUICK_KEEP)));
        return next;
      }),
    [],
  );

  /**
   * Shows a player's games: the saved ones at once, then the new ones, then the older ones
   * page by page in the background. Returns the games once the newest are in, or null when
   * that failed or a newer search took over.
   */
  const load = useCallback(async (player: Player): Promise<HabitGame[] | null> => {
    stop();
    setRunError(null);
    readRef.current?.abort();
    const abort = new AbortController();
    readRef.current = abort;
    const { name } = player;
    const who = playerId(player);
    let shown: HabitGame[] = [];
    const show = (games: HabitGame[], reading: Reading) => {
      shown = games;
      setState({ kind: "done", user: name, who, games, reading });
    };
    setState({ kind: "loading", user: name });

    return new Promise((resolve) => {
      const read = async () => {
        const [saved] = await Promise.all([readSaved(who), loadOpenings()]);
        if (abort.signal.aborted) return;
        if (saved.games.length > 0) show(saved.games, { kind: "new" });
        await readHistory(
          saved,
          {
            fetchPage: (cursor) => fetchGames(player, cursor, abort.signal),
            read: (list) => readInParts(list, name),
            save: (added, next) => saveGames(who, added, next),
            onGames: ({ games, next }) => {
              const first = shown.length === 0 || shown === saved.games;
              show(games, next === null ? null : { kind: "older" });
              if (!first) return;
              setAsking(games.length === 0);
              remember((old) => stampChecked(old, games, who));
              writeStored(USER_KEY, `${player.source}:${name}`);
              resolve(games);
            },
          },
          abort.signal,
        );
      };
      read()
        .catch((err) => {
          if (abort.signal.aborted) return;
          const message = err instanceof Error ? err.message : String(err);
          if (shown.length > 0) return show(shown, { kind: "stopped", message });
          setState({ kind: "error", message });
          setAsking(true);
        })
        .finally(() => resolve(null)); // no effect once the games were returned
    });
  }, [remember, stop]);

  const check = useCallback(async (queue: HabitGame[], who: string) => {
    stop();
    setRunError(null);
    const abort = new AbortController();
    abortRef.current = abort;
    setRun({ done: 0, total: queue.length, part: 0 });
    try {
      const engines = Array.from({ length: engineCount() }, () => new Engine());
      enginesRef.current = engines;
      const save = (g: HabitGame, review: GameReview) => {
        const [result] = stampChecked([{ ...checkGame(review, g.color, g.result, g.id), mid: midOf(review, g.color), end: endOf(review, g.color, g.result) }], [g], who);
        remember((old) => [result, ...old.filter((c) => c.id !== result.id)]);
        void saveChecks([result]);
      };
      let done = 0;
      let busy = 0; // ms worked; a phone or laptop that slept in between doesn't count
      let last = performance.now();
      // A few games at a time: every position of thousands of games wouldn't fit in memory.
      for (let start = 0; start < queue.length; start += BATCH) {
        const batch = queue.slice(start, start + BATCH).flatMap((game) => {
          try {
            return [{ game, parsed: toParsed(game) }];
          } catch {
            return []; // a damaged game shouldn't stop the others
          }
        });
        // One line per position is enough here: nothing on this page uses the second-best move.
        await analyzeGames(
          batch.map((b) => b.parsed),
          { preset: "fast", lines: 1 },
          engines,
          {
            onProgress: (p) => setRun((r) => r && { ...r, part: (start + (p.done / p.total) * batch.length) / queue.length }),
            onGame: (i, review) => {
              save(batch[i].game, review);
              done++;
              const now = performance.now();
              busy += Math.min(now - last, 60_000);
              last = now;
              const left = done >= 5 ? (busy / done) * (queue.length - done) : undefined;
              setRun((r) => r && { ...r, done, left });
            },
          },
          abort.signal,
        );
        if (abort.signal.aborted) return;
      }
      stop();
    } catch (err) {
      if (abort.signal.aborted) return;
      stop();
      setRunError(`The check stopped: ${err instanceof Error ? err.message : String(err)} Try again.`);
    }
  }, [remember, stop]);

  // A phone that locks its screen stops the engine, so keep it on during a check.
  const running = run !== null;
  useEffect(() => {
    if (!running) return;
    let over = false;
    let lock: WakeLockSentinel | undefined;
    const hold = async () => {
      if (document.visibilityState !== "visible") return; // the browser lets go when the tab is hidden
      try {
        const got = await navigator.wakeLock.request("screen");
        if (over) void got.release();
        else lock = got;
      } catch {
        // Not supported, or the battery is low.
      }
    };
    void hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      over = true;
      document.removeEventListener("visibilitychange", hold);
      void lock?.release();
    };
  }, [running]);

  // The player from last time: load their newest games without being asked.
  useEffect(() => {
    let gone = false;
    const open = async () => {
      const quick = readChecked(readStored(CHECKED_KEY));
      setChecked(quick);
      const player = readPlayer(readStored(USER_KEY));
      if (player) {
        setSource(player.source);
        setUser(player.name);
        setAsking(false);
      }
      const stored = await readChecks();
      if (gone) return;
      const saved = mergeChecked(quick, stored);
      setChecked((now) => mergeChecked(now, stored));
      const known = new Set(stored.map((c) => c.id));
      void saveChecks(quick.filter((c) => !known.has(c.id))); // from before there was a store
      if (!player) return;
      const games = await load(player);
      if (gone || !games || location.hash !== "#check") return;
      history.replaceState(null, "", location.pathname); // so a reload doesn't check again
      const fresh = nextToCheck(newGames(games, saved, playerId(player)), BATCH);
      if (fresh.length) await check(fresh, playerId(player));
    };
    void open();
    return () => {
      gone = true;
    };
  }, [load, check]);

  // Checks made on your other device.
  useSynced(useCallback(() => void readChecks().then((more) => setChecked((old) => mergeChecked(old, more))), []));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (user.trim()) void load({ source, name: user.trim() });
  };

  return (
    <div className="app">
      <Topbar current="habits" />

      <main className="main">
        <div className="import">
          <h1 className="import-title">Your habits</h1>
          {asking && (
            <p className="import-sub">
              One game shows one mistake. All your games together show what you do again and again: the openings that cost
              you points, and the part of the game where you slip.
            </p>
          )}
          {!asking && state.kind === "loading" && (
            <p className="status" role="status">
              <span className="spinner" aria-hidden="true" /> Loading games for {state.user}.
            </p>
          )}

          {asking && (
            <form className="card" onSubmit={submit}>
              <div className="segmented" role="group" aria-label="Where you play">
                {(Object.keys(SITE) as Source[]).map((s) => (
                  <button key={s} type="button" aria-pressed={source === s} className="segmented-item" onClick={() => setSource(s)}>
                    {SITE[s]}
                  </button>
                ))}
              </div>
              <div className="stack">
                <label htmlFor={inputId} className="field-label">
                  {SITE[source]} username
                </label>
                <div className="inline">
                  <input
                    id={inputId}
                    className="input"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="username"
                    value={user}
                    onChange={(e) => setUser(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary" disabled={!user.trim() || state.kind === "loading"}>
                    {state.kind === "loading" ? "Loading…" : "Load games"}
                  </button>
                </div>
              </div>
              {state.kind === "loading" && (
                <p className="status" role="status">
                  <span className="spinner" aria-hidden="true" /> Fetching games for {state.user}.
                </p>
              )}
              {state.kind === "error" && (
                <p className="form-error" role="alert">
                  {state.message}
                </p>
              )}
              {state.kind === "done" && state.games.length === 0 && (
                <p className="status" role="status">
                  No standard games found for {state.user}. Check the spelling and the site.
                </p>
              )}
            </form>
          )}

          {state.kind === "done" && state.games.length > 0 && (
            <Report
              games={state.games}
              reading={state.reading}
              onRetry={() => void load({ source: state.who.startsWith("lichess") ? "lichess" : "chesscom", name: state.user })}
              user={state.user}
              who={state.who}
              checked={checked}
              run={run}
              error={runError}
              onCheck={(queue) => check(queue, state.who)}
              onStop={stop}
              onChange={asking ? undefined : () => setAsking(true)}
            />
          )}
        </div>
      </main>
    </div>
  );
}

const WHY: Record<Why, string> = {
  piece: "Left a piece to be taken",
  pawn: "Left a pawn to be taken",
  fork: "Allowed a fork",
  line: "Allowed a pin or an attack along a line",
  trap: "Got a piece trapped",
  mate: "Allowed checkmate",
  later: "Lost material a few moves later",
  "missed-piece": "Didn't take what you could",
  "missed-tactic": "Missed a way to win material",
  "missed-mate": "Missed a checkmate",
  king: "Left the king unsafe, or missed an attack on theirs",
  chased: "Let a piece be chased, or didn't chase one",
  space: "Lost out on the center",
  passer: "Let a passed pawn run, or didn't push yours",
  trade: "Missed a good trade, or allowed one",
  develop: "Left a knight or bishop at home",
  quiet: "Got a worse position, no single reason",
};

const PERIODS: { id: Period; label: string }[] = [
  { id: "all", label: "All games" },
  { id: "year", label: "Last year" },
  { id: "last", label: `Last ${LAST}` },
];

const TABS = [
  { id: "mistakes", label: "Mistakes" },
  { id: "openings", label: "Openings" },
  { id: "clock", label: "Clock" },
  { id: "progress", label: "Progress" },
  { id: "style", label: "Style" },
] as const;
type Tab = (typeof TABS)[number]["id"];

function Report({
  games: everything,
  reading,
  onRetry,
  user,
  who,
  checked,
  run,
  error,
  onCheck,
  onStop,
  onChange,
}: {
  games: HabitGame[];
  reading: Reading;
  onRetry: () => void;
  user: string;
  who: string;
  checked: Checked[];
  run: Run | null;
  error: string | null;
  onCheck: (queue: HabitGame[]) => void;
  onStop: () => void;
  onChange?: () => void; // look at another player; missing while the form is open
}) {
  const [period, setPeriod] = useState<Period>("all");
  const [now] = useState(() => Date.now());
  const games = useMemo(() => inPeriod(everything, period, now), [everything, period, now]);
  // Thousands of games, and the page draws again with every step of an engine check.
  const { mine, left, found, slips, reasons, again, middle, ends } = useMemo(() => {
    const ids = new Set(games.map((g) => g.id));
    const mine = checked.filter((c) => ids.has(c.id));
    const done = new Map(mine.map((c) => [c.id, c]));
    const general = findings(games, mine);
    const phases = [midFinding(mine), endFinding(mine)].filter((f) => f !== null);
    const endgames = endRows(mine);
    return {
      mine,
      left: games.filter((g) => !done.has(g.id)),
      found: [...general.filter((f) => !f.good), ...phases, ...clockFindings(games, mine), ...general.filter((f) => f.good)], // problems first
      slips: worstSlips(games, mine, 5),
      reasons: reasonRows(mine),
      again: games.filter((g) => {
        const c = done.get(g.id);
        return c !== undefined && (lacksReasons(c) || lacksPlans(c) || lacksEnds(c));
      }),
      middle: { rows: midRows(mine), turn: turnOf(mine), missed: missedPlans(games, mine, 5), games: mine.filter((c) => c.mid).length },
      ends: { rows: endgames, lost: lostEnds(games, mine, 5), saved: endgames.reduce((n, r) => ({ of: n.of + r.lost.of, ok: n.ok + r.lost.ok }), { of: 0, ok: 0 }) },
    };
  }, [games, checked]);
  const { rows, all } = useMemo(() => ({ rows: openingRows(games), all: tally(games) }), [games]);
  const fresh = useMemo(() => nextToCheck(newGames(everything, checked, who), BATCH), [everything, checked, who]);
  const next = fresh.length ? fresh : left.slice(0, BATCH);
  const oldest = everything[everything.length - 1];
  const [tab, setTab] = useState<Tab>(
    () => TABS.find((t) => `#${t.id}` === location.hash)?.id ?? (mine.length ? "mistakes" : "openings"),
  );
  const pick = (id: Tab) => {
    setTab(id);
    history.replaceState(null, "", `#${id}`); // so coming back from a game opens the same tab
  };

  return (
    <div className="habits">
      <section>
        <div className="habits-head">
          <h2>
            {everything.length.toLocaleString()} {everything.length === 1 ? "game" : "games"} by {user}
          </h2>
          {onChange && (
            <button type="button" className="btn btn-plain btn-small" onClick={onChange}>
              Change player
            </button>
          )}
        </div>
        {reading?.kind === "stopped" ? (
          <div className="stack">
            <p className="form-error" role="alert">
              {reading.message} These are the games loaded so far.
            </p>
            <div className="actions">
              <button type="button" className="btn btn-plain" onClick={onRetry}>
                Load the rest
              </button>
            </div>
          </div>
        ) : (
          reading && (
            <p className="status">
              <span className="spinner" aria-hidden="true" />{" "}
              {reading.kind === "new" ? "Looking for new games." : `Loading older games, back to ${month(oldest.playedAt)} so far.`}
            </p>
          )
        )}
        {everything.length > LAST && (
          <div className="segmented" role="group" aria-label="Games to look at">
            {PERIODS.map((p) => (
              <button key={p.id} type="button" className="segmented-item" aria-pressed={period === p.id} onClick={() => setPeriod(p.id)}>
                {p.label}
              </button>
            ))}
          </div>
        )}
        <p className="muted">
          {all.wins.toLocaleString()} won, {all.draws.toLocaleString()} drawn, {all.losses.toLocaleString()} lost
          {!reading && period === "all" && ` since ${month(oldest.playedAt)}`}.{" "}
          {mine.length === 0 ? "None checked with the engine yet." : `${mine.length.toLocaleString()} checked with the engine.`}
        </p>
        {run ? (
          <div className="stack">
            <div
              className="progress"
              role="progressbar"
              aria-label="Checking your games"
              aria-valuemin={0}
              aria-valuemax={run.total}
              aria-valuenow={run.done}
            >
              <div className="progress-fill" style={{ width: `${run.part * 100}%` }} />
            </div>
            <div className="actions">
              <button type="button" className="btn btn-plain" onClick={onStop}>
                Stop
              </button>
              <span className="muted">
                {run.done.toLocaleString()} of {run.total.toLocaleString()} games checked
                {run.left !== undefined && run.total > BATCH && `, ${timeLeft(run.left)}`}. Results below update as it goes.
              </span>
            </div>
          </div>
        ) : (
          next.length > 0 && (
            <div className="stack">
              <div className="actions">
                <button type="button" className={mine.length && !fresh.length ? "btn btn-plain" : "btn btn-primary"} onClick={() => onCheck(next)}>
                  {fresh.length
                    ? `Check ${fresh.length} new ${fresh.length === 1 ? "game" : "games"}`
                    : mine.length
                      ? `Check ${next.length} more`
                      : "Check games with the engine"}
                </button>
                {left.length > next.length && reading?.kind !== "older" && (
                  <button type="button" className="btn btn-plain" onClick={() => onCheck(left)}>
                    Check all {left.length.toLocaleString()}
                  </button>
                )}
              </div>
              {mine.length === 0 && (
                <p className="fineprint">
                  Finds where you make mistakes in your newest {next.length === 1 ? "game" : `${next.length} games`}. It runs on this device and can take a
                  minute; keep this tab open.
                </p>
              )}
              {left.length > 5 * BATCH && reading?.kind !== "older" && (
                <p className="fineprint">
                  Checking all of them takes a while: about {duration(left.length * 3000)} on a laptop, longer on a phone. You can stop at
                  any time and go on later; finished games are kept.
                </p>
              )}
            </div>
          )
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </section>

      <section>
        <h2>What stands out</h2>
        {found.length === 0 ? (
          <p className="muted">
            {left.length > 0
              ? "Nothing clear from the results alone. Checking games with the engine shows more."
              : games.length < FEW
                ? "Too few games here to see a habit yet."
                : "Nothing clear. Your results are fairly even across openings, colors and parts of the game."}
          </p>
        ) : (
          <ul className="habits-findings">
            {found.map((f) => (
              <FindingCard key={f.id} finding={f} />
            ))}
          </ul>
        )}
      </section>

      <div className="segmented habits-tabs" role="group" aria-label="Details">
        {TABS.map((t) => (
          <button key={t.id} type="button" className="segmented-item" aria-pressed={tab === t.id} onClick={() => pick(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "progress" && (
        <>
          <RatingSection everything={everything} games={games} now={now} site={SITE[readPlayer(who)?.source ?? "chesscom"]} />
          <ProgressSection checked={checked} who={who} />
        </>
      )}
      {tab === "style" && <StyleSection games={games} />}
      {tab === "clock" && <ClockSection games={games} checked={mine} />}
      {(tab === "mistakes" ? !mine.length : tab === "progress" && !progressPoints(checked, who).length) && (
        <p className="muted habits-empty">
          {tab === "progress" ? "Check games with the engine to see your accuracy and mistakes over time here too." : "Check games with the engine first. This fills in as it goes."}
        </p>
      )}

      {tab === "mistakes" && mine.length > 0 && (
        <section>
          <h2>Where you make mistakes</h2>
          <table className="habits-table">
            <thead>
              <tr>
                <th scope="col">Part of the game</th>
                <th scope="col">Moves</th>
                <th scope="col">Mistakes</th>
                <th scope="col">One every</th>
              </tr>
            </thead>
            <tbody>
              {phaseRows(mine).map((r) => (
                <tr key={r.phase}>
                  <th scope="row">{r.phase[0].toUpperCase() + r.phase.slice(1)}</th>
                  <td>{r.moves}</td>
                  <td>{r.slips}</td>
                  <td>{r.slips ? `${Math.round(r.moves / r.slips)} moves` : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="fineprint">
            Mistakes, misses and blunders. The opening is your first 10 moves; the endgame starts when six pieces or fewer
            are left, not counting kings and pawns.
          </p>
        </section>
      )}

      {tab === "mistakes" && middle.games > 0 && (
        <section>
          <h2>Your middlegame</h2>
          {middle.turn && (
            <p className="habits-turn">
              It usually goes wrong around <strong>move {middle.turn.move}</strong>: that is where your first mistake after the opening comes, in {middle.turn.games} of {middle.turn.of} games.
            </p>
          )}
          {middle.rows.length > 0 ? (
            <table className="habits-table">
              <thead>
                <tr>
                  <th scope="col">Plan</th>
                  <th scope="col">Found</th>
                  <th scope="col">Missed</th>
                </tr>
              </thead>
              <tbody>
                {middle.rows.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">{r.label}</th>
                    <td>{r.found}</td>
                    <td>{r.total - r.found}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="muted">No clear plans came up in these games yet. Check a few more.</p>
          )}
          {middle.missed.length > 0 && (
            <>
              <h3 className="field-label">Plans you missed</h3>
              <ul className="gamelist habits-slips">
                {middle.missed.map(({ game, plan }) => (
                  <li key={game.id}>
                    <a className="gamelist-item" href={boardUrl(game.startFen ?? START_FEN, boardMoves(game, plan.ply))}>
                      <span className="gamelist-players">
                        <span>
                          {planLabel(plan)}
                          <span className="muted"> on move {Math.ceil(plan.ply / 2)}</span>
                        </span>
                        <span className="muted">
                          {colorName(game.color)} against {game.opponent}, {new Date(game.playedAt).toLocaleDateString()}
                        </span>
                      </span>
                      <span className="muted">Open</span>
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="fineprint">
            From {middle.games} checked {middle.games === 1 ? "game" : "games"}, where nothing had to be won or saved first. A plan counts as missed when you never played it and that cost you something, or it stayed the
            best move for two of your turns. Open one and press “What&apos;s the plan?” to see it, and why it was good.
          </p>
        </section>
      )}

      {tab === "mistakes" && ends.rows.length > 0 && (
        <section>
          <h2>Your endgames</h2>
          <table className="habits-table">
            <thead>
              <tr>
                <th scope="col">Endgame</th>
                <th scope="col">Won when ahead</th>
                <th scope="col">Held when even</th>
              </tr>
            </thead>
            <tbody>
              {ends.rows.map((r) => (
                <tr key={r.kind}>
                  <th scope="row">
                    {r.label}
                    {r.link && (
                      <Link className="habits-practice" href={r.link.href} title={r.link.label}>
                        Practice<span className="sr-only"> {r.label.toLowerCase()}</span>
                      </Link>
                    )}
                  </th>
                  {[r.won, r.even].map((c, i) => (
                    <td key={i}>{c.of ? `${c.ok} of ${c.of}` : "–"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {ends.saved.ok > 0 && (
            <p className="habits-turn">
              You also saved {ends.saved.ok} of the {ends.saved.of} that {ends.saved.of === 1 ? "was" : "were"} lost when {ends.saved.of === 1 ? "it" : "they"} began.
            </p>
          )}
          {ends.lost.length > 0 && (
            <>
              <h3 className="field-label">Endgames that got away</h3>
              <ul className="gamelist habits-slips">
                {ends.lost.map(({ game, part }) => (
                  <li key={game.id}>
                    <a className="gamelist-item" href={boardUrl(game.startFen ?? START_FEN, boardMoves(game, part.slip.ply))}>
                      <span className="gamelist-players">
                        <span>
                          {endLabel(part)}: {part.slip.san}
                          <span className="muted"> on move {Math.ceil(part.slip.ply / 2)}</span>
                        </span>
                        <span className="muted">
                          {colorName(game.color)} against {game.opponent}, {new Date(game.playedAt).toLocaleDateString()}
                        </span>
                      </span>
                      <span className="muted">Open</span>
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="fineprint">
            Ahead means about three pawns or more, by the engine, when the endgame began. One game can go through several. Each link opens the position before the move that cost you most.
          </p>
        </section>
      )}

      {tab === "mistakes" && (reasons.length > 0 || again.length > 0) && (
        <section>
          <h2>Why they were mistakes</h2>
          {reasons.length > 0 && (
            <table className="habits-table">
              <thead>
                <tr>
                  <th scope="col">Reason</th>
                  <th scope="col">Mistakes</th>
                </tr>
              </thead>
              <tbody>
                {reasons.map((r) => (
                  <tr key={r.why}>
                    <th scope="row">{WHY[r.why]}</th>
                    <td>{r.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {again.length > 0 && !run && (
            <div className="stack">
              <p className="muted habits-empty">
                {again.length} {again.length === 1 ? "game was" : "games were"} checked before this page knew all of these reasons, plans and endgames.
              </p>
              <div className="actions">
                <button type="button" className="btn btn-plain" onClick={() => onCheck(again.slice(0, BATCH))}>
                  Check {Math.min(BATCH, again.length)} again
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {tab === "mistakes" && slips.length > 0 && (
        <section>
          <h2>Your most expensive moves</h2>
          <ul className="gamelist habits-slips">
            {slips.map(({ game, slip }) => (
              <li key={`${game.id}-${slip.ply}`}>
                <a className="gamelist-item" href={boardUrl(game.startFen ?? START_FEN, boardMoves(game, slip.ply))}>
                  <span className="gamelist-players">
                    <span>
                      {Math.ceil(slip.ply / 2)}
                      {slip.ply % 2 ? "." : "..."}
                      {slip.san}
                      {slip.best && <span className="muted"> instead of {slip.best}</span>}
                    </span>
                    {slip.why && slip.why !== "quiet" && <span>{WHY[slip.why]}</span>}
                    <span className="muted">
                      {colorName(game.color)} against {game.opponent}, {new Date(game.playedAt).toLocaleDateString()}
                      {thought(game, slip.ply)}
                    </span>
                  </span>
                  <span className="muted">Open</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tab === "openings" && (
        <section>
          <h2>Your openings</h2>
          {(["w", "b"] as const).map((color) => {
            const mineAs = rows.filter((r) => r.color === color);
            if (mineAs.length === 0) return null;
            const total = tally(games.filter((g) => g.color === color));
            return (
              <table key={color} className="habits-table">
                <caption>
                  As {colorName(color)}: {Math.round(total.score)}% in {total.games} {total.games === 1 ? "game" : "games"}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Opening</th>
                    <th scope="col">Won, drawn, lost</th>
                    <th scope="col">Score</th>
                  </tr>
                </thead>
                <tbody>
                  {mineAs.slice(0, 8).map((r) => (
                    <tr key={r.opening}>
                      <th scope="row">{r.opening}</th>
                      <td>{record(r)}</td>
                      <td>{Math.round(r.score)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            );
          })}
          <p className="fineprint">A draw counts as half a win. Results from one or two games don&apos;t say much.</p>
        </section>
      )}
    </div>
  );
}

/** ", 2 seconds of thought" for a move with a known clock. */
function thought(game: HabitGame, ply: number): string {
  const t = moveTime(game, ply);
  if (!t) return "";
  const s = Math.round(t.spent);
  return s < 1 ? ", played instantly" : `, ${s} ${s === 1 ? "second" : "seconds"} of thought`;
}

const month = (t: number) => new Date(t).toLocaleDateString(undefined, { month: "long", year: "numeric" });

/** Reads a page of games with pauses, so the page keeps answering on a slow phone. */
async function readInParts(list: GameSummary[], name: string): Promise<HabitGame[]> {
  const out: HabitGame[] = [];
  for (let i = 0; i < list.length; i += 20) {
    out.push(...readGames(list.slice(i, i + 20), name));
    await new Promise((r) => setTimeout(r));
  }
  return out;
}

/** "5 minutes", "2 hours" */
function duration(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 90) return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
  return `${Math.round(minutes / 60)} hours`;
}

const timeLeft = (ms: number) => (ms < 60_000 ? "less than a minute left" : `about ${duration(ms)} left`);

const record = (t: Tally) => `${t.wins}, ${t.draws}, ${t.losses}`;

function FindingCard({ finding }: { finding: Finding }) {
  const list = finding.good ? undefined : finding.row?.list;
  const [line, setLine] = useState<TrainLine>();
  useEffect(() => {
    let gone = false;
    if (list) import("@/data/training-lines").then(({ LINES }) => !gone && setLine(lineFor(list, LINES)), () => undefined);
    return () => {
      gone = true;
    };
  }, [list]);
  const link = line ? { href: `/train#line=${line.id}`, label: `Train a line: ${line.name}` } : finding.link;
  return (
    <li className="coach" style={{ "--tone": finding.good ? "var(--c-best)" : "var(--c-mistake)" } as React.CSSProperties}>
      <h3 className="coach-title">{finding.title}</h3>
      <p className="coach-text">{finding.text}</p>
      {link && (
        <a href={link.href} className="btn btn-plain btn-small">
          {link.label}
        </a>
      )}
    </li>
  );
}
