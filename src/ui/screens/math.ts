// Keyflame Math, part one: Spark facts. Opens from keyflame.org/math or the Math chip on Home.
// Ten facts a round on a big number pad. No timer and no score that drops: a miss gets
// one more try, then the answer, and that fact comes back sooner next time.

import { MATH_LEVELS, factById, factText, isRight, levelProgress, mathLevel, suggestedMathLevel } from '../../game/math';
import { noteAnswer, pickRound } from '../../game/drill';
import { drillPoints, recordDrill } from '../../game/progress';
import { go, persist, profile } from '../app';
import { button, h, replay } from '../dom';
import { ROUND_SIZE, drillResult, drillState, growthMeter, levelGrid, numberPad, roundDots } from '../drillParts';
import { sfx } from '../sound';
import { hub, refreshEmbers, topBar } from './hub';

export const mathHome = (root: HTMLElement): (() => void) => {
  document.body.classList.add('theme-math');
  const p = profile();
  const st = drillState(p, 'math');
  const tiles = MATH_LEVELS.map((l) => ({ id: l.id, label: l.label, sample: l.sample, ...levelProgress(st.log, l) }));
  const suggested = st.level && MATH_LEVELS.some((l) => l.id === st.level) ? st.level : suggestedMathLevel(st.log).id;
  root.append(
    topBar(() => go(hub), 'Home'),
    h('main', { class: 'drill-home math-home' }, h('h1', { class: 'drill-title' }, h('span', { 'aria-hidden': 'true' }, '🔢 '), 'Math'), levelGrid(tiles, suggested, (id) => go(mathRound(id)))),
  );
  return () => document.body.classList.remove('theme-math');
};

export const mathRound = (levelId: string) => (root: HTMLElement): (() => void) => {
  const p = profile();
  const st = drillState(p, 'math');
  const level = mathLevel(levelId);
  st.level = level.id;
  const ids = pickRound(st.log, level.facts.map((f) => f.id), ROUND_SIZE);
  const started = Date.now();
  let i = 0;
  let typed = '';
  let tries = 0;
  let firstTry = 0;
  let retry = 0;
  let waiting = false;

  const dots = roundDots(ids.length);
  const meter = growthMeter(p, 'math');
  const question = h('span', { class: 'mq-text' });
  const answer = h('span', { class: 'mq-answer', 'aria-live': 'polite' });
  const card = h('div', { class: 'drill-card math-card' }, question, h('span', { class: 'mq-eq', 'aria-hidden': 'true' }, '='), answer);
  const note = h('p', { class: 'drill-note', 'aria-live': 'polite' });
  const next = button('Next ›', () => advance(), 'btn drill-next');
  next.hidden = true;

  const fact = () => factById(ids[i])!;
  const show = (): void => {
    const f = fact();
    question.textContent = factText(f);
    card.setAttribute('aria-label', `${factText(f)} equals`);
    answer.textContent = typed || '?';
    answer.classList.toggle('empty', !typed);
  };
  const begin = (): void => {
    typed = '';
    tries = 0;
    waiting = false;
    card.classList.remove('right', 'shown');
    note.textContent = '';
    next.hidden = true;
    dots.mark(i, 'now');
    show();
  };
  const advance = (): void => {
    i++;
    if (i >= ids.length) return finish();
    begin();
  };
  const check = (): void => {
    if (waiting || !typed) return;
    const f = fact();
    tries++;
    if (isRight(f, typed)) {
      waiting = true;
      const first = tries === 1;
      if (first) firstTry++;
      else retry++;
      noteAnswer(st.log, f.id, first);
      dots.mark(i, first ? 'first' : 'retry');
      meter.update(drillPoints(firstTry, retry));
      card.classList.add('right');
      sfx.coin();
      setTimeout(advance, 650);
      return;
    }
    sfx.miss();
    replay(card, 'shake');
    if (tries === 1) {
      noteAnswer(st.log, f.id, false);
      typed = '';
      note.textContent = 'Try again';
      show();
      return;
    }
    // Second miss: show the answer and let the rider move on when ready.
    waiting = true;
    typed = String(f.answer);
    card.classList.add('shown');
    dots.mark(i, 'miss');
    note.textContent = '';
    show();
    next.hidden = false;
    next.focus();
  };
  const onKey = (k: string): void => {
    if (waiting) {
      if (k === 'enter' && !next.hidden) advance();
      return;
    }
    if (k === 'enter') return check();
    if (k === 'back') typed = typed.slice(0, -1);
    else if (/^\d$/.test(k) && typed.length < 3) typed = typed === '0' ? k : typed + k;
    else return;
    sfx.key();
    show();
  };
  const finish = (): void => {
    const reward = recordDrill(p, { mode: 'math', firstTry, retry, durationMs: Date.now() - started });
    persist();
    refreshEmbers();
    drillResult(root, p, 'math', { title: firstTry >= ids.length - 1 ? 'Sparkling!' : 'Round done!', firstTry, total: ids.length, reward, again: () => go(mathRound(level.id)), levels: () => go(mathHome) });
  };
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.modal-backdrop')) return;
    const k = e.key === 'Enter' ? 'enter' : e.key === 'Backspace' ? 'back' : e.key;
    if (k === 'enter' || k === 'back' || /^\d$/.test(k)) {
      e.preventDefault();
      onKey(k);
    }
  };
  window.addEventListener('keydown', onKeyDown);

  root.append(
    topBar(() => go(mathHome), 'Math'),
    h('main', { class: 'drill-play math-play' }, h('div', { class: 'drill-head' }, h('strong', { class: 'drill-level' }, level.label), dots.el, meter.el), card, note, next, numberPad(onKey)),
  );
  document.body.classList.add('drill-fit', 'theme-math');
  begin();
  return () => {
    document.body.classList.remove('drill-fit', 'theme-math');
    window.removeEventListener('keydown', onKeyDown);
  };
};
