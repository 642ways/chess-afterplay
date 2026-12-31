import { Chess } from "chess.js";
import { PIECE_NAME } from "./line";

/*
 * Moves read out loud, with the voice your device already has. Hearing "knight takes E5" while the
 * square lights up teaches the names of the squares as you play.
 */

/** The move that leads from one position to the next, or null when they aren't one move apart. */
export function playedBetween(before: string, after: string): string | null {
  const [board, turn] = after.split(" ");
  if (before.split(" ")[1] === turn) return null;
  try {
    return new Chess(before).moves({ verbose: true }).find((m) => m.after.startsWith(`${board} `))?.san ?? null;
  } catch {
    return null; // not a position from a game
  }
}

/** "Nxe5+" as "knight takes E5, check". Capitals, or a voice reads "a4" as "a four" with a short a. */
export function spoken(san: string): string {
  const end = san.endsWith("#") ? ", checkmate" : san.endsWith("+") ? ", check" : "";
  if (san.startsWith("O-O")) return `castles ${san.startsWith("O-O-O") ? "queenside" : "kingside"}${end}`;
  const [, piece, from, takes, to, promoted] = /^([NBRQK])?([a-h]?[1-8]?)(x)?([a-h][1-8])(?:=([NBRQ]))?/.exec(san)!;
  const words = [piece && PIECE_NAME[piece.toLowerCase()], from.toUpperCase(), takes ? "takes" : from && "to", to.toUpperCase()].filter(Boolean);
  return `${words.join(" ")}${promoted ? `, promotes to a ${PIECE_NAME[promoted.toLowerCase()]}` : ""}${end}`;
}

/** The voice to ask for: none when the device has an American one, which it finds by itself, or else any English one. */
export function voiceFrom<T extends { lang: string }>(voices: T[]): T | undefined {
  const english = voices.filter((v) => /^en\b/i.test(v.lang.replace("_", "-")));
  return english.some((v) => /^en[-_]US/i.test(v.lang)) ? undefined : english[0];
}

export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window;

/** One move may wait for the one before it (yours, then the bot's). When you step through quickly, only the newest is said. */
export function say(text: string) {
  if (!canSpeak() || navigator.userActivation?.hasBeenActive === false) return;
  const voice = window.speechSynthesis;
  if (voice.pending) voice.cancel();
  const words = new SpeechSynthesisUtterance(text);
  const other = voiceFrom(voice.getVoices());
  words.lang = other?.lang ?? "en-US";
  if (other) words.voice = other;
  voice.speak(words);
}

let awake = false;

/** An iPhone only speaks by itself after it has spoken once because of a tap, so this says nothing, once. */
export function wakeVoice() {
  if (awake || !canSpeak()) return;
  awake = true;
  window.speechSynthesis.speak(new SpeechSynthesisUtterance(""));
}
