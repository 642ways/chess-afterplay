"use client";

import { useCallback, useEffect, useState } from "react";
import { PLANS, THEMES } from "@/data/plans";
import { mixed, nextUp, readSolved, SOLVED_KEY, type Plan, type Solved } from "@/lib/plans";
import { latest, readStored, writeStored } from "@/lib/stored";
import { useSynced } from "@/lib/sync-link";
import { PlanView } from "./PlanView";
import { PracticeTabs } from "./PracticeTabs";
import { Topbar } from "./Topbar";

const PATH = "/middlegame";

type View = { kind: "list" } | { kind: "play"; run: number; queue: Plan[]; at: number };

/**
 * The middlegame trainer. The address says what's open, so Back works:
 *   /middlegame          the themes
 *   /middlegame#p=<id>   one position (then the rest of its theme)
 *   /middlegame#missed   the positions you missed
 */
export function PlanTrainer() {
  const [view, setView] = useState<View>({ kind: "list" });
  const [solved, setSolved] = useState<Solved>({});

  useEffect(() => {
    const route = () => {
      const results = readSolved(readStored(SOLVED_KEY));
      setSolved(results);
      window.scrollTo(0, 0);
      const id = /^#p=(.+)$/.exec(location.hash)?.[1];
      const plan = PLANS.find((p) => p.id === id);
      if (!plan) {
        const queue = location.hash === "#missed" ? mixed(PLANS).filter((p) => results[p.id] === false) : [];
        setView(queue.length ? { kind: "play", run: Date.now(), queue, at: 0 } : { kind: "list" });
        return;
      }
      const rest = nextUp(PLANS.filter((p) => p.theme === plan.theme), results).filter((p) => p !== plan);
      setView({ kind: "play", run: Date.now(), queue: [plan, ...rest], at: 0 });
    };
    route();
    window.addEventListener("popstate", route);
    return () => window.removeEventListener("popstate", route);
  }, []);

  useSynced(useCallback(() => setSolved(readSolved(readStored(SOLVED_KEY))), []));

  const openList = () => {
    history.pushState(null, "", PATH);
    window.scrollTo(0, 0);
    setView({ kind: "list" });
  };

  const openQueue = (queue: Plan[]) => {
    history.pushState(null, "", `${PATH}#p=${queue[0].id}`);
    window.scrollTo(0, 0);
    setView({ kind: "play", run: Date.now(), queue, at: 0 });
  };

  const onResult = useCallback((id: string, firstTry: boolean) => {
    setSolved((s) => {
      const next = { ...latest(SOLVED_KEY, readSolved, s), [id]: firstTry };
      writeStored(SOLVED_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const current = view.kind === "play" ? view.queue[view.at] : undefined;

  return (
    <div className={`app ${view.kind === "play" ? "practicing" : ""}`}>
      <Topbar current="practice" onCurrent={openList} onClose={view.kind === "play" ? openList : undefined} closeLabel="All themes" />

      <main className="main">
        {view.kind === "list" && <ThemeList solved={solved} onOpen={openQueue} />}
        {view.kind === "play" && current && (
          <PlanView
            key={`${view.run}-${view.at}`}
            plan={current}
            position={{ at: view.at, total: view.queue.length }}
            onResult={onResult}
            onNext={
              view.at + 1 < view.queue.length
                ? () => {
                    // "#missed" stays: a reload then goes on with the ones that are left.
                    if (location.hash !== "#missed") history.replaceState(null, "", `${PATH}#p=${view.queue[view.at + 1].id}`);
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

/** To go through in this order, in any game. The later ones only matter once the earlier ones are answered. */
const QUESTIONS = [
  { ask: "What is attacked?", how: "Look at every check and capture, theirs first and then yours. If a piece can be taken, that comes first." },
  { ask: "What do they want next?", how: "Look at their last move and ask why they played it. If it hurts, stop it." },
  { ask: "Is my king safe?", how: "If not, castle or close the gap before you start anything else." },
  { ask: "Which of my pieces does the least?", how: "Give it a better square. When nothing is attacked, this is often the best thing to do." },
  { ask: "Which pawn can I push, and which of theirs is weak?", how: "A push in the center opens the game for your pieces. A pawn that no other pawn can protect is a target." },
];

function ThemeList({ solved, onOpen }: { solved: Solved; onOpen: (queue: Plan[]) => void }) {
  const found = PLANS.filter((p) => solved[p.id]).length;
  const tried = PLANS.filter((p) => solved[p.id] !== undefined).length;
  const all = found === PLANS.length;

  return (
    <div className="import trainer-list">
      <PracticeTabs current="/middlegame" />
      <h1 className="import-title">Know what to do next</h1>
      <p className="import-sub">
        The opening is over and nothing is attacked. Now what? Look at a real position, choose a plan, and see why one
        works better than the others.
      </p>

      <div className="card trainer-due">
        <p className="trainer-due-text">
          {tried === 0 ? `${PLANS.length} positions, all themes mixed` : `${found} of ${PLANS.length} found on the first try`}
        </p>
        <button type="button" className="btn btn-primary" onClick={() => onOpen(nextUp(mixed(PLANS), solved))}>
          {tried === 0 ? "Start" : all ? "Go through them again" : "Continue"}
        </button>
      </div>

      <details className="card plan-guide">
        <summary>Stuck in a game? Ask these five</summary>
        <ol>
          {QUESTIONS.map((q) => (
            <li key={q.ask}>
              <strong>{q.ask}</strong> {q.how}
            </li>
          ))}
        </ol>
      </details>

      <section aria-label="Themes">
        <h2 className="trainer-section">Or practice one theme</h2>
        <ul className="trainer-openings plan-themes">
          {THEMES.map((t) => {
            const plans = PLANS.filter((p) => p.theme === t.id);
            const done = plans.filter((p) => solved[p.id]).length;
            const any = plans.some((p) => solved[p.id] !== undefined);
            return (
              <li key={t.id}>
                <button type="button" className="gamelist-item" onClick={() => onOpen(nextUp(plans, solved))}>
                  <span className="gamelist-players">
                    <span className="trainer-name">{t.name}</span>
                    <span className="muted trainer-moves">{t.tip}</span>
                  </span>
                  <span className={`trainer-status ${done === plans.length ? "trainer-status-known" : ""}`}>
                    {any ? `${done} of ${plans.length}` : `${plans.length} positions`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <p className="fineprint">Positions you miss come back. Your results are saved in this browser only.</p>
    </div>
  );
}
