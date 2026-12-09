// Just Play: Math with no setup. Tap your grade, answer a 10-question warm-up that gets harder
// after each right answer and easier after each wrong one, then play an endless mix that keeps
// climbing. Only the grade chip and scores are kept, and only on this device.

import { START_CHIPS, type AnswerFormat, newClimb, placementAnswer, placementDone, placementPick, placementResult, startPlacement, PLACEMENT_SIZE } from '../../game/mathClimb';
import { answerText } from '../../game/mathSkills/num';
import { activeDragon, drillPoints, recordDrill } from '../../game/progress';
import { dragonSvg, stageFor } from '../../game/dragons';
import type { Problem } from '../../game/mathSkills/types';
import { today } from '../../save/store';
import { go, persist, profile } from '../app';
import { button, h, svg } from '../dom';
import { drillState, growthMeter, roundDots } from '../drillParts';
import { answerArea, fitCard, padKey, problemCard, type AnswerArea } from '../mathAnswer';
import { climbBadge } from '../mathFeed';
import { sheet } from '../picker';
import { sfx } from '../sound';
import { refreshEmbers, topBar } from './hub';
import { mathHome } from './math';
import { mathSkill } from './mathSkill';
import { meteorDefense } from './meteor';

const backHome = (): void => go(mathHome);

/** Meteor Defense or Practice, both on the Just Play mix. */
function playPicks(after?: () => void): HTMLElement {
  const pick = (screen: (root: HTMLElement) => () => void): void => {
    sfx.click();
    after?.();
    go(screen);
  };
  return h(
    'div',
    { class: 'play-picks' },
    button(
      h('span', { class: 'play-pick-in' }, h('span', { class: 'play-pick-icon', 'aria-hidden': 'true' }, '☄️'), h('strong', {}, 'Meteor Defense'), h('small', {}, 'Blast falling rocks')),
      () => pick(meteorDefense('just', backHome)),
      'btn play-pick pick-meteor',
    ),
    button(
      h('span', { class: 'play-pick-in' }, h('span', { class: 'play-pick-icon', 'aria-hidden': 'true' }, '✏️'), h('strong', {}, 'Practice'), h('small', {}, 'Keep climbing')),
      () => pick(mathSkill('just', backHome)),
      'btn play-pick pick-practice',
    ),
  );
}

/** The Just Play button on Math home: a warm-up the first time, then the climb. */
export function justPlayButton(): HTMLElement {
  const c = drillState(profile(), 'math').climb;
  const b: HTMLElement = button(
    h('span', { class: 'jp-btn-in' }, h('strong', {}, '▶ Just play'), c ? climbBadge(c.x).el : h('small', {}, '10-question warm-up')),
    () => {
      sfx.click();
      if (!c) return go(gradePick);
      const close = sheet(
        h('div', { class: 'ps-title skill-sheet-title' }, h('strong', {}, '▶ Just play'), climbBadge(c.x).el),
        playPicks(() => close()),
        button('↺ New warm-up', () => (close(), go(gradePick)), 'btn ghost small jp-redo'),
        // The last argument is where focus returns when the sheet closes, not a child.
        b,
      );
      (document.querySelector('.picker-sheet .pick-meteor') as HTMLElement | null)?.focus({ preventScroll: true });
    },
    `btn just-play-btn${c ? ' placed' : ''}`,
  );
  return b;
}

/** "What grade?" Big chips only: no birthday, no name. */
export const gradePick = (root: HTMLElement): (() => void) => {
  document.body.classList.add('theme-math');
  const chips = START_CHIPS.map((c) =>
    button(c.label, () => (sfx.click(), go(warmUp(c.id))), `grade-chip${c.id === '?' ? ' unsure' : ''}`, { 'aria-label': c.id === '?' ? 'Not sure' : `Grade ${c.label}` }),
  );
  root.append(
    topBar(backHome, 'Math'),
    h('main', { class: 'drill-home math-home grade-pick' }, h('h1', { class: 'drill-title' }, 'Your grade?'), h('div', { class: 'grade-chips' }, ...chips)),
  );
  chips[0].focus({ preventScroll: true });
  return () => document.body.classList.remove('theme-math');
};

/** How to type an answer the first time its keys show up in the warm-up. */
const FORMAT_TIPS: Record<AnswerFormat, string> = {
  frac: 'Fractions: for 1/4 tap 1, then a/b, then 4.',
  decimal: 'Use the . key for numbers like 2.5.',
  negative: 'Use the − key for numbers below zero, like −3.',
  pair: 'Two numbers: tap the , key between them, like 3, 5.',
};

/**
 * Ten questions that find a good starting step. The first two are easy wins. A right answer
 * glows with a ✓; a miss shows "Not yet" and the answer for a moment, then moves on.
 */
export const warmUp = (chip: string) => (root: HTMLElement): (() => void) => {
  const p = profile();
  const st = drillState(p, 'math');
  const pl = startPlacement(chip);
  const started = Date.now();
  const dots = roundDots(PLACEMENT_SIZE);
  const meter = growthMeter(p, 'math');
  const cardHost = h('div', { class: 'mp-host' });
  const padHost = h('div', { class: 'mp-pad-host' });
  const main = h('main', { class: 'drill-play math-play skill-play warm-up' });
  let area: AnswerArea;
  let current: Problem;
  let right = 0;
  let busy = false;
  let timer = 0;
  let done = false;

  const next = (): void => {
    if (placementDone(pl)) return finish();
    busy = false;
    dots.mark(pl.n, 'now');
    const { problem, intro } = placementPick(pl, Math.random);
    current = problem;
    area = answerArea(problem, onAnswer);
    const tips = intro.map((f) => h('p', { class: 'wu-tip' }, h('span', { 'aria-hidden': 'true' }, '💡 '), FORMAT_TIPS[f]));
    cardHost.replaceChildren(problemCard(problem), ...tips, area.display ?? '');
    padHost.replaceChildren(area.pad);
    fitCard(cardHost);
    cardHost.scrollTop = 0;
  };
  const onAnswer = (ok: boolean, _given = '', skipped = false): void => {
    if (busy) return;
    busy = true;
    area.lock(true);
    dots.mark(pl.n, ok ? 'first' : 'miss');
    placementAnswer(pl, ok);
    if (ok) {
      right++;
      // The Strength bar fills as the warm-up goes, like every other round.
      meter.update(drillPoints(right, 0));
      sfx.coin();
      cardHost.classList.add('right');
      cardHost.append(h('div', { class: 'wu-note wu-yes', role: 'status' }, h('span', { 'aria-hidden': 'true' }, '✓ '), 'Yes!'));
    } else {
      sfx.click();
      // No steps, no red: just the answer for a moment, so nobody is left guessing.
      cardHost.classList.add('not-yet');
      cardHost.append(h('div', { class: 'wu-note wu-notyet', role: 'status' }, skipped ? 'The answer: ' : 'Not yet. The answer: ', h('b', {}, answerText(current.answer))));
    }
    // A tall picture can push the note below the card's edge: make room, then bring it into view.
    fitCard(cardHost);
    cardHost.scrollTop = cardHost.scrollHeight;
    timer = window.setTimeout(() => {
      cardHost.classList.remove('right', 'not-yet');
      next();
    }, ok ? 700 : 1700);
  };
  const save = (): number => {
    done = true;
    const x = placementResult(pl);
    st.climb = newClimb(chip, x, today());
    recordDrill(p, { mode: 'math', firstTry: right, retry: 0, durationMs: Date.now() - started });
    persist();
    refreshEmbers();
    return x;
  };
  const finish = (): void => {
    const x = save();
    sfx.fanfare();
    main.className = 'drill-home math-home warm-done';
    // The dragon lands with the news: the warm-up is done and this is the spot to start from.
    const d = activeDragon(p);
    const art = svg(d ? dragonSvg(d.tribe, d.palette, stageFor(d.xp), '', d.skin, d.marking, d.stars) : dragonSvg('emberback', 0, 'young', ''), 'wd-dragon');
    main.replaceChildren(h('h1', { class: 'drill-title', tabindex: '-1' }, 'Warm-up done!'), art, h('p', { class: 'wd-line' }, 'Start here:'), h('div', { class: 'wd-badge' }, climbBadge(x).el), playPicks());
    document.body.classList.remove('drill-fit');
    // Focus the title, not Meteor Defense: an Enter still on its way from the last answer must not start a game.
    (main.querySelector('h1') as HTMLElement | null)?.focus({ preventScroll: true });
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (done || busy || document.querySelector('.modal-backdrop')) return;
    const k = padKey(e);
    if (k && area.key(k)) e.preventDefault();
  };
  window.addEventListener('keydown', onKeyDown);

  main.append(
    h('div', { class: 'drill-head' }, h('strong', { class: 'drill-level' }, 'Warm-up'), dots.el, button('Skip ›', () => !busy && onAnswer(false, '', true), 'btn ghost small wu-skip', { 'aria-label': 'Skip this one' })),
    meter.el,
    h('div', { class: 'mp-stage' }, cardHost),
    padHost,
  );
  root.append(topBar(backHome, 'Math'), main);
  document.body.classList.add('drill-fit', 'theme-math');
  next();
  return () => {
    clearTimeout(timer);
    // Back during the pause after the last answer: the warm-up is done, so keep it.
    if (!done && placementDone(pl)) save();
    document.body.classList.remove('drill-fit', 'theme-math');
    window.removeEventListener('keydown', onKeyDown);
  };
};
