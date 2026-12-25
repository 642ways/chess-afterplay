import type { Metadata } from "next";
import { PlayTrainer } from "@/components/PlayTrainer";

export const metadata: Metadata = {
  title: "Afterplay: play a bot",
  description: "Play a practice game against a bot. Choose its rating from 400 to 2400, start from an opening you are learning, let a coach stop your big mistakes, play with or without a clock, and review the game afterwards.",
};

// The game and your choices are read in the browser, where they are kept, so this page stays static.
export default function PlayPage() {
  return <PlayTrainer />;
}
