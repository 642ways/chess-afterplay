"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { DEPTHS, type DepthPreset } from "@/lib/analyze";
import { ENDINGS_KEY } from "@/lib/endings";
import type { GameSummary } from "@/lib/import-types";
import { readChecked } from "@/lib/habits";
import { CHECKED_KEY, newGames, playedGames, playerId, readPlayer, USER_KEY } from "@/lib/new-games";
import { GAME_KEY, readGame } from "@/lib/bot-game";
import { dayName, fromYourSide, ME_KEY, readMe } from "@/lib/me";
import { SAMPLE_PGN } from "@/lib/pgn";
import { readSolved, SOLVED_KEY } from "@/lib/plans";
import { gameStamp } from "@/lib/saved-reviews";
import { accuracyText } from "@/lib/score";
import { writeStored } from "@/lib/stored";
import { SYNCED } from "@/lib/sync-link";
import { today, type Today } from "@/lib/today";
import { PROGRESS_KEY, readProgress } from "@/lib/trainer";
import type { GameReview } from "@/lib/types";

type Source = "pgn" | "chesscom" | "lichess";

const SOURCES: { id: Source; label: string }[] = [
  { id: "chesscom", label: "chess.com" },
  { id: "lichess", label: "Lichess" },
  { id: "pgn", label: "Paste PGN" },
];

interface Props {
  onAnalyze: (pgn: string, preset: DepthPreset) => void;
  onBoard: () => void;
  error?: string;
  reviews: GameReview[]; // kept in this browser, newest first
  onOpen: (review: GameReview) => void;
}

const DEPTH_KEY = "afterplay:depth";

/** One request per list a minute: Today and the list of games ask for the same one. */
const asked = new Map<string, { at: number; answer: Promise<GameList> }>();

interface GameList {
  games: GameSummary[];
  next: string | null; // where the older games start
  at: number; // when this was asked, for "Today" and "Yesterday"
}

function fetchGames(source: string, user: string, before?: string, tries = 3): Promise<GameList> {
  const url = `/api/games?source=${source}&user=${encodeURIComponent(user)}${before ? `&before=${encodeURIComponent(before)}` : ""}`;
  const known = asked.get(url);
  if (known && Date.now() - known.at < 60_000) return known.answer;
  const answer = (async () => {
    const res = await fetch(url).catch(() => null);
    if (!res) throw new Error("The games didn't load. Check your connection.");
    const body = (await res.json().catch(() => null)) as { games?: GameSummary[]; next?: string | null; error?: string } | null;
    if (!res.ok || !body?.games) throw new Error(body?.error ?? "The site didn't return any games. Try again in a minute.");
    // A month can have nothing but variants: look a little further back.
    if (!body.games.length && body.next && tries > 0) return fetchGames(source, user, body.next, tries - 1);
    return { games: body.games, next: body.next ?? null, at: Date.now() };
  })();
  asked.set(url, { at: Date.now(), answer });
  answer.catch(() => asked.delete(url));
  return answer;
}

/** The home page: what to do today, the form to review a game, and the practice tools. */
export function ImportPanel({ onAnalyze, onBoard, error, reviews, onOpen }: Props) {
  const [source, setSource] = useState<Source>("chesscom");
  const [pgn, setPgn] = useState("");
  const [preset, setPreset] = useState<DepthPreset>("standard");
  const [allReviews, setAllReviews] = useState(false);
  const ids = { review: useId(), tools: useId(), pgn: useId(), user: useId(), depth: useId() };

  // Start where you left off: your site, and how deep the engine looks.
  useEffect(() => {
    try {
      const me = readMe(localStorage.getItem(ME_KEY), localStorage.getItem(USER_KEY));
      const depth = localStorage.getItem(DEPTH_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading browser storage once on mount
      if (me) setSource(me.source);
      if (depth && Object.hasOwn(DEPTHS, depth)) setPreset(depth as DepthPreset);
    } catch {
      // Storage blocked: the usual start.
    }
  }, []);

  const choosePreset = (p: DepthPreset) => {
    setPreset(p);
    try {
      localStorage.setItem(DEPTH_KEY, p);
    } catch {
      // Only for this visit, then.
    }
  };
  const sample = () => onAnalyze(SAMPLE_PGN, preset);
  const problem = error && (
    <p className="form-error" role="alert">
      {error}
    </p>
  );

  return (
    <div className="home">
      <div className="home-head">
        <h1 className="import-title">Get better at chess</h1>
        <p className="import-sub">
          Review your games, then practice what went wrong. Free, with no account.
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
            <p className="fineprint">A PGN is a game written out as text. You can copy it from a finished game on chess.com or Lichess.</p>
            <DepthPicker id={ids.depth} preset={preset} setPreset={choosePreset} />
            {problem}
            <div className="actions">
              <button type="submit" className="btn btn-primary" disabled={!pgn.trim()}>
                Review this game
              </button>
              <button type="button" className="btn btn-plain" onClick={sample}>
                Try a famous game
              </button>
            </div>
          </form>
        ) : (
          <SiteImport
            key={source}
            source={source}
            inputId={ids.user}
            reviewed={new Set(reviews.map((r) => gameStamp(r.game.headers)))}
            onPick={(g) => onAnalyze(g.pgn, preset)}
            onSample={sample}
          >
            <DepthPicker id={ids.depth} preset={preset} setPreset={choosePreset} />
            {problem}
          </SiteImport>
        )}
      </div>

        {reviews.length > 0 && (
          <>
            <h3 className="home-subtitle">Recent reviews</h3>
            <ul className="gamelist home-list">
              {reviews.slice(0, allReviews ? undefined : 3).map((r, i) => (
                <li key={i}>
                  <button type="button" className="gamelist-item" onClick={() => onOpen(r)}>
                    <span className="gamelist-players">
                      <span className="trainer-name">
                        {r.game.white} vs {r.game.black}
                      </span>
                      {r.opening && <span className="muted home-tool-text">{r.opening}</span>}
                    </span>
                    <span className="gamelist-meta">
                      <span className="gamelist-result">
                        {accuracyText(r, "w")} · {accuracyText(r, "b")}
                      </span>
                      <span className="muted">accuracy</span>
                    </span>
                  </button>
                </li>
              ))}
              {!allReviews && reviews.length > 3 && (
                <li className="gamelist-more">
                  <button type="button" className="btn btn-plain" onClick={() => setAllReviews(true)}>
                    Show all {reviews.length}
                  </button>
                </li>
              )}
            </ul>
          </>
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
            <Link href="/play" className="gamelist-item">
              <Tool name="Play a bot" text="Choose its rating, play, then review the game." />
            </Link>
          </li>
          <li>
            <Link href="/prepare" className="gamelist-item">
              <Tool name="Prepare for an opponent" text="See what someone opens with and where they go wrong." />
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
    games = playedGames((await fetchGames(player.source, player.name)).games, player.name);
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
      setPlan(today(readProgress(localStorage.getItem(PROGRESS_KEY)), readSolved(localStorage.getItem(SOLVED_KEY)), Date.now(), fresh, readSolved(localStorage.getItem(ENDINGS_KEY)), readGame(localStorage.getItem(GAME_KEY))));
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
    window.addEventListener(SYNCED, read); // or on another device
    return () => {
      gone = true;
      window.removeEventListener("focus", read);
      window.removeEventListener(SYNCED, read);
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
                <span className="home-go">{t.id === "game" ? "Continue" : "Start"}</span>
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
    <div className="depth">
      <span id={id} className="field-label">
        How deep to look
      </span>
      <div className="segmented segmented-small" role="group" aria-labelledby={id}>
        {(Object.keys(DEPTHS) as DepthPreset[]).map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={preset === p}
            className="segmented-item"
            title={`The engine looks ${DEPTHS[p].depth} moves deep. Deeper finds more but takes longer.`}
            onClick={() => setPreset(p)}
          >
            {DEPTHS[p].label}
          </button>
        ))}
      </div>
    </div>
  );
}

type FetchState =
  | { kind: "idle" }
  | { kind: "loading"; user: string }
  | { kind: "error"; message: string }
  | ({ kind: "done"; user: string; more?: "loading" | "failed" } & GameList);

const FIRST = 6; // games shown before "Show more games"

function SiteImport({
  source,
  inputId,
  reviewed,
  onPick,
  onSample,
  children,
}: {
  source: "chesscom" | "lichess";
  inputId: string;
  reviewed: Set<string | null>; // stamps of the games already reviewed here
  onPick: (g: GameSummary) => void;
  onSample: () => void;
  children: React.ReactNode;
}) {
  const [user, setUser] = useState("");
  const [state, setState] = useState<FetchState>({ kind: "idle" });
  const [all, setAll] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const site = source === "chesscom" ? "chess.com" : "Lichess";

  const load = useCallback(
    async (name: string) => {
      setUser(name);
      setAll(false);
      setState({ kind: "loading", user: name });
      const mine = (now: FetchState) => now.kind === "loading" && now.user === name; // else you changed player meanwhile
      try {
        const list = await fetchGames(source, name);
        setState((now) => (mine(now) ? { kind: "done", user: name, ...list } : now));
        // Next time, start with this player.
        if (list.games.length) writeStored(ME_KEY, `${source}:${name}`);
      } catch (err) {
        setState((now) => (mine(now) ? { kind: "error", message: err instanceof Error ? err.message : String(err) } : now));
      }
    },
    [source],
  );

  useEffect(() => {
    try {
      const me = readMe(localStorage.getItem(ME_KEY), localStorage.getItem(USER_KEY));
      if (me?.source === source) void load(me.name);
    } catch {
      // Storage blocked: type the name.
    }
  }, [source, load]);

  // Back from playing: look for the game you just finished.
  useEffect(() => {
    if (state.kind !== "done" || all) return;
    const list = state;
    const look = async () => {
      if (document.visibilityState !== "visible") return;
      const fresh = await fetchGames(source, list.user).catch(() => null);
      if (fresh && fresh.games[0]?.id !== list.games[0]?.id) setState((now) => (now === list ? { ...list, ...fresh } : now));
    };
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, [state, all, source]);

  const older = async () => {
    if (state.kind !== "done") return;
    if (!all) return setAll(true);
    if (!state.next) return;
    const list = state; // a new search in the meantime makes another one
    const update = (next: FetchState) => setState((now) => (now.kind === "done" && now.games === list.games ? next : now));
    update({ ...list, more: "loading" });
    try {
      const more = await fetchGames(source, list.user, state.next);
      update({ ...list, games: [...list.games, ...more.games], next: more.next, more: undefined });
    } catch {
      update({ ...list, more: "failed" });
    }
  };

  const change = () => {
    setState({ kind: "idle" });
    setUser("");
    requestAnimationFrame(() => input.current?.focus());
  };

  const known = state.kind === "loading" || state.kind === "done" ? state.user : null;
  return (
    <div className="stack">
      {known !== null ? (
        <div className="who">
          <h3 className="who-name">Games by {known}</h3>
          <button type="button" className="btn btn-quiet" onClick={change}>
            Change player
          </button>
        </div>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (user.trim()) void load(user.trim());
          }}
        >
          <label htmlFor={inputId} className="field-label">
            Your {site} username
          </label>
          <div className="inline">
            <input
              ref={input}
              id={inputId}
              className="input"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="username"
              value={user}
              onChange={(e) => setUser(e.target.value)}
            />
            <button type="submit" className="btn btn-primary" disabled={!user.trim()}>
              Find games
            </button>
          </div>
        </form>
      )}

      {state.kind === "error" && (
        <p className="form-error" role="alert">
          {state.message}
        </p>
      )}
      {state.kind === "idle" && (
        <p className="muted home-text">
          No game of your own yet?{" "}
          <button type="button" className="link-btn" onClick={onSample}>
            Try a famous one
          </button>
        </p>
      )}

      {children}

      {state.kind === "loading" && (
        <p className="status who-loading" role="status">
          <span className="spinner" aria-hidden="true" /> Getting the newest games from {site}.
        </p>
      )}
      {state.kind === "done" && state.games.length === 0 && (
        <p className="status" role="status">
          {state.user} has no standard games on {site}. Check the spelling, or paste a PGN
          instead.
        </p>
      )}
      {state.kind === "done" && state.games.length > 0 && (
        <ul className="gamelist gamelist-whole" aria-label={`Recent games by ${state.user}`}>
          {state.games.slice(0, all ? undefined : FIRST).map((g) => (
            <li key={g.id}>
              <GameRow game={g} name={state.user} now={state.at} reviewed={reviewed.has(gameStamp(g.pgn) ?? "")} onPick={() => onPick(g)} />
            </li>
          ))}
          {(state.next || (!all && state.games.length > FIRST)) && (
            <li className="gamelist-more">
              <button type="button" className="btn btn-plain" onClick={older} disabled={state.more === "loading"}>
                {state.more === "loading" ? "Loading…" : "Show more games"}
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

/** One game, from the player's side: who they played, with which color, and how it went. */
function GameRow({ game: g, name, now, reviewed, onPick }: { game: GameSummary; name: string; now: number; reviewed: boolean; onPick: () => void }) {
  const you = fromYourSide(g, name);
  return (
    <button type="button" className="gamelist-item" onClick={onPick}>
      <span className="gamelist-players">
        <span className="gamelist-opponent">
          {you && <span className={`player-swatch player-swatch-${you.color}`} role="img" aria-label={you.color === "w" ? "White against" : "Black against"} />}
          <span>
            {you ? you.opponent : `${g.white} vs ${g.black}`} {you?.rating ? <span className="muted">({you.rating})</span> : null}
          </span>
        </span>
        <span className="muted home-tool-text">
          {g.timeClass}, {dayName(g.playedAt, now)}
        </span>
      </span>
      <span className="gamelist-meta">
        <span className={`gamelist-result ${you ? `outcome-${you.outcome.toLowerCase()}` : ""}`}>{you ? you.outcome : g.result}</span>
        {reviewed && <span className="muted">Reviewed</span>}
      </span>
    </button>
  );
}
