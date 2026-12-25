"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  GAME_KEY,
  pickColor,
  PLAY_DEFAULTS,
  PLAY_SETTINGS_KEY,
  readGame,
  readPlaySettings,
  resultOf,
  startGame,
  type BotGame,
  type PlaySettings,
  type Side,
} from "@/lib/bot-game";
import { describeBot, ELO_STEP, MAX_ELO, MIN_ELO } from "@/lib/bots";
import { colorName } from "@/lib/score";
import { playSound } from "@/lib/sound";
import { readStored, writeStored } from "@/lib/stored";
import type { Color } from "@/lib/types";
import { getSettings } from "@/lib/use-settings";
import { IconButton } from "./IconButton";
import { PlayView } from "./PlayView";
import { PracticeTabs } from "./PracticeTabs";
import { Topbar } from "./Topbar";

const PATH = "/play";
const GAME_HASH = "#game";

const SIDES: { id: Side; label: string }[] = [
  { id: "w", label: "White" },
  { id: "b", label: "Black" },
  { id: "random", label: "Random" },
];

const store = (key: string, value: BotGame | PlaySettings) => writeStored(key, JSON.stringify(value));

/**
 * A practice game against a bot. The address says what's open, so Back works:
 *   /play        choosing the bot
 *   /play#game   the game, which is kept until you start another one
 */
export function PlayTrainer() {
  const [game, setGame] = useState<BotGame | null>(null);
  const [settings, setSettings] = useState<PlaySettings>(PLAY_DEFAULTS);
  const [open, setOpen] = useState(false);
  const [run, setRun] = useState(0); // a new game starts with a clean screen and a new engine

  const known = useRef<string | null>(null); // the saved game as this tab last saw it

  useEffect(() => {
    const load = () => {
      known.current = readStored(GAME_KEY);
      const saved = readGame(known.current);
      setGame(saved);
      setSettings(readPlaySettings(readStored(PLAY_SETTINGS_KEY)));
      if (location.hash === GAME_HASH && !saved) history.replaceState(null, "", PATH);
      setOpen(location.hash === GAME_HASH);
    };
    load();
    // The game itself is still here on Back and Forward, also when storage is blocked.
    const route = () => {
      window.scrollTo(0, 0);
      setOpen(location.hash === GAME_HASH);
    };
    // Coming back to this tab after playing on in another one: go on from there, and don't save the old game over it.
    const back = () => {
      const raw = readStored(GAME_KEY);
      if (document.hidden || raw === known.current) return;
      const saved = readGame(raw);
      if (!saved) return;
      known.current = raw;
      setGame(saved);
      setRun((r) => r + 1);
    };
    window.addEventListener("popstate", route);
    window.addEventListener("focus", back);
    document.addEventListener("visibilitychange", back);
    return () => {
      window.removeEventListener("popstate", route);
      window.removeEventListener("focus", back);
      document.removeEventListener("visibilitychange", back);
    };
  }, []);

  const show = (what: "setup" | "game") => {
    history.pushState(null, "", what === "game" ? `${PATH}${GAME_HASH}` : PATH);
    window.scrollTo(0, 0);
    setOpen(what === "game");
  };

  // After every move, so closing the tab at any moment loses nothing.
  const onGame = useCallback((g: BotGame) => {
    setGame(g);
    store(GAME_KEY, g);
    known.current = readStored(GAME_KEY);
  }, []);

  const begin = (elo: number, you: Color) => {
    onGame(startGame(elo, you));
    if (getSettings().sound) playSound("start");
    setRun((r) => r + 1);
  };

  const choose = (s: PlaySettings) => {
    setSettings(s);
    store(PLAY_SETTINGS_KEY, s);
  };

  return (
    <div className="app">
      <Topbar current="practice" onCurrent={() => show("setup")} />

      <main className="main">
        {open && game ? (
          <PlayView
            key={run}
            game={game}
            onGame={onGame}
            onAgain={() => {
              begin(game.elo, settings.side === "random" ? pickColor("random") : game.you);
              window.scrollTo(0, 0);
            }}
            onSetup={() => show("setup")}
          />
        ) : (
          <Setup
            settings={settings}
            onChoose={choose}
            unfinished={game && !resultOf(game) ? game : null}
            onContinue={() => show("game")}
            onStart={() => {
              begin(settings.elo, pickColor(settings.side));
              show("game");
            }}
          />
        )}
      </main>
    </div>
  );
}

function Setup({
  settings,
  onChoose,
  unfinished,
  onContinue,
  onStart,
}: {
  settings: PlaySettings;
  onChoose: (s: PlaySettings) => void;
  unfinished: BotGame | null;
  onContinue: () => void;
  onStart: () => void;
}) {
  const { elo, side } = settings;
  const bot = describeBot(elo);
  const ids = { elo: useId(), side: useId() };
  const setElo = (v: number) => onChoose({ ...settings, elo: Math.max(MIN_ELO, Math.min(MAX_ELO, v)) });

  return (
    <div className="import trainer-list">
      <PracticeTabs current="/play" />
      <h1 className="import-title">Play a bot</h1>
      <p className="import-sub">Choose how strong it is, play a game without a clock, and review your moves afterwards.</p>

      {unfinished && (
        <div className="card trainer-due">
          <div>
            <p className="trainer-due-text">Your game against the {unfinished.elo} bot</p>
            <p className="fineprint">
              You play {colorName(unfinished.you)}. Starting a new game replaces this one.
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={onContinue}>
            Continue
          </button>
        </div>
      )}

      <div className="card">
        <div>
          <label className="field-label" htmlFor={ids.elo}>
            The bot&apos;s rating
          </label>
          <output className="play-rating" htmlFor={ids.elo}>
            {elo}
          </output>
          <div className="play-elo">
            <IconButton label="Weaker bot" disabled={elo <= MIN_ELO} onClick={() => setElo(elo - ELO_STEP)} d="M6 12h12" stroke />
            <input
              id={ids.elo}
              type="range"
              min={MIN_ELO}
              max={MAX_ELO}
              step={ELO_STEP}
              value={elo}
              aria-valuetext={`${elo}, ${bot.name}`}
              onChange={(e) => setElo(Number(e.target.value))}
            />
            <IconButton label="Stronger bot" disabled={elo >= MAX_ELO} onClick={() => setElo(elo + ELO_STEP)} d="M6 12h12M12 6v12" stroke />
          </div>
          <p className="play-about">
            <strong>{bot.name}</strong>
            {bot.about}
          </p>
        </div>

        <div>
          <p className="field-label" id={ids.side}>
            Play as
          </p>
          <div className="segmented" role="group" aria-labelledby={ids.side}>
            {SIDES.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={side === s.id}
                className="segmented-item"
                onClick={() => onChoose({ ...settings, side: s.id })}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <button type="button" className={`btn btn-block ${unfinished ? "btn-plain" : "btn-primary"}`} onClick={onStart}>
          Start the game
        </button>
      </div>

      <p className="fineprint">The ratings are estimates, not chess.com or Lichess ratings. If a bot is too easy or too hard, choose another one.</p>
    </div>
  );
}
