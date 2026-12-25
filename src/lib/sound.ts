import { Chess, type Square } from "chess.js";
import { slides } from "./board-moves";
import type { Color } from "./types";

/*
 * Move sounds, made on the spot: no files to download. On an iPhone they follow the silent switch.
 * Length, pitch and loudness follow chess.com's sounds, so they feel familiar; the sounds are this site's own.
 */

export type Sound = "move" | "opponent" | "capture" | "castle" | "promote" | "check" | "start" | "end" | "result" | "illegal";

const pieces = (fen: string) => fen.split(" ")[0].replace(/[^a-z]/gi, "").length;
const pawns = (fen: string) => fen.split(" ")[0].replace(/[^p]/gi, "").length;

/** What to play when the board goes from one position to another. you: the side you play, if it is one of them. */
export function soundFor(before: string, after: string, you?: Color): Sound | null {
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
  if (pieces(after) < pieces(before)) return "capture";
  return you && before.split(" ")[1] !== you ? "opponent" : "move";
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
function tone(c: BaseAudioContext, at: number, volume: number, pitch: number, length: number) {
  const o = new OscillatorNode(c, { frequency: pitch });
  const g = new GainNode(c, { gain: 0 });
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(volume, at + 0.0012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  o.connect(g).connect(c.destination);
  o.start(at);
  o.stop(at + length);
}

/** Noise around one pitch: the click where two pieces touch, or a piece that slides over the board. */
function noise(c: BaseAudioContext, at: number, volume: number, pitch: number, length: number, fade = 4) {
  const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * length), c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** fade;
  const n = new AudioBufferSourceNode(c, { buffer });
  n.connect(new BiquadFilterNode(c, { type: "bandpass", frequency: pitch, Q: 0.8 }))
    .connect(new GainNode(c, { gain: volume }))
    .connect(c.destination);
  n.start(at);
}

/** A piece put on a wooden board: a few tones that aren't in tune, gone at once. The high ones stop first. */
function tap(c: BaseAudioContext, at: number, volume: number, pitches: number[], length = 0.055) {
  tone(c, at, volume * 0.22, 235, length);
  for (const p of pitches) tone(c, at, volume / Math.sqrt(pitches.length), p, length * (p > 1100 ? 0.6 : 1));
  tone(c, at, volume * 0.5, pitches[pitches.length - 1] * 1.6, length * 0.55);
  noise(c, at, volume * 1.3, 1500, 0.006);
}

/** The short tones a game starts with, going up, and ends with, going down. */
function tones(c: BaseAudioContext, at: number, pitches: number[]) {
  pitches.forEach((p, i) => tone(c, at + i * 0.122, 0.46, p, 0.03));
}

/** Two low buzzes. */
function buzz(c: BaseAudioContext, at: number) {
  const o = new OscillatorNode(c, { type: "sawtooth", frequency: 117 });
  const g = new GainNode(c, { gain: 0 });
  for (const t of [at, at + 0.048]) {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.1, t + 0.008);
    g.gain.setValueAtTime(0.1, t + 0.036);
    g.gain.linearRampToValueAtTime(0, t + 0.047);
  }
  o.connect(new BiquadFilterNode(c, { type: "peaking", frequency: 600, Q: 0.8, gain: 9 }))
    .connect(new BiquadFilterNode(c, { type: "lowpass", frequency: 2600 }))
    .connect(g)
    .connect(c.destination);
  o.start(at);
  o.stop(at + 0.1);
}

/** Puts a sound on the clock of an audio context. */
export function schedule(c: BaseAudioContext, s: Sound, at: number) {
  switch (s) {
    case "move":
      return tap(c, at, 0.23, [470, 925]);
    case "opponent":
      return tap(c, at, 0.15, [452, 905]);
    case "capture":
      // The piece knocks against the other one, then lands.
      noise(c, at, 0.45, 4500, 0.03);
      tap(c, at, 0.09, [620, 940], 0.05);
      return tap(c, at + 0.008, 0.23, [780, 1140, 1460], 0.06);
    case "castle":
      // The king slides over, then the rook lands.
      noise(c, at, 0.13, 1300, 0.05, 1);
      tone(c, at + 0.036, 0.05, 215, 0.05);
      return tap(c, at + 0.092, 0.25, [463, 915]);
    case "promote":
      noise(c, at, 0.12, 2300, 0.05, 1);
      tap(c, at + 0.057, 0.13, [517, 1077], 0.04);
      return tap(c, at + 0.064, 0.24, [517, 732, 1077]);
    case "check":
      noise(c, at, 0.3, 5000, 0.016);
      return tap(c, at, 0.21, [690, 1040, 1460], 0.045);
    case "end":
      schedule(c, "check", at);
      return tones(c, at + 0.08, [624, 377]);
    case "result":
      return tones(c, at, [624, 377]);
    case "start":
      return tones(c, at, [377, 624]);
    case "illegal":
      return buzz(c, at);
  }
}

export function playSound(s: Sound) {
  // Before your first tap a sound would wait, and then play late.
  if (navigator.userActivation?.hasBeenActive === false) return;
  wakeSound();
  if (context) schedule(context, s, context.currentTime + 0.005);
}
