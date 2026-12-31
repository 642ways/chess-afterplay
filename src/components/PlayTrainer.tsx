"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { LINES } from "@/data/training-lines";
import { TIMES } from "@/lib/bot-clock";
import {
  again,
  GAME_KEY,
  pickColor,
  PLAY_DEFAULTS,
  PLAY_SETTINGS_KEY,
  readGame,
  readPlaySettings,
  resultOf,
  stamped,
  startGame,
  theBot,
  type BotGame,
  type PlaySettings,
  type Side,
} from "@/lib/bot-game";
import { addGame, readRecord, RECORD_KEY, type PastGame } from "@/lib/bot-record";
import { STYLES } from "@/lib/bot-style";
import { describeBot, ELO_STEP, MAX_ELO, MIN_ELO } from "@/lib/bots";
import type { HabitGame } from "@/lib/habits";
import { gamesAs } from "@/lib/opponents";
import { isPlanLine, planLine } from "@/lib/plans";
import { colorName, other } from "@/lib/score";
import { playSound } from "@/lib/sound";
import { BOARD_ID, BOARD_KEY, SPOT_ID, SPOT_KEY, readSpot } from "@/lib/spot";
import { latest, readStored, writeStored } from "@/lib/stored";
import { SYNCED } from "@/lib/sync-link";
import { movesText, OWN_KEY, PROGRESS_KEY, readOwnLines, readProgress, type TrainLine } from "@/lib/trainer";
import { FOE_KEY, readFoe, type Foe } from "@/lib/scout";
import { useFoe, usePast } from "@/lib/use-past";
import { getSettings } from "@/lib/use-settings";
import { BotRecord } from "./BotRecord";
import { AskSwitch, CoachSwitch, SwitchRow } from "./CoachSwitch";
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

const store = (key: string, value: BotGame | PlaySettings | PastGame[]) => writeStored(key, JSON.stringify(value));

/**
 * A practice game against a bot. The address says what's open, so Back works:
 *   /play        choosing the bot
 *   /play#game   the game, which is kept until you start another one
 *   /play#line=<id>  comes from the opening trainer, the middlegame trainer (planLine), a review or the
 *                    analysis board (both spot.ts): choosing the bot, with that line chosen
 */
export function PlayTrainer() {
  const [game, setGame] = useState<BotGame | null>(null);
  const [settings, setSettings] = useState<PlaySettings>(PLAY_DEFAULTS);
  const [open, setOpen] = useState(false);
  const [run, setRun] = useState(0); // a new game starts with a clean screen and a new engine
  const [games, setGames] = useState<PastGame[]>([]); // the finished ones
  const [lines, setLines] = useState<Lines>({ all: LINES, known: [] });
  const [foe, setFoe] = useState<Foe | null>(null); // the opponent you prepared for last
  const past = usePast();
  const foePast = useFoe(open ? game?.foe?.who : foe?.who);

  const known = useRef<string | null>(null); // the saved game as this tab last saw it
  const playing = useRef(0); // the same number as run, for a screen that saves its clock while it goes away

  useEffect(() => {
    const load = () => {
      known.current = readStored(GAME_KEY);
      const saved = readGame(known.current);
      setGame(saved);
      setGames(readRecord(readStored(RECORD_KEY)));
      const all = [...LINES, ...readSpot(readStored(SPOT_KEY)), ...readSpot(readStored(BOARD_KEY), BOARD_ID), ...readOwnLines(readStored(OWN_KEY))];
      const progress = readProgress(readStored(PROGRESS_KEY));
      setLines({ all, known: all.filter((l) => l.own || Object.hasOwn(progress, l.id)) });

      setFoe(readFoe(readStored(FOE_KEY)));
      const choice = readPlaySettings(readStored(PLAY_SETTINGS_KEY));
      const asked = /^#line=(.+)$/.exec(location.hash)?.[1];
      const wanted = asked ?? choice.line;
      const line = all.find((l) => l.id === wanted)?.id ?? null; // a line of your own can be gone
      setSettings({ ...choice, line });
      if (wanted && isPlanLine(wanted)) void addMiddlegame(wanted);
      if (asked || (location.hash === GAME_HASH && !saved)) history.replaceState(null, "", PATH);
      setOpen(location.hash === GAME_HASH);
    };
    // The middlegame positions are only loaded for a game that starts from one.
    const addMiddlegame = async (id: string) => {
      const data = await import("@/data/plans").catch(() => null);
      const plan = data?.PLANS.find((p) => id.endsWith(`:${p.id}`));
      if (!plan || gone) return;
      const line = planLine(plan, data!.THEMES);
      setLines((l) => ({ ...l, all: [line, ...l.all.filter((x) => x.id !== id)] }));
      setSettings((s) => (s.line === null ? { ...s, line: id } : s)); // unless you chose something else meanwhile
    };
    let gone = false;
    load();
    // The game itself is still here on Back and Forward, also when storage is blocked.
    const route = () => {
      if (location.hash.startsWith("#line=")) return load();
      window.scrollTo(0, 0);
      setOpen(location.hash === GAME_HASH);
    };
    // The game went on in another tab or on another device: go on from there, and don't save the old one over it.
    const newer = () => {
      const raw = readStored(GAME_KEY);
      if (raw === known.current) return;
      const saved = readGame(raw);
      if (!saved) return;
      known.current = raw;
      setGame(saved);
      setGames(readRecord(readStored(RECORD_KEY)));
      setRun(++playing.current);
    };
    const back = () => document.hidden || newer(); // coming back to this tab
    const synced = () => {
      setGames(readRecord(readStored(RECORD_KEY)));
      newer();
    };
    window.addEventListener("popstate", route);
    window.addEventListener(SYNCED, synced);
    window.addEventListener("focus", back);
    document.addEventListener("visibilitychange", back);
    return () => {
      gone = true;
      window.removeEventListener("popstate", route);
      window.removeEventListener(SYNCED, synced);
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
    store(GAME_KEY, stamped(g, readGame(readStored(GAME_KEY)), Date.now()));
    known.current = readStored(GAME_KEY);
    if (!resultOf(g)) return;
    const now = Date.now();
    setGames((list) => {
      const before = latest(RECORD_KEY, readRecord, list);
      const after = addGame(before, g, now);
      if (after !== before) store(RECORD_KEY, after);
      return after;
    });
  }, []);
  // A clock that is saved while its screen goes away mustn't bring an older game back.
  const onClock = useCallback((g: BotGame) => run === playing.current && onGame(g), [run, onGame]);

  const begin = (g: BotGame) => {
    setRun(++playing.current);
    onGame(g);
    if (getSettings().sound) playSound("start");
  };

  const choose = (s: PlaySettings) => {
    setSettings(s);
    store(PLAY_SETTINGS_KEY, s);
  };

  return (
    <div className={`app ${open && game ? "practicing" : ""}`}>
      <Topbar current="practice" onCurrent={() => show("setup")} onClose={open && game ? () => show("setup") : undefined} closeLabel={game && resultOf(game) ? "Choose a bot" : "Save and leave"} />

      <main className="main">
        {open && game ? (
          <PlayView
            key={run}
            game={game}
            past={game.foe ? foePast : past}
            onGame={onGame}
            onClock={onClock}
            onAgain={() => {
              begin(again(game, settings.side === "random" ? pickColor("random") : game.you, Date.now()));
              window.scrollTo(0, 0);
            }}
            onSetup={() => show("setup")}
          />
        ) : (
          <Setup
            settings={settings}
            onChoose={choose}
            lines={lines}
            games={games}
            past={past}
            foe={foe}
            foePast={foePast}
            unfinished={game && !resultOf(game) ? game : null}
            onContinue={() => show("game")}
            onStart={() => {
              const { elo, style, real, coach, ask } = settings;
              const line = lines.all.find((l) => l.id === settings.line);
              const opens = hasOpening(line);
              const time = TIMES.find((t) => t.id === settings.time);
              begin(startGame({ elo, style, real: opens && real && !!past?.length, foe: opens && settings.foe && foe && foePast?.length ? foe : undefined, you: pickColor(settings.side), coach, ask, line, time }, Date.now()));
              show("game");
            }}
          />
        )}
      </main>
    </div>
  );
}

/** Whether there is an opening left to play like somebody: not in the middle of a game. */
const hasOpening = (line?: TrainLine) => !line?.startFen && line?.id !== SPOT_ID;

interface Lines {
  all: TrainLine[];
  known: TrainLine[]; // the ones you have practiced, and your own
}

function Setup({
  settings,
  onChoose,
  lines,
  games,
  past,
  foe,
  foePast,
  unfinished,
  onContinue,
  onStart,
}: {
  settings: PlaySettings;
  onChoose: (s: PlaySettings) => void;
  lines: Lines;
  games: PastGame[];
  past?: HabitGame[];
  foe: Foe | null;
  foePast?: HabitGame[];
  unfinished: BotGame | null;
  onContinue: () => void;
  onStart: () => void;
}) {
  const { elo, side } = settings;
  const bot = describeBot(elo);
  const ids = { elo: useId(), style: useId(), side: useId(), line: useId(), time: useId(), coach: useId(), ask: useId(), real: useId(), foe: useId() };
  const line = lines.all.find((l) => l.id === settings.line);
  const playing = line?.side ?? side;
  const countOf = (list?: HabitGame[]) => list && (playing === "random" ? list.length : gamesAs(list, playing).length);
  const count = countOf(past);
  const foeCount = countOf(foePast);
  const setElo = (v: number) => onChoose({ ...settings, elo: Math.max(MIN_ELO, Math.min(MAX_ELO, v)) });

  return (
    <div className="import trainer-list">
      <PracticeTabs current="/play" />
      <h1 className="import-title">Play a bot</h1>
      <p className="import-sub">Choose how strong it is and how it likes to play, and review your moves afterwards.</p>

      {unfinished && (
        <div className="card trainer-due">
          <div>
            <p className="trainer-due-text">Your game against {theBot(unfinished)}</p>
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
          <p className="field-label" id={ids.style}>
            How it plays
          </p>
          <div className="segmented" role="group" aria-labelledby={ids.style} aria-describedby={`${ids.style}d`}>
            {STYLES.map((s) => (
              <button key={s.id} type="button" aria-pressed={settings.style === s.id} className="segmented-item" onClick={() => onChoose({ ...settings, style: s.id })}>
                {s.label}
              </button>
            ))}
          </div>
          <p className="fineprint play-line" id={`${ids.style}d`}>
            {STYLES.find((s) => s.id === settings.style)!.about}
          </p>
        </div>

        <div>
          <label className="field-label" htmlFor={ids.line}>
            Start from
          </label>
          <LineSelect id={ids.line} lines={lines} value={line?.id ?? ""} onChoose={(id) => onChoose({ ...settings, line: id })} />
          {!!line?.sans.length && <p className="fineprint play-line">{movesText(line.sans, Infinity, line.startFen)}</p>}
        </div>

        <div>
          <p className="field-label" id={ids.side}>
            {line ? `Play as (${line.id === SPOT_ID ? "your side in that game" : `this ${line.id === BOARD_ID || isPlanLine(line.id) ? "position" : "line"} is for ${colorName(line.side)}`})` : "Play as"}
          </p>
          <div className="segmented" role="group" aria-labelledby={ids.side}>
            {SIDES.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={playing === s.id}
                disabled={!!line && playing !== s.id}
                className="segmented-item"
                onClick={() => !line && onChoose({ ...settings, side: s.id })}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="field-label" id={ids.time}>
            Clock
          </p>
          <div className="segmented" role="group" aria-labelledby={ids.time} aria-describedby={settings.time === "none" ? undefined : `${ids.time}d`}>
            {TIMES.map((t) => (
              <button key={t.id} type="button" aria-pressed={settings.time === t.id} className="segmented-item" onClick={() => onChoose({ ...settings, time: t.id })}>
                {t.label}
              </button>
            ))}
          </div>
          {settings.time !== "none" && (
            <p className="fineprint play-line" id={`${ids.time}d`}>
              {settings.time === "15+10" && "15 minutes each, and 10 more seconds after every move. "}
              The bot takes its time like a person does. Your clock waits when you leave the page.
            </p>
          )}
        </div>

        {!!count && hasOpening(line) && (
          <SwitchRow
            id={ids.real}
            on={settings.real}
            onChange={(real) => onChoose({ ...settings, real, foe: real ? false : settings.foe })}
            label="Opens like your opponents"
            about={`Plays what people played against you in your ${count.toLocaleString("en-US")} ${count === 1 ? "game" : "games"}${playing === "random" ? "" : ` as ${colorName(playing)}`}, then goes on at its own rating`}
          />
        )}

        {foe && !!foeCount && hasOpening(line) && (
          <SwitchRow
            id={ids.foe}
            on={settings.foe}
            onChange={(on) => onChoose({ ...settings, foe: on, real: on ? false : settings.real })}
            label={`Opens like ${foe.name}`}
            about={`Plays what they chose in ${foeCount.toLocaleString("en-US")} ${foeCount === 1 ? "game" : "games"}${playing === "random" ? "" : ` as ${colorName(other(playing))}`}, then goes on at its own rating`}
          />
        )}

        <CoachSwitch id={ids.coach} on={settings.coach} onChange={(coach) => onChoose({ ...settings, coach })} />
        {settings.coach && <AskSwitch id={ids.ask} on={settings.ask} onChange={(ask) => onChoose({ ...settings, ask })} />}

        <button type="button" className={`btn btn-block ${unfinished ? "btn-plain" : "btn-primary"}`} onClick={onStart}>
          Start the game
        </button>
      </div>

      <Link href="/prepare" className="own-line">
        <span className="trainer-name">Prepare for an opponent</span>
        <span className="muted">See what someone opens with and where they go wrong, and play a bot like them.</span>
      </Link>

      <BotRecord
        games={games}
        elo={elo}
        onElo={(to) => {
          setElo(to);
          window.scrollTo(0, 0); // to the rating, which is at the top
        }}
      />

      {past?.length === 0 && (
        <p className="fineprint">
          The bot can also open like the people you really play. Read your games on <Link href="/habits">Your habits</Link> first.
        </p>
      )}
      <p className="fineprint">The ratings are estimates, not chess.com or Lichess ratings. If a bot is too easy or too hard, choose another one.</p>
    </div>
  );
}

/** The normal start, or a line of the opening trainer: the ones you have practiced first. */
function LineSelect({ id, lines, value, onChoose }: { id: string; lines: Lines; value: string; onChoose: (id: string | null) => void }) {
  const groups = new Map<string, TrainLine[]>();
  for (const l of lines.all) {
    if (l.own) continue;
    const name = `${l.opening} (you play ${colorName(l.side)})`;
    groups.set(name, [...(groups.get(name) ?? []), l]);
  }
  return (
    <select id={id} className="input play-select" value={value} onChange={(e) => onChoose(e.target.value || null)}>
      <option value="">The starting position</option>
      {lines.known.length > 0 && (
        <optgroup label="Lines you know">
          {lines.known.map((l) => (
            // A second option for the same line; the browser shows the first one as chosen.
            <option key={l.id} value={l.id}>
              {l.own ? l.name : `${l.opening}: ${l.name}`}
            </option>
          ))}
        </optgroup>
      )}
      {[...groups].map(([name, all]) => (
        <optgroup key={name} label={name}>
          {all.map((l) => (
            <option key={l.id} value={l.id}>
              {isPlanLine(l.id) ? `${l.opening}: ${l.name}` : l.name}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
