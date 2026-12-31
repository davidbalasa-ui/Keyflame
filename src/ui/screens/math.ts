// Keyflame Math. Opens from keyflame.org/math or the Math chip on Home.
// Facts: ten Spark facts a round on a big number pad, no timer. Grades 2 to 8, Algebra 1 and
// Geometry: pick a skill, then play Meteor Defense or Practice toward a SmartScore of 100.
// Just Play (top button): tap a grade, a short warm-up, then a mix that keeps climbing.

import { factsSky } from '../factsSky';
import { newTally, praiseLine, tallyAnswer } from '../../game/praise';
import { MATH_LEVELS, factById, factText, isRight, levelProgress, mathLevel, suggestedMathLevel } from '../../game/math';
import { noteAnswer, pickRound } from '../../game/drill';
import { drillPoints, recordDrill } from '../../game/progress';
import { go, persist, profile } from '../app';
import { button, h, replay } from '../dom';
import { ROUND_SIZE, drillResult, drillState, growthMeter, levelGrid, numberPad, roundDots } from '../drillParts';
import { sfx } from '../sound';
import { GRADES, gradeLabel, skillById, skillsIn } from '../../game/mathSkills/catalog';
import { flushCheckin, flushSkillFlags, flushSkillScores, refreshAssignments } from '../classMath';
import type { GradeId, MathSkill } from '../../game/mathSkills/types';
import { CHALLENGE, MASTERED, type SkillRecord } from '../../game/smartScore';
import { sheet } from '../picker';
import { mathSkill, scoreBar } from './mathSkill';
import { meteorDefense } from './meteor';
import { justPlayButton } from './mathJust';
import { checkInButton } from './mathCheckIn';
import { classGoalBar } from '../classGoalBar';
import { nextSkill } from '../../game/mathClimb';
import { pathNext, pathsIn, type MathPath } from '../../game/mathPaths';
import { QUEST_LIT, questCtx, questFor, type Chapter } from '../../game/questMap';
import { freshDue } from '../mathFeed';
import { goalProgress, goalStatus, kidDayLabel, kidOrder } from '../../game/goals';
import type { DrillProgress } from '../../save/store';
import { hub, icon, refreshEmbers, topBar } from './hub';
import { MATH_ICON } from '../../game/art/icons';

type TabId = 'class' | 'facts' | GradeId;
/** The tabs across the top of Math: what the wing assigned (if anything), Spark facts, then every grade. */
const tabsFor = (assigned: boolean): Array<{ id: TabId; label: string }> => [
  ...(assigned ? [{ id: 'class' as const, label: '📌' }] : []),
  { id: 'facts', label: 'Facts' },
  ...GRADES.map((g) => ({ id: g.id, label: g.short })),
];

/** Keep it fresh: shows only when a mastered skill is due for a quick check. */
function freshButton(): HTMLElement | null {
  const n = freshDue().length;
  if (!n) return null;
  return button(
    h('span', { class: 'fresh-btn-in' }, h('strong', {}, '🌱 Keep it fresh'), h('small', {}, `${n} ⭐ skill${n === 1 ? '' : 's'} to check`)),
    () => (sfx.click(), go(mathSkill('fresh', () => go(mathHome)))),
    'btn fresh-btn',
  );
}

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
  const starDone = !!rec && (!!rec.mastered || rec.best >= MASTERED);
  const meteor = button(
    h('span', { class: 'play-pick-in' }, h('span', { class: 'play-pick-icon', 'aria-hidden': 'true' }, '☄️'), h('strong', {}, 'Meteor Defense'), h('small', {}, 'Blast falling rocks')),
    () => pick(meteorDefense(skill.id, () => go(mathHome))),
    'btn play-pick pick-meteor',
  );
  const practice = button(
    h('span', { class: 'play-pick-in' }, h('span', { class: 'play-pick-icon', 'aria-hidden': 'true' }, '✏️'), h('strong', {}, 'Practice'), h('small', {}, 'Climb to 100')),
    () => pick(mathSkill(skill.id, () => go(mathHome))),
    'btn play-pick pick-practice',
  );
  const close = sheet(
    h('div', { class: 'ps-title skill-sheet-title' }, h('strong', {}, skill.title), h('small', {}, `${gradeLabel(skill.grade)} · ${skill.sample}`)),
    h('div', { class: 'skill-sheet-score' }, scoreBar(score).el),
    // Few words, no jargon: what the bar is for, and a cheer once the hardest questions start.
    h('p', { class: 'ss-legend' }, starDone ? 'You earned the star! ⭐' : score >= CHALLENGE ? h('span', { class: 'ss-legend-zone' }, 'Tricky zone! Almost a star') : 'Get to 100 for a star ⭐'),
    h('div', { class: 'play-picks' }, meteor, practice),
    from,
  );
  meteor.focus({ preventScroll: true });
}

/** One skill's tile: title, sample and score; with a goal, a small flag at the target. */
function skillTile(s: MathSkill, skills: Record<string, SkillRecord>, target?: number): HTMLElement {
  const rec = skills[s.id];
  const atGoal = target !== undefined && (rec?.best ?? 0) >= target;
  const b: HTMLElement = button(
    h(
      'span',
      { class: 'skill-in' },
      h('strong', {}, s.title),
      h('small', { class: 'skill-sample' }, s.sample),
      scoreBadge(rec),
      target !== undefined && target < MASTERED ? h('span', { class: `skill-goal${atGoal ? ' done' : ''}`, 'aria-hidden': 'true' }, atGoal ? '✓' : `🎯 ${target}`) : null,
    ),
    () => (sfx.click(), playSheet(s, rec, b)),
    `skill-tile${rec?.mastered || (rec?.best ?? 0) >= MASTERED ? ' mastered' : ''}${atGoal ? ' at-goal' : ''}`,
    { 'aria-label': `${s.title}${rec?.n ? `, score ${rec.s}` : ''}${target !== undefined ? `, goal ${target}${atGoal ? ', reached' : ''}` : ''}` },
  );
  return b;
}

/** The wing's goals for this kid: soonest first, reached ones last, each with its skills. */
function goalCards(goals: NonNullable<NonNullable<DrillProgress['assigned']>['goals']>, skills: Record<string, SkillRecord>): HTMLElement {
  const res = { best: (id: string) => skills[id]?.best };
  return h(
    'div',
    { class: 'goal-cards' },
    ...kidOrder(goals, res).map((g) => {
      const list = g.items.map((id) => skillById(id)).filter((x): x is MathSkill => !!x);
      const status = goalStatus(g, res);
      const { done, total } = goalProgress(g, res);
      const day = kidDayLabel(g.due, new Date());
      return h(
        'section',
        { class: `goal-card${status === 'reached' ? ' reached' : ''}` },
        h(
          'div',
          { class: 'goal-head' },
          h('strong', { class: 'goal-target' }, status === 'reached' ? 'Goal reached ✓' : g.target >= MASTERED ? '🎯 Get to ⭐ 100' : `🎯 Get to ${g.target}`),
          day ? h('span', { class: 'goal-day' }, day) : null,
          h('small', { class: 'goal-count' }, `${done} of ${total}`),
        ),
        h(
          'div',
          { class: 'skill-grid' },
          ...(() => {
            // A goal with a few skills reads as a path: the next one to work on is lit.
            const nextId = list.length > 1 ? pathNext(list.map((x) => x.id), skills, g.target) : null;
            return list.map((sk) => {
              const t = skillTile(sk, skills, g.target);
              if (sk.id === nextId) t.classList.add('next');
              return t;
            });
          })(),
        ),
      );
    }),
  );
}

/**
 * A grade's quest map: each Path is a chapter, with a story beat starring the kid's dragon. Every
 * chapter is open; it lights up (✨) when all its skills reach 80. The dragon marks where the kid is.
 * One tap on a chapter opens its next skill. Nothing here promises a reward (see game/questMap.ts).
 */
function pathRow(paths: MathPath[], skills: Record<string, SkillRecord>): HTMLElement {
  const grade = paths[0].grade;
  const quest = questFor(grade, skills, questCtx(profile()));
  const started = (c: Chapter): boolean => c.path.skills.some((id) => (skills[id]?.n ?? 0) > 0);
  const here = quest.chapters.find((c) => !c.lit && started(c)) ?? quest.chapters.find((c) => !c.lit);
  return h(
    'section',
    { class: 'path-row quest' },
    h('h2', { class: 'strand-name quest-title' }, `🗺 ${quest.title}`),
    h(
      'div',
      { class: 'path-cards quest-trail' },
      ...quest.chapters.map((ch) => {
        const path = ch.path;
        // First the skill that keeps the chapter from lighting (under 80), then on toward 100.
        const nextId = path.skills.find((id) => (skills[id]?.best ?? 0) < QUEST_LIT) ?? pathNext(path.skills, skills);
        const next = nextId ? skillById(nextId) : null;
        // A finished chapter still opens: its first skill, to play again.
        const target = next ?? skillById(path.skills[0]);
        // Marks: ring = not yet, half = started, full = reached 80, star = mastered. Filled only ever means work done.
        const dots = path.skills.map((id) => h('i', { class: `pd-dot ${(skills[id]?.mastered || (skills[id]?.best ?? 0) >= MASTERED) ? 'star' : (skills[id]?.best ?? 0) >= 80 ? 'lit' : (skills[id]?.n ?? 0) > 0 ? 'half' : ''}` }));
        const isHere = ch === here;
        const b: HTMLElement = button(
          h(
            'span',
            { class: 'qc-wrap' },
            h('span', { class: 'qc-num', 'aria-hidden': 'true' }, ch.lit ? '✨' : isHere ? '🐉' : String(ch.n)),
            h(
              'span',
              { class: 'path-in' },
              h('strong', {}, path.title),
              h('span', { class: 'qc-beat' }, ch.beat),
              h('span', { class: 'path-dots', 'aria-hidden': 'true' }, ...dots),
              // Only the chapter the dragon is on names its next skill; the rest read as story.
              isHere && next ? h('small', {}, `Next: ${next.title}`) : null,
            ),
          ),
          () => {
            if (!target) return;
            sfx.click();
            playSheet(target, skills[target.id], b);
          },
          `btn path-card quest-ch${ch.lit ? ' lit done' : ''}${isHere ? ' here' : ''}`,
          { 'aria-label': `Chapter ${ch.n}: ${path.title}. ${ch.beat} ${ch.lit ? 'Lit.' : ''} ${target ? `Opens ${target.title}` : ''}`.trim() },
        );
        return b;
      }),
    ),
  );
}

/** Every skill in one grade, grouped by strand. */
function skillList(list: MathSkill[], skills: Record<string, SkillRecord>, byGrade = false, paths: MathPath[] = []): HTMLElement {
  const groups = byGrade ? [...new Set(list.map((s) => gradeLabel(s.grade)))] : [...new Set(list.map((s) => s.strand))];
  const groupOf = (s: MathSkill): string => (byGrade ? gradeLabel(s.grade) : s.strand);
  const done = list.filter((s) => skills[s.id]?.mastered || (skills[s.id]?.best ?? 0) >= MASTERED).length;
  const tile = (s: MathSkill): HTMLElement => skillTile(s, skills);
  const nxt = byGrade ? null : nextSkill(list, skills);
  const goBtn: HTMLElement | null = nxt
    ? button(h('span', { class: 'drill-go-in' }, h('strong', {}, '▶ Go'), h('small', {}, nxt.title)), () => (sfx.click(), playSheet(nxt, skills[nxt.id], goBtn as HTMLElement)), 'btn drill-go skill-go')
    : null;
  return h(
    'div',
    { class: 'skill-list' },
    goBtn,
    h('p', { class: 'skill-count' }, `⭐ ${done} of ${list.length} mastered`),
    paths.length ? pathRow(paths, skills) : null,
    ...groups.map((g) => h('section', { class: 'strand' }, h('h2', { class: 'strand-name' }, g), h('div', { class: 'skill-grid' }, ...list.filter((s) => groupOf(s) === g).map(tile)))),
  );
}

export const mathHome = (root: HTMLElement): (() => void) => {
  document.body.classList.add('theme-math');
  const p = profile();
  const st = drillState(p, 'math');
  const family = p.wingKind === 'family';
  const assignedSkills = (): MathSkill[] => (st.assigned?.items ?? []).map((id) => skillById(id)).filter((s): s is MathSkill => !!s);
  let tabs: Array<{ id: TabId; label: string }> = [];
  let tabButtons: HTMLButtonElement[] = [];
  const tabRow = h('div', { class: 'grade-tabs', role: 'tablist', 'aria-label': 'Pick a grade' });
  const body = h('div', { class: 'math-tab-body' });
  let tab: TabId = 'facts';
  // The class goal bar, or "Our class solved N this week": one shared number, never per kid. Quiet until it loads.
  const weekLine = classGoalBar(p, { plain: true });
  const label = (id: TabId): string => (id === 'class' ? (family ? 'From your grown-up' : 'From your teacher') : id === 'facts' ? 'Spark facts' : gradeLabel(id));
  const drawTabs = (): void => {
    tabs = tabsFor(assignedSkills().length > 0);
    tabButtons = tabs.map((t) => button(t.label, () => (sfx.click(), show(t.id, true)), `grade-tab${t.id === 'class' ? ' tab-class' : ''}`, { role: 'tab', 'aria-label': label(t.id) }) as HTMLButtonElement);
    tabRow.replaceChildren(...tabButtons);
  };
  const show = (id: TabId, picked = false): void => {
    tab = tabs.some((t) => t.id === id) ? id : 'facts';
    if (picked) {
      st.grade = tab;
      persist();
    }
    tabButtons.forEach((b, i) => {
      const on = tabs[i].id === tab;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', String(on));
    });
    body.replaceChildren(
      tab === 'facts'
        ? factsGrid()
        : tab === 'class'
          ? h(
              'div',
              { class: 'class-skills' },
              h('h2', { class: 'class-skills-title' }, `📌 ${label('class')}`),
              weekLine,
              st.assigned?.goals ? goalCards(st.assigned.goals, st.skills ?? {}) : skillList(assignedSkills(), st.skills ?? {}, true),
            )
          : skillList(skillsIn(tab), st.skills ?? {}, false, pathsIn(tab)),
    );
  };
  const factsGrid = (): HTMLElement => {
    const tiles = MATH_LEVELS.map((l) => ({ id: l.id, label: l.label, sample: l.sample, ...levelProgress(st.log, l) }));
    const suggested = st.level && MATH_LEVELS.some((l) => l.id === st.level) ? st.level : suggestedMathLevel(st.log).id;
    return levelGrid(tiles, suggested, (id) => go(mathRound(id)));
  };
  // Fresh lists from the wing open on their own tab, until the kid picks another.
  const start = (): TabId => (st.assigned && st.grade !== 'facts' && !GRADES.some((g) => g.id === st.grade) ? 'class' : ((st.grade as TabId | undefined) ?? 'facts'));
  root.append(
    topBar(() => go(hub), 'Home'),
    // Two columns on a wide screen (iPad sideways): the dragon and the big buttons on the left,
    // grades and skills on the right. A phone stacks them as before (the dragon stays hidden there).
    h(
      'main',
      { class: 'drill-home math-home' },
      h('div', { class: 'mh-side' }, h('h1', { class: 'drill-title' }, icon(MATH_ICON), ' Math'), h('div', { class: 'mh-hero' }, growthMeter(p, 'math').el), justPlayButton(), checkInButton(), freshButton()),
      h('div', { class: 'mh-main' }, tabRow, body),
    ),
  );
  drawTabs();
  show(start());
  let live = true;
  void refreshAssignments(p, () => {
    if (!live) return;
    drawTabs();
    show(st.assigned ? 'class' : tab === 'class' ? 'facts' : tab);
  });
  void flushSkillScores();
  void flushSkillFlags();
  void flushCheckin();
  return () => {
    live = false;
    document.body.classList.remove('theme-math');
  };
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
  const sky = factsSky(p, ids.length);
  // What the kid did this round, for the finish card's praise line.
  const tally = newTally();
  const run = { now: 0, lastMiss: false };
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
  let advanceTimer = 0;
  const advance = (): void => {
    i++;
    if (i >= ids.length) return finish();
    begin();
  };
  const check = (): void => {
    if (waiting || !typed) return;
    const f = fact();
    tries++;
    tallyAnswer(tally, isRight(f, typed), false, run);
    if (isRight(f, typed)) {
      waiting = true;
      const first = tries === 1;
      if (first) firstTry++;
      else retry++;
      noteAnswer(st.log, f.id, first);
      dots.mark(i, first ? 'first' : 'retry');
      meter.update(drillPoints(firstTry, retry));
      card.classList.add('right');
      sky.right(i + 1);
      sfx.coin();
      advanceTimer = window.setTimeout(advance, 650);
      return;
    }
    sfx.miss();
    replay(card, 'shake');
    sky.miss();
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
    drillResult(root, p, 'math', { title: firstTry >= ids.length - 1 ? 'Sparkling!' : 'Round done!', firstTry, total: ids.length, reward, again: () => go(mathRound(level.id)), levels: () => go(mathHome), praise: praiseLine(tally) });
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
    h('main', { class: 'drill-play math-play facts-play' }, h('div', { class: 'drill-head' }, h('strong', { class: 'drill-level' }, level.label), dots.el, meter.el), sky.el, card, note, next, numberPad(onKey)),
  );
  document.body.classList.add('drill-fit', 'theme-math');
  begin();
  return () => {
    // Left during the right-answer pause: don't pop a finish card onto another screen.
    clearTimeout(advanceTimer);
    document.body.classList.remove('drill-fit', 'theme-math');
    window.removeEventListener('keydown', onKeyDown);
  };
};
