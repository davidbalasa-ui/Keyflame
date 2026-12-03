// Practice one math skill, IXL style: SmartScore climbs to 100 with right answers and drops
// with wrong ones. A wrong answer shows how to solve it before the next question.

import { answerText } from '../../game/mathSkills/num';
import type { Problem } from '../../game/mathSkills/types';
import { CHALLENGE, MASTERED, newRecord, type SkillRecord } from '../../game/smartScore';
import { drillPoints, recordDrill } from '../../game/progress';
import { go, persist, profile } from '../app';
import { button, h, replay } from '../dom';
import { drillResult, drillState, growthMeter } from '../drillParts';
import { answerArea, padKey, problemCard, type AnswerArea } from '../mathAnswer';
import { sfx } from '../sound';
import { flushSkillScores } from '../classMath';
import { feedFor, gradeUp } from '../mathFeed';
import { refreshEmbers, topBar } from './hub';

/** Points and embers for mastering a skill (SmartScore 100). */
export const MASTERY_BONUS = { points: 100, embers: 20 };

export function skillRecord(skillId: string): SkillRecord {
  const st = drillState(profile(), 'math');
  const all = (st.skills ??= {});
  return (all[skillId] ??= newRecord());
}

/** The SmartScore dial: a number and a bar with the Challenge Zone marked. */
export function scoreBar(score: number): { el: HTMLElement; set: (s: number, delta?: number) => void } {
  const num = h('strong', { class: 'ss-num' });
  const fill = h('span', { class: 'ss-fill' });
  const pill = h('span', { class: 'ss-delta', 'aria-hidden': 'true' });
  const el = h('div', { class: 'smartscore', role: 'status' }, h('small', { class: 'ss-label' }, 'SmartScore'), num, h('span', { class: 'ss-bar', 'aria-hidden': 'true' }, fill, h('span', { class: 'ss-zone' })), pill);
  const set = (s: number, delta = 0): void => {
    if (delta) {
      // A quick +10 or −4 shows how far one answer moved the score.
      pill.textContent = delta > 0 ? `+${delta}` : `−${-delta}`;
      pill.classList.toggle('down', delta < 0);
      replay(pill, 'show');
    }
    num.textContent = String(s);
    fill.style.width = `${s}%`;
    el.classList.toggle('zone', s >= CHALLENGE);
    el.classList.toggle('done', s >= MASTERED);
    el.setAttribute('aria-label', `SmartScore ${s} of 100`);
  };
  set(score);
  return { el, set };
}

/** Practice one skill by id, or 'just' for the Just Play mix. */
export const mathSkill = (src: string, back: () => void) => (root: HTMLElement): (() => void) => {
  const p = profile();
  const feed = feedFor(src);
  const started = Date.now();
  let right = 0;
  let answered = 0;
  let recorded = false;
  let masteredAny = false;
  /** Right answers in a row. Shown from 3 up; a miss just hides it, never "streak lost". */
  let streak = 0;
  let hinted = false;
  let problem: Problem;
  let area: AnswerArea;
  let busy = false;
  let timer = 0;

  const meter = growthMeter(p, 'math');
  const cardHost = h('div', { class: 'mp-host' });
  const stage = h('div', { class: 'mp-stage' }, cardHost);
  const streakPill = h('span', { class: 'mp-streak', role: 'status', hidden: true });
  const hintLine = h('p', { class: 'mp-hint-line', 'aria-live': 'polite', hidden: true });
  const hintBtn = button('💡 Hint', () => showHint(), 'btn ghost small mp-hint');
  const tools = h('div', { class: 'mp-tools' }, streakPill, hintBtn);
  const drawStreak = (): void => {
    streakPill.hidden = streak < 3;
    streakPill.textContent = `🔥 ${streak} in a row`;
    if (streak === 5 || (streak > 5 && streak % 5 === 0)) replay(streakPill, 'pop');
  };
  // The first worked step, so a stuck kid can start. It never lowers the score; a right answer after it climbs half as far.
  const showHint = (): void => {
    if (busy || problem.steps.length < 2) return;
    sfx.click();
    hinted = true;
    hintLine.textContent = `💡 ${problem.steps[0]}`;
    hintLine.hidden = false;
    hintBtn.hidden = true;
  };
  const padHost = h('div', { class: 'mp-pad-host' });
  const howTo = h('div', { class: 'mp-howto', hidden: true, 'aria-live': 'polite' });
  const count = h('small', { class: 'mp-count' });
  const drawCount = (): void => {
    count.textContent = `${right}/${answered}`;
  };

  const settle = (bonus = masteredAny): ReturnType<typeof recordDrill> | null => {
    if (recorded || answered === 0) return null;
    recorded = true;
    const reward = recordDrill(p, { mode: 'math', firstTry: right, retry: 0, durationMs: Date.now() - started, bonus: bonus ? MASTERY_BONUS : undefined });
    persist();
    refreshEmbers();
    void flushSkillScores();
    return reward;
  };
  const finish = (mastered: boolean): void => {
    const reward = settle(mastered || masteredAny);
    if (!reward) return back();
    drillResult(root, p, 'math', { title: mastered || masteredAny ? 'Skill mastered! ⭐' : 'Nice work!', firstTry: right, total: answered, reward, again: () => go(mathSkill(src, back)), levels: back });
  };

  const next = (): void => {
    howTo.hidden = true;
    busy = false;
    const n = feed.next();
    problem = n.problem;
    area = answerArea(problem, onAnswer);
    hinted = false;
    hintLine.hidden = true;
    hintBtn.hidden = problem.steps.length < 2;
    cardHost.replaceChildren(n.tag ?? '', problemCard(problem), hintLine, area.display ?? '');
    padHost.style.minHeight = '';
    padHost.replaceChildren(area.pad);
    cardHost.scrollTop = 0;
  };
  const onAnswer = (ok: boolean): void => {
    if (busy) return;
    busy = true;
    area.lock(true);
    answered++;
    if (ok) right++;
    const res = feed.answer(ok, hinted);
    hintBtn.hidden = true;
    streak = ok ? streak + 1 : 0;
    drawStreak();
    if (res.masteredNow) masteredAny = true;
    if (res.newGrade) {
      sfx.fanfare();
      gradeUp(stage, res.newGrade);
    }
    drawCount();
    meter.update(drillPoints(right, 0));
    persist();
    if (ok) {
      sfx.coin();
      cardHost.classList.add('right');
      replay(feed.head, 'pop');
      timer = window.setTimeout(() => {
        cardHost.classList.remove('right');
        if (res.masteredNow && !feed.just) {
          sfx.fanfare();
          finish(true);
        } else next();
      }, 650);
      return;
    }
    sfx.miss();
    replay(cardHost, 'shake');
    howTo.replaceChildren(
      h('strong', { class: 'mp-howto-title' }, 'Here’s how'),
      h('div', { class: 'mp-howto-ans' }, 'Answer: ', h('b', {}, answerText(problem.answer))),
      h('ol', {}, ...problem.steps.map((s) => h('li', {}, s))),
      button('Got it ›', () => next(), 'btn mp-gotit'),
    );
    // The steps take the pad's place, so the problem stays in view above them.
    padHost.style.minHeight = `${padHost.offsetHeight}px`;
    padHost.replaceChildren(howTo);
    howTo.hidden = false;
    (howTo.querySelector('.mp-gotit') as HTMLButtonElement | null)?.focus();
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (document.querySelector('.modal-backdrop')) return;
    if (!howTo.hidden) {
      if (e.key === 'Enter') {
        e.preventDefault();
        next();
      }
      return;
    }
    const k = padKey(e);
    if (k && area.key(k)) e.preventDefault();
  };
  window.addEventListener('keydown', onKeyDown);

  drawCount();
  root.append(
    topBar(() => {
      settle();
      back();
    }, 'Math'),
    h(
      'main',
      { class: `drill-play math-play skill-play${feed.just ? ' just-play' : ''}` },
      h('div', { class: 'drill-head' }, h('strong', { class: 'drill-level' }, feed.fullTitle), feed.head, count, button('Done', () => finish(false), 'btn ghost small mp-done')),
      meter.el,
      stage,
      tools,
      padHost,
    ),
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
