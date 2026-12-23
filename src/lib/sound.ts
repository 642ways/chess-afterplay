import { Chess } from "chess.js";

/*
 * Move sounds, made on the spot: no files to download. On an iPhone they follow the silent switch.
 */

export type Sound = "move" | "capture" | "check" | "end";

const pieces = (fen: string) => fen.split(" ")[0].replace(/[^a-z]/gi, "").length;

/** What to play when the board goes from one position to another. */
export function soundFor(before: string, after: string): Sound | null {
  if (before === after) return null;
  try {
    const c = new Chess(after);
    if (c.isCheckmate() || c.isStalemate()) return "end";
    if (c.isCheck()) return "check";
  } catch {
    return null; // not a position from a game
  }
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

/** A knock on wood: a short burst of noise with a low tone under it. */
function knock(c: AudioContext, at: number, volume: number, pitch: number) {
  const length = 0.07;
  const noise = c.createBuffer(1, Math.ceil(c.sampleRate * length), c.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 6;
  const click = new AudioBufferSourceNode(c, { buffer: noise });
  const wood = new BiquadFilterNode(c, { type: "bandpass", frequency: pitch * 6, Q: 1.2 });
  click.connect(wood).connect(new GainNode(c, { gain: volume })).connect(c.destination);
  click.start(at);
  tone(c, at, volume * 0.8, pitch, 0.08);
}

function tone(c: AudioContext, at: number, volume: number, pitch: number, length: number) {
  const o = new OscillatorNode(c, { type: "sine", frequency: pitch });
  const g = new GainNode(c, { gain: 0 });
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(volume, at + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, at + length);
  o.connect(g).connect(c.destination);
  o.start(at);
  o.stop(at + length);
}

export function playSound(s: Sound) {
  wakeSound();
  const c = context;
  if (!c) return;
  const now = c.currentTime + 0.005;
  if (s === "capture") {
    knock(c, now, 0.5, 250);
    knock(c, now + 0.045, 0.35, 180);
    return;
  }
  knock(c, now, 0.4, 200);
  if (s === "check") tone(c, now + 0.06, 0.12, 740, 0.22);
  if (s === "end") [523, 659, 784].forEach((p, i) => tone(c, now + 0.1 + i * 0.11, 0.1, p, 0.35));
}
