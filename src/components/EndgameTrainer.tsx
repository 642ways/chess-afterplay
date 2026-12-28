"use client";

import { useCallback, useEffect, useState } from "react";
import { ENDINGS, GROUPS } from "@/data/endings";
import { ENDINGS_KEY, type Ending } from "@/lib/endings";
import { nextUp, readSolved, type Solved } from "@/lib/plans";
import { latest, readStored, writeStored } from "@/lib/stored";
import { useSynced } from "@/lib/sync-link";
import { EndgameView } from "./EndgameView";
import { PracticeTabs } from "./PracticeTabs";
import { Topbar } from "./Topbar";

const PATH = "/endgame";

type View = { kind: "list" } | { kind: "play"; run: number; queue: Ending[]; at: number };

/**
 * The endgame trainer. The address says what's open, so Back works:
 *   /endgame          the list
 *   /endgame#e=<id>   one ending (then the ones after it)
 *   /endgame#missed   the endings that went wrong
 */
export function EndgameTrainer() {
  const [view, setView] = useState<View>({ kind: "list" });
  const [solved, setSolved] = useState<Solved>({});

  useEffect(() => {
    const route = () => {
      const results = readSolved(readStored(ENDINGS_KEY));
      setSolved(results);
      window.scrollTo(0, 0);
      const id = /^#e=(.+)$/.exec(location.hash)?.[1];
      const at = ENDINGS.findIndex((e) => e.id === id);
      const queue = at >= 0 ? ENDINGS.slice(at) : location.hash === "#missed" ? ENDINGS.filter((e) => results[e.id] === false) : [];
      setView(queue.length ? { kind: "play", run: Date.now(), queue, at: 0 } : { kind: "list" });
    };
    route();
    window.addEventListener("popstate", route);
    return () => window.removeEventListener("popstate", route);
  }, []);

  useSynced(useCallback(() => setSolved(readSolved(readStored(ENDINGS_KEY))), []));

  const openList = () => {
    history.pushState(null, "", PATH);
    window.scrollTo(0, 0);
    setView({ kind: "list" });
  };

  const openQueue = (queue: Ending[]) => {
    history.pushState(null, "", `${PATH}#e=${queue[0].id}`);
    window.scrollTo(0, 0);
    setView({ kind: "play", run: Date.now(), queue, at: 0 });
  };

  const onResult = useCallback((id: string, clean: boolean) => {
    setSolved((s) => {
      if (s[id] === clean) return s;
      const next = { ...latest(ENDINGS_KEY, readSolved, s), [id]: clean };
      writeStored(ENDINGS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const current = view.kind === "play" ? view.queue[view.at] : undefined;

  return (
    <div className={`app ${view.kind === "play" ? "practicing" : ""}`}>
      <Topbar current="practice" onCurrent={openList} onClose={view.kind === "play" ? openList : undefined} closeLabel="All endgames" />

      <main className="main">
        {view.kind === "list" && <EndingList solved={solved} onOpen={openQueue} />}
        {view.kind === "play" && current && (
          <EndgameView
            key={`${view.run}-${view.at}`}
            ending={current}
            known={!!solved[current.id]}
            onResult={onResult}
            onNext={
              view.at + 1 < view.queue.length
                ? () => {
                    // "#missed" stays: a reload then goes on with the ones that are left.
                    if (location.hash !== "#missed") history.replaceState(null, "", `${PATH}#e=${view.queue[view.at + 1].id}`);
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

function EndingList({ solved, onOpen }: { solved: Solved; onOpen: (queue: Ending[]) => void }) {
  const done = ENDINGS.filter((e) => solved[e.id]).length;
  const tried = ENDINGS.some((e) => solved[e.id] !== undefined);

  return (
    <div className="import trainer-list">
      <PracticeTabs current="/endgame" />
      <h1 className="import-title">Finish the game</h1>
      <p className="import-sub">
        Play the endgames that decide real games. The engine defends, and tells you right away when a move lets the win or
        the draw slip.
      </p>

      <div className="card trainer-due">
        <p className="trainer-due-text">{tried ? `${done} of ${ENDINGS.length} done without help` : `${ENDINGS.length} endgames to play out`}</p>
        <button type="button" className="btn btn-primary" onClick={() => onOpen(nextUp(ENDINGS, solved))}>
          {!tried ? "Start" : done === ENDINGS.length ? "Go through them again" : "Continue"}
        </button>
      </div>

      {GROUPS.map((g) => (
        <section key={g.id} aria-labelledby={`group-${g.id}`}>
          <h2 id={`group-${g.id}`} className="trainer-section">
            {g.name}
          </h2>
          <p className="muted endgame-tip">{g.tip}</p>
          <ul className="trainer-openings plan-themes">
            {ENDINGS.filter((e) => e.group === g.id).map((e) => (
              <li key={e.id}>
                <button type="button" className="gamelist-item" onClick={() => onOpen(ENDINGS.slice(ENDINGS.indexOf(e)))}>
                  <span className="gamelist-players">
                    <span className="trainer-name">{e.name}</span>
                    <span className="muted trainer-moves">{e.task}</span>
                  </span>
                  <span className={`trainer-status ${solved[e.id] ? "trainer-status-known" : ""}`}>
                    {solved[e.id] === undefined ? (e.goal === "win" ? "Win" : "Draw") : solved[e.id] ? "Done" : "Try again"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <p className="fineprint">An endgame is done when you finish it without a slip or a hint. Your results are saved in this browser only.</p>
    </div>
  );
}
