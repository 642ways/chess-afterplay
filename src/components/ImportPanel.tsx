"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { DEPTHS, type DepthPreset } from "@/lib/analyze";
import { ENDINGS_KEY } from "@/lib/endings";
import type { GameSummary } from "@/lib/import-types";
import { readChecked } from "@/lib/habits";
import { CHECKED_KEY, newGames, playedGames, playerId, readPlayer, USER_KEY } from "@/lib/new-games";
import { SAMPLE_PGN } from "@/lib/pgn";
import { readSolved, SOLVED_KEY } from "@/lib/plans";
import { today, type Today } from "@/lib/today";
import { PROGRESS_KEY, readProgress } from "@/lib/trainer";

type Source = "pgn" | "chesscom" | "lichess";

const SOURCES: { id: Source; label: string }[] = [
  { id: "pgn", label: "Paste PGN" },
  { id: "chesscom", label: "chess.com" },
  { id: "lichess", label: "Lichess" },
];

interface Props {
  onAnalyze: (pgn: string, preset: DepthPreset) => void;
  onBoard: () => void;
  error?: string;
  resume?: { title: string; onResume: () => void };
}

/** The home page: what to do today, the form to review a game, and the practice tools. */
export function ImportPanel({ onAnalyze, onBoard, error, resume }: Props) {
  const [source, setSource] = useState<Source>("pgn");
  const [pgn, setPgn] = useState("");
  const [preset, setPreset] = useState<DepthPreset>("standard");
  const ids = { review: useId(), tools: useId(), pgn: useId(), user: useId(), depth: useId() };

  return (
    <div className="home">
      <div className="home-head">
        <h1 className="import-title">Get better at chess</h1>
        <p className="import-sub">
          Review your games, then practice what went wrong. The engine runs in your browser, so you don&apos;t need
          an account.
        </p>
      </div>

      <TodayCard />

      <section className="home-review" aria-labelledby={ids.review}>
        <h2 id={ids.review} className="home-title">
          Review a game
        </h2>
        <p className="muted home-text">Each move gets a grade, from best to blunder, and each player gets an accuracy score.</p>
        <div className="card">
        <div className="segmented" role="group" aria-label="Where the game comes from">
          {SOURCES.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={source === s.id}
              className="segmented-item"
              onClick={() => setSource(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>

        {source === "pgn" ? (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              onAnalyze(pgn, preset);
            }}
          >
            <label htmlFor={ids.pgn} className="field-label">
              PGN
            </label>
            <textarea
              id={ids.pgn}
              className="textarea"
              rows={7}
              spellCheck={false}
              placeholder={'[White "Your Name"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 ...'}
              value={pgn}
              onChange={(e) => setPgn(e.target.value)}
            />
            <DepthPicker id={ids.depth} preset={preset} setPreset={setPreset} />
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="actions">
              <button type="submit" className="btn btn-primary" disabled={!pgn.trim()}>
                Review this game
              </button>
              <button type="button" className="btn btn-plain" onClick={() => onAnalyze(SAMPLE_PGN, preset)}>
                Try Morphy&apos;s Opera Game (1858)
              </button>
            </div>
          </form>
        ) : (
          <SiteImport key={source} source={source} inputId={ids.user} onPick={(g) => onAnalyze(g.pgn, preset)}>
            <DepthPicker id={ids.depth} preset={preset} setPreset={setPreset} />
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
          </SiteImport>
        )}
      </div>

        {resume && (
          <button type="button" className="resume" onClick={resume.onResume}>
            <span className="resume-label">Open your last review</span>
            <span className="resume-title">{resume.title}</span>
          </button>
        )}
      </section>

      <section className="home-tools" aria-labelledby={ids.tools}>
        <h2 id={ids.tools} className="home-title">
          Practice and explore
        </h2>
        <ul className="gamelist home-list">
          <li>
            <Link href="/train" className="gamelist-item">
              <Tool name="Opening trainer" text="Learn opening lines and play them from memory." />
            </Link>
          </li>
          <li>
            <Link href="/middlegame" className="gamelist-item">
              <Tool name="Middlegame trainer" text="Choose a plan in a real position and see why it works." />
            </Link>
          </li>
          <li>
            <Link href="/endgame" className="gamelist-item">
              <Tool name="Endgame trainer" text="Win won positions and save drawn ones against the engine." />
            </Link>
          </li>
          <li>
            <Link href="/habits" className="gamelist-item">
              <Tool name="Your habits" text="See what keeps going wrong across your recent games." />
            </Link>
          </li>
          <li>
            <button type="button" className="gamelist-item" onClick={onBoard}>
              <Tool name="Analysis board" text="Set up any position and see the engine's best lines." />
            </button>
          </li>
        </ul>
      </section>
    </div>
  );
}

const Tool = ({ name, text }: { name: string; text: string }) => (
  <span className="gamelist-players">
    <span className="trainer-name">{name}</span>
    <span className="muted home-tool-text">{text}</span>
  </span>
);

/** Reviews that are due, from results saved in this browser. Nothing for a first visit. */
const RECENT_KEY = "afterplay:recent-games";
const RECENT_FOR = 10 * 60 * 1000; // ask the game site at most every ten minutes

/** How many games the habits page's player has played since the last check. */
async function countNewGames(): Promise<number> {
  const player = readPlayer(localStorage.getItem(USER_KEY));
  const checked = readChecked(localStorage.getItem(CHECKED_KEY));
  if (!player || !checked.length) return 0;
  const who = playerId(player);
  const saved = JSON.parse(sessionStorage.getItem(RECENT_KEY) ?? "null") as { who: string; at: number; games: ReturnType<typeof playedGames> } | null;
  let games = saved?.who === who && Date.now() - saved.at < RECENT_FOR ? saved.games : null;
  if (!games) {
    const res = await fetch(`/api/games?source=${player.source}&user=${encodeURIComponent(player.name)}`);
    const body = (await res.json()) as { games?: GameSummary[] };
    if (!body.games) return 0;
    games = playedGames(body.games, player.name);
    sessionStorage.setItem(RECENT_KEY, JSON.stringify({ who, at: Date.now(), games }));
  }
  return newGames(games, checked, who).length;
}

function TodayCard() {
  const [plan, setPlan] = useState<Today | null>(null);

  useEffect(() => {
    let gone = false;
    let fresh = 0;
    const show = () =>
      setPlan(today(readProgress(localStorage.getItem(PROGRESS_KEY)), readSolved(localStorage.getItem(SOLVED_KEY)), Date.now(), fresh, readSolved(localStorage.getItem(ENDINGS_KEY))));
    const read = async () => {
      try {
        show(); // the training right away, the games once the site answers
        fresh = await countNewGames();
        if (!gone) show();
      } catch {
        // Storage blocked, or the game site didn't answer: show what there is.
      }
    };
    void read();
    // Coming back to this tab after training in another one, or the next day.
    window.addEventListener("focus", read);
    return () => {
      gone = true;
      window.removeEventListener("focus", read);
    };
  }, []);

  if (!plan) return null;
  return (
    <section className="home-today" aria-label="Today">
      <h2 className="home-title">Today</h2>
      {plan.note && <p className="muted home-text">{plan.note}</p>}
      {plan.tasks.length > 0 && (
        <ul className="gamelist home-list">
          {plan.tasks.map((t) => (
            <li key={t.id}>
              {/* A full page load: the page reads what to open from the address. */}
              <a href={t.href} className="gamelist-item">
                <span className="trainer-name">{t.title}</span>
                <span className="home-go">Start</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function DepthPicker({ id, preset, setPreset }: { id: string; preset: DepthPreset; setPreset: (p: DepthPreset) => void }) {
  return (
    <fieldset className="depth">
      <legend id={id} className="field-label">
        Engine depth
      </legend>
      <div className="segmented segmented-small" role="radiogroup" aria-labelledby={id}>
        {(Object.keys(DEPTHS) as DepthPreset[]).map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={preset === p}
            className="segmented-item"
            onClick={() => setPreset(p)}
          >
            {DEPTHS[p].label} <span className="segmented-hint">depth {DEPTHS[p].depth}</span>
          </button>
        ))}
      </div>
      <p className="fineprint">Deeper finds more but takes longer. Standard suits most games.</p>
    </fieldset>
  );
}

type FetchState =
  | { kind: "idle" }
  | { kind: "loading"; user: string }
  | { kind: "error"; message: string }
  | { kind: "done"; user: string; games: GameSummary[]; next: string | null; more?: "loading" | "failed" }; // next: where the older games start

function SiteImport({
  source,
  inputId,
  onPick,
  children,
}: {
  source: "chesscom" | "lichess";
  inputId: string;
  onPick: (g: GameSummary) => void;
  children: React.ReactNode;
}) {
  const [user, setUser] = useState("");
  const [state, setState] = useState<FetchState>({ kind: "idle" });
  const site = source === "chesscom" ? "chess.com" : "Lichess";

  const find = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = user.trim();
    if (!name) return;
    setState({ kind: "loading", user: name });
    try {
      const res = await fetch(`/api/games?source=${source}&user=${encodeURIComponent(name)}`);
      const body = (await res.json()) as { games?: GameSummary[]; next?: string | null; error?: string };
      if (!res.ok || !body.games) throw new Error(body.error ?? `${site} didn't return any games.`);
      setState({ kind: "done", user: name, games: body.games, next: body.next ?? null });
    } catch (err) {
      setState({ kind: "error", message: err instanceof Error ? err.message : String(err) });
    }
  };

  const older = async () => {
    if (state.kind !== "done" || !state.next) return;
    const list = state; // a new search in the meantime makes another one
    const update = (next: FetchState) => setState((now) => (now.kind === "done" && now.games === list.games ? next : now));
    update({ ...list, more: "loading" });
    try {
      const res = await fetch(`/api/games?source=${source}&user=${encodeURIComponent(list.user)}&before=${encodeURIComponent(state.next)}`);
      const body = (await res.json()) as { games?: GameSummary[]; next?: string | null };
      if (!res.ok || !body.games) throw new Error();
      update({ ...list, games: [...list.games, ...body.games], next: body.next ?? null, more: undefined });
    } catch {
      update({ ...list, more: "failed" });
    }
  };

  return (
    <div className="stack">
      <form className="stack" onSubmit={find}>
        <label htmlFor={inputId} className="field-label">
          {site} username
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
            {state.kind === "loading" ? "Loading…" : "Find games"}
          </button>
        </div>
      </form>

      {children}

      {state.kind === "idle" && <p className="fineprint">Shows your newest standard games first, 20 at a time.</p>}
      {state.kind === "loading" && (
        <p className="status" role="status">
          <span className="spinner" aria-hidden="true" /> Fetching recent games for {state.user} from {site}.
        </p>
      )}
      {state.kind === "error" && (
        <p className="form-error" role="alert">
          {state.message}
        </p>
      )}
      {state.kind === "done" && state.games.length === 0 && (
        <p className="status" role="status">
          {state.user} has no standard games on {site}. Check the spelling, or paste a PGN
          instead.
        </p>
      )}
      {state.kind === "done" && state.games.length > 0 && (
        <ul className="gamelist" aria-label={`Recent games for ${state.user}`}>
          {state.games.map((g) => (
            <li key={g.id}>
              <button type="button" className="gamelist-item" onClick={() => onPick(g)}>
                <span className="gamelist-players">
                  <span>
                    {g.white} {g.whiteRating ? <span className="muted">({g.whiteRating})</span> : null}
                  </span>
                  <span>
                    {g.black} {g.blackRating ? <span className="muted">({g.blackRating})</span> : null}
                  </span>
                </span>
                <span className="gamelist-meta">
                  <span className="gamelist-result">{g.result}</span>
                  <span className="muted">
                    {g.timeClass} · {new Date(g.playedAt).toLocaleDateString()}
                  </span>
                </span>
              </button>
            </li>
          ))}
          {state.next && (
            <li className="gamelist-more">
              <button type="button" className="btn btn-plain" onClick={older} disabled={state.more === "loading"}>
                {state.more === "loading" ? "Loading…" : "Show older games"}
              </button>
              {state.more === "failed" && (
                <span className="form-error" role="alert">
                  They didn&apos;t load. Try again in a minute.
                </span>
              )}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
