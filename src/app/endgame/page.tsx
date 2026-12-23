import type { Metadata } from "next";
import { EndgameTrainer } from "@/components/EndgameTrainer";

export const metadata: Metadata = {
  title: "Afterplay: endgame trainer",
  description: "Play basic endgames against the engine: checkmates, king and pawn, and rook endings. It tells you when a move lets the win or the draw slip.",
};

// The ending to open is read in the browser (after the #), and results are kept there, so this page stays static.
export default function EndgamePage() {
  return <EndgameTrainer />;
}
