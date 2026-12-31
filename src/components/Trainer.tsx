"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { LINES } from "@/data/training-lines";
import { gapsIn, gapTitle, type Gap } from "@/lib/gaps";
import { gamesAs } from "@/lib/opponents";
import { loadOpenings, openingName } from "@/lib/openings";
import { unpackGame } from "@/lib/share-codec";
import {
  dueLines,
  fenAt,
  matches,
  movesText,
  OWN_KEY,
  PROGRESS_KEY,
  readOwnLines,
  readProgress,
  readUserLine,
  record,
  sectionOf,
  statusText,
  type Progress,
  type TrainLine,
} from "@/lib/trainer";
import { latest, readStored, writeStored } from "@/lib/stored";
import { useSynced } from "@/lib/sync-link";
import type { Color } from "@/lib/types";
import { usePast } from "@/lib/use-past";
import { DrillView } from "./DrillView";
import { GapView } from "./GapView";
import { PracticeTabs } from "./PracticeTabs";
import { Topbar } from "./Topbar";

const TRAIN_PATH = "/train";
const REVIEW = "#review"; // stays in the address for the whole review, so a reload goes on with what is left

type View =
  | { kind: "list" }
  | { kind: "gap"; gaps: Gap[]; at: number }
  | { kind: "add"; name: string; moves: string }
  | { kind: "drill"; run: number; queue: string[]; at: number };

const save = (key: string, value: unknown) => writeStored(key, JSON.stringify(value));

const foldKey = (l: TrainLine) => `${l.side} ${l.opening}`;

/** The line and the ones after it in the same opening, so "Next line" stays on topic. */
function queueFrom(line: TrainLine, all: TrainLine[]): string[] {
  const group = all.filter((l) => l.opening === line.opening && l.side === line.side);
  return group.slice(group.indexOf(line)).map((l) => l.id);
}

/**
 * The opening trainer. The address says what's open, so Back works:
 *   /train            all lines
 *   /train#line=<id>  one line
 *   /train#review     the lines due for review
 *   /train#gap        a move your opponents play that your lines don't have; a reload goes to the list
 *   /train#add        a new line; #add=<code> brings moves over from the analysis board
 */
export function Trainer() {
  const [view, setView] = useState<View>({ kind: "list" });
  const [side, setSide] = useState<Color>("w");
  const [progress, setProgress] = useState<Progress>({});
  const [own, setOwn] = useState<TrainLine[]>([]);
  // Openings unfolded in the list, as "side opening". Kept here so the list comes back as you left it.
  const [open, setOpen] = useState<string[]>([]);
  const [now, setNow] = useState(0); // set in the browser; the server doesn't know when you'll look

  const all = useMemo(() => [...LINES, ...own], [own]);
  const past = usePast();
  // Your lines are the ones you trained and your own. Not while a drill is open: its result would change them.
  const listing = view.kind === "list";
  const gaps = useMemo(
    () => (listing && past?.length ? gapsIn(past, side, all.filter((l) => l.own || progress[l.id]), LINES) : []),
    [listing, past, side, all, progress],
  );
  const due = useMemo(() => dueLines(all, progress, now), [all, progress, now]);

  useEffect(() => {
    const route = async () => {
      const mine = readOwnLines(readStored(OWN_KEY));
      setOwn(mine);
      const saved = readProgress(readStored(PROGRESS_KEY));
      setProgress(saved);
      setNow(Date.now());
      window.scrollTo(0, 0);

      const [, what, arg] = /^#(line|add|review)(?:=(.+))?$/.exec(location.hash) ?? [];
      const lines = [...LINES, ...mine];
      const line = what === "line" ? lines.find((l) => l.id === arg) : undefined;
      if (line) {
        setSide(line.side);
        setOpen((o) => [...new Set([...o, foldKey(line)])]);
        setView({ kind: "drill", run: Date.now(), queue: queueFrom(line, lines), at: 0 });
      } else if (what === "add") {
        let sans: string[] = [];
        try {
          const g = arg ? unpackGame(arg) : undefined;
          if (g && !g.startFen) sans = g.sans;
        } catch {
          // A damaged link: start with an empty form.
        }
        setView({ kind: "add", name: await nameOf(sans), moves: movesText(sans) });
      } else {
        const queue = what === "review" ? dueLines(lines, saved, Date.now()).map((l) => l.id) : [];
        setView(queue.length ? { kind: "drill", run: Date.now(), queue, at: 0 } : { kind: "list" });
      }
    };
    void route();
    const onPop = () => void route();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useSynced(
    useCallback(() => {
      setOwn(readOwnLines(readStored(OWN_KEY)));
      setProgress(readProgress(readStored(PROGRESS_KEY)));
    }, []),
  );

  const openList = () => {
    history.pushState(null, "", TRAIN_PATH);
    window.scrollTo(0, 0);
    setNow(Date.now());
    setView({ kind: "list" });
  };

  const openQueue = (queue: string[], hash = `#line=${queue[0]}`) => {
    history.pushState(null, "", `${TRAIN_PATH}${hash}`);
    window.scrollTo(0, 0);
    setView({ kind: "drill", run: Date.now(), queue, at: 0 });
  };

  const openGap = (at: number, list = gaps) => {
    history[view.kind === "gap" ? "replaceState" : "pushState"](null, "", `${TRAIN_PATH}#gap`);
    window.scrollTo(0, 0);
    setView({ kind: "gap", gaps: list, at });
  };

  const openAdd = () => {
    history.pushState(null, "", `${TRAIN_PATH}#add`);
    window.scrollTo(0, 0);
    setView({ kind: "add", name: "", moves: "" });
  };

  const onResult = useCallback((id: string, clean: boolean) => {
    const at = Date.now();
    setNow(at);
    setProgress((p) => {
      const next = record(latest(PROGRESS_KEY, readProgress, p), id, clean, at);
      save(PROGRESS_KEY, next);
      return next;
    });
  }, []);

  const addLine = (line: TrainLine) => {
    const next = [...latest(OWN_KEY, readOwnLines, own), line];
    setOwn(next);
    save(OWN_KEY, next);
    setSide(line.side);
    setOpen((o) => [...new Set([...o, foldKey(line)])]);
    history.replaceState(null, "", `${TRAIN_PATH}#line=${line.id}`);
    window.scrollTo(0, 0);
    setView({ kind: "drill", run: Date.now(), queue: [line.id], at: 0 });
  };

  const removeLine = (id: string) => {
    const next = latest(OWN_KEY, readOwnLines, own).filter((l) => l.id !== id);
    setOwn(next);
    save(OWN_KEY, next);
    const { [id]: _gone, ...rest } = latest(PROGRESS_KEY, readProgress, progress);
    void _gone;
    setProgress(rest);
    save(PROGRESS_KEY, rest);
  };

  const current = view.kind === "drill" ? all.find((l) => l.id === view.queue[view.at]) : undefined;

  return (
    <div className={`app ${view.kind === "drill" || view.kind === "gap" ? "practicing" : ""}`}>
      <Topbar current="practice" onCurrent={openList} onClose={view.kind === "drill" || view.kind === "gap" ? openList : undefined} closeLabel="All lines" />

      <main className="main">
        {view.kind === "list" && (
          <LineList
            all={all}
            due={due}
            progress={progress}
            now={now}
            side={side}
            setSide={setSide}
            open={open}
            onFold={(key) => setOpen((o) => (o.includes(key) ? o.filter((k) => k !== key) : [...o, key]))}
            onOpen={(l) => openQueue(queueFrom(l, all))}
            onReview={() => openQueue(due.map((l) => l.id), REVIEW)}
            onAdd={openAdd}
            onRemove={removeLine}
            gaps={gaps}
            past={past && gamesAs(past, side).length}
            onGap={openGap}
          />
        )}
        {view.kind === "gap" && (
          <GapView
            key={view.at}
            gap={view.gaps[view.at]}
            position={{ at: view.at, total: view.gaps.length }}
            onPractice={addLine}
            onTrain={(l) => openQueue(queueFrom(l, all))}
            onNext={view.at + 1 < view.gaps.length ? () => openGap(view.at + 1, view.gaps) : undefined}
            onList={openList}
          />
        )}
        {view.kind === "add" && <AddLine name={view.name} moves={view.moves} onAdd={addLine} onCancel={openList} />}
        {view.kind === "drill" && current && (
          <DrillView
            key={`${view.run}-${view.at}`}
            line={current}
            all={all}
            entry={progress[current.id]}
            now={now}
            position={{ at: view.at, total: view.queue.length }}
            onResult={onResult}
            onNext={
              view.at + 1 < view.queue.length
                ? () => {
                    if (location.hash !== REVIEW) history.replaceState(null, "", `${TRAIN_PATH}#line=${view.queue[view.at + 1]}`);
                    window.scrollTo(0, 0);
                    setView({ ...view, at: view.at + 1 });
                  }
                : undefined
            }
            onList={openList}
          />
        )}
      </main>
    </div>
  );
}

/** A name for moves brought from the analysis board: the deepest opening they reach. */
async function nameOf(sans: string[]): Promise<string> {
  if (!sans.length) return "";
  try {
    await loadOpenings();
  } catch {
    return "";
  }
  for (let i = sans.length; i > 0; i--) {
    const name = openingName(fenAt(sans, i));
    if (name) return name;
  }
  return "";
}

interface ListProps {
  all: TrainLine[];
  due: TrainLine[];
  progress: Progress;
  now: number;
  side: Color;
  setSide: (c: Color) => void;
  open: string[];
  onFold: (key: string) => void;
  onOpen: (l: TrainLine) => void;
  onReview: () => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
  gaps: Gap[]; // for this side
  past?: number; // your saved games with this side; undefined while they load
  onGap: (at: number) => void;
}

const FEW = 4; // of the moves that aren't in your lines, before "Show all"

function LineList({ all, due, progress, now, side, setSide, open, onFold, onOpen, onReview, onAdd, onRemove, gaps, past, onGap }: ListProps) {
  const [removing, setRemoving] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [allGaps, setAllGaps] = useState(false);
  const practiced = all.some((l) => l.side === side && (l.own || progress[l.id]));
  const searching = query.trim() !== "";
  const found = all.filter((l) => matches(l, query));
  const other = found.filter((l) => l.side !== side).length;
  const isDue = new Set(due.map((l) => l.id));

  // Section -> opening -> lines, each in the order it first appears.
  const sections = new Map<string, Map<string, TrainLine[]>>();
  for (const l of found) {
    if (l.side !== side) continue;
    const openings = sections.get(sectionOf(l)) ?? new Map<string, TrainLine[]>();
    openings.set(l.opening, [...(openings.get(l.opening) ?? []), l]);
    sections.set(sectionOf(l), openings);
  }

  return (
    <div className="import trainer-list">
      <PracticeTabs current="/train" />
      <h1 className="import-title">Train your openings</h1>
      <p className="import-sub">
        Learn a line move by move, then play it from memory. Lines you know come back after a longer gap each time; lines you miss
        come back right away.
      </p>

      {due.length > 0 && (
        <div className="card trainer-due">
          <p className="trainer-due-text">
            {due.length === 1 ? "1 line is" : `${due.length} lines are`} ready to review
          </p>
          <button type="button" className="btn btn-primary" onClick={onReview}>
            Start the review
          </button>
        </div>
      )}

      <div className="segmented" role="group" aria-label="Which side you play">
        {(["w", "b"] as Color[]).map((c) => (
          <button key={c} type="button" aria-pressed={side === c} className="segmented-item" onClick={() => setSide(c)}>
            I play {c === "w" ? "White" : "Black"}
          </button>
        ))}
      </div>

      {gaps.length > 0 && (
        <section aria-labelledby="gaps-title">
          <h2 className="trainer-section" id="gaps-title">
            When they leave your lines
          </h2>
          <ul className="gamelist gaps">
            {gaps.slice(0, allGaps ? undefined : FEW).map((g, i) => (
              <li key={g.sans.join(" ")}>
                <button type="button" className="gamelist-item" onClick={() => onGap(i)}>
                  <span className="gamelist-players">
                    <span className="trainer-name">{gapTitle(g)}</span>
                    <span className="muted trainer-moves">{movesText(g.sans, 8)}</span>
                  </span>
                  <span className="trainer-status">
                    {g.games} games, {Math.round(g.score)}%
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="fineprint">
            {gaps.length > FEW && !allGaps && (
              <button type="button" className="btn btn-quiet btn-small gaps-more" onClick={() => setAllGaps(true)}>
                Show all {gaps.length}
              </button>
            )}
            From your {past!.toLocaleString("en-US")} games as {side === "w" ? "White" : "Black"}: what people play that {practiced ? "the lines you practice don't" : "the trainer's lines don't"} have, and your score. Select one for the best answer.
          </p>
        </section>
      )}

      <input
        type="search"
        className="input"
        aria-label="Search the lines"
        placeholder="Search: Sicilian, gambit, e4 c6…"
        autoComplete="off"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {searching && sections.size === 0 && (
        <p className="status" role="status">
          No lines for {side === "w" ? "White" : "Black"} match that search.
          {other > 0 && (
            <button type="button" className="btn btn-plain btn-small" onClick={() => setSide(side === "w" ? "b" : "w")}>
              Show {other} for {side === "w" ? "Black" : "White"}
            </button>
          )}
        </p>
      )}

      {[...sections].map(([section, openings]) => (
        <section key={section} aria-label={section}>
          <h2 className="trainer-section">{section}</h2>
          <div className="trainer-openings">
            {[...openings].map(([opening, lines]) => {
              const key = foldKey(lines[0]);
              const unfolded = searching || open.includes(key);
              const toReview = lines.filter((l) => isDue.has(l.id)).length;
              const trained = lines.filter((l) => progress[l.id]).length;
              return (
                <div key={opening}>
                  <h3 className="trainer-opening">
                    <button type="button" className="trainer-fold" aria-expanded={unfolded} disabled={searching} onClick={() => onFold(key)}>
                      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                        <path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      <span className="trainer-fold-name">{opening}</span>
                      <span className={`trainer-status ${toReview ? "trainer-status-due" : trained ? "trainer-status-known" : ""}`}>
                        {toReview
                          ? `${toReview} to review`
                          : trained
                            ? `${trained} of ${lines.length} started`
                            : `${lines.length} ${lines.length === 1 ? "line" : "lines"}`}
                      </span>
                    </button>
                  </h3>
                  {unfolded && (
                    <ul className="trainer-lines">
                      {lines.map((l) => (
                        <li key={l.id} className="trainer-row">
                          <button type="button" className="gamelist-item" onClick={() => onOpen(l)}>
                            <span className="gamelist-players">
                              <span className="trainer-name">{l.name}</span>
                              <span className="muted trainer-moves">{movesText(l.sans, 8)}</span>
                            </span>
                            <Status line={l} progress={progress} now={now} />
                          </button>
                          {l.own &&
                            (removing === l.id ? (
                              <span className="trainer-remove">
                                <button type="button" className="btn btn-plain btn-small" autoFocus onClick={() => onRemove(l.id)}>
                                  Delete
                                </button>
                                <button type="button" className="btn btn-quiet" onClick={() => setRemoving(null)}>
                                  Keep
                                </button>
                              </span>
                            ) : (
                              <button type="button" className="btn btn-quiet" aria-label={`Delete ${l.name}`} onClick={() => setRemoving(l.id)}>
                                Delete
                              </button>
                            ))}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <button type="button" className="own-line" onClick={onAdd}>
        <span className="trainer-name">Add your own line</span>
        <span className="muted">Type or paste the moves you want to remember. You can also send them over from the analysis board.</span>
      </button>
      {past === 0 && gaps.length === 0 && (
        <p className="fineprint">
          This page can also show where your real opponents leave your lines. Read your games on <Link href="/habits">Your habits</Link> first.
        </p>
      )}
      <p className="fineprint">Your progress and your own lines are saved in this browser only.</p>
    </div>
  );
}

function Status({ line, progress, now }: { line: TrainLine; progress: Progress; now: number }) {
  const entry = progress[line.id];
  const text = statusText(entry, now);
  return <span className={`trainer-status ${!entry ? "" : text === "Review now" ? "trainer-status-due" : "trainer-status-known"}`}>{text}</span>;
}

function AddLine({ name: name0, moves: moves0, onAdd, onCancel }: { name: string; moves: string; onAdd: (l: TrainLine) => void; onCancel: () => void }) {
  const [name, setName] = useState(name0);
  const [moves, setMoves] = useState(moves0);
  const [side, setSide] = useState<Color>("w");
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="import trainer-list">
      <h1 className="import-title">Add your own line</h1>
      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          const r = readUserLine(moves);
          if (!r.ok) {
            setError(r.error);
            return;
          }
          if (side === "b" && r.sans.length < 2) {
            setError("Add at least one move for Black, or choose White.");
            return;
          }
          onAdd({
            id: `own-${Date.now().toString(36)}`,
            opening: "Your lines",
            name: name.trim() || movesText(r.sans, 4),
            side,
            sans: r.sans,
            notes: {},
            plan: "",
            own: true,
          });
        }}
      >
        <div>
          <label htmlFor="line-moves" className="field-label">
            Moves
          </label>
          <textarea
            id="line-moves"
            className="textarea"
            rows={4}
            spellCheck={false}
            placeholder="1. e4 e5 2. Nf3 Nc6 3. Bc4"
            value={moves}
            onChange={(e) => setMoves(e.target.value)}
          />
          <p className="fineprint">From the starting position. Only the first 20 moves are kept.</p>
        </div>
        <div>
          <label htmlFor="line-name" className="field-label">
            Name (optional)
          </label>
          <input id="line-name" className="input" autoComplete="off" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="segmented" role="group" aria-label="Which side you play">
          {(["w", "b"] as Color[]).map((c) => (
            <button key={c} type="button" aria-pressed={side === c} className="segmented-item" onClick={() => setSide(c)}>
              I play {c === "w" ? "White" : "Black"}
            </button>
          ))}
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button type="submit" className="btn btn-primary" disabled={!moves.trim()}>
            Save and learn it
          </button>
          <button type="button" className="btn btn-plain" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
