import { Chess } from "chess.js";
import { ImageResponse } from "next/og";
import { cloneElement } from "react";
import { SYMBOL } from "@/components/ClassIcon";
import { Piece } from "@/components/Pieces";

/*
 * The picture under a shared link, made once at build time. It shows what the site does:
 * a blunder (3...Nf6 lets Qxf7 mate), its grade, and the move that punishes it.
 */

export const alt = "Afterplay: a chess board with a move graded as a blunder, and an arrow showing the winning reply";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const FEN = "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4";
const SQ = 64;

export default function Image() {
  const board = new Chess(FEN).board();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 56px 0 72px", background: "#1d1c1a", color: "#f3f1ec" }}>
        <div style={{ display: "flex", flexDirection: "column", width: 500 }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 36 }}>
            <div style={{ display: "flex", flexWrap: "wrap", width: 40, height: 40, marginRight: 16, borderRadius: 8, overflow: "hidden" }}>
              {["#7b955a", "#ebe7d6", "#ebe7d6", "#7b955a"].map((c, i) => (
                <div key={i} style={{ width: 20, height: 20, background: c }} />
              ))}
            </div>
            Afterplay
          </div>
          <div style={{ marginTop: 36, fontSize: 76, lineHeight: 1.08, letterSpacing: -2 }}>Get better at chess</div>
          <div style={{ marginTop: 28, fontSize: 32, lineHeight: 1.4, color: "#c3beb3" }}>Review your games, then practice what went wrong. Free, with no account.</div>
        </div>
        <div style={{ position: "relative", display: "flex", flexWrap: "wrap", width: 8 * SQ, height: 8 * SQ }}>
          {board.flat().map((p, i) => {
            const [x, y] = [i % 8, Math.floor(i / 8)];
            const played = (x === 5 && y === 2) || (x === 6 && y === 0); // g8 to f6
            return (
              <div key={i} style={{ display: "flex", width: SQ, height: SQ, background: played ? "#e08a7c" : (x + y) % 2 ? "#7086b8" : "#eeeeee" }}>
                {p && cloneElement(Piece({ name: p.color + p.type.toUpperCase() }), { width: SQ, height: SQ })}
              </div>
            );
          })}
          <svg width={8 * SQ} height={8 * SQ} viewBox="0 0 8 8" style={{ position: "absolute", left: 0, top: 0 }}>
            <path d="M7.245 3.245L5.769 1.769" stroke="#84b84c" strokeWidth={0.2} />
            <path d="M5.5 1.5L5.96 1.578L5.578 1.96Z" fill="#84b84c" />
          </svg>
          <div style={{ position: "absolute", left: 5 * SQ - 15, top: 2 * SQ - 15, display: "flex", width: 34, height: 34, borderRadius: 17, background: "#e14c3f", color: "#fff" }}>
            <svg width={34} height={34} viewBox="0 0 20 20" fill="none" stroke="#fff" strokeLinecap="round" strokeLinejoin="round">
              {SYMBOL.blunder}
            </svg>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
