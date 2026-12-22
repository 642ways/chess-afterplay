import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Afterplay: chess game review",
  description: "Paste a PGN or import a chess.com or Lichess game. Stockfish grades every move and scores each player's accuracy, right in your browser.",
};

export const viewport: Viewport = {
  themeColor: "#1d1c1a",
  colorScheme: "dark",
  viewportFit: "cover", // so env(safe-area-inset-*) keeps the menu clear of the iPhone home bar
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
