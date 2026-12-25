// Copies the single-threaded lite Stockfish build from node_modules into public/,
// so the browser can load it as a Web Worker. Runs on postinstall (also on Vercel).
import { appendFileSync, copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules", "stockfish");
const out = join(root, "public", "stockfish");
mkdirSync(out, { recursive: true });
for (const f of ["stockfish-19-lite-single.js", "stockfish-19-lite-single.wasm"]) {
  copyFileSync(join(src, "bin", f), join(out, f));
}
// When the .wasm doesn't download, the engine only rejects a promise, which the page never hears of.
// Thrown as an error it does, through the worker's onerror (src/lib/engine.ts).
appendFileSync(
  join(out, "stockfish-19-lite-single.js"),
  `\n/* Added by Afterplay */\nself.addEventListener("unhandledrejection", (e) => setTimeout(() => { throw e.reason; }));\n`,
);
copyFileSync(join(src, "Copying.txt"), join(out, "COPYING.txt"));
console.log("Copied Stockfish engine to public/stockfish");
