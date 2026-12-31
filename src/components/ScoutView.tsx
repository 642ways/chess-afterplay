"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { analyzeGames, engineCount } from "@/lib/analyze";
import { boardUrl } from "@/lib/board-url";
import { PLAY_SETTINGS_KEY, readPlaySettings } from "@/lib/bot-game";
import { Engine } from "@/lib/engine";
import { readSaved, saveGames } from "@/lib/game-store";
import { checkGame, lineFor, readInParts, reasonRows, sansOf, tally, toParsed, WHY, type Checked, type HabitGame } from "@/lib/habits";
import { fetchGames, readHistory } from "@/lib/history";
import { playerId, readPlayer, type Player, type Source } from "@/lib/new-games";
import { loadOpenings } from "@/lib/openings";
import { START_FEN } from "@/lib/pgn";
import type { Why } from "@/lib/reasons";
import { colorName, other } from "@/lib/score";
import { against, asFoe, eloFor, FOE_KEY, isFoe, phaseText, readFoe, scoutOf, weakText, type Choice, type Scout, type Weak } from "@/lib/scout";
import { readStored, writeStored } from "@/lib/stored";
import type { TrainLine } from "@/lib/trainer";
import type { Color } from "@/lib/types";
import { usePast } from "@/lib/use-past";
import { PracticeTabs } from "./PracticeTabs";
import { Topbar } from "./Topbar";

const ENOUGH = 300; // games of theirs to read; what they opened with years ago says little
const CHECK = 10; // of their newest games for the engine

const SITE: Record<Source, string> = { chesscom: "chess.com", lichess: "Lichess" };

/** The reasons are written to the player; here they are about somebody else. */
const THEIR_WHY: Record<Why, string> = {
  ...WHY,
  "missed-piece": "Didn't take what they could",
  king: "Left their king unsafe, or missed an attack",
  passer: "Let a passed pawn run, or didn't push their own",
};

type State =
  | { kind: "idle" }
  | { kind: "loading"; name: string }
  | { kind: "error"; message: string }
  | { kind: "done"; player: Player; games: HabitGame[]; more: boolean; error?: string }; // more: older games are still coming

/** Getting ready for one opponent: what they open with, where they go wrong, and a bot that opens like them. */
export function ScoutView() {
  const [source, setSource] = useState<Source>("chesscom");
  const [name, setName] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });
  const [asking, setAsking] = useState(true);
  const reading = useRef<AbortController | null>(null); // only the newest search may show its games
  const inputId = useId();

  const load = useCallback(async (player: Player) => {
    reading.current?.abort();
    const abort = new AbortController();
    reading.current = abort;
    const who = playerId(player);
    let shown: HabitGame[] = [];
    const show = (games: HabitGame[], more: boolean, error?: string) => {
      shown = games;
      setState({ kind: "done", player, games, more, error });
      setAsking(games.length === 0);
      const foe = { who, name: player.name };
      if (games.length && isFoe(foe)) writeStored(FOE_KEY, JSON.stringify({ ...foe, rating: scoutOf(games).rating }));
    };
    setState({ kind: "loading", name: player.name });
    try {
      const [saved] = await Promise.all([readSaved(who), loadOpenings()]);
      if (abort.signal.aborted) return;
      if (saved.games.length) show(saved.games, true);
      await readHistory(
        saved,
        {
          fetchPage: (cursor) => fetchGames(player, cursor, abort.signal),
          read: (list) => readInParts(list, player.name),
          save: (added, next) => saveGames(who, added, next),
          onGames: ({ games, next }) => {
            const enough = next === null || games.length >= ENOUGH;
            show(games, !enough);
            if (enough) abort.abort();
          },
        },
        abort.signal,
      );
    } catch (err) {
      if (abort.signal.aborted) return;
      const message = err instanceof Error ? err.message : String(err);
      if (shown.length) return show(shown, false, message);
      setState({ kind: "error", message });
      setAsking(true);
    }
  }, []);

  // The opponent from last time.
  useEffect(() => {
    const open = async () => {
      const player = readPlayer(readFoe(readStored(FOE_KEY))?.who ?? null);
      if (!player) return;
      const foe = { ...player, name: readFoe(readStored(FOE_KEY))!.name };
      setSource(foe.source);
      setName(foe.name);
      setAsking(false);
      await load(foe);
    };
    void open();
    return () => reading.current?.abort();
  }, [load]);

  return (
    <div className="app">
      <Topbar current="practice" />
      <main className="main">
        <div className="import">
          <PracticeTabs current="/play" />
          <h1 className="import-title">Prepare for an opponent</h1>
          {asking && <p className="import-sub">See what someone usually opens with and where they go wrong, then play a bot that opens like them.</p>}
          {asking ? (
            <form
              className="card"
              onSubmit={(e) => {
                e.preventDefault();
                if (name.trim()) void load({ source, name: name.trim() });
              }}
            >
              <div className="segmented" role="group" aria-label="Where they play">
                {(Object.keys(SITE) as Source[]).map((s) => (
                  <button key={s} type="button" aria-pressed={source === s} className="segmented-item" onClick={() => setSource(s)}>
                    {SITE[s]}
                  </button>
                ))}
              </div>
              <div className="stack">
                <label htmlFor={inputId} className="field-label">
                  Their {SITE[source]} username
                </label>
                <div className="inline">
                  <input id={inputId} className="input" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="username" value={name} onChange={(e) => setName(e.target.value)} />
                  <button type="submit" className="btn btn-primary" disabled={!name.trim() || state.kind === "loading"}>
                    {state.kind === "loading" ? "Loading…" : "Look them up"}
                  </button>
                </div>
              </div>
              {state.kind === "error" && (
                <p className="form-error" role="alert">
                  {state.message}
                </p>
              )}
              {state.kind === "done" && !state.games.length && (
                <p className="status" role="status">
                  No standard games found for {state.player.name}. Check the spelling and the site.
                </p>
              )}
            </form>
          ) : (
            state.kind === "loading" && (
              <p className="status" role="status">
                <span className="spinner" aria-hidden="true" /> Loading games for {state.name}.
              </p>
            )
          )}
          {state.kind === "done" && state.games.length > 0 && (
            <Report key={playerId(state.player)} player={state.player} games={state.games} more={state.more} error={state.error} onChange={asking ? undefined : () => setAsking(true)} />
          )}
        </div>
      </main>
    </div>
  );
}

function Report({ player, games, more, error, onChange }: { player: Player; games: HabitGame[]; more: boolean; error?: string; onChange?: () => void }) {
  const [you, setYou] = useState<Color>("w");
  const s = useMemo(() => scoutOf(games), [games]);
  const past = usePast();
  const { name } = player;
  const met = past ? against(past, name) : [];
  const their = other(you);
  const weak = s.weak.filter((w) => w.color === their);

  const prepare = () =>
    writeStored(
      PLAY_SETTINGS_KEY,
      JSON.stringify({ ...readPlaySettings(readStored(PLAY_SETTINGS_KEY)), foe: true, real: false, side: you, line: null, ...(s.rating && { elo: eloFor(s.rating) }) }),
    );

  return (
    <div className="habits">
      <div className="panel-top">
        <p className="muted">
          <strong className="scout-name">{name}</strong>
          {s.rating ? `, ${s.rating} in ${s.speed}` : ""}. From their last {s.games.toLocaleString("en-US")} games.
          {more && " Reading more…"}
        </p>
        {onChange && (
          <button type="button" className="btn btn-quiet btn-small" onClick={onChange}>
            Someone else
          </button>
        )}
      </div>
      {error && (
        <p className="form-error" role="alert">
          The newest games didn&apos;t load, so this is from last time. {error}
        </p>
      )}

      <div className="segmented" role="group" aria-label="Your color against them">
        {(["w", "b"] as const).map((c) => (
          <button key={c} type="button" aria-pressed={you === c} className="segmented-item" onClick={() => setYou(c)}>
            You play {colorName(c)}
          </button>
        ))}
      </div>

      <section>
        <h2>What to expect</h2>
        <Expect s={s} you={you} />
        <a href="/play" className="btn btn-primary btn-block" onClick={prepare}>
          Play a bot that opens like {name}
        </a>
      </section>

      <section>
        <h2>Where they score badly</h2>
        {weak.length ? (
          <ul className="habits-findings">
            {weak.map((w) => (
              <WeakCard key={w.opening} weak={w} />
            ))}
          </ul>
        ) : (
          <p>
            No opening stands out as {colorName(their)}. They score {Math.round(s.as[their].score)}% in {s.as[their].games} games.
          </p>
        )}
        {s.onTime !== undefined && <p>They often run out of time: {Math.round(s.onTime)}% of the games they lose are lost on the clock.</p>}
      </section>

      <Mistakes games={games} />

      {met.length > 0 && <Met games={met} name={name} />}
      <p className="fineprint">Scores count a draw as half a win.</p>
    </div>
  );
}

function Expect({ s, you }: { s: Scout; you: Color }) {
  const tables: { caption: string; rows: Choice[] }[] =
    you === "b" ? [{ caption: "Their first move", rows: s.white }] : s.black.map((b) => ({ caption: `Their answer to 1. ${b.to}`, rows: b.choices }));
  if (!tables.some((t) => t.rows.length)) return <p>No games with that color yet.</p>;
  return tables.map((t) => (
    <table key={t.caption} className="habits-table">
      <caption>{t.caption}</caption>
      <thead>
        <tr>
          <th scope="col">Move</th>
          <th scope="col">How often</th>
          <th scope="col">Their score</th>
        </tr>
      </thead>
      <tbody>
        {t.rows.map((c) => (
          <tr key={c.san}>
            <th scope="row">
              {you === "b" ? "1." : "1..."} {c.san}
            </th>
            <td>{Math.round(c.share)}%</td>
            <td>{Math.round(c.score)}%</td>
          </tr>
        ))}
      </tbody>
    </table>
  ));
}

/** An opening they do badly in, with a line of the trainer that gets there. */
function WeakCard({ weak }: { weak: Weak }) {
  const [line, setLine] = useState<TrainLine>();
  useEffect(() => {
    let gone = false;
    import("@/data/training-lines").then(({ LINES }) => !gone && setLine(lineFor(asFoe(weak.list), LINES)), () => undefined);
    return () => {
      gone = true;
    };
  }, [weak]);
  return (
    <li className="coach" style={{ "--tone": "var(--c-best)" } as React.CSSProperties}>
      <h3 className="coach-title">{weak.opening}</h3>
      <p className="coach-text">{weakText(weak)}</p>
      {line && (
        <a href={`/train#line=${line.id}`} className="btn btn-plain btn-small">
          Train a line: {line.name}
        </a>
      )}
    </li>
  );
}

/**
 * The engine on their newest games. The result stays on this page: the saved checks are about
 * your own play, and they go to your other devices.
 */
function Mistakes({ games }: { games: HabitGame[] }) {
  const [checked, setChecked] = useState<Checked[]>([]);
  const [run, setRun] = useState<number | null>(null); // 0..1
  const [failed, setFailed] = useState<string | null>(null);
  const stop = useRef<() => void>(() => {});
  useEffect(() => () => stop.current(), []);

  const check = async () => {
    const abort = new AbortController();
    let engines: Engine[] = [];
    stop.current = () => {
      abort.abort();
      engines.forEach((e) => e.terminate());
      stop.current = () => {};
      setRun(null);
    };
    setChecked([]);
    setFailed(null);
    setRun(0);
    try {
      engines = Array.from({ length: engineCount() }, () => new Engine());
      const batch = games.slice(0, CHECK).flatMap((game) => {
        try {
          return [{ game, parsed: toParsed(game) }];
        } catch {
          return []; // a damaged game shouldn't stop the others
        }
      });
      if (!batch.length) throw new Error("None of these games can be read.");
      await analyzeGames(
        batch.map((b) => b.parsed),
        { preset: "fast", lines: 1 },
        engines,
        {
          onProgress: (p) => setRun((r) => r !== null && p.total ? p.done / p.total : r),
          onGame: (i, review) => {
            const { game } = batch[i];
            setChecked((all) => [...all, checkGame(review, game.color, game.result, game.id)]);
          },
        },
        abort.signal,
      );
    } catch (err) {
      if (!abort.signal.aborted) setFailed(err instanceof Error ? err.message : String(err));
    }
    if (!abort.signal.aborted) stop.current();
  };

  const reasons = reasonRows(checked).filter((r) => r.why !== "quiet").slice(0, 4);
  return (
    <section>
      <h2>Where they go wrong</h2>
      {run !== null ? (
        <>
          <div className="progress" role="progressbar" aria-label="Checking their games" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(run * 100)}>
            <div className="progress-fill" style={{ width: `${run * 100}%` }} />
          </div>
          <button type="button" className="btn btn-plain" onClick={() => stop.current()}>
            Stop
          </button>
        </>
      ) : checked.length === 0 ? (
        <>
          <p>The engine can look through their last {Math.min(CHECK, games.length)} games for the mistakes they make most.</p>
          <button type="button" className="btn btn-plain" onClick={() => void check()}>
            Check their games
          </button>
        </>
      ) : null}
      {failed && (
        <p className="form-error" role="alert">
          The check stopped: {failed} Try again.
        </p>
      )}
      {checked.length > 0 && (
        <>
          <p>{phaseText(checked)}</p>
          {reasons.length > 0 && (
            <table className="habits-table">
              <caption>
                Their mistakes in {checked.length} {checked.length === 1 ? "game" : "games"}
              </caption>
              <thead>
                <tr>
                  <th scope="col">What happened</th>
                  <th scope="col">Times</th>
                </tr>
              </thead>
              <tbody>
                {reasons.map((r) => (
                  <tr key={r.why}>
                    <th scope="row">{THEIR_WHY[r.why]}</th>
                    <td>{r.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </section>
  );
}

const RESULT = { win: "You won", loss: "You lost", draw: "A draw" } as const;

function Met({ games, name }: { games: HabitGame[]; name: string }) {
  const t = tally(games);
  return (
    <section>
      <h2>Your games against {name}</h2>
      <p>
        {t.wins} won, {t.draws} drawn, {t.losses} lost.
      </p>
      <ul className="gamelist habits-slips">
        {games.slice(0, 5).map((g) => (
          <li key={g.id}>
            <a className="gamelist-item" href={boardUrl(g.startFen ?? START_FEN, sansOf(g))}>
              <span className="gamelist-players">
                <span>
                  {RESULT[g.result]} as {colorName(g.color)}
                </span>
                <span className="muted">
                  {g.opening}, {new Date(g.playedAt).toLocaleDateString()}
                </span>
              </span>
              <span className="muted">Open</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
