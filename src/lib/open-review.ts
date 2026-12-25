import { DEPTHS, type DepthPreset } from "./analyze";
import { pgnOf, type BotGame } from "./bot-game";
import { parsePgn } from "./pgn";
import { encodeShare } from "./share";
import { readStored } from "./stored";

/** Opens the full review on the home page, through its share address, at the depth last chosen there. */
export async function openReview(game: BotGame) {
  const depth = readStored("afterplay:depth");
  const preset = depth && Object.hasOwn(DEPTHS, depth) ? (depth as DepthPreset) : "standard";
  // A full load on purpose, like the links in the menu: the home page reads the address when it loads.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- see above
  location.assign(`/#${await encodeShare(parsePgn(pgnOf(game)), preset)}`);
}
