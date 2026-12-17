import type { Metadata } from "next";
import { ReviewApp } from "@/components/ReviewApp";

export const metadata: Metadata = {
  title: "Afterplay: analysis board",
  description: "Set up any chess position or paste a FEN, play moves for both sides, and see Stockfish's best lines live in your browser.",
};

// The position and moves are read in the browser (after the # or from ?fen=), so this page stays static.
export default function AnalysisPage() {
  return <ReviewApp board />;
}
