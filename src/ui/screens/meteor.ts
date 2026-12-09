// Meteor Defense: the main way to play Math. Meteors fall toward your dragon's nest, each one
// carrying a problem from the skill you picked. Answer it and your dragon breathes fire to blast
// it. SmartScore moves exactly as in practice, so the game is real learning.
// No game over screen: if the shield runs out, the wave just ends and you keep what you earned.

import { lightChapters } from '../../game/questMap';
import { answerText } from '../../game/mathSkills/num';
import type { Problem } from '../../game/mathSkills/types';
import { fallSeconds } from '../../game/meteorPace';

export { fallSeconds };
import { activeDragon, drillPoints, recordDrill } from '../../game/progress';
import { dragonSvg, stageFor } from '../../game/dragons';
import { go, persist, profile } from '../app';
import { button, h, keepFocus, replay, svg } from '../dom';
import { newTally, praiseLine, tallyAnswer } from '../../game/praise';
import { drillResult, drillState, growthMeter } from '../drillParts';
import { answerArea, padKey, problemCard, type AnswerArea } from '../mathAnswer';
import { sfx } from '../sound';
import { flushSkillScores } from '../classMath';
import { refreshEmbers, topBar } from './hub';
import { MASTERY_BONUS } from './mathSkill';
import { feedFor, gradeUp } from '../mathFeed';

export const WAVE = 10;
export const SHIELDS = 3;
/** The last meteor of a wave is a big one: it takes this many right answers. */
export const BOSS_HITS = 3;

/** What fits on the rock itself: a short math line, else a question mark. */
const rockLabel = (p: Problem): string => (p.big && p.big.length <= 12 && !p.big.includes('\n') ? p.big : '?');

const ROCK = `<svg viewBox="0 0 100 100"><defs><radialGradient id="mrock" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#b08968"/><stop offset="1" stop-color="#5c4033"/></radialGradient></defs><path d="M50 6 C74 6 94 24 94 50 C94 76 76 94 50 94 C24 94 6 78 6 52 C6 26 26 6 50 6 Z" fill="url(#mrock)" stroke="#ffb347" stroke-width="3"/><circle cx="34" cy="36" r="8" fill="#7f5539" opacity="0.7"/><circle cx="66" cy="64" r="10" fill="#7f5539" opacity="0.6"/><circle cx="64" cy="30" r="5" fill="#7f5539" opacity="0.6"/></svg>`;

/** Meteor Defense for one skill by id, or 'just' for the Just Play mix. */
export const meteorDefense = (src: string, back: () => void) => (root: HTMLElement): (() => void) => {
  const p = profile();
  const st = drillState(p, 'math');
  const feed = feedFor(src);
  const d = activeDragon(p);
  const reduced = p.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const started = Date.now();
  // Calm (the meteor waits) starts on for grades 2 and 3 until the kid turns it off.
  let calm = st.calm ?? (feed.grade() === '2' || feed.grade() === '3');
  let right = 0;
  let answered = 0;
  let blasted = 0;
  let shields = SHIELDS;
  let combo = 0;
  let bossHp = 0;
  let best = 0;
  let waveScore = 0;
  let recorded = false;
  let over = false;
  let paused = false;
  let masteredNow = false;
  let problem: Problem;
  let area: AnswerArea;
  let y = 0;
  let fall = 20;
  let raf = 0;
  let last = 0;
  // What the kid did this wave, for the finish card's praise line.
  const tally = newTally();
  const run = { now: 0, lastMiss: false };
  let afterSteps = false;
  let timer = 0;

  const meter = growthMeter(p, 'math');
  const pips = h('span', { class: 'boss-pips', hidden: true }, ...Array.from({ length: BOSS_HITS }, () => h('i', {})));
  const rock = h('div', { class: 'meteor' }, svg(ROCK, 'meteor-rock'), h('span', { class: 'meteor-label' }), pips);
  const label = rock.querySelector('.meteor-label') as HTMLElement;
  const beam = h('div', { class: 'fire-beam', hidden: true });
  const shieldEl = h('div', { class: 'md-shield', role: 'status' });
  const hud = h('div', { class: 'md-hud' });
  const comboEl = h('span', { class: 'md-combo' });
  // Sparks where a meteor breaks, the points that float up from it, and the call for the big one.
  const burst = h('div', { class: 'md-burst', 'aria-hidden': 'true' }, ...Array.from({ length: 8 }, (_, i) => h('i', { style: `--a:${i * 45 + 10}deg` })));
  const pop = h('div', { class: 'md-pop', 'aria-hidden': 'true' });
  const bossTag = h('div', { class: 'md-boss-tag', role: 'status' });
  const dragonEl = h('div', { class: 'md-dragon' }, svg(d ? dragonSvg(d.tribe, d.palette, stageFor(d.xp), '', d.skin, d.marking, d.stars) : dragonSvg('emberback', 0, 'young', ''), 'md-dragon-art'));
  const sky = h('div', { class: `md-sky${reduced ? ' still' : ''}` }, h('div', { class: 'md-stars', 'aria-hidden': 'true' }), rock, beam, burst, pop, h('div', { class: 'md-ground', 'aria-hidden': 'true' }), dragonEl, bossTag, shieldEl, hud);
  const cardHost = h('div', { class: 'mp-host md-card' });
  const padHost = h('div', { class: 'mp-pad-host' });
  const howTo = h('div', { class: 'mp-howto', hidden: true, 'aria-live': 'polite' });
  const calmBtn = button('', () => toggleCalm(), 'btn ghost small md-calm');

  const drawHud = (): void => {
    shieldEl.textContent = '🛡️'.repeat(shields) + '·'.repeat(SHIELDS - shields);
    shieldEl.setAttribute('aria-label', `${shields} shields left`);
    comboEl.textContent = combo > 1 ? `🔥 ×${combo}` : '';
    comboEl.className = `md-combo${combo >= 5 ? ' c5' : combo >= 3 ? ' c3' : ''}`;
    hud.replaceChildren(h('span', {}, `☄️ ${blasted}/${WAVE}`), comboEl, h('span', {}, `⭐ ${waveScore}`));
    pips.hidden = bossHp <= 0;
    pips.setAttribute('aria-label', `${bossHp} hits to go`);
    Array.from(pips.children).forEach((c, i) => c.classList.toggle('off', i >= bossHp));
  };
  /** Puts a spark burst or a points pop where the meteor is now. */
  const atRock = (el: HTMLElement): void => {
    const s = sky.getBoundingClientRect();
    const r = rock.getBoundingClientRect();
    el.style.left = `${r.left + r.width / 2 - s.left}px`;
    el.style.top = `${r.top + r.height / 2 - s.top}px`;
  };
  const drawCalm = (): void => {
    calmBtn.textContent = calm ? '🐢 Wait for me: on' : '🐢 Wait for me: off';
    calmBtn.setAttribute('aria-pressed', String(calm));
  };
  const toggleCalm = (): void => {
    calm = !calm;
    st.calm = calm;
    persist();
    drawCalm();
  };

  const place = (): void => {
    // Starts below the score line in the top corner, lands on the shield at the same spot as before.
    rock.style.top = `${(14 + y * 60).toFixed(2)}%`;
  };
  const launch = (): void => {
    howTo.hidden = true;
    paused = false;
    afterSteps = false;
    // The last meteor is the big one. After it lands on the shield it comes back with the hits it has left.
    const boss = blasted >= WAVE - 1;
    if (boss && bossHp <= 0) {
      bossHp = BOSS_HITS;
      bossTag.textContent = `Big one! ${BOSS_HITS} hits`;
      replay(bossTag, 'show');
      sfx.dash();
    }
    load();
    if (boss) fall *= 1.3;
    rock.style.left = boss ? '50%' : `${18 + Math.random() * 54}%`;
    rock.classList.remove('boom', 'hit', 'crack');
    rock.classList.toggle('boss', boss);
    y = 0;
    place();
    drawHud();
  };
  /** A fresh problem onto the meteor that is in the sky. */
  const load = (): void => {
    const n = feed.next();
    problem = n.problem;
    fall = fallSeconds(problem, n.level);
    area = answerArea(problem, onAnswer);
    cardHost.replaceChildren(n.tag ?? '', problemCard(problem), area.display ?? '');
    padHost.style.minHeight = '';
    padHost.replaceChildren(area.pad);
    label.textContent = rockLabel(problem);
  };
  /** A wrong answer swaps in a new problem on the same rock, like practice does. */
  const swapProblem = (): void => {
    howTo.hidden = true;
    paused = false;
    // After reading the steps, the new problem gets most of the fall back.
    y = Math.min(y, 0.35);
    place();
    problem = feed.again().problem;
    afterSteps = true;
    area = answerArea(problem, onAnswer);
    cardHost.replaceChildren(cardHost.querySelector('.jp-tag') ?? '', problemCard(problem), area.display ?? '');
    padHost.style.minHeight = '';
    padHost.replaceChildren(area.pad);
    label.textContent = rockLabel(problem);
    keepFocus(cardHost);
  };

  const breathe = (): void => {
    const s = sky.getBoundingClientRect();
    const r = rock.getBoundingClientRect();
    const m = dragonEl.getBoundingClientRect();
    const x1 = m.left + m.width / 2 - s.left;
    const y1 = m.top + m.height * 0.25 - s.top;
    const x2 = r.left + r.width / 2 - s.left;
    const y2 = r.top + r.height / 2 - s.top;
    beam.style.left = `${x1}px`;
    beam.style.top = `${y1}px`;
    beam.style.width = `${Math.hypot(x2 - x1, y2 - y1)}px`;
    beam.style.setProperty('--len', `${Math.hypot(x2 - x1, y2 - y1)}px`);
    beam.style.transform = `rotate(${Math.atan2(y2 - y1, x2 - x1)}rad)`;
    beam.hidden = false;
    replay(beam, 'fire');
    window.setTimeout(() => (beam.hidden = true), 420);
  };

  const onAnswer = (ok: boolean, given = ''): void => {
    if (over || paused) return;
    paused = true;
    area.lock(true);
    answered++;
    tallyAnswer(tally, ok, afterSteps, run);
    afterSteps = false;
    const res = feed.answer(ok, false, { problem, given });
    if (res.newGrade) {
      sfx.fanfare();
      gradeUp(sky, res.newGrade);
    }
    persist();
    if (ok) {
      right++;
      combo++;
      best = Math.max(best, combo);
      const wasBoss = bossHp > 0;
      const gain = (wasBoss ? 150 : 100) + 20 * (combo - 1);
      waveScore += gain;
      meter.update(drillPoints(right, 0));
      if (res.masteredNow) masteredNow = true;
      const ends = masteredNow && !feed.just;
      if (wasBoss) bossHp--;
      // The big one is still in the sky: it cracks, jumps back up and brings its next problem.
      const cracked = wasBoss && bossHp > 0 && !ends;
      if (!cracked) blasted++;
      sfx.dash();
      breathe();
      // The combo and the points show with the shot, not after the rock breaks.
      drawHud();
      if (combo > 1) replay(comboEl, 'pop');
      pop.textContent = `+${gain}`;
      atRock(pop);
      replay(pop, 'go');
      timer = window.setTimeout(() => {
        atRock(burst);
        replay(burst, 'go');
        sfx.crack();
        if (cracked) {
          replay(rock, 'crack');
          // Say what is left, so the big one never looks like a miss.
          bossTag.textContent = bossHp === 1 ? 'Cracked! 1 more hit' : `Cracked! ${bossHp} more hits`;
          replay(bossTag, 'show');
          y = Math.max(0, y - 0.35);
          place();
          load();
          paused = false;
          keepFocus(cardHost);
          return;
        }
        bossHp = 0;
        rock.classList.add('boom');
        drawHud();
        timer = window.setTimeout(() => (blasted >= WAVE || ends ? endWave() : launch()), reduced ? 250 : 550);
      }, reduced ? 50 : 170);
      return;
    }
    combo = 0;
    drawHud();
    sfx.miss();
    replay(cardHost, 'shake');
    howTo.replaceChildren(
      h('strong', { class: 'mp-howto-title' }, 'Here’s how'),
      h('div', { class: 'mp-howto-ans' }, 'Answer: ', h('b', {}, answerText(problem.answer))),
      h('ol', {}, ...problem.steps.map((s) => h('li', {}, s))),
      button('Got it ›', () => swapProblem(), 'btn mp-gotit'),
    );
    // The steps take the pad's place, so the problem stays in view above them.
    padHost.style.minHeight = `${padHost.offsetHeight}px`;
    padHost.replaceChildren(howTo);
    howTo.hidden = false;
    (howTo.querySelector('.mp-gotit') as HTMLButtonElement | null)?.focus();
  };

  const hitShield = (): void => {
    paused = true;
    shields--;
    combo = 0;
    rock.classList.add('hit');
    sfx.miss();
    replay(shieldEl, 'shake');
    drawHud();
    timer = window.setTimeout(() => (shields <= 0 ? endWave() : launch()), 700);
  };

  const tick = (t: number): void => {
    raf = requestAnimationFrame(tick);
    const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
    last = t;
    if (over || paused) return;
    y += dt / fall;
    // Calm mode: the meteor stops above the shield and waits.
    if (calm && y > 0.8) y = 0.8;
    place();
    if (y >= 1) hitShield();
  };

  const settle = (): ReturnType<typeof recordDrill> | null => {
    if (recorded || answered === 0) return null;
    recorded = true;
    st.meteorBest = Math.max(st.meteorBest ?? 0, waveScore);
    const reward = recordDrill(p, { mode: 'math', firstTry: right, retry: 0, answered, durationMs: Date.now() - started, bonus: masteredNow ? MASTERY_BONUS : undefined });
    persist();
    refreshEmbers();
    void flushSkillScores();
    return reward;
  };
  const endWave = (): void => {
    over = true;
    cancelAnimationFrame(raf);
    const newBest = waveScore > (st.meteorBest ?? 0);
    const reward = settle();
    if (!reward) return back();
    const title = masteredNow ? 'Skill mastered! ⭐' : shields > 0 ? 'Nest defended!' : 'The shield needs a rest';
    const lit = lightChapters(p);
    if (lit.length) persist();
    drillResult(root, p, 'math', { lit, title: `${title}${newBest ? ' New best!' : ''}`, firstTry: right, total: answered, reward, again: () => go(meteorDefense(src, back)), levels: back, praise: praiseLine(tally), tile: { icon: '☄️', value: String(waveScore), label: 'Score' } });
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (document.querySelector('.modal-backdrop')) return;
    if (!howTo.hidden) {
      if (e.key === 'Enter') {
        e.preventDefault();
        swapProblem();
      }
      return;
    }
    const k = padKey(e);
    if (k && area.key(k)) e.preventDefault();
  };
  window.addEventListener('keydown', onKeyDown);
  // A hidden tab pauses the meteor so it never falls while nobody is looking.
  const onVis = (): void => {
    last = 0;
  };
  document.addEventListener('visibilitychange', onVis);

  drawHud();
  drawCalm();
  root.append(
    topBar(() => {
      settle();
      back();
    }, 'Math'),
    h('main', { class: `drill-play math-play meteor-play${feed.just ? ' just-play' : ''}` }, h('div', { class: 'drill-head' }, h('strong', { class: 'drill-level' }, feed.title), feed.head, calmBtn), sky, h('div', { class: 'mp-stage' }, cardHost), padHost),
  );
  document.body.classList.add('drill-fit', 'theme-math');
  launch();
  raf = requestAnimationFrame(tick);
  return () => {
    over = true;
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    settle();
    document.body.classList.remove('drill-fit', 'theme-math');
    window.removeEventListener('keydown', onKeyDown);
    document.removeEventListener('visibilitychange', onVis);
  };
};
