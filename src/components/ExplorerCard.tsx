"use client";

import { DB_NOTE, formatGames, shares, type ExplorerDb, type ExplorerGame } from "@/lib/explorer";
import { useExplorer } from "@/lib/use-explorer";

export type ExplorerSetting = ExplorerDb | "off";

const OPTIONS: { id: ExplorerSetting; label: string }[] = [
  { id: "masters", label: "Masters" },
  { id: "lichess", label: "Lichess" },
  { id: "off", label: "Off" },
];

interface Props {
  fen: string;
  setting: ExplorerSetting;
  onSetting: (s: ExplorerSetting) => void;
  onPlay: (uci: string) => void;
}

/** What strong players (or Lichess players) chose here, and how those games ended. */
export function ExplorerCard({ fen, setting, onSetting, onPlay }: Props) {
  const db = setting === "off" ? null : setting;
  const { result, error, loading, retry } = useExplorer(fen, db);
  const toMove = fen.split(" ")[1] === "b" ? "Black" : "White";

  return (
    <section className="line explorer" aria-label="Opening explorer">
      <div className="line-head">
        <span className="line-title">Opening explorer</span>
        <span className="segmented segmented-small explorer-db" role="radiogroup" aria-label="Games database">
          {OPTIONS.map((o) => (
            <button key={o.id} type="button" role="radio" aria-checked={setting === o.id} className="segmented-item" onClick={() => onSetting(o.id)}>
              {o.label}
            </button>
          ))}
        </span>
      </div>

      {db && (
        <>
          {loading && <p className="fineprint explorer-status">Looking up games…</p>}
          {error && (
            <p className="fineprint explorer-status">
              {error}{" "}
              <button type="button" className="link-btn" onClick={retry}>
                Try again
              </button>
            </p>
          )}
          {result && result.games === 0 && (
            <p className="fineprint explorer-status">
              No {db === "masters" ? "master" : "Lichess"} games reached this position. You&apos;re out of the book here.
            </p>
          )}
          {result && result.games > 0 && (
            <>
              <table className="explorer-table">
                <caption className="sr-only">
                  Moves played here, with {toMove} to move. Select a move to play it.
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Move</th>
                    <th scope="col" className="explorer-num">
                      Games
                    </th>
                    <th scope="col">White · Draw · Black</th>
                  </tr>
                </thead>
                <tbody>
                  {result.moves.map((m) => (
                    <tr key={m.uci}>
                      <td>
                        <button type="button" className="line-move" onClick={() => onPlay(m.uci)} title={m.averageRating ? `Average rating ${m.averageRating}` : undefined}>
                          {m.san}
                        </button>
                      </td>
                      <td className="explorer-num">{formatGames(m.games)}</td>
                      <td>
                        <Wdl white={m.white} draws={m.draws} black={m.black} />
                      </td>
                    </tr>
                  ))}
                  <tr className="explorer-total">
                    <td>All</td>
                    <td className="explorer-num">{formatGames(result.games)}</td>
                    <td>
                      <Wdl white={result.white} draws={result.draws} black={result.black} />
                    </td>
                  </tr>
                </tbody>
              </table>

              {result.topGames.length > 0 && (
                <div className="explorer-games">
                  <span className="line-title">Top games</span>
                  <ul>
                    {result.topGames.map((g) => (
                      <li key={g.id}>
                        <TopGame g={g} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
          <p className="fineprint">
            {DB_NOTE[db]} From the{" "}
            <a href="https://lichess.org/analysis#explorer" target="_blank" rel="noreferrer">
              Lichess opening explorer
            </a>
            .
          </p>
        </>
      )}
    </section>
  );
}

/** One bar split three ways; percentages print inside when there's room. */
function Wdl({ white, draws, black }: { white: number; draws: number; black: number }) {
  const [w, d, b] = shares(white, draws, black);
  return (
    <div className="wdl" role="img" aria-label={`White wins ${w}%, draws ${d}%, Black wins ${b}%`}>
      <span className="wdl-w" style={{ width: `${w}%` }}>
        {w >= 14 ? `${w}%` : ""}
      </span>
      <span className="wdl-d" style={{ width: `${d}%` }}>
        {d >= 14 ? `${d}%` : ""}
      </span>
      <span className="wdl-b" style={{ width: `${b}%` }}>
        {b >= 14 ? `${b}%` : ""}
      </span>
    </div>
  );
}

function TopGame({ g }: { g: ExplorerGame }) {
  const result = g.winner === "white" ? "1-0" : g.winner === "black" ? "0-1" : "½-½";
  const who = (name: string, rating?: number) => (rating ? `${name} (${rating})` : name);
  return (
    <a className="explorer-game" href={`https://lichess.org/${g.id}`} target="_blank" rel="noreferrer">
      <span className="explorer-game-players">
        {who(g.white, g.whiteRating)} – {who(g.black, g.blackRating)}
      </span>
      <span className="explorer-game-meta">
        {g.san && <span className="explorer-game-move">{g.san}</span>}
        <span>{result}</span>
        {g.year && <span>{g.year}</span>}
      </span>
    </a>
  );
}
