// Check-in: a dozen quick questions in four areas (3 each) that find where to start. It never
// moves a SmartScore, a miss just moves on (no steps), Skip is fine, and it can be left and picked
// up again. The kid only sees "Start here" and a few skills; grade bands are for the teacher.

import { AREAS, CHECK_IN_SIZE, PER_AREA, answeredSoFar, checkInAnswer, checkInDone, checkInDue, checkInPick, checkInResult, nextSkills, startCheckIn } from '../../game/checkIn';
import { START_CHIPS, newClimb } from '../../game/mathClimb';
import { skillById } from '../../game/mathSkills/catalog';
import { drillPoints, recordDrill } from '../../game/progress';
import { today } from '../../save/store';
import { go, persist, profile } from '../app';
import { button, h } from '../dom';
import { drillState, growthMeter, roundDots } from '../drillParts';
import { answerArea, fitCard, padDock, padKey, problemCard, type AnswerArea } from '../mathAnswer';
import { covered, infoButton } from '../mathInfo';
import type { Problem } from '../../game/mathSkills/types';
import { flushCheckin } from '../classMath';
import { sfx } from '../sound';
import { refreshEmbers, topBar } from './hub';
import { mathHome } from './math';
import { mathSkill } from './mathSkill';

const backHome = (): void => go(mathHome);

/** The Check-in button on Math home, or null when none is due and none is under way. */
export function checkInButton(): HTMLElement | null {
  const ci = drillState(profile(), 'math').checkin;
  const going = !!ci?.run;
  if (!going && !checkInDue(ci?.last?.day, today())) return null;
  return button(
    h('span', { class: 'jp-btn-in' }, h('strong', {}, '🧭 Check-in'), h('small', {}, going ? 'Keep going' : 'Find where to start')),
    () => {
      sfx.click();
      go(going ? checkInRound : checkInGrade);
    },
    'btn ghost check-in-btn',
  );
}

/** "What grade?" chips, the same as Just Play's: nothing else is asked. */
export const checkInGrade = (root: HTMLElement): (() => void) => {
  document.body.classList.add('theme-math');
  const chips = START_CHIPS.map((c) =>
    button(
      c.label,
      () => {
        sfx.click();
        const st = drillState(profile(), 'math');
        st.checkin = { ...(st.checkin ?? {}), run: startCheckIn(c.id, today()), chip: c.id };
        persist();
        go(checkInRound);
      },
      `grade-chip${c.id === '?' ? ' unsure' : ''}`,
      { 'aria-label': c.id === '?' ? 'Not sure' : `Grade ${c.label}` },
    ),
  );
  root.append(
    topBar(backHome, 'Math'),
    h('main', { class: 'drill-home math-home grade-pick' }, h('h1', { class: 'drill-title' }, '🧭 Check-in'), h('p', { class: 'ci-lead' }, 'Your grade?'), h('div', { class: 'grade-chips' }, ...chips)),
  );
  chips[0].focus({ preventScroll: true });
  return () => document.body.classList.remove('theme-math');
};

export const checkInRound = (root: HTMLElement): (() => void) => {
  const p = profile();
  const st = drillState(p, 'math');
  const ci = st.checkin?.run;
  if (!ci) {
    go(checkInGrade);
    return () => undefined;
  }
  // A check-in begun when areas were longer picks up as if this area had one question to go.
  ci.pls.forEach((pl, i) => (pl.n = Math.min(pl.n, i === ci.at ? PER_AREA - 1 : PER_AREA)));
  const started = Date.now();
  const meter = growthMeter(p, 'math');
  const cardHost = h('div', { class: 'mp-host' });
  const padHost = h('div', { class: 'mp-pad-host' });
  const title = h('strong', { class: 'drill-level' });
  const dock = padDock(padHost);
  let current: Problem;
  let skillId = '';
  const info = infoButton(() => ({ problem: current, skillId }));
  // One row of dots for the whole check-in, so the end is always in sight.
  const dots = roundDots(CHECK_IN_SIZE);
  for (let i = 0; i < answeredSoFar(ci); i++) dots.mark(i, 'first');
  const main = h('main', { class: 'drill-play math-play skill-play warm-up check-in' });
  let area: AnswerArea;
  let right = 0;
  let answered = 0;
  let busy = false;
  let timer = 0;
  let done = false;

  const next = (): void => {
    if (checkInDone(ci)) return finish();
    busy = false;
    const a = AREAS[ci.at];
    title.textContent = `${a.icon} ${a.title}`;
    dots.mark(answeredSoFar(ci), 'now');
    const { skill, level } = checkInPick(ci, Math.random);
    const problem = skill.gen(Math.random, level);
    current = problem;
    skillId = skill.id;
    area = answerArea(problem, onAnswer);
    cardHost.replaceChildren(problemCard(problem, '', area));
    dock.show(area);
    fitCard(cardHost);
    cardHost.scrollTop = 0;
  };
  const onAnswer = (ok: boolean): void => {
    if (busy) return;
    busy = true;
    area.lock(true);
    // Every dot looks the same after an answer: no red marks in a check-in.
    dots.mark(answeredSoFar(ci), 'first');
    checkInAnswer(ci, ok);
    answered++;
    if (ok) {
      right++;
      meter.update(drillPoints(right, 0));
      sfx.coin();
      area.mark('right');
      cardHost.classList.add('right');
    } else sfx.click();
    persist();
    timer = window.setTimeout(() => {
      cardHost.classList.remove('right');
      next();
    }, ok ? 600 : 350);
  };
  const settle = (): void => {
    if (!answered) return;
    recordDrill(p, { mode: 'math', firstTry: right, retry: 0, answered, durationMs: Date.now() - started });
    answered = 0;
    persist();
    refreshEmbers();
  };
  const finish = (): void => {
    done = true;
    const areas = checkInResult(ci);
    const nextIds = nextSkills(areas, st.skills ?? {});
    st.checkin = { last: { day: today(), areas, next: nextIds, unsent: true } };
    // Just Play starts from the check-in when it hasn't been placed yet.
    if (!st.climb) st.climb = newClimb('checkin', Math.max(0, Math.min(...Object.values(areas)) - 1), today());
    settle();
    void flushCheckin();
    sfx.fanfare();
    document.body.classList.remove('drill-fit');
    main.className = 'drill-home math-home warm-done check-in-done';
    main.replaceChildren(
      h('h1', { class: 'drill-title' }, 'Start here'),
      h('p', { class: 'ci-cheer' }, `🎉 Check-in done: ${ci.pls.reduce((a, pl) => a + pl.n, 0)} questions. Pick one to start.`),
      h(
        'div',
        { class: 'ci-next' },
        ...nextIds
          .map((id) => skillById(id))
          .filter((s): s is NonNullable<typeof s> => !!s)
          .map((s) => button(h('span', { class: 'skill-in' }, h('strong', {}, s.title), h('span', { class: 'skill-sample' }, s.sample)), () => (sfx.click(), go(mathSkill(s.id, backHome))), 'skill-tile ci-skill')),
      ),
      button('Math home', backHome, 'btn ghost small'),
    );
    (main.querySelector('.ci-skill') as HTMLElement | null)?.focus({ preventScroll: true });
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (done || busy || covered()) return;
    const k = padKey(e);
    if (k && area.key(k)) e.preventDefault();
  };
  window.addEventListener('keydown', onKeyDown);

  main.append(
    h('div', { class: 'drill-head' }, title, h('span', { class: 'ci-dots' }, dots.el), button('Skip ›', () => !busy && onAnswer(false), 'btn ghost small wu-skip', { 'aria-label': 'Skip this one' })),
    meter.el,
    h('div', { class: 'mp-stage' }, cardHost, info),
    padHost,
  );
  root.append(
    topBar(() => {
      settle();
      backHome();
    }, 'Math'),
    main,
  );
  document.body.classList.add('drill-fit', 'theme-math');
  next();
  return () => {
    clearTimeout(timer);
    settle();
    document.body.classList.remove('drill-fit', 'theme-math');
    window.removeEventListener('keydown', onKeyDown);
  };
};
