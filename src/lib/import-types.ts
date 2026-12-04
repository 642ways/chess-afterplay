export interface GameSummary {
  id: string;
  url: string;
  white: string;
  black: string;
  whiteRating?: number;
  blackRating?: number;
  result: string;
  timeClass: string;
  playedAt: number; // ms since epoch
  pgn: string;
}
