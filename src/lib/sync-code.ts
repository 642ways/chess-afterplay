/*
 * The private code that connects your devices, and the lock it makes.
 * Two things come from the code, and neither leads back to it: the id the server files the
 * progress under, and the key that locks it. Only the id leaves your device, so the server
 * and the database hold progress they can't read.
 */

const LETTERS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"; // no I, L, O or U: easy to misread
export const CODE_LENGTH = 25; // 125 bits: nobody guesses it

export function makeCode(): string {
  return [...crypto.getRandomValues(new Uint8Array(CODE_LENGTH))].map((b) => LETTERS[b & 31]).join("");
}

/** A code as typed or pasted: spaces, dashes and small letters are fine, and so are O for 0 and I or L for 1. Null when it can't be one. */
export function readCode(text: string): string | null {
  const code = text.toUpperCase().replace(/[\s\p{Pd}]/gu, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  return code.length === CODE_LENGTH && [...code].every((c) => LETTERS.includes(c)) ? code : null;
}

/** "ABCDE-FGHJK-…", to read or type. */
export const showCode = (code: string) => code.match(/.{1,5}/g)!.join("-");

export interface CodeKeys {
  id: string; // 64 hex letters
  key: CryptoKey;
}

const hash = async (text: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));

export async function keysOf(code: string): Promise<CodeKeys> {
  const [id, key] = await Promise.all([hash(`afterplay id ${code}`), hash(`afterplay key ${code}`)]);
  return {
    id: [...id].map((b) => b.toString(16).padStart(2, "0")).join(""),
    key: await crypto.subtle.importKey("raw", key, "AES-GCM", false, ["encrypt", "decrypt"]),
  };
}

/** Older browsers can't pack or lock. */
export const canSync = () => typeof CompressionStream !== "undefined" && !!globalThis.crypto?.subtle;

const through = async (bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

/** Packs and locks a value. */
export async function seal(key: CryptoKey, value: unknown): Promise<string> {
  const packed = await through(new TextEncoder().encode(JSON.stringify(value)), new CompressionStream("gzip"));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const locked = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, packed));
  let text = "";
  for (const part of [iv, locked]) for (let i = 0; i < part.length; i += 8192) text += String.fromCharCode(...part.subarray(i, i + 8192));
  return btoa(text);
}

/** Opens it again. Throws when the key is wrong or a single letter changed. */
export async function unseal(key: CryptoKey, text: string): Promise<unknown> {
  const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  const packed = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.subarray(0, 12) }, key, bytes.subarray(12)));
  return JSON.parse(new TextDecoder().decode(await through(packed, new DecompressionStream("gzip"))));
}
