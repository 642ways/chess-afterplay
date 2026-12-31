import { useMemo, useState } from "react";
import { adviceFor, type Advice } from "@/lib/advice";
import { terminalScore } from "@/lib/analyze";
import { dangersIn, type Dangers } from "@/lib/danger";
import { finishedEval, useLiveEval, type LiveEval, type LiveOptions } from "@/lib/live-eval";
import { colorName } from "@/lib/score";
import { passTurn, threatOf, type Threat } from "@/lib/threat";
import type { Color, GameMove, PositionEval } from "@/lib/types";
import { moveIn, whyNot, type WhyNot } from "@/lib/why-not";

import { BoardText, useNotes } from "./BoardNotes";

/** Quick: a threat is something you'd see over the board, not at the end of a deep search. */
const LOOK: LiveOptions = { multiPv: 1, depth: 16, maxMs: 4000 };
const SURE = 12; // the depth from which the answer is worth showing
/** For a plan: a few good moves first, then what the other side threatens. */
const MOVES: LiveOptions = { multiPv: 4, depth: 14, maxMs: 5000 };
const DANGER: LiveOptions = { multiPv: 1, depth: 14, maxMs: 2500 };

/** For "Why not?", when the page hasn't looked at the positions around the move itself. */
const WHY: LiveOptions = { multiPv: 1, depth: 16, maxMs: 3000 };
const WHY_SURE = 14; // the depth from which another search of the page is good enough

type Question = "danger" | "threat" | "plan" | "why";

/** The move you tried last, for "Why not?". before and after: what the page already knows about the positions around it. */
export interface Tried {
  fen: string; // before the move
  uci: string;
  prev?: { fen: string; uci: string } | GameMove; // the move before it
  before?: PositionEval;
  after?: PositionEval;
}

export interface BoardHelpState {
  fen: string | null; // the position the answers are about
  open: Question | null;
  toggle: (q: Question) => void;
  show: (fen: string, q: Question) => void; // open it for a position the board is about to show
  danger: Dangers | null; // null while it isn't asked for
  threat: Threat | null; // null while the engine looks
  advice: Advice | null; // the same
  tried: { san: string; fen: string } | null; // the move "Why not?" is about, and the position before it
  why: WhyNot | null; // null while the engine looks
  over: boolean; // the game has ended here, so there is no threat and no plan
  picked: number; // the idea whose arrow is on the board
  pick: (i: number) => void;
  failed: boolean;
}

const plans = new Map<string, Advice | null>(); // worked out once for each position

/** The plan for a position, once the engine has looked at it (see usePlanSearch). Undefined until then. */
function planAt(fen: string): Advice | null | undefined {
  if (plans.has(fen)) return plans.get(fen);
  const moves = finishedEval(fen, MOVES);
  const passed = passTurn(fen);
  const danger = passed ? finishedEval(passed, DANGER) : undefined;
  if (!moves || (passed && !danger && !terminalScore(passed))) return undefined;
  const lines = moves.lines.map((l) => ({ ...l, depth: moves.depth }));
  const advice = adviceFor(fen, lines, passed ? threatOf(fen, danger && engineLine(danger)) : null);
  plans.set(fen, advice);
  return advice;
}

/** What to search next for a plan: the good moves, then what the other side threatens. */
const planSearch = (fen: string): [string | null, LiveOptions] => (finishedEval(fen, MOVES) ? [passTurn(fen), DANGER] : [fen, MOVES]);

/** The first of these positions with a plan that `fits`, looked at one by one. Null while the engine looks, undefined when there is none. */
export function useFirstPlan(fens: string[], fits: (a: Advice | null) => boolean): { found: { index: number; advice: Advice } | null | undefined; failed: boolean } {
  const index = fens.findIndex((fen) => {
    const a = planAt(fen);
    return a === undefined || fits(a);
  });
  const advice = index < 0 ? null : planAt(fens[index]);
  const [want, opts] = index >= 0 && advice === undefined ? planSearch(fens[index]) : [null, MOVES];
  const { failed } = useLiveEval(want, opts);
  return { found: index < 0 ? undefined : advice ? { index, advice } : null, failed };
}

const engineLine = (r: LiveEval) => ({ score: r.score, pv: r.pv, depth: r.depth });

/** A search as a position of a review; undefined until it is deep enough to say something about a move. */
export const evalOf = (r: LiveEval | null | undefined): PositionEval | undefined =>
  r && (r.done || r.depth >= WHY_SURE) ? { fen: r.fen, score: r.score, lines: r.pv.length ? [engineLine(r)] : [] } : undefined;

const whys = new Map<string, WhyNot>(); // the first answer stays: it doesn't change while the engine looks deeper

/** What goes wrong with the move, or the position to look at first. */
function whyAt(t: Tried): WhyNot | string {
  const key = `${t.fen} ${t.uci}`;
  const known = whys.get(key);
  if (known) return known;
  const next = moveIn(t.fen, t.uci)!.fenAfter;
  const over = terminalScore(next);
  const before = t.before ?? evalOf(finishedEval(t.fen, WHY));
  const after = over ? { fen: next, score: over, lines: [] } : (t.after ?? evalOf(finishedEval(next, WHY)));
  if (!before) return t.fen;
  if (!after) return next;
  const answer = whyNot(t.uci, before, after, t.prev && ("san" in t.prev ? t.prev : moveIn(t.prev.fen, t.prev.uci)));
  whys.set(key, answer);
  return answer;
}

/**
 * "Pieces in danger", "What's the threat?" and "What's my plan?" for the position shown. They answer for that
 * position only: after a move they hide again, so you can think for yourself first.
 * One engine serves them, since only one is open at a time.
 * tried: the move that led to this position, where the page lets you try moves.
 */
export function useBoardHelp(fen: string | null, you?: Color | null, tried?: Tried | null): BoardHelpState {
  const [asked, setAsked] = useState<{ fen: string; q: Question; picked: number } | null>(null);
  const now = fen && asked?.fen === fen ? asked : null;
  const open = now?.q ?? null;
  const passed = useMemo(() => (open && fen ? passTurn(fen) : null), [open, fen]);

  const triedMove = useMemo(() => (tried ? moveIn(tried.fen, tried.uci) : undefined), [tried]);
  const why = open === "why" && tried ? whyAt(tried) : null;
  const [want, opts] = open === "threat" ? [passed, LOOK] : open === "plan" && fen ? planSearch(fen) : typeof why === "string" ? [why, WHY] : [null, LOOK];
  const { result, failed } = useLiveEval(want, opts);

  const danger = useMemo(() => (open === "danger" && fen ? dangersIn(fen, you) : null), [open, fen, you]);
  const threat = useMemo(() => {
    if (open !== "threat" || !fen) return null;
    if (!passed) return threatOf(fen, undefined); // in check, or the game is over
    if (!result || (!result.done && result.depth < SURE)) return null;
    return threatOf(fen, engineLine(result));
  }, [open, fen, passed, result]);

  const advice = (open === "plan" && fen && planAt(fen)) || null;

  return {
    fen,
    open,
    toggle: (q) => setAsked(open === q || !fen || (q === "why" && !tried) ? null : { fen, q, picked: 0 }),
    show: (at, q) => setAsked({ fen: at, q, picked: 0 }),
    danger,
    threat,
    advice,
    tried: triedMove ? { san: triedMove.san, fen: triedMove.fenBefore } : null,
    why: typeof why === "string" ? null : why,
    over: open === "threat" ? !passed && !threat : open === "plan" && result?.score.kind === "over",
    picked: now?.picked ?? 0,
    pick: (picked) => setAsked((a) => a && { ...a, picked }),
    failed,
  };
}

/** The other side's move to show on the board: its threat, or its answer to the move you tried. */
export const theirArrow = (s: BoardHelpState | undefined) => s?.threat?.move ?? s?.why?.reply;

/** The move of the plan to show on the board, while the plan is open. */
export const planArrow = (s: BoardHelpState | undefined) => (s?.open === "plan" ? s.advice?.ideas[s.picked]?.move : undefined);

/** The pieces to mark on the board, while those are open. */
export const inDanger = (s: BoardHelpState | undefined) => (s?.danger ? s.danger.pieces.map((p) => ({ square: p.square, mine: p.color === s.danger!.side })) : undefined);

/** Which answer is on the board, for BoardNotes. */
export const helpShown = (s: BoardHelpState | undefined) => (s?.open ? `${s.open} ${s.picked}` : "");

const NO_ENGINE = "The engine didn't start. Reload the page to try again.";

/** The button for the move you tried last, and the answer. Goes with the text about that move. */
export function WhyNotHelp({ state }: { state: BoardHelpState }) {
  const { fen, open, toggle, tried, why, failed } = state;
  if (!tried || !fen) return null;
  return (
    <div className="help-why">
      <button type="button" className="btn btn-plain btn-small" aria-expanded={open === "why"} onClick={() => toggle("why")} title="What goes wrong with this move (W)">
        {open === "why" ? "Hide the answer" : `Why not ${tried.san}?`}
      </button>
      <div role="status">
        {open === "why" && (
          <p className="coach-text">
            {why ? (
              <BoardText text={why.text} fens={[fen, tried.fen]} known={{ fen: tried.fen, sans: why.better ? [tried.san, why.better] : [tried.san] }} />
            ) : failed ? (
              NO_ENGINE
            ) : (
              "Looking for what goes wrong…"
            )}
          </p>
        )}
      </div>
    </div>
  );
}

/** The questions. Each name has a short one for a phone, where the three share a row. */
const BUTTONS: { q: Exclude<Question, "why">; title: string; hide: [string, string] }[] = [
  { q: "danger", title: "Marks what can be taken, on both sides (X)", hide: ["Hide the danger", "Hide danger"] },
  { q: "threat", title: "What the other side would do with a free move (T)", hide: ["Hide the threat", "Hide threat"] },
  { q: "plan", title: "What the side to move could aim for (P)", hide: ["Hide the plan", "Hide plan"] },
];

/** The buttons under the board, and the answer. It is about the side to move, so with `you` the buttons say whose plan and threat it is. */
export function BoardHelp({ state, you }: { state: BoardHelpState; you?: Color | null }) {
  const { open, toggle, danger, threat, advice, over, failed } = state;
  const yours = !you || !state.fen || state.fen.split(" ")[1] === you;
  const passed = state.fen && open === "threat" ? passTurn(state.fen) : null;
  const fens = [passed, state.fen].filter((f) => f !== null);
  const waiting = failed ? NO_ENGINE : null;
  const names: Record<Exclude<Question, "why">, [string, string]> = {
    danger: ["What's in danger?", "In danger?"],
    threat: yours ? ["What's the threat?", "Threat?"] : ["What do I threaten?", "My threat?"],
    plan: !you ? ["What's the plan?", "Plan?"] : yours ? ["What's my plan?", "My plan?"] : ["What's their plan?", "Their plan?"],
  };

  return (
    <div className="help">
      <div className="help-buttons">
        {BUTTONS.map(({ q, title, hide }) => {
          const [long, short] = open === q ? hide : names[q];
          return (
            <button key={q} type="button" className="btn btn-plain btn-small" aria-expanded={open === q} disabled={!state.fen} onClick={() => toggle(q)} title={title}>
              <span className="help-long">{long}</span>
              <span className="help-short">{short}</span>
            </button>
          );
        })}
      </div>
      <div className="help-answer" role="status">
        {danger && (
          <div className={`help-text ${danger.pieces.some((p) => p.color === danger.side) ? "help-real" : ""}`}>
            <p>
              <BoardText text={danger.text} fens={fens} />
            </p>
            {danger.pieces.length > 0 && <p className="fineprint">This counts the captures on one square. A fork or another trick shows under the threat.</p>}
          </div>
        )}
        {open === "threat" && <p className={`help-text ${threat?.real ? "help-real" : ""}`}>{threat ? <BoardText text={threat.text} fens={fens} /> : over ? "The game is over here." : (waiting ?? "Looking for a threat…")}</p>}
        {open === "plan" && !advice && <p className="help-text">{over ? "The game is over here. Step back to see a plan." : (waiting ?? "Looking for a plan…")}</p>}
        {open === "plan" && advice && <PlanAnswer advice={advice} fens={fens} picked={state.picked} pick={state.pick} />}
      </div>
    </div>
  );
}

function PlanAnswer({ advice, fens, picked, pick }: { advice: Advice; fens: string[]; picked: number; pick: (i: number) => void }) {
  const { side, first, ideas, notes, picture } = advice;
  const board = useNotes();
  return (
    <section className="plan" aria-label="Plan">
      <h2 className="plan-title">Plan for {colorName(side)}</h2>
      {first && (
        <p className="plan-first">
          <BoardText text={first} fens={fens} />
        </p>
      )}
      <ul className="plan-ideas">
        {ideas.map((idea, i) => (
          <li key={idea.san} className={`plan-idea ${i === picked ? "plan-picked" : ""}`}>
            <button
              type="button"
              className="plan-pick"
              aria-pressed={i === picked}
              onClick={() => {
                pick(i);
                board?.unpoint();
              }}
              title="Show this move on the board"
            >
              <span className="plan-move">{idea.san}</span>
              <span className="plan-name">{idea.title}</span>
            </button>
            <p className="plan-why">
              <BoardText text={idea.text} fens={fens} />
            </p>
          </li>
        ))}
      </ul>
      {notes.length > 0 && (
        <>
          <h3 className="plan-notes-title">Good to know</h3>
          <ul className="plan-notes">
            {notes.map((n) => (
              <li key={n}>
                <BoardText text={n} fens={fens} />
              </li>
            ))}
          </ul>
        </>
      )}
      {picture && (
        <>
          <h3 className="plan-notes-title">The bigger picture</h3>
          <p className="plan-picture">
            <strong>{picture.name}.</strong> <BoardText text={picture.text} fens={fens} />
          </p>
        </>
      )}
    </section>
  );
}
