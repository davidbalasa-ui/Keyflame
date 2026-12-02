// Keyflame Spelling: Hear it, spell it. Opens from keyflame.org/spelling or the Spelling chip
// on Home. The game says a word, the rider spells it on big letter keys. A miss shows the
// word with the wrong letters marked, then hides it for one more try.

import { SPELL_LEVELS, spellLevel } from '../../content/spelling';
import { noteAnswer, pickRound } from '../../game/drill';
import { drillPoints, recordDrill } from '../../game/progress';
import { letterMarks, spellProgress, spelledRight, suggestedSpellLevel } from '../../game/spelling';
import { go, persist, profile } from '../app';
import { button, h, replay } from '../dom';
import { ROUND_SIZE, drillResult, drillState, growthMeter, letterPad, levelGrid, roundDots } from '../drillParts';
import { sfx } from '../sound';
import { hub, refreshEmbers, topBar } from './hub';

/** True when this browser can read words out loud. */
export const canSpeak = (): boolean => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

let voice: SpeechSynthesisVoice | null | undefined;
function pickVoice(): SpeechSynthesisVoice | null {
  if (voice !== undefined) return voice;
  const all = speechSynthesis.getVoices();
  if (!all.length) return null;
  voice = all.find((v) => v.lang === 'en-US' && v.localService) ?? all.find((v) => v.lang.startsWith('en') && v.localService) ?? all.find((v) => v.lang.startsWith('en')) ?? null;
  return voice;
}

/** Says a word slowly. Safari only allows the first one from a tap, which is how every round starts. */
export function sayWord(word: string): void {
  if (!canSpeak()) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(word);
  u.lang = 'en-US';
  u.rate = 0.8;
  const v = pickVoice();
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}

export const spellingHome = (root: HTMLElement): (() => void) => {
  document.body.classList.add('theme-spelling');
  const p = profile();
  const st = drillState(p, 'spelling');
  const tiles = SPELL_LEVELS.map((l) => ({ id: l.id, label: l.label, sample: l.sample, ...spellProgress(st.log, l) }));
  const suggested = st.level && SPELL_LEVELS.some((l) => l.id === st.level) ? st.level : suggestedSpellLevel(st.log).id;
  root.append(
    topBar(() => go(hub), 'Home'),
    h('main', { class: 'drill-home spell-home' }, h('h1', { class: 'drill-title' }, h('span', { 'aria-hidden': 'true' }, '🔤 '), 'Spelling'), levelGrid(tiles, suggested, (id) => go(spellRound(id)))),
  );
  return () => document.body.classList.remove('theme-spelling');
};

const PEEK_MS = 1600;

export const spellRound = (levelId: string) => (root: HTMLElement): (() => void) => {
  const p = profile();
  const st = drillState(p, 'spelling');
  const level = spellLevel(levelId);
  st.level = level.id;
  // With sound off or no voice, every word starts as a quick look instead.
  const speak = canSpeak() && p.settings.sound !== false;
  const words = pickRound(st.log, level.words, ROUND_SIZE);
  const started = Date.now();
  let i = 0;
  let typed = '';
  let tries = 0;
  let firstTry = 0;
  let retry = 0;
  let waiting = false;
  let peekTimer = 0;

  const dots = roundDots(words.length);
  const meter = growthMeter(p, 'spelling');
  const slots = h('div', { class: 'spell-slots', 'aria-live': 'polite' });
  const reveal = h('div', { class: 'spell-reveal', 'aria-live': 'polite' });
  const hear = button(h('span', {}, '🔊 Hear it'), () => (sfx.click(), sayWord(words[i])), 'btn spell-hear');
  const peek = button(h('span', {}, '👀 Peek'), () => peekWord(), 'btn ghost spell-peek');
  hear.hidden = !speak;
  const card = h('div', { class: 'drill-card spell-card' }, h('div', { class: 'spell-tools' }, hear, peek), reveal, slots);
  const note = h('p', { class: 'drill-note', 'aria-live': 'polite' });
  const gotIt = button('Got it ›', () => hideAndRetry(), 'btn drill-next');
  const next = button('Next ›', () => advance(), 'btn drill-next');
  gotIt.hidden = true;
  next.hidden = true;

  const word = (): string => words[i];
  const drawSlots = (): void => {
    const w = word();
    slots.replaceChildren(...w.split('').map((_, n) => h('span', { class: `slot${typed[n] ? ' on' : ''}${n === typed.length ? ' cur' : ''}` }, typed[n] ?? '')));
    // Letters past the word's length still show, so nothing typed goes missing.
    if (typed.length > w.length) slots.append(...typed.slice(w.length).split('').map((ch) => h('span', { class: 'slot on extra' }, ch)));
    slots.setAttribute('aria-label', typed ? `Typed ${typed.split('').join(' ')}` : `${w.length} letters`);
  };
  const showWord = (marks?: boolean[]): void => {
    reveal.replaceChildren(...word().split('').map((ch, n) => h('span', { class: marks && !marks[n] ? 'bad' : '' }, ch)));
    reveal.classList.add('on');
  };
  const hideWord = (): void => {
    clearTimeout(peekTimer);
    reveal.classList.remove('on');
    reveal.replaceChildren();
  };
  const peekWord = (): void => {
    if (waiting) return;
    sfx.click();
    showWord();
    clearTimeout(peekTimer);
    peekTimer = window.setTimeout(hideWord, PEEK_MS);
  };
  const begin = (): void => {
    typed = '';
    tries = 0;
    waiting = false;
    card.classList.remove('right');
    note.textContent = '';
    gotIt.hidden = true;
    next.hidden = true;
    hideWord();
    dots.mark(i, 'now');
    drawSlots();
    if (speak) sayWord(word());
    else peekWord();
  };
  const advance = (): void => {
    i++;
    if (i >= words.length) return finish();
    begin();
  };
  const hideAndRetry = (): void => {
    hideWord();
    gotIt.hidden = true;
    waiting = false;
    typed = '';
    note.textContent = 'Your turn';
    drawSlots();
  };
  const check = (): void => {
    if (waiting || !typed) return;
    const w = word();
    tries++;
    if (spelledRight(w, typed)) {
      waiting = true;
      const first = tries === 1;
      if (first) firstTry++;
      else retry++;
      noteAnswer(st.log, w, first);
      dots.mark(i, first ? 'first' : 'retry');
      meter.update(drillPoints(firstTry, retry));
      card.classList.add('right');
      hideWord();
      sfx.coin();
      setTimeout(advance, 700);
      return;
    }
    sfx.miss();
    replay(card, 'shake');
    waiting = true;
    showWord(letterMarks(w, typed));
    if (tries === 1) {
      noteAnswer(st.log, w, false);
      gotIt.hidden = false;
      gotIt.focus();
      return;
    }
    dots.mark(i, 'miss');
    next.hidden = false;
    next.focus();
  };
  const onKey = (k: string): void => {
    if (waiting) {
      if (k !== 'enter') return;
      if (!gotIt.hidden) hideAndRetry();
      else if (!next.hidden) advance();
      return;
    }
    if (k === 'enter') return check();
    if (k === 'back') typed = typed.slice(0, -1);
    else if (/^[a-z]$/.test(k) && typed.length < word().length + 3) typed += k;
    else return;
    sfx.key();
    drawSlots();
  };
  const finish = (): void => {
    if (canSpeak()) speechSynthesis.cancel();
    const reward = recordDrill(p, { mode: 'spelling', firstTry, retry, durationMs: Date.now() - started });
    persist();
    refreshEmbers();
    drillResult(root, p, 'spelling', { title: firstTry >= words.length - 1 ? 'Super speller!' : 'Round done!', firstTry, total: words.length, reward, again: () => go(spellRound(level.id)), levels: () => go(spellingHome) });
  };
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.modal-backdrop')) return;
    const k = e.key === 'Enter' ? 'enter' : e.key === 'Backspace' ? 'back' : e.key.toLowerCase();
    if (k === 'enter' || k === 'back' || /^[a-z]$/.test(k)) {
      e.preventDefault();
      onKey(k);
    }
  };
  window.addEventListener('keydown', onKeyDown);

  root.append(
    topBar(() => go(spellingHome), 'Spelling'),
    h('main', { class: 'drill-play spell-play' }, h('div', { class: 'drill-head' }, h('strong', { class: 'drill-level' }, level.label), dots.el, meter.el), card, note, gotIt, next, letterPad(onKey)),
  );
  document.body.classList.add('drill-fit', 'theme-spelling');
  begin();
  return () => {
    clearTimeout(peekTimer);
    document.body.classList.remove('drill-fit', 'theme-spelling');
    window.removeEventListener('keydown', onKeyDown);
    if (canSpeak()) speechSynthesis.cancel();
  };
};
