// Practice one math skill, IXL style: SmartScore climbs to 100 with right answers and drops
// with wrong ones. A wrong answer shows how to solve it before the next question.

import { lightChapters } from '../../game/questMap';
import { answerText } from '../../game/mathSkills/num';
import { EXAMPLE_AFTER_MISSES, stepsShown } from '../../game/mathExample';
import { WARM_BACK_AFTER, warmUpFor } from '../../game/mathPaths';
import { skillById } from '../../game/mathSkills/catalog';
import { newTally, praiseLine, tallyAnswer } from '../../game/praise';
import { visualSvg } from '../mathVisual';
import type { Problem } from '../../game/mathSkills/types';
import { CHALLENGE, MASTERED, newRecord, type SkillRecord } from '../../game/smartScore';
import { drillPoints, recordDrill } from '../../game/progress';
import { go, persist, profile } from '../app';
import { button, h, keepFocus, replay, svg } from '../dom';
import { drillResult, drillState, growthMeter } from '../drillParts';
import { answerArea, fitCard, padDock, padKey, problemCard, type AnswerArea } from '../mathAnswer';
import { covered, infoButton } from '../mathInfo';
import { sfx } from '../sound';
import { canSpeak, hush, speak } from '../speech';
import { speakMath, speakSteps } from '../../game/mathSpeech';
import { flushSkillScores } from '../classMath';
import { firstNumber, mathToolsPanel } from '../mathTools';
import { feedFor, gradeUp } from '../mathFeed';
import { refreshEmbers, topBar } from './hub';

/** Points and embers for mastering a skill (SmartScore 100). */
export const MASTERY_BONUS = { points: 100, embers: 20 };

export function skillRecord(skillId: string): SkillRecord {
  const st = drillState(profile(), 'math');
  const all = (st.skills ??= {});
  return (all[skillId] ??= newRecord());
}

/** The score dial (SmartScore; kids just see "Score"): a number and a bar with a star at the end, the tricky zone (90+) marked. */
export function scoreBar(score: number): { el: HTMLElement; set: (s: number, delta?: number) => void } {
  const num = h('strong', { class: 'ss-num' });
  const fill = h('span', { class: 'ss-fill' });
  const pill = h('span', { class: 'ss-delta', 'aria-hidden': 'true' });
  const el = h('div', { class: 'smartscore', role: 'status' }, h('small', { class: 'ss-label' }, 'Skill'), num, h('span', { class: 'ss-bar', 'aria-hidden': 'true' }, fill, h('span', { class: 'ss-zone' })), h('span', { class: 'ss-star', 'aria-hidden': 'true' }, '⭐'), pill);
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
    el.setAttribute('aria-label', s >= MASTERED ? 'Skill score 100. Star earned' : `Skill score ${s} of 100`);
  };
  set(score);
  return { el, set };
}

/**
 * Practice one skill by id, or 'just' for the Just Play mix. With warmFor, this round is a warm-up
 * for that skill: after a few right answers a "Back to …" button takes the kid straight back.
 */
export const mathSkill = (src: string, back: () => void, opts: { warmFor?: string } = {}) => (root: HTMLElement): (() => void) => {
  const p = profile();
  const feed = feedFor(src);
  const started = Date.now();
  let right = 0;
  let answered = 0;
  let recorded = false;
  let masteredAny = false;
  /** Right answers in a row. Shown from 3 up; a miss just hides it, never "streak lost". */
  let streak = 0;
  /** Misses in a row, so the steps card can offer another worked example. */
  let missRow = 0;
  /** After an example: the next problem starts with its first step given (the faded step). */
  let fadeNext = false;
  /** The example on screen, if any: Enter steps through it. */
  let exampleStep: (() => void) | null = null;
  let hinted = false;
  let problem: Problem;
  let area: AnswerArea;
  let busy = false;
  let timer = 0;
  // What the kid did this round, for the finish card's praise line.
  const tally = newTally();
  const run = { now: 0, lastMiss: false };
  const startScore = feed.score?.();
  let afterSteps = false;
  // A missed problem comes back a few questions later, so the fix is checked once it has cooled
  // (re-asking later beats a hot streak for keeping it).
  const comeBack: Array<{ p: Problem; at: number }> = [];
  let isReturn = false;
  let wrap: { title: string; praise: string } | null = null;

  const meter = growthMeter(p, 'math');
  const cardHost = h('div', { class: 'mp-host' });
  const praise = h('div', { class: 'mp-cheer', 'aria-live': 'polite' });
  const info = infoButton(() => ({ problem: exampleShown?.p ?? problem, skillId: feed.skillId() }));
  const stage = h('div', { class: 'mp-stage' }, cardHost, praise, info);
  const streakPill = h('span', { class: 'mp-streak', role: 'status', hidden: true });
  const hintLine = h('p', { class: 'mp-hint-line', 'aria-live': 'polite', hidden: true });
  const hintBtn = button('💡 Hint', () => showHint(), 'btn ghost small mp-hint');
  const exampleBtn = button('📖 Example', () => showExample(), 'btn ghost small mp-example-btn', { 'aria-label': 'See an example' });
  // 🔊 Hear it: reads what is on screen (the question, the example's steps so far, or the steps after
  // a miss). Only ever on a tap; hidden where the sound is off or the words would read badly.
  let exampleShown: { p: Problem; steps: () => number } | null = null;
  const canHear = canSpeak() && p.settings.sound !== false;
  const hearText = (): string | null => {
    if (!howTo.hidden) return speakSteps(problem, true);
    if (exampleShown) {
      const q = speakMath(exampleShown.p);
      const st = speakSteps({ ...exampleShown.p, steps: exampleShown.p.steps.slice(0, exampleShown.steps()) }, false);
      return q && st !== null ? `${q} ${st}` : q;
    }
    return speakMath(problem);
  };
  const hearBtn = button('🔊', () => {
    const t = hearText();
    if (t) speak(t);
  }, 'btn ghost small mp-hear', { 'aria-label': 'Hear it', title: 'Hear it' });
  const drawHear = (): void => {
    hearBtn.hidden = !canHear || !hearText();
  };
  // A warm-up round: once it's going well, one tap goes back to the skill it was for.
  const warmFor = opts.warmFor ? skillById(opts.warmFor) : null;
  const backTo = warmFor
    ? button(`↩ Back to ${warmFor.title}`, () => {
        sfx.click();
        clearTimeout(timer);
        settle();
        go(mathSkill(warmFor.id, back));
      }, 'btn small mp-back-to')
    : null;
  if (backTo) backTo.hidden = true;
  // 🧮 Hands-on tools (grades 2 to 5): a number line and blocks in the pad's place, question still
  // in view. Scratch only; "✏️ Answer" brings the pad back as it was.
  let toolsOpen = false;
  const toolsFor = (): boolean => {
    const g = skillById(feed.skillId() ?? '')?.grade;
    return g === '2' || g === '3' || g === '4' || g === '5';
  };
  const closeTools = (): void => {
    if (!toolsOpen) return;
    toolsOpen = false;
    padHost.style.minHeight = '';
    dock.open();
    toolsBtn.setAttribute('aria-pressed', 'false');
    padHost.parentElement?.classList.remove('tools-open');
  };
  const toolsBtn = button('🧮', () => {
    if (busy || !howTo.hidden || exampleStep) return;
    sfx.click();
    if (toolsOpen) return closeTools();
    toolsOpen = true;
    toolsBtn.setAttribute('aria-pressed', 'true');
    padHost.parentElement?.classList.add('tools-open');
    dock.panel(h('div', { class: 'mt-wrap' }, mathToolsPanel(firstNumber(problem.big ?? problem.text), button('✏️ Answer', closeTools, 'btn small mt-back'))));
  }, 'btn ghost small mp-tools-btn', { 'aria-label': 'Hands-on tools', 'aria-pressed': 'false', title: 'Hands-on tools' });
  const tools = h('div', { class: 'mp-tools' }, streakPill, hearBtn, toolsBtn, exampleBtn, hintBtn, backTo ?? '');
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
    // The hint must be seen: make room for it, and bring it into view if the card still scrolls.
    fitCard(cardHost);
    hintLine.scrollIntoView({ block: 'nearest' });
  };
  const padHost = h('div', { class: 'mp-pad-host' });
  const dock = padDock(padHost);
  const howTo = h('div', { class: 'mp-howto', hidden: true, 'aria-live': 'polite' });
  const count = h('small', { class: 'mp-count' });
  const drawCount = (): void => {
    count.textContent = `${right}/${answered}`;
  };

  const settle = (bonus = masteredAny): ReturnType<typeof recordDrill> | null => {
    if (recorded || answered === 0) return null;
    recorded = true;
    wrap = feed.wrapUp?.() ?? null;
    const reward = recordDrill(p, { mode: 'math', firstTry: right, retry: 0, answered, durationMs: Date.now() - started, bonus: bonus ? MASTERY_BONUS : undefined });
    persist();
    refreshEmbers();
    void flushSkillScores();
    return reward;
  };
  const finish = (mastered: boolean): void => {
    // Done tapped during the right-answer pause: the pending step must not run behind the finish card.
    clearTimeout(timer);
    const reward = settle(mastered || masteredAny);
    if (!reward) return back();
    const climb = startScore === undefined ? undefined : { from: startScore, to: feed.score?.() ?? startScore };
    const lit = lightChapters(p);
    if (lit.length) persist();
    drillResult(root, p, 'math', {
      lit,
      title: wrap?.title ?? (mastered || masteredAny ? 'Skill mastered! ⭐' : 'Round done!'),
      firstTry: right,
      total: answered,
      reward,
      // Keep it fresh: the checked skills aren't due any more, so Again goes back to Math.
      again: () => (feed.limit ? back() : go(mathSkill(src, back))),
      levels: back,
      praise: wrap?.praise ?? praiseLine(tally, climb),
      climb,
    });
  };

  // See an example: a worked problem, its steps one tap at a time, then "Your turn" with the
  // first step given. Never scored; the problem on screen (if any) is just set aside.
  const showExample = (): void => {
    if (busy && howTo.hidden) return;
    const ex = feed.example();
    if (!ex) return;
    sfx.click();
    clearTimeout(timer);
    busy = true;
    howTo.hidden = true;
    praise.classList.remove('show');
    hintBtn.hidden = true;
    exampleBtn.hidden = true;
    closeTools();
    toolsBtn.hidden = true;
    let taps = 0;
    const list = h('ol', { class: 'mp-ex-steps' });
    const ans = h('div', { class: 'mp-howto-ans', hidden: true }, 'Answer: ', h('b', {}, answerText(ex.answer)));
    const model = ex.model ? svg(visualSvg(ex.model), 'mp-visual mp-model') : null;
    const nextBtn = button('Next step ›', () => step(), 'btn mp-gotit mp-ex-next');
    const draw = (): void => {
      const n = stepsShown(ex.steps.length, taps);
      // Only the new step is added, so the earlier ones stay put (and only the new one fades in).
      while (list.children.length < n) list.append(h('li', {}, ex.steps[list.children.length]));
      const all = n >= ex.steps.length;
      ans.hidden = !all;
      if (model) model.style.display = all ? '' : 'none';
      nextBtn.textContent = all ? 'Your turn ›' : 'Next step ›';
    };
    const step = (): void => {
      if (stepsShown(ex.steps.length, taps) >= ex.steps.length) return yourTurn();
      taps++;
      sfx.click();
      draw();
      nextBtn.focus({ preventScroll: true });
    };
    exampleStep = step;
    exampleShown = { p: ex, steps: () => stepsShown(ex.steps.length, taps) };
    hush();
    draw();
    cardHost.classList.remove('right');
    cardHost.replaceChildren(h('span', { class: 'mp-again-tag mp-ex-tag' }, '📖 Example'), problemCard(ex));
    const panel = h('div', { class: 'mp-howto mp-example', 'aria-live': 'polite' }, h('strong', { class: 'mp-howto-title' }, 'Watch how'), list, model ?? '', ans, nextBtn);
    dock.panel(panel);
    fitCard(cardHost);
    cardHost.scrollTop = 0;
    drawHear();
    nextBtn.focus({ preventScroll: true });
  };
  const yourTurn = (): void => {
    exampleStep = null;
    if (roundOver()) return finish(false);
    afterSteps = true;
    fadeNext = true;
    next();
  };

  const next = (): void => {
    exampleStep = null;
    exampleShown = null;
    hush();
    exampleBtn.hidden = false;
    howTo.hidden = true;
    busy = false;
    praise.classList.remove('show');
    const due = afterSteps ? -1 : comeBack.findIndex((c) => answered >= c.at);
    isReturn = due >= 0;
    let tag: HTMLElement | null = null;
    if (isReturn) {
      problem = comeBack.splice(due, 1)[0].p;
      tag = h('span', { class: 'mp-again-tag' }, '🔁 One from earlier');
    } else if (afterSteps) {
      // Worked example, then a fresh one from the same skill.
      problem = feed.again({ stories: true }).problem;
    } else {
      const n = feed.next({ stories: true });
      problem = n.problem;
      tag = n.tag;
    }
    area = answerArea(problem, onAnswer);
    hinted = false;
    hintLine.hidden = true;
    hintBtn.hidden = problem.steps.length < 2;
    if (fadeNext && problem.steps.length >= 2) {
      // The faded step: the first step is given, the rest is the kid's. Counts in full.
      hintLine.textContent = `👣 ${problem.steps[0]}`;
      hintLine.hidden = false;
      hintBtn.hidden = true;
    }
    fadeNext = false;
    cardHost.replaceChildren(tag ?? '', problemCard(problem, '', area), hintLine);
    padHost.style.minHeight = '';
    dock.show(area);
    toolsOpen = false;
    padHost.parentElement?.classList.remove('tools-open');
    toolsBtn.setAttribute('aria-pressed', 'false');
    toolsBtn.hidden = !toolsFor();
    fitCard(cardHost);
    cardHost.scrollTop = 0;
    drawHear();
    keepFocus(cardHost);
  };
  const roundOver = (): boolean => !!feed.limit && answered >= feed.limit;
  const tryLikeIt = (): void => {
    if (roundOver()) return finish(false);
    afterSteps = true;
    next();
  };
  const cheer = (text: string): void => {
    praise.textContent = text;
    replay(praise, 'show');
  };
  const onAnswer = (ok: boolean, given = ''): void => {
    if (busy) return;
    busy = true;
    area.lock(true);
    answered++;
    if (ok) right++;
    const wasSteps = afterSteps;
    const wasMiss = run.lastMiss;
    tallyAnswer(tally, ok, afterSteps, run);
    afterSteps = false;
    const res = feed.answer(ok, hinted, { problem, given });
    hintBtn.hidden = true;
    streak = ok ? streak + 1 : 0;
    missRow = ok ? 0 : missRow + 1;
    drawStreak();
    if (backTo && right >= WARM_BACK_AFTER && backTo.hidden) {
      backTo.hidden = false;
      replay(backTo, 'pop');
    }
    if (res.masteredNow) masteredAny = true;
    if (res.newGrade) {
      sfx.fanfare();
      gradeUp(stage, res.newGrade);
    }
    drawCount();
    meter.update(drillPoints(right, 0));
    persist();
    area.mark(ok ? 'right' : 'wrong');
    if (ok) {
      sfx.coin();
      cardHost.classList.add('right');
      // Name the comeback the moment it happens: it's the habit worth growing.
      if (isReturn) cheer('You remembered it!');
      else if (wasSteps) cheer('You used the steps!');
      else if (wasMiss) cheer('Nice comeback!');
      replay(feed.head, 'pop');
      timer = window.setTimeout(() => {
        cardHost.classList.remove('right');
        if (res.masteredNow && !feed.just) {
          sfx.fanfare();
          finish(true);
        } else if (roundOver()) finish(false);
        else next();
      }, 650);
      return;
    }
    sfx.miss();
    replay(cardHost, 'shake');
    // The right answer then takes its place, beside the steps.
    const missed = area;
    window.setTimeout(() => missed.mark('told'), 900);
    // Just Play changes skill each question, so only a single-skill round brings one back.
    if (!isReturn && !feed.just && !feed.limit) comeBack.push({ p: problem, at: answered + 3 });
    howTo.replaceChildren(
      h('strong', { class: 'mp-howto-title' }, 'Not yet. Here’s how'),
      h('div', { class: 'mp-howto-ans' }, 'Answer: ', h('b', {}, answerText(problem.answer))),
      ...(problem.model ? [svg(visualSvg(problem.model), 'mp-visual mp-model')] : []),
      h('ol', {}, ...problem.steps.map((s) => h('li', {}, s))),
      // Worked example, then a fresh one like it, so the steps get used straight away.
      h(
        'div',
        { class: 'mp-howto-btns' },
        ...(missRow >= EXAMPLE_AFTER_MISSES && !roundOver() && feed.example() ? [button('📖 Another example', () => showExample(), 'btn ghost mp-ex-again')] : []),
        // Stuck and low: offer (never force) a warm-up on the skill just under this one.
        ...(() => {
          const warm = !warmFor && !feed.just && !feed.limit ? warmUpFor(src, missRow, feed.score?.() ?? 0, drillState(p, 'math').skills ?? {}) : null;
          return warm
            ? [button(`🌱 Warm up: ${warm.title}`, () => {
                sfx.click();
                settle();
                go(mathSkill(warm.id, back, { warmFor: src }));
              }, 'btn ghost mp-warm')]
            : [];
        })(),
        button(roundOver() ? 'Done ›' : 'Try one like it ›', () => tryLikeIt(), 'btn mp-gotit'),
      ),
    );
    // The steps take the pad's place, so the problem stays in view above them.
    dock.panel(howTo);
    howTo.hidden = false;
    drawHear();
    (howTo.querySelector('.mp-gotit') as HTMLButtonElement | null)?.focus({ preventScroll: true });
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (covered()) return;
    // The tools are scratch space: keys there (like the number line's Start box) never answer.
    if (toolsOpen) return;
    if (exampleStep) {
      if (e.key === 'Enter') {
        e.preventDefault();
        exampleStep();
      }
      return;
    }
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
      { class: `drill-play math-play skill-play${feed.just ? ' just-play' : ''}` },
      h('div', { class: 'drill-head' }, h('strong', { class: 'drill-level' }, feed.fullTitle), feed.head, count, button('Done', () => finish(false), 'btn ghost small mp-done')),
      meter.el,
      stage,
      tools,
      padHost,
    ),
  );
  document.body.classList.add('drill-fit', 'theme-math');
  if (feed.firstLook) showExample();
  else next();
  return () => {
    clearTimeout(timer);
    settle();
    document.body.classList.remove('drill-fit', 'theme-math');
    window.removeEventListener('keydown', onKeyDown);
  };
};
