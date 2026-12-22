import type { Metadata } from "next";
import { PlanTrainer } from "@/components/PlanTrainer";

export const metadata: Metadata = {
  title: "Afterplay: middlegame trainer",
  description: "Real middlegame positions: choose a plan, see why one works better than the others, and watch it played out.",
};

// The position to open is read in the browser (after the #), and results are kept there, so this page stays static.
export default function MiddlegamePage() {
  return <PlanTrainer />;
}
