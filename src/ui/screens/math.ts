// Keyflame Math. Opens from keyflame.org/math or the Math chip on Home.
// Facts: ten Spark facts a round on a big number pad, no timer. Grades 2 to 8, Algebra 1 and
// Geometry: pick a skill, then play Meteor Defense or Practice toward a SmartScore of 100.

import { MATH_LEVELS, factById, factText, isRight, levelProgress, mathLevel, suggestedMathLevel } from '../../game/math';
import { noteAnswer, pickRound } from '../../game/drill';
import { drillPoints, recordDrill } from '../../game/progress';
import { go, persist, profile } from '../app';
import { button, h, replay } from '../dom';
import { ROUND_SIZE, drillResult, drillState, growthMeter, levelGrid, numberPad, roundDots } from '../drillParts';
import { sfx } from '../sound';
import { GRADES, gradeLabel, skillsIn } from '../../game/mathSkills/catalog';
import type { GradeId, MathSkill } from '../../game/mathSkills/types';
import { MASTERED, type SkillRecord } from '../../game/smartScore';
import { sheet } from '../picker';
import { mathSkill, scoreBar } from './mathSkill';
import { meteorDefense } from './meteor';
import { hub, refreshEmbers, topBar } from './hub';

/** The tabs across the top of Math: Spark facts, then every grade. */
const TABS: Array<{ id: 'facts' | GradeId; label: string }> = [{ id: 'facts', label: 'Facts' }, ...GRADES.map((g) => ({ id: g.id, label: g.short }))];

/** A skill's badge: its SmartScore, or a star once mastered. */
function scoreBadge(rec: SkillRecord | undefined): HTMLElement | null {
  if (!rec || (!rec.n && !rec.mastered)) return null;
  if (rec.mastered || rec.best >= MASTERED) return h('span', { class: 'skill-badge mastered', 'aria-hidden': 'true' }, '⭐');
  return h('span', { class: 'skill-badge', 'aria-hidden': 'true' }, String(rec.s));
}

/** Asks how to play a skill: Meteor Defense or plain Practice. */
function playSheet(skill: MathSkill, rec: SkillRecord | undefined, from: HTMLElement): void {
  const pick = (screen: (root: HTMLElement) => () => void): void => {
    sfx.click();
    close();
    go(screen);
  };
  const score = rec?.s ?? 0;
  const meteor = button(
    h('span', { class: 'play-pick-in' }, h('span', { class: 'play-pick-icon', 'aria-hidden': 'true' }, '☄️'), h('strong', {}, 'Meteor Defense'), h('small', {}, 'Blast falling rocks')),
    () => pick(meteorDefense(skill.id, () => go(mathHome))),
    'btn play-pick pick-meteor',
  );
  const practice = button(
    h('span', { class: 'play-pick-in' }, h('span', { class: 'play-pick-icon', 'aria-hidden': 'true' }, '✏️'), h('strong', {}, 'Practice'), h('small', {}, 'Race to 100')),
    () => pick(mathSkill(skill.id, () => go(mathHome))),
    'btn play-pick pick-practice',
  );
  const close = sheet(
    h('div', { class: 'ps-title skill-sheet-title' }, h('strong', {}, skill.title), h('small', {}, `${gradeLabel(skill.grade)} · ${skill.sample}`)),
    h('div', { class: 'skill-sheet-score' }, scoreBar(score).el),
    h('div', { class: 'play-picks' }, meteor, practice),
    from,
  );
  meteor.focus({ preventScroll: true });
}

/** Every skill in one grade, grouped by strand. */
function gradeList(grade: GradeId, skills: Record<string, SkillRecord>): HTMLElement {
  const list = skillsIn(grade);
  const strands = [...new Set(list.map((s) => s.strand))];
  const done = list.filter((s) => skills[s.id]?.mastered || (skills[s.id]?.best ?? 0) >= MASTERED).length;
  const tile = (s: MathSkill): HTMLElement => {
    const rec = skills[s.id];
    const b: HTMLElement = button(
      h('span', { class: 'skill-in' }, h('strong', {}, s.title), h('small', { class: 'skill-sample' }, s.sample), scoreBadge(rec)),
      () => (sfx.click(), playSheet(s, rec, b)),
      `skill-tile${rec?.mastered || (rec?.best ?? 0) >= MASTERED ? ' mastered' : ''}`,
      { 'aria-label': `${s.title}${rec?.n ? `, SmartScore ${rec.s}` : ''}` },
    );
    return b;
  };
  return h(
    'div',
    { class: 'skill-list' },
    h('p', { class: 'skill-count' }, `⭐ ${done} of ${list.length} mastered`),
    ...strands.map((st) => h('section', { class: 'strand' }, h('h2', { class: 'strand-name' }, st), h('div', { class: 'skill-grid' }, ...list.filter((s) => s.strand === st).map(tile)))),
  );
}

export const mathHome = (root: HTMLElement): (() => void) => {
  document.body.classList.add('theme-math');
  const p = profile();
  const st = drillState(p, 'math');
  let tab: 'facts' | GradeId = st.grade && TABS.some((t) => t.id === st.grade) ? (st.grade as GradeId | 'facts') : 'facts';
  const body = h('div', { class: 'math-tab-body' });
  const tabs = TABS.map((t) =>
    button(t.label, () => (sfx.click(), show(t.id)), 'grade-tab', { role: 'tab', 'aria-label': t.id === 'facts' ? 'Spark facts' : gradeLabel(t.id as GradeId) }),
  );
  const show = (id: 'facts' | GradeId): void => {
    tab = id;
    st.grade = id;
    persist();
    tabs.forEach((b, i) => {
      const on = TABS[i].id === id;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', String(on));
    });
    body.replaceChildren(id === 'facts' ? factsGrid() : gradeList(id, st.skills ?? {}));
  };
  const factsGrid = (): HTMLElement => {
    const tiles = MATH_LEVELS.map((l) => ({ id: l.id, label: l.label, sample: l.sample, ...levelProgress(st.log, l) }));
    const suggested = st.level && MATH_LEVELS.some((l) => l.id === st.level) ? st.level : suggestedMathLevel(st.log).id;
    return levelGrid(tiles, suggested, (id) => go(mathRound(id)));
  };
  root.append(
    topBar(() => go(hub), 'Home'),
    h(
      'main',
      { class: 'drill-home math-home' },
      h('h1', { class: 'drill-title' }, h('span', { 'aria-hidden': 'true' }, '🔢 '), 'Math'),
      h('div', { class: 'grade-tabs', role: 'tablist', 'aria-label': 'Pick a grade' }, ...tabs),
      body,
    ),
  );
  show(tab);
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
