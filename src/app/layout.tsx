import type { Metadata, Viewport } from "next";
import { LOOK_SCRIPT } from "@/lib/settings";
import "./globals.css";

export const metadata: Metadata = {
  title: "Afterplay: chess game review",
  description: "Paste a PGN or import a chess.com or Lichess game. Stockfish grades every move and scores each player's accuracy, right in your browser.",
};

export const viewport: Viewport = {
  viewportFit: "cover", // so env(safe-area-inset-*) keeps the menu clear of the iPhone home bar
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The script changes <html> before React arrives, so React shouldn't compare its attributes.
    <html lang="en" data-theme="dark" data-board="green" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LOOK_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
