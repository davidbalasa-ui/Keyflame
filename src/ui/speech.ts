// Reading out loud with the browser's own voice (no network, nothing recorded). Shared by Spelling
// (the word to spell) and Math (🔊 Hear the question). Always tap-to-hear: Safari only lets speech
// start from a tap, and nothing here ever speaks on its own.

/** True when this browser can read words out loud. */
export const canSpeak = (): boolean => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

let voice: SpeechSynthesisVoice | null | undefined;
function pickVoice(): SpeechSynthesisVoice | null {
  if (voice) return voice;
  const all = speechSynthesis.getVoices();
  if (!all.length) return null;
  voice = all.find((v) => v.lang === 'en-US' && v.localService) ?? all.find((v) => v.lang.startsWith('en') && v.localService) ?? all.find((v) => v.lang.startsWith('en')) ?? null;
  return voice;
}

let hooked = false;
function hook(): void {
  if (hooked || !canSpeak()) return;
  hooked = true;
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

/** Says text, stopping anything already being said. */
export function speak(text: string, rate = 0.9): void {
  if (!canSpeak() || !text.trim()) return;
  hook();
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  u.rate = rate;
  const v = pickVoice();
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}

/** Stops speaking. */
export function hush(): void {
  if (canSpeak()) speechSynthesis.cancel();
}

/** Says a word slowly. Safari only allows the first one from a tap, which is how every round starts. */
export const sayWord = (word: string): void => speak(word, 0.8);
