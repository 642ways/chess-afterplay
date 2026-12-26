import { START_FEN } from "./position";
import { packGame } from "./share-codec";

export const BOARD_PATH = "/analysis";

/**
 * The board's address: /analysis, plus the position and moves packed after the # when
 * there is anything to keep (the same compact format as review links). The part after
 * the # never reaches the server, so no database is needed.
 */
export function boardUrl(fen: string, sans: string[]): string {
  if (fen === START_FEN && sans.length === 0) return BOARD_PATH;
  try {
    return `${BOARD_PATH}#${packGame({ level: 0, result: "*", startFen: fen === START_FEN ? undefined : fen, sans })}`;
  } catch {
    return BOARD_PATH; // too long to share; the board still works
  }
}
