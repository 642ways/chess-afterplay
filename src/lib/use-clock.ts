import { useCallback, useEffect, useRef, useState } from "react";
import { clockText } from "./bot-clock";
import { spend, type BotGame } from "./bot-game";
import { other } from "./score";

const TICK_MS = 100;

/**
 * Runs the clock of the side to move. Your time is only taken off when you move, stop or leave
 * (the bot's comes off with its move), so in between this counts what has gone.
 *
 * yours: it is your turn and the clock should run. bots: the bot is thinking.
 * onSpent: the game with your time taken off, to be saved; at zero, that is a lost game.
 */
export function useClock(game: BotGame, yours: boolean, bots: boolean, onSpent: (g: BotGame) => void) {
  const [gone, setGone] = useState<{ game: BotGame; ms: number } | null>(null); // since this game was handed in
  const [away, setAway] = useState(false);
  const since = useRef<number | null>(null); // when your stretch began; null while your clock stands still
  const latest = useRef({ game, onSpent });
  useEffect(() => {
    latest.current = { game, onSpent };
  });

  /** What your turn has cost since the last time it was taken off. */
  const used = useCallback(() => (since.current === null ? 0 : performance.now() - since.current), []);

  // Not while another tab or app is in front: the time so far is saved, and the clock waits.
  useEffect(() => {
    const save = () => {
      if (since.current === null) return;
      const ms = used();
      since.current = null;
      latest.current.onSpent(spend(latest.current.game, ms));
    };
    const onHide = () => {
      if (document.hidden) save();
      setAway(document.hidden);
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", save);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", save);
      save();
    };
  }, [used]);

  const running = !!game.clock && !away && (yours || bots);
  useEffect(() => {
    if (!running) return;
    const start = performance.now();
    if (yours) since.current = start;
    const t = setInterval(() => {
      const ms = performance.now() - start;
      if (yours && ms >= game.clock![game.you]) {
        since.current = null;
        latest.current.onSpent(spend(game, ms));
      } else {
        // Only when the clock shows something else, or the whole page is drawn again ten times a second.
        const left = game.clock![yours ? game.you : other(game.you)];
        setGone((was) => (was?.game === game && clockText(left - was.ms) === clockText(left - ms) ? was : { game, ms }));
      }
    }, TICK_MS);
    return () => clearInterval(t);
  }, [running, yours, game]);
  // Your clock stands still during the coach's check and when the game is over.
  useEffect(() => {
    if (!running || !yours) since.current = null;
  }, [running, yours]);

  return { gone: running && gone?.game === game ? gone.ms : 0, used };
}
