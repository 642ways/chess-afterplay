import { Chess, type Square } from "chess.js";
import { slides } from "./board-moves";

/*
 * Move sounds, made on the spot: no files to download. On an iPhone they follow the silent switch.
 */

export type Sound = "move" | "capture" | "castle" | "promote" | "check" | "start" | "end" | "result" | "illegal";

const pieces = (fen: string) => fen.split(" ")[0].replace(/[^a-z]/gi, "").length;
const pawns = (fen: string) => fen.split(" ")[0].replace(/[^p]/gi, "").length;

/** What to play when the board goes from one position to another. */
export function soundFor(before: string, after: string): Sound | null {
  if (before === after) return null;
  let last: Chess;
  try {
    last = new Chess(after);
  } catch {
    return null; // not a position from a game
  }
  if (last.isCheckmate() || last.isStalemate()) return "end";
  if (last.isCheck()) return "check";
  const moved = slides(before, after);
  const was = (sq: string) => new Chess(before, { skipValidation: true }).get(sq as Square)?.type;
  // A pawn that is gone from the row before the last, while its piece stands on the last one.
  if (moved.length === 1 && /[18]$/.test(moved[0].to) && pawns(after) < pawns(before) && was(moved[0].from) === "p") return "promote";
  if (moved.length === 2 && moved.some(({ from, to }) => /^e[18]$/.test(from) && /^[cg][18]$/.test(to) && was(from) === "k")) return "castle";
  return pieces(after) < pieces(before) ? "capture" : "move";
}

let context: AudioContext | null = null;

/** Phones only allow sound after a tap, so call this from one. */
export function wakeSound() {
  try {
    context ??= new AudioContext();
    if (context.state !== "running") void context.resume().catch(() => {});
  } catch {
    // No sound on this device.
  }
}

/** One tone that dies away. */
function tone(c: BaseAudioContext, at: number, volume: number, pitch: number, length: number, type: OscillatorType = "sine") {
  const o = new OscillatorNode(c, { type, frequency: pitch });
  const g = new GainNode(c, { gain: 0 });
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(volume, at + 0.0015);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  o.connect(g).connect(c.destination);
  o.start(at);
  o.stop(at + length);
}

/** How a small block of wood rings: its overtones aren't in tune, and the high ones stop first. */
const WOOD = [
  { ratio: 1, volume: 1, length: 0.085 },
  { ratio: 2.3, volume: 0.6, length: 0.045 },
  { ratio: 4.2, volume: 0.35, length: 0.024 },
  { ratio: 6.6, volume: 0.2, length: 0.013 },
];

/** A wooden piece put on a board: the click where they touch, the wood ringing, and the board under it. */
function knock(c: BaseAudioContext, at: number, volume: number, pitch: number) {
  const click = c.createBuffer(1, Math.ceil(c.sampleRate * 0.012), c.sampleRate);
  const data = click.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 8;
  const touch = new AudioBufferSourceNode(c, { buffer: click });
  touch
    .connect(new BiquadFilterNode(c, { type: "bandpass", frequency: pitch * 5, Q: 0.7 }))
    .connect(new GainNode(c, { gain: volume * 1.1 }))
    .connect(c.destination);
  touch.start(at);
  for (const w of WOOD) tone(c, at, volume * 0.5 * w.volume, pitch * w.ratio, w.length);
  tone(c, at, volume * 0.5, 130, 0.07);
}

/** The three notes that end a game. */
function close(c: BaseAudioContext, at: number) {
  [784, 659, 523].forEach((p, i) => tone(c, at + 0.1 + i * 0.12, 0.12, p, 0.45));
}

/** Puts a sound on the clock of an audio context. */
export function schedule(c: BaseAudioContext, s: Sound, at: number) {
  if (s === "illegal") {
    tone(c, at, 0.36, 260, 0.09, "triangle");
    tone(c, at + 0.1, 0.36, 200, 0.13, "triangle");
  } else if (s === "result") {
    close(c, at); // a draw or a resignation: the move before it, if any, has its own knock
  } else if (s === "capture") {
    // The piece knocks against the other one, then lands.
    knock(c, at, 0.4, 760);
    knock(c, at + 0.032, 0.36, 470);
  } else if (s === "castle") {
    knock(c, at, 0.42, 430);
    knock(c, at + 0.12, 0.46, 390);
  } else {
    knock(c, at, 0.46, 430);
    if (s === "check") {
      knock(c, at + 0.07, 0.36, 900);
      tone(c, at + 0.07, 0.1, 1320, 0.16);
    }
    if (s === "promote") [784, 988, 1319].forEach((p, i) => tone(c, at + 0.07 + i * 0.065, 0.12, p, 0.28));
    if (s === "start") [523, 784].forEach((p, i) => tone(c, at + 0.09 + i * 0.1, 0.11, p, 0.35));
    if (s === "end") close(c, at);
  }
}

export function playSound(s: Sound) {
  // Before your first tap a sound would wait, and then play late.
  if (navigator.userActivation?.hasBeenActive === false) return;
  wakeSound();
  if (context) schedule(context, s, context.currentTime + 0.005);
}
