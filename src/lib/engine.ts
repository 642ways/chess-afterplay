import type { EngineLine, Score } from "./types";

export const ENGINE_URL = "/stockfish/stockfish-19-lite-single.js";

type Listener = (line: string) => void;

/**
 * Thin UCI wrapper around the Stockfish Web Worker.
 * One search at a time; callers await each analyze() call.
 */
export class Engine {
  private worker: Worker;
  private listeners = new Set<Listener>();
  private ready: Promise<void>;
  private broken: Promise<never>; // rejects when the worker fails, while loading or later; every wait races it
  private multiPv = 1;
  private dead = false;

  constructor(url = ENGINE_URL, hashMb = 32) {
    this.worker = new Worker(url);
    this.worker.onmessage = (e: MessageEvent) => {
      const data = typeof e.data === "string" ? e.data : String(e.data);
      for (const line of data.split("\n")) {
        if (line) this.listeners.forEach((l) => l(line));
      }
    };
    this.broken = new Promise<never>((_, reject) => {
      this.worker.onerror = (err) => reject(new Error(err.message || "The engine failed to load."));
    });
    this.broken.catch(() => undefined); // told to whoever waits for the engine, if anyone does
    this.ready = this.load(hashMb);
    this.ready.catch(() => undefined);
  }

  private async load(hashMb: number) {
    const started = this.waitFor("uciok");
    this.send("uci");
    await started;
    this.send(`setoption name Hash value ${hashMb}`);
    this.send("isready");
    await this.waitFor("readyok");
  }

  private send(cmd: string) {
    if (!this.dead) this.worker.postMessage(cmd);
  }

  private waitFor(token: string): Promise<string> {
    const answer = new Promise<string>((resolve) => {
      const l: Listener = (line) => {
        if (line.startsWith(token)) {
          this.listeners.delete(l);
          resolve(line);
        }
      };
      this.listeners.add(l);
    });
    return Promise.race([answer, this.broken]);
  }

  async newGame() {
    await this.ready;
    this.send("ucinewgame");
    this.send("isready");
    await this.waitFor("readyok");
  }

  /**
   * Search one position. Scores come back from White's point of view.
   * onUpdate, if given, gets the lines so far each time the search reports (for live evaluation).
   */
  async analyze(
    fen: string,
    opts: { depth: number; multiPv: number; maxMs: number; onUpdate?: (lines: EngineLine[]) => void },
  ): Promise<EngineLine[]> {
    await this.ready;
    if (this.dead) throw new Error("Engine stopped.");
    if (opts.multiPv !== this.multiPv) {
      this.send(`setoption name MultiPV value ${opts.multiPv}`);
      this.multiPv = opts.multiPv;
    }
    const blackToMove = fen.split(" ")[1] === "b";
    const lines = new Map<number, EngineLine>();
    const sorted = () => [...lines.entries()].sort((a, b) => a[0] - b[0]).map(([, l]) => l);

    const done = new Promise<void>((resolve) => {
      const l: Listener = (line) => {
        if (line.startsWith("info ") && line.includes(" pv ")) {
          const parsed = parseInfo(line, blackToMove);
          if (parsed) {
            lines.set(parsed.multipv, parsed.line);
            opts.onUpdate?.(sorted());
          }
        } else if (line.startsWith("bestmove")) {
          this.listeners.delete(l);
          resolve();
        }
      };
      this.listeners.add(l);
    });

    this.send(`position fen ${fen}`);
    this.send(`go depth ${opts.depth} movetime ${opts.maxMs}`);
    await Promise.race([done, this.broken]);
    return sorted();
  }

  /**
   * The move the engine plays when held to a rating (its own limit covers 1320 to 3190).
   * The limit is lifted again before this returns, so it never reaches analyze().
   */
  async limitedMove(fen: string, opts: { elo: number; depth: number; maxMs: number }): Promise<string> {
    await this.ready;
    if (this.dead) throw new Error("Engine stopped.");
    // With the limit on, the engine picks among its lines, so extra lines would make it weaker.
    if (this.multiPv !== 1) {
      this.send("setoption name MultiPV value 1");
      this.multiPv = 1;
    }
    this.send(`setoption name UCI_Elo value ${opts.elo}`);
    this.send("setoption name UCI_LimitStrength value true");
    const done = this.waitFor("bestmove");
    this.send(`position fen ${fen}`);
    this.send(`go depth ${opts.depth} movetime ${opts.maxMs}`);
    const line = await done;
    this.send("setoption name UCI_LimitStrength value false");
    return line.split(" ")[1];
  }

  /** End the current search early; its analyze() call resolves with what it has. */
  stop() {
    this.send("stop");
  }

  terminate() {
    this.dead = true;
    this.listeners.clear();
    this.worker.terminate();
  }
}

export function parseInfo(line: string, blackToMove: boolean): { multipv: number; line: EngineLine } | null {
  const t = line.split(" ");
  const at = (k: string) => t.indexOf(k);
  const si = at("score");
  const pi = at("pv");
  if (si < 0 || pi < 0) return null;
  // Bound scores are partial results; skip them.
  if (t[si + 3] === "lowerbound" || t[si + 3] === "upperbound") return null;
  const raw = parseInt(t[si + 2], 10);
  if (Number.isNaN(raw)) return null;
  const sign = blackToMove ? -1 : 1;
  let score: Score;
  if (t[si + 1] === "mate") {
    if (raw === 0) return null;
    score = { kind: "mate", value: sign * raw };
  } else {
    score = { kind: "cp", value: sign * raw };
  }
  const mi = at("multipv");
  const di = at("depth");
  return {
    multipv: mi >= 0 ? parseInt(t[mi + 1], 10) : 1,
    line: { score, pv: t.slice(pi + 1), depth: di >= 0 ? parseInt(t[di + 1], 10) : 0 },
  };
}
