import type { Metadata } from "next";
import { Trainer } from "@/components/Trainer";

export const metadata: Metadata = {
  title: "Afterplay: opening trainer",
  description: "Learn opening lines move by move, play them from memory, and review them before you forget. Add your own lines too.",
};

// The line to open is read in the browser (after the #), and progress is kept there, so this page stays static.
export default function TrainPage() {
  return <Trainer />;
}
