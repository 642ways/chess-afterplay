import type { Metadata } from "next";
import { Habits } from "@/components/Habits";

export const metadata: Metadata = {
  title: "Afterplay: your habits",
  description: "Load your recent chess.com or Lichess games and see which openings cost you points and where you slip most.",
};

// Games load in the browser after you enter a username, so this page stays static.
export default function HabitsPage() {
  return <Habits />;
}
