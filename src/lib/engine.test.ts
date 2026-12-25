import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Engine } from "./engine";

/** A stand-in for the engine's worker: loads at once, and searches until told otherwise. */
class FakeWorker {
  static last: FakeWorker;
  onmessage: (e: { data: string }) => void = () => undefined;
  onerror: (e: { message: string }) => void = () => undefined;
  constructor() {
    FakeWorker.last = this;
  }
  postMessage(cmd: string) {
    const answer = { uci: "uciok", isready: "readyok" }[cmd];
    if (answer) queueMicrotask(() => this.onmessage({ data: answer }));
  }
  terminate() {}
}

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const search = { depth: 5, multiPv: 1, maxMs: 100 };

beforeEach(() => vi.stubGlobal("Worker", FakeWorker));
afterEach(() => vi.unstubAllGlobals());

describe("an engine that breaks", () => {
  it("says so when it can't load", async () => {
    vi.stubGlobal("Worker", class extends FakeWorker { postMessage() {} });
    const e = new Engine();
    const asked = e.newGame();
    FakeWorker.last.onerror({ message: "no wasm" });
    await expect(asked).rejects.toThrow("no wasm");
  });

  it.each([
    ["a search", (e: Engine) => e.analyze(START, search)],
    ["a bot's move", (e: Engine) => e.limitedMove(START, { elo: 1500, depth: 5, maxMs: 100 })],
  ])("ends %s that was running", async (_, ask) => {
    const e = new Engine();
    await e.newGame();
    const asked = ask(e);
    await Promise.resolve();
    setTimeout(() => FakeWorker.last.onerror({ message: "out of memory" }));
    await expect(asked).rejects.toThrow("out of memory");
  }, 1000);
});
