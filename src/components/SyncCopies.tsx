import { useState } from "react";
import { dayName } from "@/lib/me";
import { listCopies, openCopy, restoreCopy, type Contents } from "@/lib/sync";

const clock = (at: number) => new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** "Yesterday at 21:04" */
export const when = (at: number, now: number) => `${dayName(at, Math.max(now, at))} at ${clock(at)}`;

const ROWS: { id: keyof Contents; label: string }[] = [
  { id: "progress", label: "Opening lines trained" },
  { id: "own", label: "Lines of your own" },
  { id: "plans", label: "Middlegame positions solved" },
  { id: "ends", label: "Endgames solved" },
];

type State =
  | { kind: "closed" }
  | { kind: "loading" }
  | { kind: "list"; copies: number[] }
  | { kind: "copy"; copies: number[]; at: number; then: Contents; now: Contents }
  | { kind: "done"; at: number };

/** Going back to how your training was on an earlier day. */
export function SyncCopies({ busy }: { busy: boolean }) {
  const [state, setState] = useState<State>({ kind: "closed" });
  const [error, setError] = useState<string | null>(null);
  const [now] = useState(() => Date.now());

  const open = async (work: () => Promise<State>) => {
    const before = state;
    setError(null);
    setState({ kind: "loading" });
    try {
      setState(await work());
    } catch (e) {
      setState(before);
      setError(e instanceof Error ? e.message : "Something went wrong. Try again in a moment.");
    }
  };
  const list = () => open(async () => ({ kind: "list", copies: await listCopies() }));

  return (
    <section className="card">
      <h2 className="settings-label">Go back to an earlier copy</h2>
      <p className="sync-text">If some of your training went missing, put it back to how it was. The last save of each day is kept, for the last 7 days you used the site.</p>
      <div className="sync-copies" aria-live="polite">
        {error && <p className="form-error">{error}</p>}
        {state.kind === "loading" && <p className="sync-text">Looking…</p>}
        {state.kind === "done" && <p className="sync-text">Done. Your training is back to how it was: {when(state.at, now).toLowerCase()}. What you had just before is an earlier copy now, so you can undo this.</p>}
        {state.kind === "list" &&
          (state.copies.length ? (
            <ul className="gamelist">
              {state.copies.map((at) => (
                <li key={at}>
                  <button type="button" className="gamelist-item" onClick={() => void open(async () => ({ kind: "copy", copies: state.copies, at, ...(await openCopy(at)) }))}>
                    <span>{when(at, now)}</span>
                    <span className="muted">Look</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="sync-text">There are none yet. The first one is made on the next day you use the site.</p>
          ))}
        {state.kind === "copy" && (
          <>
            <table className="habits-table">
              <caption>{when(state.at, now)}</caption>
              <thead>
                <tr>
                  <th scope="col">Your training</th>
                  <th scope="col">Then</th>
                  <th scope="col">Now</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">{r.label}</th>
                    <td>{state.then[r.id]}</td>
                    <td>{state.now[r.id]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="sync-text">This changes your training on all your devices. Your games, reviews and habits stay as they are.</p>
          </>
        )}
      </div>
      <div className="actions">
        {state.kind === "copy" ? (
          <>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={async () => {
                if (await restoreCopy(state.at)) setState({ kind: "done", at: state.at }); // else the page says what went wrong
              }}
            >
              {busy ? "Going back…" : "Go back to this copy"}
            </button>
            <button type="button" className="btn btn-plain" disabled={busy} onClick={() => setState({ kind: "list", copies: state.copies })}>
              Cancel
            </button>
          </>
        ) : (
          state.kind !== "list" && (
            <button type="button" className="btn btn-plain" disabled={busy || state.kind === "loading"} onClick={() => void list()}>
              Show earlier copies
            </button>
          )
        )}
      </div>
    </section>
  );
}
