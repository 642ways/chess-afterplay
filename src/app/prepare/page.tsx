import type { Metadata } from "next";
import { ScoutView } from "@/components/ScoutView";

export const metadata: Metadata = {
  title: "Afterplay: prepare for an opponent",
  description: "See what a chess.com or Lichess player usually opens with and where they go wrong, then play a bot that opens like them.",
};

// Their games load in the browser after you enter a username, so this page stays static.
export default function PreparePage() {
  return <ScoutView />;
}
