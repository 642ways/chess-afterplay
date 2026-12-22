"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { DEPTHS, type DepthPreset } from "@/lib/analyze";
import type { GameSummary } from "@/lib/import-types";
import { SAMPLE_PGN } from "@/lib/pgn";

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

export function ImportPanel({ onAnalyze, onBoard, error, resume }: Props) {
  const [source, setSource] = useState<Source>("pgn");
  const [pgn, setPgn] = useState("");
  const [preset, setPreset] = useState<DepthPreset>("standard");
  const ids = { pgn: useId(), user: useId(), depth: useId() };

  return (
    <div className="import">
      <h1 className="import-title">Review a chess game</h1>
      <p className="import-sub">
        Each move gets a grade (best, inaccuracy, blunder and so on) and each player gets an accuracy score.
        Stockfish runs in this browser tab, so you don&apos;t need an account.
      </p>

      {resume && (
        <button type="button" className="resume" onClick={resume.onResume}>
          <span className="resume-label">Open your last review</span>
          <span className="resume-title">{resume.title}</span>
        </button>
      )}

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

      <button type="button" className="resume board-entry" onClick={onBoard}>
        <span className="resume-label">Analysis board</span>
        <span className="resume-title">Set up any position or paste a FEN, and see the engine&apos;s best lines as you move.</span>
      </button>

      <Link href="/train" className="resume board-entry">
        <span className="resume-label">Opening trainer</span>
        <span className="resume-title">Learn opening lines, play them from memory, and see the plan for the middlegame.</span>
      </Link>

      <Link href="/middlegame" className="resume board-entry">
        <span className="resume-label">Middlegame trainer</span>
        <span className="resume-title">Look at a real position, choose a plan, and see why one works better than the others.</span>
      </Link>

      <Link href="/habits" className="resume board-entry">
        <span className="resume-label">Your habits</span>
        <span className="resume-title">Load your recent games and see which openings cost you points and where you slip most.</span>
      </Link>
    </div>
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
  | { kind: "done"; user: string; games: GameSummary[] };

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
      const body = (await res.json()) as { games?: GameSummary[]; error?: string };
      if (!res.ok || !body.games) throw new Error(body.error ?? `${site} didn't return any games.`);
      setState({ kind: "done", user: name, games: body.games });
    } catch (err) {
      setState({ kind: "error", message: err instanceof Error ? err.message : String(err) });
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

      {state.kind === "idle" && <p className="fineprint">Shows the 20 most recent standard games.</p>}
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
          {state.user} has no standard games in the last three months on {site}. Check the spelling, or paste a PGN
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
        </ul>
      )}
    </div>
  );
}
