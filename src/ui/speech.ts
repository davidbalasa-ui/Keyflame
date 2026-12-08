// Reading out loud with the browser's own voice (no network, nothing recorded). Shared by Spelling
// (the word to spell) and Math (🔊 Hear the question). Always tap-to-hear: Safari only lets speech
// start from a tap, and nothing here ever speaks on its own.

/** True when this browser can read words out loud. */
export const canSpeak = (): boolean => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

/** The English this device is set to (en-GB, en-AU...), or en-US when it is set to another language. */
export const speechLang = (): string => {
  const l = typeof navigator !== 'undefined' ? navigator.language ?? '' : '';
  return /^en\b/i.test(l) ? l : 'en-US';
};

/** The voice to use: the device's own English first, then US English, then any English. On-device voices first. */
export function chooseVoice<V extends { lang: string; localService: boolean }>(all: V[], want: string): V | null {
  const norm = (l: string): string => l.replace('_', '-').toLowerCase();
  const w = norm(want);
  const en = all.filter((v) => norm(v.lang).startsWith('en'));
  const rank = (v: V): number => (norm(v.lang) === w ? 0 : norm(v.lang) === 'en-us' ? 2 : 4) + (v.localService ? 0 : 1);
  return en.sort((x, y) => rank(x) - rank(y))[0] ?? null;
}

let voice: SpeechSynthesisVoice | null | undefined;
function pickVoice(): SpeechSynthesisVoice | null {
  if (voice) return voice;
  const all = speechSynthesis.getVoices();
  if (!all.length) return null;
  voice = chooseVoice([...all], speechLang());
  return voice;
}

/** When the voices were first asked for: a device with none after a moment has no voice at all. */
let askedAt = 0;
// True after a word was sent to the voice and nothing started. A later word that does start clears it.
let quiet = false;
/** True when the last thing said never made a sound (no voices, or the browser kept silent). */
export const speechSilent = (): boolean => quiet;
/** How long a word may take to start before the device counts as silent. */
export const SILENT_MS = 1200;

let hooked = false;
function hook(): void {
  if (hooked || !canSpeak()) return;
  hooked = true;
  askedAt = Date.now();
  speechSynthesis.getVoices();
  // Voices often arrive a moment after the page loads (Chrome, Safari).
  speechSynthesis.addEventListener?.('voiceschanged', () => {
    voice = undefined;
    pickVoice();
  });
  // Never keep talking on a page the kid has left.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) speechSynthesis.cancel();
  });
  window.addEventListener('pagehide', () => speechSynthesis.cancel());
}

/** Asks the browser for its voices early, so the first word does not wait for them. */
export const warmVoice = (): void => hook();

let pending = 0;
// Each word said gets a number, so a word that was cut off by the next one never reports silence.
let turn = 0;
/**
 * Says text, stopping anything already being said. `onSilent` runs once when nothing can be heard:
 * no voices on the device, an error, or no word started within SILENT_MS (a muted tab still
 * "starts", so this catches a missing voice, not a volume switch).
 */
export function speak(text: string, rate = 0.9, onSilent?: () => void): void {
  if (!text.trim()) return;
  if (!canSpeak()) return void onSilent?.();
  const fresh = !hooked;
  hook();
  clearTimeout(pending);
  const u = new SpeechSynthesisUtterance(text);
  const v = pickVoice();
  u.lang = v?.lang ?? speechLang();
  u.rate = rate;
  if (v) u.voice = v;
  const mine = ++turn;
  let settled = false;
  let watch = 0;
  const silent = (): void => {
    if (settled || mine !== turn) return;
    settled = true;
    clearTimeout(watch);
    quiet = true;
    onSilent?.();
  };
  u.onstart = () => {
    clearTimeout(watch);
    quiet = false;
    settled = true;
  };
  u.onerror = (e) => {
    // Stopped on purpose (the next word, or leaving the page) is not silence.
    if (e.error !== 'interrupted' && e.error !== 'canceled') silent();
  };
  const send = (): void => {
    // No voices a while after asking: this device cannot speak at all.
    if (!v && !fresh && Date.now() - askedAt > SILENT_MS && !speechSynthesis.getVoices().length) return silent();
    speechSynthesis.speak(u);
    watch = window.setTimeout(silent, SILENT_MS);
  };
  // Some Safari versions drop a speak() that comes in the same tick as cancel(). So only cancel
  // when something is being said, and then speak a tick later. With nothing to stop, speak right
  // away: Safari wants the first word inside the tap itself.
  if (speechSynthesis.speaking || speechSynthesis.pending) {
    speechSynthesis.cancel();
    pending = window.setTimeout(send, 60);
  } else send();
}

/** Stops speaking. */
export function hush(): void {
  clearTimeout(pending);
  turn++;
  if (canSpeak()) speechSynthesis.cancel();
}

/** Says a word slowly. Safari only allows the first one from a tap, which is how every round starts. */
export const sayWord = (word: string, onSilent?: () => void): void => speak(word, 0.8, onSilent);
