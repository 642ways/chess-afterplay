import type { Metadata, Viewport } from "next";
import { LOOK_SCRIPT } from "@/lib/settings";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://chessafterplay.vercel.app"), // link previews need full addresses
  title: "Afterplay: chess game review",
  description: "Review your chess.com and Lichess games for free, with no account: Stockfish grades every move. Then practice openings, middlegames and endgames, or play a bot.",
  openGraph: { type: "website", siteName: "Afterplay" },
  twitter: { card: "summary_large_image" }, // the picture is opengraph-image.tsx
};

export const viewport: Viewport = {
  viewportFit: "cover", // so env(safe-area-inset-*) keeps the menu clear of the iPhone home bar
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The script changes <html> before React arrives, so React shouldn't compare its attributes.
    <html lang="en" data-theme="dark" data-board="blue" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LOOK_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
