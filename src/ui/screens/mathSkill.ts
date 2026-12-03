// Practice one math skill, IXL style: SmartScore climbs to 100 with right answers and drops
// with wrong ones. A wrong answer shows how to solve it before the next question.

import { skillById, gradeLabel } from '../../game/mathSkills/catalog';
import { answerText } from '../../game/mathSkills/num';
import { STORY_SHARE, storyFor } from '../../game/mathSkills/stories/index';
import { activeDragon } from '../../game/progress';
import { visualSvg } from '../mathVisual';
import type { MathSkill, Problem } from '../../game/mathSkills/types';
import { CHALLENGE, MASTERED, levelFor, newRecord, noteSkillAnswer, type SkillRecord } from '../../game/smartScore';
import { drillPoints, recordDrill } from '../../game/progress';
import { newTally, praiseLine, tallyAnswer } from '../../game/praise';
import { today } from '../../save/store';
import { go, persist, profile } from '../app';
import { button, h, replay, svg } from '../dom';
import { drillResult, drillState, growthMeter } from '../drillParts';
import { answerArea, padKey, problemCard, type AnswerArea } from '../mathAnswer';
import { sfx } from '../sound';
import { flushSkillScores } from '../classMath';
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

export const mathSkill = (skillId: string, back: () => void) => (root: HTMLElement): (() => void) => {
  const p = profile();
  const skill = skillById(skillId) as MathSkill;
  const rec = skillRecord(skill.id);
  const started = Date.now();
  let right = 0;
  let answered = 0;
  let recorded = false;
  let problem: Problem;
  let area: AnswerArea;
  let busy = false;
  let timer = 0;
  // What the kid did this round, for the finish card's praise line.
  const tally = newTally();
  const run = { now: 0, lastMiss: false };
  const startScore = rec.s;
  let afterSteps = false;
  // A missed problem comes back a few questions later, so the fix is checked once it has cooled
  // (re-asking later beats a hot streak for keeping it).
  const comeBack: Array<{ p: Problem; at: number }> = [];
  let isReturn = false;

  const meter = growthMeter(p, 'math');
  const score = scoreBar(rec.s);
  const cardHost = h('div', { class: 'mp-host' });
  const padHost = h('div', { class: 'mp-pad-host' });
  const howTo = h('div', { class: 'mp-howto', hidden: true, 'aria-live': 'polite' });
  const count = h('small', { class: 'mp-count' });
  const drawCount = (): void => {
    count.textContent = `${right}/${answered}`;
  };

  const settle = (bonus = false): ReturnType<typeof recordDrill> | null => {
    if (recorded || answered === 0) return null;
    recorded = true;
    const reward = recordDrill(p, { mode: 'math', firstTry: right, retry: 0, durationMs: Date.now() - started, bonus: bonus ? MASTERY_BONUS : undefined });
    persist();
    refreshEmbers();
    void flushSkillScores();
    return reward;
  };
  const finish = (mastered: boolean): void => {
    const reward = settle(mastered);
    if (!reward) return back();
    drillResult(root, p, 'math', {
      title: mastered ? 'Skill mastered! ⭐' : 'Round done!',
      firstTry: right,
      total: answered,
      reward,
      again: () => go(mathSkill(skill.id, back)),
      levels: back,
      praise: praiseLine(tally, { from: startScore, to: rec.s }),
      climb: { from: startScore, to: rec.s },
    });
  };

  const next = (): void => {
    howTo.hidden = true;
    busy = false;
    praise.classList.remove('show');
    const lv = levelFor(rec.s);
    const due = afterSteps ? -1 : comeBack.findIndex((c) => answered >= c.at);
    isReturn = due >= 0;
    if (isReturn) problem = comeBack.splice(due, 1)[0].p;
    else {
      // Now and then the same skill comes as a story from the kid's own dragon world.
      const story = Math.random() < STORY_SHARE ? storyFor(skill.id, Math.random, lv, activeDragon(p)) : null;
      problem = story ?? skill.gen(Math.random, lv);
    }
    area = answerArea(problem, onAnswer);
    cardHost.replaceChildren(...(isReturn ? [h('span', { class: 'mp-again-tag' }, '🔁 One from earlier')] : []), problemCard(problem), area.display ?? '');
    padHost.style.minHeight = '';
    padHost.replaceChildren(area.pad);
    cardHost.scrollTop = 0;
  };
  const tryLikeIt = (): void => {
    afterSteps = true;
    next();
  };
  const praise = h('div', { class: 'mp-cheer', 'aria-live': 'polite' });
  const cheer = (text: string): void => {
    praise.textContent = text;
    replay(praise, 'show');
  };
  const onAnswer = (ok: boolean): void => {
    if (busy) return;
    busy = true;
    area.lock(true);
    answered++;
    if (ok) right++;
    const wasSteps = afterSteps;
    const wasMiss = run.lastMiss;
    tallyAnswer(tally, ok, afterSteps, run);
    afterSteps = false;
    const res = noteSkillAnswer(rec, ok, today());
    score.set(rec.s, res.after - res.before);
    drawCount();
    meter.update(drillPoints(right, 0));
    persist();
    if (ok) {
      sfx.coin();
      cardHost.classList.add('right');
      // Name the comeback the moment it happens: it's the habit worth growing.
      if (isReturn) cheer('You remembered it!');
      else if (wasSteps) cheer('You used the steps!');
      else if (wasMiss) cheer('Nice comeback!');
      replay(score.el, 'pop');
      timer = window.setTimeout(() => {
        cardHost.classList.remove('right');
        if (res.masteredNow) {
          sfx.fanfare();
          finish(true);
        } else next();
      }, 650);
      return;
    }
    sfx.miss();
    replay(cardHost, 'shake');
    if (!isReturn) comeBack.push({ p: problem, at: answered + 3 });
    howTo.replaceChildren(
      h('strong', { class: 'mp-howto-title' }, 'Not yet. Here’s how'),
      h('div', { class: 'mp-howto-ans' }, 'Answer: ', h('b', {}, answerText(problem.answer))),
      ...(problem.model ? [svg(visualSvg(problem.model), 'mp-visual mp-model')] : []),
      h('ol', {}, ...problem.steps.map((s) => h('li', {}, s))),
      // Worked example, then a fresh one like it, so the steps get used straight away.
      button('Try one like it ›', () => tryLikeIt(), 'btn mp-gotit'),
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
        tryLikeIt();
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
      { class: 'drill-play math-play skill-play' },
      h('div', { class: 'drill-head' }, h('strong', { class: 'drill-level' }, `${gradeLabel(skill.grade)} · ${skill.title}`), score.el, count, button('Done', () => finish(false), 'btn ghost small mp-done')),
      meter.el,
      h('div', { class: 'mp-stage' }, cardHost, praise),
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
