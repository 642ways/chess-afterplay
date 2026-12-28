import type { Metadata } from "next";
import { SyncPanel } from "@/components/SyncPanel";

export const metadata: Metadata = {
  title: "Afterplay: save your progress online",
  description: "Use the same progress on your phone and computer with a private code. No account, email or password.",
  robots: { index: false },
};

// The code is after the # and read in the browser, so the server never sees it and this page stays static.
export default function SyncPage() {
  return <SyncPanel />;
}
