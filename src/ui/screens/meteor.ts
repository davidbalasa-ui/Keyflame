// Meteor Defense: the main way to play Math. Your dragon stands guard on its ledge at the left;
// meteors streak in from the top right. The problem is written big across the sky, over the scene.
// Answer it and your dragon breathes fire to blast the rock. SmartScore moves exactly as in practice, so the game is real learning.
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
import { CHARGE, CHARGE_MS, chargeShot } from '../answerCharge';
import { answerArea, fitCard, padDock, padKey, problemCard, type AnswerArea } from '../mathAnswer';
import { covered, infoButton } from '../mathInfo';
import { hillsSvg, ledgeSvg, meteorSvg } from '../meteorArt';
import { sfx } from '../sound';
import { flushSkillScores } from '../classMath';
import { refreshEmbers, topBar } from './hub';
import { MASTERY_BONUS } from './mathSkill';
import { feedFor, gradeUp } from '../mathFeed';

export const WAVE = 10;
export const SHIELDS = 3;
/** The last meteor of a wave is a big one: it takes this many right answers. */
export const BOSS_HITS = 3;
/** The fireball's flight from the dragon to the rock, in ms. */
const HIT_MS = 260;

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
  const rock = h('div', { class: 'meteor' }, h('div', { class: 'meteor-rock' }), pips);
  const rockArt = rock.querySelector('.meteor-rock') as HTMLElement;
  const beam = h('div', { class: 'fire-beam', hidden: true });
  const shieldEl = h('div', { class: 'md-shield', role: 'status' });
  const hud = h('div', { class: 'md-hud' });
  const comboEl = h('span', { class: 'md-combo' });
  // Sparks where a meteor breaks, the points that float up from it, and the call for the big one.
  const burst = h('div', { class: 'md-burst', 'aria-hidden': 'true' }, ...Array.from({ length: 8 }, (_, i) => h('i', { style: `--a:${i * 45 + 10}deg` })));
  const pop = h('div', { class: 'md-pop', 'aria-hidden': 'true' });
  const bossTag = h('div', { class: 'md-boss-tag', role: 'status' });
  const dragonEl = h('div', { class: 'md-dragon' }, svg(d ? dragonSvg(d.tribe, d.palette, stageFor(d.xp), '', d.skin, d.marking, d.stars) : dragonSvg('emberback', 0, 'young', ''), 'md-dragon-art'));
  // The shield, seen only when a meteor lands on it.
  const bubble = h('div', { class: 'md-bubble', 'aria-hidden': 'true' });
  const sky = h('div', { class: `md-sky${reduced ? ' still' : ''}` }, h('div', { class: 'md-stars', 'aria-hidden': 'true' }), svg(hillsSvg, 'md-hills'), svg(ledgeSvg, 'md-ledge'), rock, dragonEl, bubble, beam, burst, pop, bossTag, hud);
  const cardHost = h('div', { class: 'mp-host md-card' });
  const stage = h('div', { class: 'mp-stage md-stage' }, sky, cardHost);
  const padHost = h('div', { class: 'mp-pad-host' });
  const dock = padDock(padHost);
  const info = infoButton(() => ({ problem, skillId: feed.skillId() }));
  const howTo = h('div', { class: 'mp-howto', hidden: true, 'aria-live': 'polite' });
  const calmBtn = button('', () => toggleCalm(), 'btn ghost small md-calm');

  const drawHud = (): void => {
    shieldEl.textContent = '🛡️'.repeat(shields) + '·'.repeat(SHIELDS - shields);
    shieldEl.setAttribute('aria-label', `${shields} shields left`);
    comboEl.textContent = combo > 1 ? `🔥 ×${combo}` : '';
    comboEl.className = `md-combo${combo >= 5 ? ' c5' : combo >= 3 ? ' c3' : ''}`;
    hud.replaceChildren(h('span', {}, `☄️ ${blasted}/${WAVE}`), h('span', { role: 'img', 'aria-label': `${waveScore} points this wave` }, `⭐ ${waveScore}`), shieldEl, comboEl);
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
    calmBtn.textContent = calm ? '🐢 Wait: on' : '🐢 Wait: off';
    calmBtn.setAttribute('aria-pressed', String(calm));
  };
  const toggleCalm = (): void => {
    calm = !calm;
    st.calm = calm;
    persist();
    drawCalm();
  };

  const place = (): void => {
    // From the top right corner straight at the dragon, bigger as it gets close.
    const W = sky.clientWidth;
    const H = sky.clientHeight;
    const x0 = W * 0.96;
    const y0 = H * 0.05;
    const x1 = dragonEl.offsetLeft + dragonEl.offsetWidth * 1.02;
    const y1 = dragonEl.offsetTop + dragonEl.offsetHeight * 0.3;
    rock.style.left = `${(x0 + (x1 - x0) * y).toFixed(1)}px`;
    rock.style.top = `${(y0 + (y1 - y0) * y).toFixed(1)}px`;
    rock.style.setProperty('--near', (0.62 + 0.38 * y).toFixed(3));
    // Behind the question it fades, so the words win; it is bright again as it nears the dragon.
    const under = Math.max(0, Math.min(1, (y - 0.03) / 0.1, (0.9 - y) / 0.12));
    rockArt.style.opacity = (1 - 0.55 * under).toFixed(2);
    // The tail streams back along the path.
    rock.style.setProperty('--ang', `${Math.atan2(y0 - y1, x0 - x1).toFixed(3)}rad`);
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
    rockArt.innerHTML = meteorSvg(blasted % 3, boss);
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
    showProblem(n.tag);
  };
  const showProblem = (tag: HTMLElement | null): void => {
    cardHost.style.overflow = '';
    cardHost.replaceChildren(tag ?? '', problemCard(problem, '', area));
    dock.show(area);
    fitCard(cardHost);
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
    showProblem(cardHost.querySelector<HTMLElement>('.jp-tag'));
    keepFocus(cardHost);
  };

  /** The dragon's mouth, at the right end of the art (viewport px). */
  const mouth = (): { x: number; y: number } => {
    const m = dragonEl.getBoundingClientRect();
    return { x: m.left + m.width * 0.93, y: m.top + m.height * 0.42 };
  };
  const breathe = (): void => {
    const s = sky.getBoundingClientRect();
    const r = rock.getBoundingClientRect();
    const m = mouth();
    const x1 = m.x - s.left;
    const y1 = m.y - s.top;
    const x2 = r.left + r.width / 2 - s.left;
    const y2 = r.top + r.height / 2 - s.top;
    beam.style.left = `${x1}px`;
    beam.style.top = `${y1}px`;
    beam.style.width = `${Math.hypot(x2 - x1, y2 - y1)}px`;
    beam.style.setProperty('--len', `${Math.hypot(x2 - x1, y2 - y1)}px`);
    beam.style.transform = `rotate(${Math.atan2(y2 - y1, x2 - x1)}rad)`;
    beam.hidden = false;
    replay(beam, 'fire');
    replay(dragonEl, 'shoot');
    window.setTimeout(() => (beam.hidden = true), 600);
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
    area.mark(ok ? 'right' : 'wrong');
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
      rockArt.style.opacity = '';
      const shoot = (): void => {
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
        }, reduced ? 50 : HIT_MS);
      };
      // The answer powers the shot: the question folds into it and flies to the dragon.
      const card = cardHost.querySelector<HTMLElement>('.mp-card');
      if (reduced || !card || !card.animate) return void (timer = window.setTimeout(shoot, 350));
      sfx.word();
      chargeShot(problem, card, stage, answerText(problem.answer), mouth);
      window.setTimeout(() => {
        if (over) return;
        sfx.fly();
        // The last shot's move would win over this one.
        dragonEl.classList.remove('shoot');
        replay(dragonEl, 'charge');
      }, CHARGE_MS - CHARGE.gulp - CHARGE.fly);
      timer = window.setTimeout(shoot, CHARGE_MS);
      return;
    }
    combo = 0;
    drawHud();
    sfx.miss();
    replay(cardHost, 'shake');
    // The right answer then takes its place, beside the steps.
    const missed = area;
    window.setTimeout(() => missed.mark('told'), 900);
    howTo.replaceChildren(
      h('strong', { class: 'mp-howto-title' }, 'Here’s how'),
      h('div', { class: 'mp-howto-ans' }, 'Answer: ', h('b', {}, answerText(problem.answer))),
      h('ol', {}, ...problem.steps.map((s) => h('li', {}, s))),
      button('Got it ›', () => swapProblem(), 'btn mp-gotit'),
    );
    // The steps take the pad's place, so the problem stays in view above them.
    dock.panel(howTo);
    howTo.hidden = false;
    (howTo.querySelector('.mp-gotit') as HTMLButtonElement | null)?.focus({ preventScroll: true });
  };

  const hitShield = (): void => {
    paused = true;
    shields--;
    combo = 0;
    rock.classList.add('hit');
    replay(bubble, 'pop');
    sfx.miss();
    replay(shieldEl, 'shake');
    drawHud();
    timer = window.setTimeout(() => (shields <= 0 ? endWave() : launch()), 700);
  };

  const tick = (t: number): void => {
    raf = requestAnimationFrame(tick);
    const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
    last = t;
    // Reading what the question means never costs time.
    if (over || paused || covered()) return;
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
    drillResult(root, p, 'math', { lit, title: `${title}${newBest ? ' New best!' : ''}`, firstTry: right, total: answered, reward, again: () => go(meteorDefense(src, back)), levels: back, praise: praiseLine(tally), tile: { icon: '☄️', value: String(waveScore), label: 'Points' } });
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (covered()) return;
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
    h('main', { class: `drill-play math-play meteor-play${feed.just ? ' just-play' : ''}` }, h('div', { class: 'drill-head' }, h('strong', { class: 'drill-level' }, feed.title), info, feed.head, calmBtn), stage, padHost),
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
