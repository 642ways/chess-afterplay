import { useState } from "react";
import { canReview, theBot } from "@/lib/bot-game";
import { advice, tally, type PastGame } from "@/lib/bot-record";
import { trendOf } from "@/lib/moments";
import { openReview } from "@/lib/open-review";
import { colorName } from "@/lib/score";

const FIRST = 5;
const OUTCOMES = { won: "Won", lost: "Lost", drew: "Draw" };

const day = (at: number) => new Date(at).toLocaleDateString("en", { day: "numeric", month: "short" });

/** Your finished games against the bots: the count at each rating, when to change it, and the games to review. */
export function BotRecord({ games, elo, onElo }: { games: PastGame[]; elo: number; onElo: (elo: number) => void }) {
  const [all, setAll] = useState(false);
  if (games.length === 0) return null;
  const next = advice(games);
  const trend = trendOf(games);
  const shown = all ? games : games.slice(0, FIRST);

  return (
    <section className="card" aria-labelledby="bot-record">
      <h2 className="record-title" id="bot-record">
        Your record
      </h2>

      {next && (
        <div className="record-advice">
          <p>{next.text}</p>
          {elo !== next.elo && (
            <button type="button" className="btn btn-primary btn-small" onClick={() => onElo(next.elo)}>
              Choose {next.elo}
            </button>
          )}
        </div>
      )}

      <table className="record-table">
        <thead>
          <tr>
            <th scope="col">Bot</th>
            <th scope="col">Won</th>
            <th scope="col">Draw</th>
            <th scope="col">Lost</th>
          </tr>
        </thead>
        <tbody>
          {tally(games).map((t) => (
            <tr key={t.elo}>
              <th scope="row">{t.elo}</th>
              <td>{t.won}</td>
              <td>{t.drew}</td>
              <td>{t.lost}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {trend && (
        <div>
          <h3 className="field-label">Big moments</h3>
          <p className="record-trend">{trend}</p>
        </div>
      )}

      <div>
        <h3 className="field-label">Past games</h3>
        <ul className="gamelist">
          {shown.map(({ at, outcome, game }) => (
            <li key={game.id}>
              <button
                type="button"
                className="gamelist-item"
                disabled={!canReview(game)}
                title={canReview(game) ? "Review this game" : "Too long to review"}
                onClick={() => void openReview(game)}
              >
                <span className="gamelist-players">
                  <span>
                    {theBot(game).slice(4)} <span className="muted">· you played {colorName(game.you)}</span>
                  </span>
                  <span className="muted record-from">{game.from?.name ?? `${Math.ceil(game.sans.length / 2)} moves`}</span>
                </span>
                <span className="gamelist-meta">
                  <span className={`gamelist-result outcome-${outcome}`}>{OUTCOMES[outcome]}</span>
                  <span className="muted">{day(at)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {games.length > FIRST && !all && (
          <button type="button" className="btn btn-plain btn-small record-all" onClick={() => setAll(true)}>
            Show all {games.length}
          </button>
        )}
      </div>
      <p className="fineprint">Select a game to review it. Your games are saved in this browser, and online if you turned that on.</p>
    </section>
  );
}
