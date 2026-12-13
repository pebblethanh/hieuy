/* Pre-recorded audio (see scripts/tts/generate.py). Each sentence has one clip, named by a hash of
   the voice and the sentence, so a changed sentence gets a new file and an old one is never reused.
   The Python generator computes exactly the same names: keep the two in step
   (tests/audio.test.js checks they agree). */

export const CLIP_DIR = "/audio/c/";
export const MANIFEST = "/audio/manifest.json";

/** The words as spoken: what the device voice reads and what the clip was recorded from. */
export function spoken(text) {
  return String(text).normalize("NFC").replace(/…/g, "").replace(/\s—\s/g, ". ").replace(/\s+/g, " ").trim();
}

const OFFSET = 0xcbf29ce484222325n, PRIME = 0x100000001b3n, MASK = 0xffffffffffffffffn;
/** 64-bit FNV-1a over UTF-8, as 16 hex digits. */
export function fnv64(str) {
  let h = OFFSET;
  for (const b of new TextEncoder().encode(str)) h = ((h ^ BigInt(b)) * PRIME) & MASK;
  return h.toString(16).padStart(16, "0");
}

export function clipKey(voice, text) {
  return fnv64(`${voice}\n${spoken(text)}`);
}
export const clipUrl = (key) => `${CLIP_DIR}${key}.mp3`;
