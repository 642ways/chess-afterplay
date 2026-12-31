import { useEffect, useState } from "react";
import { readSaved } from "./game-store";
import type { HabitGame } from "./habits";
import { playerId, readPlayer, USER_KEY } from "./new-games";
import { asFoe } from "./scout";
import { readStored } from "./stored";

/** Your own games, as the habits page saved them in this browser. Undefined while they load; empty when there are none. */
export function usePast(): HabitGame[] | undefined {
  const [past, setPast] = useState<HabitGame[]>();
  useEffect(() => {
    let gone = false;
    const player = readPlayer(readStored(USER_KEY));
    void (player ? readSaved(playerId(player)).then((h) => h.games) : Promise.resolve([])).then((games) => !gone && setPast(games));
    return () => {
      gone = true;
    };
  }, []);
  return past;
}

/** The saved games of one opponent ("chesscom:ann"), turned around so that you play against them. */
export function useFoe(who: string | undefined): HabitGame[] | undefined {
  const [found, setFound] = useState<{ who: string; games: HabitGame[] }>();
  useEffect(() => {
    if (!who) return;
    let gone = false;
    void readSaved(who).then((h) => !gone && setFound({ who, games: asFoe(h.games) }));
    return () => {
      gone = true;
    };
  }, [who]);
  return found && found.who === who ? found.games : undefined;
}
