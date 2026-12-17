import { Chess } from "chess.js";
import { describe, expect, test } from "vitest";
import { parsePgn, SAMPLE_PGN } from "./pgn";
import { decodeShare, encodeShare, sharePgn } from "./share";
import { MAX_PLIES, packGame, unpackGame, type ShareGame } from "./share-codec";

const OPERA = parsePgn(SAMPLE_PGN);

/** A random legal game, reproducible from the seed. */
function randomGame(seed: number, plies: number, fen?: string): string[] {
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const c = new Chess(fen);
  const sans: string[] = [];
  while (sans.length < plies) {
    const moves = c.moves();
    if (!moves.length) break;
    const m = moves[Math.floor(rnd() * moves.length)];
    c.move(m);
    sans.push(m);
  }
  return sans;
}

describe("share codec", () => {
  test("random games round-trip exactly, with names, ratings and custom starts", () => {
    for (let t = 1; t <= 25; t++) {
      const startFen = t % 5 === 0 ? "8/P6k/8/8/8/8/6pK/8 w - - 0 60" : undefined; // both sides can promote
      const g: ShareGame = {
        level: t % 3,
        result: ["1-0", "0-1", "1/2-1/2", "*"][t % 4],
        white: t % 4 ? "Paul Morphy" : undefined,
        black: t % 3 ? "Ñandú Żółć 李" : undefined,
        whiteElo: t % 2 ? 2850 : undefined,
        blackElo: t % 7 ? 4095 : undefined,
        startFen,
        sans: randomGame(t, 40 + t * 4, startFen),
      };
      const back = unpackGame(packGame(g));
      expect(back).toEqual(g);
    }
  });

  test("the Opera Game with both names fits in about 70 characters", () => {
    const code = packGame({ level: 1, result: "1-0", white: "Paul Morphy", black: "Duke Karl / Count Isouard", sans: OPERA.moves.map((m) => m.san) });
    expect(code.length).toBeLessThanOrEqual(75);
  });

  test("a damaged code is rejected, never decoded into a different game", () => {
    const g: ShareGame = { level: 1, result: "1-0", white: "Paul Morphy", sans: OPERA.moves.map((m) => m.san) };
    const code = packGame(g);
    const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    const accepted: string[] = [];
    for (let cut = 1; cut < code.length; cut++) {
      try {
        unpackGame(code.slice(0, -cut));
        accepted.push(`cut ${cut}`);
      } catch {
        // rejected, as it should be
      }
    }
    for (let i = 0; i < code.length; i += 3) {
      for (const ch of B64.slice(0, 16)) {
        if (ch === code[i]) continue;
        try {
          const back = unpackGame(code.slice(0, i) + ch + code.slice(i + 1));
          if (JSON.stringify(back) !== JSON.stringify(unpackGame(code))) accepted.push(`char ${i}=${ch}`);
        } catch {
          // rejected
        }
      }
    }
    expect(accepted).toEqual([]);
    expect(() => unpackGame("!!")).toThrow();
    expect(() => unpackGame("")).toThrow();
  });

  test("games longer than the limit are refused rather than encoded", () => {
    expect(() => packGame({ level: 0, result: "*", sans: new Array(MAX_PLIES + 1).fill("Nf3") })).toThrow();
  });
});

describe("share links", () => {
  test("encode then decode gives back the same game and depth", async () => {
    const frag = await encodeShare(OPERA, "deep");
    expect(frag.startsWith("m")).toBe(true);
    const shared = await decodeShare("#" + frag);
    expect(shared?.preset).toBe("deep");
    expect(shared?.pgn).toBe(sharePgn(OPERA)); // what the app compares to skip re-analysis
    const again = parsePgn(shared!.pgn);
    expect(again.moves.map((m) => m.san)).toEqual(OPERA.moves.map((m) => m.san));
    expect([again.white, again.black, again.result]).toEqual([OPERA.white, OPERA.black, OPERA.result]);
  });

  test("first-format links (#g=...&d=...) still open", async () => {
    const pgn = '[White "Alice"]\n[Black "Bob"]\n[Result "0-1"]\n\n1. f3 e5 2. g4 Qh4# 0-1';
    const zipped = await new Response(new Blob([new TextEncoder().encode(pgn)]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer();
    const b64 = Buffer.from(zipped).toString("base64url");
    const shared = await decodeShare(`#g=z${b64}&d=fast`);
    expect(shared?.pgn).toBe(pgn);
    expect(shared?.preset).toBe("fast");
  });

  test("anything else is not a share link", async () => {
    expect(await decodeShare("")).toBeNull();
    expect(await decodeShare("#section-2")).toBeNull();
    expect(await decodeShare("#mXYZ")).toBeNull(); // damaged
  });
});
