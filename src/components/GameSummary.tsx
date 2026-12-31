import type { BotGame } from "@/lib/bot-game";
import { summaryOf, type BigMoment } from "@/lib/moments";
import { quizSummary } from "@/lib/quiz";
import { START_FEN } from "@/lib/position";
import { moveLabel } from "@/lib/trainer";

const HOW: Record<BigMoment["how"], { text: string; tone: string }> = {
  first: { text: "Right the first time", tone: "var(--c-best)" },
  later: { text: "Found with a second look", tone: "var(--c-great)" },
  missed: { text: "Missed", tone: "var(--c-mistake)" },
};

/** After a game with the coach on: how you did on its questions. */
export function QuizSummary({ game }: { game: BotGame }) {
  const text = quizSummary(game.asked);
  if (!text) return null;
  return (
    <section className="summary" aria-labelledby="quiz-summary">
      <h2 className="line-title" id="quiz-summary">
        The coach&apos;s questions
      </h2>
      <p>{text}</p>
    </section>
  );
}

/** After a game with the coach on: the big moments, how you did, and how long you thought. */
export function GameSummary({ game, steps, shown, onShow }: { game: BotGame; steps: { san: string }[]; shown: number | null; onShow: (at: number) => void }) {
  const summary = summaryOf(game);
  if (!summary) return null;
  const { startFen = START_FEN } = game;
  // A black move has no number of its own when it follows White's.
  const label = (at: number) => moveLabel(at, startFen) || moveLabel(at - 1, startFen).replace(/\.+$/, "…");

  return (
    <section className="summary" aria-labelledby="game-summary">
      <h2 className="line-title" id="game-summary">
        Your big moments
      </h2>
      <p>{summary.text}</p>
      <p>{summary.pace}</p>
      <ul className="summary-list">
        {game.moments!.map((m) => (
          <li key={m.at}>
            <button type="button" className="summary-item" aria-current={shown === m.at ? "true" : undefined} onClick={() => onShow(m.at)}>
              <span className="summary-dot" style={{ background: HOW[m.how].tone }} aria-hidden="true" />
              <span className="summary-move">
                {label(m.at)} {steps[m.at]?.san ?? "no move"}
              </span>
              <span className="muted">{HOW[m.how].text}</span>
              <span className="muted summary-time">{Math.max(1, Math.round(m.ms / 1000))} s</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="fineprint">Select one to see the position you had to choose in. The review shows the best move.</p>
    </section>
  );
}
