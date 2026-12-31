import { buildRaceText } from '../../content/lessons';
import { eggMeter } from '../eggMeter';
import { playLaunch } from '../launch';
import { COURSES, courseById, todaySky, type Course } from '../../game/courses';
import { TRIBES, dragonSvg, eggSvg, stageFor, type Stage, type TribeId } from '../../game/dragons';
import type { Mood } from '../../game/art/cel';
import { RIVAL_BONUS, activeDragon, capitalsKnown, hidesHints, perkText, perkTribe, eggProgress, courseUnlocked, factsUnlocked, ghostProgress, ghostSpeeds, isTouch, keysToHatch, raceLetters, recordFact, recordRace, rivalSpeed } from '../../game/progress';
import { FACTS, READING_LEVEL_LABEL, TOPIC_LABEL, factById, pickFact, type ReadingLevel } from '../../content/facts';
import { computeWpm, weakKeys } from '../../engine/typing';
import { SURGE_FROM, applyRaceKey, closeFinish, finishTime, flapFor, newPlaceTracker, newRaceState, ordinal, perkTuning, placesOpen, raceLine, rivalProgress, stepPlaces } from '../../game/raceRules';
import { UNITS } from '../../content/lessons';
import { go, inputMode, persist, profile } from '../app';
import { button, h, pct, replay, svg } from '../dom';
import { sfx } from '../sound';
import { createTypingView } from '../typingView';
import { CONFETTI, ParticleField, TRAIL_COLORS } from '../particles';
import { RUNE_TRAIL, boltOf, hasPower } from '../../game/spellPowers';
import { powerArt } from '../spellFx';
import { celebration, crownSvg, flameSvg, type RewardCard } from '../celebrate';
import { claimNewAchievements, earnedIds } from '../../game/achievements';
import { medalSvg } from './achievementsPage';
import { hub, refreshEmbers, topBar } from './hub';
import { codex } from './codex';
import { finishBar } from '../finishBar';
import { payImprovements } from '../../game/improve';
import { improvementArt, improvementTitle } from '../improveArt';
import { withTabs } from '../tabBar';
import { seasonAt } from '../../content/seasons';
import { CHALLENGE_EMBERS } from '../../game/seasons';
import { STARGLINT_LOOK, STARGLINT_LOOKS } from '../../game/starglintArt';
import type { Look } from '../../game/classroom';
import type { SessionSummary } from '../../engine/typing';
import { isStarglint, type InputMode, type OwnedDragon } from '../../save/store';
import { classRaceEntry } from './classroom';
import { reportToClass } from '../classTrack';
import { countPlay } from '../usage';

/** A race against classmates on other devices, run by the classroom screens. */
export interface LiveRace {
  text: string;
  factId: string | null;
  rivals: Array<{ id: string; name: string; look: Look | null }>;
  /** Where to draw a classmate right now, 0 to 1. */
  progress(id: string, now: number): number;
  /** Riders in the race, this one included; more than get a lane. */
  racers: number;
  /** This rider's place for a finish time, counting classmates without a lane too. */
  place(ms: number): number;
  /** Called every frame while racing; the classroom side decides when to send. */
  report(progress: number, ms: number): void;
  finish(ms: number, sum: SessionSummary, place: number, input: InputMode): void;
  /** A list of finishers that keeps filling in as classmates cross the line. */
  results(): HTMLElement;
  /** "Waiting for your teacher…", shown near the top of the results card while it applies. */
  waitLine?(): HTMLElement;
  back(): void;
  leave(): void;
}

interface Racer {
  name: string;
  wpm: number;
  el: HTMLElement;
  /** Small per-racer wobble so ghosts don't move like robots. */
  phase: number;
  rival?: boolean;
}

const GHOST_NAMES: Array<{ name: string; tribe: TribeId; palette: number }> = [
  { name: 'Quillspark', tribe: 'tidefin', palette: 0 },
  { name: 'Wrenshine', tribe: 'mossclaw', palette: 2 },
  { name: 'Runedrift', tribe: 'stormcrest', palette: 2 },
  { name: 'Pebbleflare', tribe: 'emberback', palette: 2 },
];

function hillsUri(ground: string): string {
  const svgText = `<svg xmlns='http://www.w3.org/2000/svg' width='520' height='120' preserveAspectRatio='none'><path d='M0 120 L0 70 C60 30 120 30 180 60 C240 90 300 20 380 40 C440 56 480 70 520 70 L520 120z' fill='${ground}'/><path d='M0 120 L0 70 C60 30 120 30 180 60 C240 90 300 20 380 40 C440 56 480 70 520 70 L520 120z' fill='#000' opacity='0.25'/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svgText)}")`;
}

// Two mountain ridges: a pale far range and a nearer one with shaded faces and snow caps.
const RIDGE: Array<[number, number]> = [[0, 210], [60, 160], [110, 200], [170, 118], [240, 190], [300, 150], [360, 210], [420, 140], [470, 108], [520, 170], [600, 210]];
const FAR_RIDGE: Array<[number, number]> = [[0, 190], [80, 130], [150, 170], [230, 110], [320, 160], [390, 120], [500, 150], [560, 125], [600, 190]];

function ridgeSvg(points: Array<[number, number]>, fill: string, cap: string, opacity: number): string {
  const body = `M0 300 ${points.map(([x, y]) => `L${x} ${y}`).join(' ')} L600 300z`;
  let shade = '';
  let caps = '';
  points.forEach(([x, y], i) => {
    const l = points[i - 1];
    const r = points[i + 1];
    if (!l || !r || y > l[1] || y > r[1] || y > 165) return;
    shade += `M${x} ${y} L${r[0]} ${r[1]} L${r[0]} 300 L${x + (r[0] - x) * 0.2} 300z `;
    const f = 0.3;
    const lx = x + (l[0] - x) * f;
    const ly = y + (l[1] - y) * f;
    const rx = x + (r[0] - x) * f;
    const ry = y + (r[1] - y) * f;
    caps += `M${x} ${y} L${lx} ${ly} L${(lx + x) / 2} ${ly - 4} L${x} ${ly + 3} L${(rx + x) / 2} ${ry - 5} L${rx} ${ry}z `;
  });
  return `<g opacity='${opacity}'><path d='${body}' fill='${fill}'/><path d='${shade}' fill='#000' opacity='0.22'/><path d='${caps}' fill='${cap}' opacity='0.95'/></g>`;
}

function mountainsUri(ground: string, peak: string): string {
  const svgText = `<svg xmlns='http://www.w3.org/2000/svg' width='600' height='300' preserveAspectRatio='none'>${ridgeSvg(FAR_RIDGE, '#ffffff', peak, 0.16)}${ridgeSvg(RIDGE, ground, peak, 0.85)}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svgText)}")`;
}

/** Asks once which facts to race with. It can be changed later in Settings. */
function readerPicker(done: () => void): HTMLElement {
  const p = profile();
  const choose = (level: ReadingLevel): void => {
    p.settings.readingLevel = level;
    persist();
    done();
  };
  return h(
    'section',
    { class: 'reader-pick' },
    h('h2', {}, 'You know every letter!'),
    h('p', {}, 'Races now use real fun facts, so you learn something every time you fly. Which facts should we use?'),
    h('div', { class: 'row' }, button(READING_LEVEL_LABEL.younger, () => choose('younger')), button(READING_LEVEL_LABEL.older, () => choose('older'))),
  );
}

const wingCard = (): HTMLElement =>
  button(h('span', { class: 'class-card-inner' }, h('span', { class: 'class-card-icon', 'aria-hidden': 'true' }, '🐉'), h('strong', {}, 'Wing race'), h('small', {}, 'Race your class or family')), () => (sfx.click(), go(classRaceEntry())), 'class-card');

/** Campaign map: pick a course; new courses open as lesson units are finished. */
export const raceMap = (root: HTMLElement): (() => void) => {
  const p = profile();
  root.append(
    topBar(() => go(hub), 'Home'),
    h(
      'main',
      { class: 'race-map' },
      h('h1', {}, 'Choose a course'),
      h('p', { class: 'fine' }, 'Beat each course’s champion to earn a big ember bonus. Finish lesson units to open new courses.'),
      factsUnlocked(p) && !p.settings.readingLevel ? readerPicker(() => go(raceMap)) : null,
      p.classCode ? wingCard() : null,
      h(
        'div',
        { class: 'course-grid' },
        ...COURSES.map((c) => {
          const open = courseUnlocked(p, c.id);
          const beaten = p.rivalsBeaten.includes(c.id);
          const unitName = UNITS.find((u) => u.id === c.unlockUnit)?.title;
          return button(
            h(
              'span',
              { class: 'course-inner' },
              svg(dragonSvg(c.rival.tribe, c.rival.palette, 'adult', open ? 'flap' : ''), 'course-rival'),
              h('strong', {}, c.name),
              h('small', {}, open ? c.blurb : `Finish ${unitName} lessons to open`),
              open ? h('small', { class: beaten ? 'beaten' : 'champion' }, beaten ? `Beat ${c.rival.name}!` : `Champion: ${c.rival.name}`) : null,
            ),
            () => go(race(c.id)),
            'course-card' + (open ? '' : ' locked'),
            { disabled: !open, style: `--s1:${c.sky[0]};--s2:${c.sky[1]};--s3:${c.sky[2]}` },
          );
        }),
      ),
      p.classCode ? null : wingCard(),
    ),
  );
  return withTabs(root, 'home');
};

export function race(courseId: string) {
  return (root: HTMLElement): (() => void) => run(root, courseById(courseId));
}

/** A live class race on the given course. */
export function liveRace(courseId: string, live: LiveRace) {
  return (root: HTMLElement): (() => void) => run(root, courseById(courseId), live);
}

/** A perk as a small icon chip. Its full sentence opens on tap and closes by itself. */
function perkChip(text: string): { chip: HTMLElement; full: HTMLElement; close: () => void } {
  const full = h('p', { class: 'perk-full fine', hidden: true }, text);
  let timer = 0;
  const chip = h('button', { type: 'button', class: 'perk-chip', 'aria-label': text, 'aria-expanded': 'false', tabindex: -1 }, '✨');
  // Like the keyboard toggle: a click never keeps focus, so typing never presses it by accident.
  chip.addEventListener('mousedown', (e) => e.preventDefault());
  chip.addEventListener('click', () => {
    full.hidden = !full.hidden;
    chip.setAttribute('aria-expanded', String(!full.hidden));
    chip.blur();
    clearTimeout(timer);
    if (!full.hidden) timer = window.setTimeout(() => ((full.hidden = true), chip.setAttribute('aria-expanded', 'false')), 5000);
  });
  // The sentence hangs over the top lane, so the first key of the race puts it away.
  const close = (): void => {
    if (full.hidden) return;
    clearTimeout(timer);
    full.hidden = true;
    chip.setAttribute('aria-expanded', 'false');
  };
  return { chip, full, close };
}

/**
 * Results buttons beyond the main three. One or two show as they are (a "More" chip beside
 * "+2 rewards" read as two of the same button); three sit behind one "More" chip.
 */
function moreChips(extras: Array<HTMLElement | null>): HTMLElement[] {
  const rest = extras.filter((e): e is HTMLElement => !!e);
  if (!rest.length) return [];
  if (rest.length <= 2) {
    rest.forEach((b) => b.classList.add('fin-chip'));
    return rest;
  }
  const more = button('More', () => {
    rest.forEach((b) => b.classList.add('fin-chip'));
    more.replaceWith(...rest);
  }, 'btn ghost small fin-more', { 'aria-expanded': 'false' });
  return [more];
}

function run(root: HTMLElement, course: Course, live?: LiveRace): () => void {
  const p = profile();
  const me = activeDragon(p);
  const input = inputMode();
  const touch = isTouch(input);
  const tune = perkTuning(perkTribe(me));
  const best = touch ? p.totals.bestTouchWpm : p.totals.bestWpm;
  const words = best < (touch ? 14 : 20) ? 14 : 22;
  // Race letters grow with the rider's speed, so fast typists don't keep seeing the same home-row lines.
  const known = raceLetters(p, input);
  // Once every letter is learned, races are real facts instead of practice sentences.
  const fact = live ? (live.factId ? factById(live.factId) ?? null : null) : factsUnlocked(p, known) ? pickFact(p.settings.readingLevel ?? 'younger', p.factsSeen, weakKeys(p.keyStats, [...known]), Math.random, touch) : null;
  const text = live ? live.text : fact ? (capitalsKnown(p) ? fact.text : fact.text.toLowerCase()) : buildRaceText(known, words, Math.random, weakKeys(p.keyStats, [...known]));
  const len = text.length;

  const lanes = h('div', { class: 'lanes' });
  const trailOf = new Map<HTMLElement, string[]>();
  const makeLane = (name: string, tribe: TribeId, palette: number, stage: Stage, cls = '', skin?: 'starglint', marking = 0, stars = 0, faces = false, powers: OwnedDragon | null = null): HTMLElement => {
    const plain = dragonSvg(tribe, palette, stage, 'flap', skin, marking, stars, true, faces ? { faces: true } : {});
    // Only my own dragon wears its Spelling powers in a race: rune marks inside its art and one
    // flat glow behind it. Nothing here moves or repaints by itself, and nothing changes speed.
    const glow = powers && hasPower(powers, 'aura') ? h('span', { class: 'racer-aura' + (hasPower(powers, 'bright-aura') ? ' bright' : ''), 'aria-hidden': 'true', style: `--aura:${boltOf(powers).colors[0]}` }) : null;
    const racer = h('div', { class: `racer ${cls}` }, glow, svg(powers ? powerArt(powers, plain, { noAura: true }) : plain, 'racer-art'), h('span', { class: 'racer-name' }, name));
    lanes.append(h('div', { class: 'lane' }, racer));
    trailOf.set(racer, skin === 'starglint' ? STARGLINT_LOOKS[STARGLINT_LOOK].trail : TRAIL_COLORS[tribe]);
    return racer;
  };

  const speeds = live ? [] : ghostSpeeds(p, input);
  const r = course.rival;
  const ghosts: Racer[] = live ? [] : [
    { name: r.name, wpm: rivalSpeed(course.id, input), phase: 0.4, rival: true, el: makeLane(r.name, r.tribe, r.palette, 'adult', 'rival') },
    ...speeds.map((wpm, i) => {
      const g = GHOST_NAMES[(i + COURSES.indexOf(course)) % GHOST_NAMES.length];
      return { name: g.name, wpm, phase: 1.7 + i * 1.9, el: makeLane(g.name, g.tribe, g.palette, 'adult') };
    }),
  ];
  const classmates = (live?.rivals ?? []).map((c) => ({
    id: c.id,
    el: makeLane(c.name, c.look?.tribe ?? 'emberback', c.look?.palette ?? 0, c.look?.stage ?? 'young', 'classmate', c.look?.skin, c.look?.marking ?? 0, c.look?.stars ?? 0),
  }));
  const myStage: Stage = me ? stageFor(me.xp) : 'hatchling';
  const myTribe: TribeId = me?.tribe ?? 'emberback';
  const meEl = makeLane(me ? me.name : 'You', myTribe, me?.palette ?? 0, myStage, 'you', me?.skin, me?.marking, me?.stars, true, me);
  // My dragon's face tells the race: jaw set on the start line and while someone is ahead,
  // a grin for a moment after a pass and at a win. Only a class changes, and only when the mood does.
  const meSvg = meEl.querySelector('svg.dragon');
  let myMood: Mood = 'calm';
  let grinUntil = 0;
  const setMood = (m: Mood): void => {
    if (m === myMood || !meSvg) return;
    myMood = m;
    meSvg.classList.remove('mood-happy', 'mood-determined');
    if (m !== 'calm') meSvg.classList.add(`mood-${m}`);
  };
  setMood('determined');
  // "Your best" is a faint marker gliding along my own lane: something to chase, not a racer.
  // (It used to be a fifth full-size dragon, which made dragons overlap on an upright iPad.)
  const bestMark = best > 0 && !live ? h('div', { class: 'racer best-mark', 'aria-hidden': 'true' }, h('span', { class: 'best-flag' }, 'Best')) : null;
  if (bestMark) meEl.before(bestMark);
  // The rival's speech bubble rides on its dragon: "Hey!" when passed, one line when it surges.
  const rivalEl = ghosts.find((g) => g.rival)?.el ?? null;
  const bubble = rivalEl ? h('span', { class: 'rival-say', 'aria-hidden': 'true' }) : null;
  if (bubble) rivalEl!.append(bubble);
  let bubbleTimer = 0;
  const rivalSays = (text: string, nearLine: boolean): void => {
    if (!bubble) return;
    bubble.textContent = text;
    // Near the finish line the bubble sits behind the rival, so it is never cut off.
    bubble.classList.toggle('behind', nearLine);
    bubble.classList.add('show');
    clearTimeout(bubbleTimer);
    bubbleTimer = window.setTimeout(() => bubble.classList.remove('show'), 1500);
  };
  // Spelling Power 4 gives the rider's dragon a rune trail. Only the colors change, never speed.
  const runeTrail = hasPower(me, 'trail');
  const bigTrail = hasPower(me, 'big-trail');
  if (runeTrail) trailOf.set(meEl, RUNE_TRAIL);

  const fx = new ParticleField();
  fx.enabled = !p.settings.reducedMotion;
  const sky = h('div', { class: `sky sky-${course.id}` }, h('div', { class: 'layer sun' }), h('div', { class: `layer sky-today today-${todaySky()}` }), h('div', { class: 'layer clouds' }), h('div', { class: 'layer clouds-near' }), fx.canvas, h('div', { class: 'layer mountains' }), h('div', { class: 'layer hills' }), h('div', { class: 'layer speed-lines' }), h('div', { class: 'finish-line' }), lanes);
  // The month's season paints the sky; the course keeps its own hills and peaks.
  const skyColors = seasonAt()?.sky ?? course.sky;
  sky.style.background = `linear-gradient(180deg, ${skyColors[0]} 0%, ${skyColors[1]} 45%, ${skyColors[2]} 100%)`;
  // The scrolling sky only touches the layers that use it. Setting it on the whole sky made the
  // browser restyle every dragon in the race, every frame (about a third of a CPU core).
  // Each layer is one tile wider than the sky and slides left by a transform, wrapping every
  // tile: the same picture as scrolling its background, without repainting it every frame.
  const movers = [...sky.querySelectorAll<HTMLElement>('.clouds, .clouds-near, .mountains, .hills, .speed-lines')].map((el) => ({ el, tile: 0, rate: 0, x: '' }));
  const speedLines = sky.querySelector('.speed-lines') as HTMLElement;
  let shownSpeed = '';
  let shownFlap = '';
  (sky.querySelector('.mountains') as HTMLElement).style.backgroundImage = mountainsUri(course.ground, course.peak);
  (sky.querySelector('.hills') as HTMLElement).style.backgroundImage = hillsUri(course.ground);
  const countdown = h('div', { class: 'countdown' }, h('div', {}, h('small', { class: 'taunt' }, live ? 'Class race!' : `${r.name}: “${r.taunt}”`), h('div', { class: 'count' }, '3')));
  const countEl = countdown.querySelector('.count') as HTMLElement;
  const meter = h('div', { class: 'flame-meter' }, h('span', {}));
  // Class races leave the egg out: the class track already crowds the head.
  const egg = live ? eggMeter(null) : eggMeter(p);
  // My place right now, then speed and accuracy. Each part is written only when it changes.
  const placeChip = h('span', { class: 'place-chip wait' }, '1st');
  const statsText = h('span', {});
  const stats = h('div', { class: 'live-stats' }, placeChip, statsText);
  const track = h('div', { class: 'track' }, sky, countdown);
  // On computers the track takes the height the typing panel leaves and shares it between the lanes (class races can have many).
  track.style.setProperty('--lanes', String(lanes.children.length));

  let started = false;
  let finished = false;
  let raceStart = 0;
  let finishMs = 0;
  const st = newRaceState();
  let dashes = 0;
  let surged = false;
  let raf = 0;
  let bgOffset = 0;
  let lastFrame = performance.now();

  // Sizes are read only when the track changes size (a ResizeObserver says so), with a look
  // about once a second as a safety net, and not every frame: reading them forces the browser
  // to lay the page out again mid-frame, which is what made typing stutter in races on slower
  // computers. Between reads a racer's box is its resting box plus how far it has been moved.
  const boxes = new Map<HTMLElement, { left: number; top: number; width: number; height: number }>();
  const moved = new Map<HTMLElement, number>();
  let fxBox: DOMRect | null = null;
  let sizesStale = true;
  let measuredAt = 0;
  const sizeWatch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => (sizesStale = true));
  sizeWatch?.observe(lanes);
  sizeWatch?.observe(fx.canvas);
  let trackW = 0;
  const measure = (now = performance.now()): void => {
    trackW = lanes.clientWidth - 14;
    fx.resize();
    fxBox = fx.canvas.getBoundingClientRect();
    const rest = (el: HTMLElement): void => {
      const r = el.getBoundingClientRect();
      boxes.set(el, { left: r.left - (moved.get(el) ?? 0), top: r.top, width: r.width, height: r.height });
    };
    for (const el of trailOf.keys()) rest(el);
    if (bestMark) rest(bestMark);
    sizesStale = false;
    measuredAt = now;
  };
  // Where a racer's tail is, in the particle canvas's coordinates.
  const tailOf = (el: HTMLElement): { x: number; y: number; w: number; h: number } => {
    if (!fxBox || !boxes.has(el)) measure();
    const a = boxes.get(el)!;
    const b = fxBox!;
    return { x: a.left + (moved.get(el) ?? 0) - b.left + a.width * 0.07, y: a.top - b.top + a.height * 0.62, w: a.width, h: a.height };
  };
  const trailDebt = new Map<HTMLElement, number>();
  const trail = (el: HTMLElement, perSecond: number, dt: number, size: number, speed: number): void => {
    const debt = (trailDebt.get(el) ?? 0) + (perSecond * dt) / 1000;
    const n = Math.floor(debt);
    trailDebt.set(el, debt - n);
    if (!n) return;
    const t = tailOf(el);
    const k = t.w / 140;
    // My rune trail: about one puff in seven is a rune glyph instead of embers (never more particles).
    if (el === meEl && runeTrail && Math.random() < (bigTrail ? 0.2 : 0.14)) fx.emit(t.x, t.y, { count: 1, colors: RUNE_TRAIL, kind: 'rune', vx: -speed * k * 0.8, vy: -4, spread: 26 * k, size: Math.max(4.5, size * k * 1.1) * (bigTrail ? 1.4 : 1), life: 0.95 });
    else fx.emit(t.x, t.y, { count: n, colors: trailOf.get(el) ?? CONFETTI, kind: 'ember', vx: -speed * k, vy: -6, spread: 36 * k, size: size * k, life: 0.75 });
  };

  // Race speed runs on the race clock, from "Fly!" to the finish line, the same clock that
  // decides places. Timing from the first key left out the pause before it and showed kids
  // a faster speed than they really raced.
  const raceWpm = (now: number): number => (started ? computeWpm(view.session.correct, now - raceStart) : 0);
  const myProgress = (): number => Math.max(0, Math.min(1, (view.session.correct + st.bonus) / len));

  const view = createTypingView({
    text,
    input,
    showKeyboard: p.settings.showKeyboard,
    hideHints: hidesHints(me),
    // Less to read mid-race: the glowing key stays, the "Next: ..." sentence is for lessons.
    quietHint: true,
    enabled: () => started && !finished,
    onKey: (res) => {
      perk?.close();
      const dashed = applyRaceKey(st, res, tune, myProgress());
      if (!res.correct) {
        const t = tailOf(meEl);
        fx.emit(t.x + t.w * 0.4, t.y - t.h * 0.1, { count: 6, colors: ['#ffffff', '#ced4da'], kind: 'puff', vx: -30, spread: 50, size: 7, life: 0.6 });
        replay(meEl, 'wobble-once');
      }
      if (dashed) {
        dashes++;
        sfx.dash();
        const t = tailOf(meEl);
        const colors = trailOf.get(meEl) ?? CONFETTI;
        fx.emit(t.x, t.y, { count: 26, colors, kind: 'streak', vx: -420, spread: 90, size: 5, life: 0.5 });
        fx.emit(t.x + t.w * 0.3, t.y - t.h * 0.1, { count: 40, colors, kind: 'ember', vx: -160, spread: 160, size: 7, life: 0.9 });
        replay(meEl, 'dashing');
      }
      (meter.firstChild as HTMLElement).style.width = pct(st.meter / tune.dashStreak);
      if (myProgress() >= 1) finish();
    },
    onFinish: () => finish(),
  });

  // Racers glide toward their target spot every frame instead of jumping per key,
  // and move with transforms so the browser never has to re-lay out the page.
  const shown = new Map<HTMLElement, number>();
  const place = (el: HTMLElement, prog: number, dt = 1000): void => {
    const prev = shown.get(el) ?? prog;
    const next = prev + (prog - prev) * (1 - Math.exp(-dt / 110));
    shown.set(el, next);
    const x = Number((next * Math.max(0, trackW - (boxes.get(el)?.width ?? el.offsetWidth))).toFixed(1));
    if (moved.get(el) === x) return;
    moved.set(el, x);
    el.style.transform = `translate3d(${x}px, 0, 0)`;
  };

  // Live places: who is ahead of me, looked at once a frame. In a class race the chip shows
  // only when every classmate has a lane, so it can never disagree with the results.
  const rivals = ghosts;
  const placed = live ? (live.racers === classmates.length + 1 ? classmates.length : 0) : rivals.length;
  const places = newPlaceTracker(placed);
  const others: number[] = new Array(placed).fill(0);
  // The race settles before places are called (see placesOpen), so the standing start is quiet:
  // no chip flicker, no pass sounds and no rival bubble in the first seconds.
  let placesOn = false;
  let shownPlace = 0;
  let lastPassSound = 0;
  let lastPassedSound = 0;
  const showPlace = (n: number, pop = true): void => {
    if (n === shownPlace || !placed) return;
    shownPlace = n;
    placeChip.textContent = ordinal(n);
    placeChip.classList.remove('wait');
    placeChip.classList.toggle('lead', n === 1);
    if (pop) replay(placeChip, 'flip');
  };
  const lookAtPlaces = (now: number, mine: number): void => {
    const first = shownPlace === 0;
    const ch = stepPlaces(places, mine, others, now);
    // The rival is always the first ghost.
    if (rivalEl && ch.passed.includes(0)) rivalSays(r.lines.passed, others[0] > 0.6);
    if (ch.passed.length) {
      const t = tailOf(meEl);
      fx.emit(t.x + t.w * 0.85, t.y - t.h * 0.15, { count: 18, colors: ['#fff3bf', '#ffd43b', '#ffffff'], kind: 'spark', vx: 80, spread: 220, size: 5, life: 0.6 });
      if (now - lastPassSound > 250) {
        lastPassSound = now;
        sfx.pass();
      }
    } else if (ch.passedBy.length && now - lastPassedSound > 1500) {
      lastPassedSound = now;
      sfx.passed();
    }
    showPlace(ch.place, !first);
    if (ch.passed.length) grinUntil = now + 1200;
    setMood(now < grinUntil ? 'happy' : ch.place > 1 ? 'determined' : 'calm');
  };

  const frame = (now: number): void => {
    const dt = now - lastFrame;
    lastFrame = now;
    // All reads first, then all writes (see measure). Before "Fly!" the launch moves my dragon
    // about, so sizes are read every frame; in the race only when they may have changed.
    if (!started || sizesStale || !sizeWatch || now - measuredAt > 1000) measure(now);
    if (started && !finished) {
      const t = now - raceStart;
      const mine = myProgress();
      let k = 0;
      for (const g of ghosts) {
        // The rival surges once mid-race and eases back: drama only, its finish time never moves.
        const at = Math.min(1, (g.rival ? rivalProgress(g.wpm, t, len) : ghostProgress(g.wpm, t, len)) + 0.004 * Math.sin(t / 900 + g.phase));
        if (k < placed) others[k++] = at;
        place(g.el, at, dt);
        if (g.rival && !surged && ghostProgress(g.wpm, t, len) >= SURGE_FROM) {
          surged = true;
          rivalSays(r.lines.surge, false);
        }
      }
      if (bestMark) place(bestMark, ghostProgress(best, t, len), dt);
      for (const c of classmates) {
        const at = live!.progress(c.id, now);
        if (k < placed) others[k++] = at;
        place(c.el, at, dt);
      }
      place(meEl, mine, dt);
      live?.report(mine, t);
      if (placed && (placesOn ||= placesOpen(t, mine, others))) lookAtPlaces(now, mine);
      // Wings beat faster the faster you type.
      // A few steps only: each change restyles every shape of the dragon, so a smooth
      // change (a new value nearly every frame) made the browser redo it constantly.
      const flap = flapFor(view.session.rollingWpm(now));
      if (flap !== shownFlap) meEl.style.setProperty('--flap', (shownFlap = flap));
      egg.update(view.session.correct);
      const line = `${Math.round(raceWpm(now))} WPM · ${pct(view.session.accuracy())} accuracy`;
      if (statsText.textContent !== line) statsText.textContent = line;
      bgOffset += (0.02 + view.session.rollingWpm(now) / 600) * dt;
      for (const m of movers) {
        if (!m.tile) {
          // Read once, at the first moving frame: the tile width and speed live in the CSS.
          const cs = getComputedStyle(m.el);
          m.tile = parseFloat(cs.getPropertyValue('--tile')) || 600;
          m.rate = parseFloat(cs.getPropertyValue('--rate')) || 1;
        }
        const x = (-((bgOffset * m.rate) % m.tile)).toFixed(1);
        if (x !== m.x) m.el.style.transform = `translate3d(${(m.x = x)}px, 0, 0)`;
      }
      const wpmNow = view.session.rollingWpm(now);
      const speed = Math.min(1, wpmNow / 40).toFixed(2);
      if (speed !== shownSpeed) speedLines.style.setProperty('--speed', (shownSpeed = speed));
      trail(meEl, 12 + Math.min(40, wpmNow) * 0.9, dt, 4 + Math.min(3, wpmNow / 15), 80 + Math.min(60, wpmNow) * 3);
      for (const g of ghosts) trail(g.el, 7, dt, 3.5, 60);
      for (const c of classmates) trail(c.el, 7, dt, 3.5, 60);
    } else if (finished) {
      place(meEl, 1, dt);
      // Ghosts settle where they were when you crossed the line, so anyone who beat you
      // is shown past it and the track agrees with the place on the results.
      for (const g of ghosts) place(g.el, g.rival ? rivalProgress(g.wpm, finishMs, len) : ghostProgress(g.wpm, finishMs, len), dt);
      if (bestMark) place(bestMark, ghostProgress(best, finishMs, len), dt);
      for (const c of classmates) place(c.el, live!.progress(c.id, now), dt);
    }
    fx.step(dt);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  // Countdown, then the race clock starts for everyone at "Fly!".
  let n = 3;
  const cd = window.setInterval(() => {
    n--;
    if (n > 0) {
      countEl.textContent = String(n);
      sfx.count();
    } else {
      clearInterval(cd);
      countEl.textContent = 'Fly!';
      sfx.fly();
      sfx.roar(myStage, myTribe);
      stopLaunch();
      started = true;
      if (!placed) setMood('calm');
      raceStart = performance.now();
      setTimeout(() => countdown.remove(), 600);
    }
  }, 900);
  sfx.count();
  view.focus();

  function finish(): void {
    if (finished) return;
    finished = true;
    place(meEl, 1, 120);
    const endAt = performance.now();
    const myMs = endAt - raceStart;
    finishMs = myMs;
    // A pass made on the very last keys counts without waiting out its hold.
    if (placesOn) stepPlaces(places, 1, others);
    const sum: SessionSummary = { ...view.session.summary(endAt), wpm: raceWpm(endAt), durationMs: myMs };
    // A ghost beats you only if it would have crossed the line first. ("Your best" is only a
    // marker on your own lane: losing to your own best never costs a place.)
    const racers = ghosts;
    const ahead = racers.filter((g) => finishTime(g.wpm, len) < myMs);
    const placeNum = live ? live.place(myMs) : ahead.length + 1;
    const beatRival = !live && !ahead.some((g) => g.rival);
    // The header now shows the finish: the same place and the same speed, rounded the same way, as the results.
    showPlace(placeNum, false);
    setMood(placeNum === 1 ? 'happy' : 'calm');
    statsText.textContent = `${Math.round(sum.wpm)} WPM · ${pct(sum.accuracy)} accuracy`;
    // The egg meter counts the last key too (before the race is saved: it adds to the nest's warmth itself).
    egg.update(view.session.correct);
    // A tap keyboard race switches to 'keyboard' if real keys were used, so records stay fair.
    const typedWith = view.input;
    const prevBest = isTouch(typedWith) ? p.totals.bestTouchWpm : p.totals.bestWpm;
    const before = earnedIds(p);
    // Earlier speeds on the same kind of input, newest first, for the "faster than usual" reward.
    const prevWpms = p.races.filter((x) => isTouch(x.input) === isTouch(typedWith)).map((x) => x.wpm);
    const reward = recordRace(p, sum, placeNum, { input: typedWith, courseId: live ? 'class' : course.id, beatRival });
    countPlay('race', p);
    const better = payImprovements(p, sum, prevWpms);
    if (live) live.finish(myMs, sum, placeNum, typedWith);
    else reportToClass(p, { kind: 'race', wpm: sum.wpm, accuracy: sum.accuracy, place: placeNum, racers: racers.length + 1, touch: isTouch(typedWith) });
    const newFact = fact ? recordFact(p, fact.id) : false;
    const fresh = claimNewAchievements(p, before);
    persist();
    refreshEmbers();
    sfx.finish();
    // My dragon has the last word: a small roar for a win, a chirp otherwise.
    window.setTimeout(() => (placeNum === 1 ? sfx.roar(myStage, myTribe) : sfx.chirp(myStage, myTribe)), 220);
    // A rival within a wingtip at the line: the pause before the results becomes a photo finish.
    const calm = p.settings.reducedMotion || document.body.classList.contains('reduced-motion');
    const close = live ? null : closeFinish(myMs, racers.map((g) => ({ name: g.name, ms: finishTime(g.wpm, len) })));
    const gapLine = close ? (close.won ? `You beat ${close.name} ${close.words}` : `${close.name} was ahead ${close.words}`) : null;
    if (close && !calm) track.append(h('div', { class: 'photo-finish' }, h('strong', {}, 'Photo finish!'), h('small', {}, gapLine)));
    {
      const { w } = fx.size;
      const t = tailOf(meEl);
      fx.emit(t.x + t.w * 0.6, t.y, { count: 60, colors: trailOf.get(meEl) ?? CONFETTI, kind: 'spark', vx: 60, spread: 360, size: 6, life: 1.1 });
      if (placeNum === 1) for (let i = 0; i < 6; i++) fx.emit((w * (i + 0.5)) / 6, -6, { count: 24, colors: CONFETTI, kind: 'confetti', vy: 40, spread: 220, size: 5, life: 2.4 });
    }

    // Each ember is shown once: the champion bonus has its own card, so the Embers card leaves it out.
    const rivalBonus = reward.rivalFirstWin ? RIVAL_BONUS : 0;
    const rewards: RewardCard[] = [{ art: flameSvg(), title: 'Embers', value: reward.embers - rivalBonus, tone: 'ember' }];
    // The crown and "Champion!" are for winning the race. Beating the rival from 2nd or 3rd
    // earns the same bonus, said as what it is.
    if (reward.rivalFirstWin) {
      const won = placeNum === 1;
      rewards.push({ art: won ? crownSvg() : medalSvg('silver', '⭐'), title: won ? `${r.name} beaten!` : `${ordinal(placeNum)} · You beat ${r.name}!`, value: won ? 'Champion!' : 'Rival beaten!', note: `+${RIVAL_BONUS} bonus embers`, tone: 'gold', rank: 9 });
    }
    if (reward.warmthAdded && p.nest) {
      const ready = eggProgress(p) >= 1;
      rewards.push({ art: eggSvg(p.nest.tribe, eggProgress(p), p.nest.seed), title: ready ? 'Ready to hatch!' : 'Egg warmth', value: reward.warmthAdded, note: ready ? 'Tap Hatch! below' : `${keysToHatch(p)} more ${keysToHatch(p) === 1 ? 'key' : 'keys'} to hatch`, tone: 'warm', slot: 'egg' });
    }
    for (const c of reward.seasonDone ?? []) rewards.push({ art: medalSvg('gold', '🌟'), title: 'Season challenge', value: `+${CHALLENGE_EMBERS}`, note: c.text, tone: 'gold', rank: 5 });
    for (const b of better) rewards.push({ art: improvementArt(b), title: improvementTitle(b), value: b.embers, note: 'bonus embers', tone: 'gold', rank: 4 });
    if (reward.newEgg) rewards.push({ art: eggSvg(reward.newEgg, 0, 5), title: `${TRIBES[reward.newEgg].name} egg`, value: 'New egg!', tone: 'egg', rank: 8 });
    // One achievement gets its own card; several share one card so the results stay short.
    if (fresh.length === 1) rewards.push({ art: medalSvg(fresh[0].medal, fresh[0].icon), title: `New title “${fresh[0].title}”`, value: 'Achievement!', note: fresh[0].how, tone: 'gold', rank: 6 });
    else if (fresh.length > 1) rewards.push({ art: medalSvg(fresh[0].medal, '🏅'), title: 'New achievements', value: `+${fresh.length}`, note: 'See them in Progress', tone: 'gold', rank: 6 });
    if (reward.grewTo && me) rewards.push({ art: dragonSvg(me.tribe, me.palette, reward.grewTo, '', me.skin, me.marking), title: `${me.name} grew!`, value: 'Grew up!', note: `Now a ${reward.grewTo} dragon`, tone: 'grow', rank: 7 });

    // The next course this rider has opened, if this isn't already the newest one.
    const harder = live ? null : COURSES.slice(COURSES.indexOf(course) + 1).find((c) => courseUnlocked(p, c.id)) ?? null;
    // One true line about what the rider did in this race.
    const lines = [raceLine({ latePasses: places.latePasses, passes: places.passes, bestStreak: view.session.bestStreak, dashes, early: !view.session.done })];

    const factCard = fact
      ? h(
          'div',
          { class: 'fact-card' },
          h('strong', {}, 'Did you know?'),
          h('p', {}, fact.text),
          h('small', { class: 'fine' }, `${TOPIC_LABEL[fact.topic]} · ${newFact ? `New in your Fact Book (${p.factsSeen.length} of ${FACTS.length})` : 'Already in your Fact Book'}`),
          p.settings.readingLevel === 'older' && fact.source.name ? h('small', { class: 'fine' }, `Source: ${fact.source.name}`) : null,
        )
      : null;

    const celebrate = celebration({
      place: placeNum,
      racers: live ? live.racers : racers.length + 1,
      wpm: sum.wpm,
      accuracy: sum.accuracy,
      prevBest,
      newBest: !!reward.newBest,
      lines,
      rewards,
      gap: gapLine,
      // The rival always ends on a kind word.
      rivalLine: live ? null : { name: r.name, text: r.lines.after },
      // A win lets my dragon show its Spelling breath once on the card.
      dragonArt: ((art) => (me ? powerArt(me, art, { blast: placeNum === 1 && !calm }) : art))(dragonSvg(myTribe, me?.palette ?? 0, myStage, 'flap', me?.skin, me?.marking)),
      extra: live ? h('div', {}, live.results(), factCard) : factCard,
      status: live?.waitLine?.() ?? null,
      reducedMotion: p.settings.reducedMotion,
      actions: live
        ? finishBar(button('🐉 Back to wing', () => live.back()), [], { nestGlow: !!reward.newEgg, keepPrimary: true })
        : finishBar(harder && placeNum === 1 ? button(`▶ ${harder.name}`, () => go(race(harder.id))) : button('▶ Race again', () => go(race(course.id))), moreChips([
            // A harder course is open: after a win it is the main button, otherwise it sits beside Race again.
            harder ? (placeNum === 1 ? button('↻ Race again', () => go(race(course.id)), 'btn ghost small') : button(`▶ ${harder.name}`, () => go(race(harder.id)), 'btn ghost small')) : null,
            button('🗺 Courses', () => go(raceMap), 'btn ghost small'),
            fact ? button('📖 Fact Book', () => go(codex), 'btn ghost small') : null,
          ]), { nestGlow: !!reward.newEgg }),
    });
    // Let the finish burst on the track play for a moment first.
    window.setTimeout(() => {
      if (root.isConnected) root.append(celebrate);
    }, calm ? 0 : 700);
  }

  // The perk is a small chip in the head; its sentence shows only when the chip is tapped.
  const perk = me ? perkChip(isStarglint(me) ? (hidesHints(me) ? 'Starglint’s special is on: no key hints!' : 'Starglint’s special is off. Turn it on in the nest.') : `${me.name}’s perk: ${perkText(me)}`) : null;

  root.append(
    topBar(() => (live ? live.back() : go(raceMap)), live ? 'Class' : 'Courses'),
    h(
      'main',
      { class: 'race' },
      h('div', { class: 'race-head' }, h('div', { class: 'race-title' }, h('h1', {}, course.name), perk?.chip ?? null), stats, h('div', { class: 'race-meters' }, egg.el, h('div', { class: 'meter-wrap' }, h('small', {}, 'Flame dash'), meter)), perk?.full ?? null),
      track,
      view.el,
    ),
  );

  // The dragon leaps out of its nest during the countdown (skipped for less motion).
  let stopLaunch = (): void => {};
  if (!p.settings.reducedMotion && !document.body.classList.contains('reduced-motion')) {
    requestAnimationFrame(() => {
      if (!root.isConnected || started) return;
      fx.resize();
      stopLaunch = playLaunch(sky, meEl, dragonSvg(me?.tribe ?? 'emberback', me?.palette ?? 0, me ? stageFor(me.xp) : 'hatchling', '', me?.skin, me?.marking, me?.stars), fx, trailOf.get(meEl) ?? CONFETTI, skyColors[0]);
    });
  }

  return () => {
    stopLaunch();
    sizeWatch?.disconnect();
    cancelAnimationFrame(raf);
    clearInterval(cd);
    clearTimeout(bubbleTimer);
    view.destroy();
    live?.leave();
  };
}
