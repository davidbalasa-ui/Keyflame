import { TRIBES, dragonSvg, eggSvg, stageFor } from '../../game/dragons';
import { nestStage } from '../eggNest';
import { currentTitle } from '../../game/achievements';
import { activeDragon, eggProgress, kindName, lessonUnlocked } from '../../game/progress';
import { LESSONS } from '../../content/lessons';
import { savesBlocked, today, type Profile } from '../../save/store';
import { currentStreak, playedToday } from '../../game/streak';
import { withTabs } from '../tabBar';
import { leaveGrownUps } from './grownUps';
import { breakDue, go, isGuest, profile } from '../app';
import { button, h, pct, svg, tapHand } from '../dom';
import { sfx } from '../sound';
import { aerieScene } from './aerie';
import { lessons, nextChallenge, playChallenge, playLesson } from './lessons';
import { hatchNow, nest } from './nest';
import { eggToBuy } from '../../game/collection';
import { raceMap } from './race';
import { seasonButton } from './seasonPage';
import { wing } from './wing';
import { offerKeepOnHome, openRiders } from './riders';
import { riderLabel } from '../../game/wing';
import { mathHome, spellingHome } from '../lazyScreens';
import { DRAGON_ICON, EGG_ICON, EMBER_ICON, MATH_ICON, SPELL_ICON } from '../../game/art/icons';
import { greetingFor } from '../../game/greeting';
import { seasonAt } from '../../content/seasons';
import { happyFor, petButton } from '../dragonPet';
import { powerArt } from '../spellFx';
import { growthMarkText } from '../drillParts';

/** A small picture in the game's own style, where an emoji used to be. */
export const icon = (markup: string, cls = ''): HTMLElement => h('span', { class: `kf-icon ${cls}`.trim(), 'aria-hidden': 'true', html: markup });

/** Races flown when home was last shown, so the dragon can cheer the one just finished. */
let racesAtHome: number | null = null;
let homeVisits = 0;

/** Rider rank grows with total practice, so it always moves forward. */
export function riderRank(correctKeys: number): { level: number; progress: number } {
  const level = Math.floor(Math.sqrt(correctKeys / 250)) + 1;
  const lo = (level - 1) ** 2 * 250;
  const hi = level ** 2 * 250;
  return { level, progress: (correctKeys - lo) / (hi - lo) };
}

/** The top bar. The back button names where it goes: Home, Courses, Lessons and so on. */
export function topBar(back?: () => void, to = 'Back'): HTMLElement {
  const p = profile();
  const rank = riderRank(p.totals.correctKeys);
  return h(
    'header',
    { class: 'top-bar' },
    back ? button(`← ${to}`, back, `btn ghost small top-back${to === 'Home' ? ' to-home' : ''}`) : button('Switch rider', () => openRiders(), 'btn ghost small'),
    h('div', { class: 'who' }, h('strong', {}, riderLabel(p)), h('span', { class: 'rider-title' }, currentTitle(p) ?? ''), h('span', { class: 'rank' }, `Rider rank ${rank.level}`), h('span', { class: 'bar' }, h('span', { style: `width:${pct(rank.progress)}` }))),
    h('div', { class: 'embers', title: 'Embers' }, icon(EMBER_ICON, 'ember-icon'), h('span', { class: 'ember-count' }, String(p.embers))),
  );
}

/** Updates the ember count in the top bar after a reward. */
export function refreshEmbers(): void {
  const el = document.querySelector('.ember-count');
  if (el) el.textContent = String(profile().embers);
}

const DAILY_RACES = 3;
const WING = '<svg viewBox="0 0 32 32"><path d="M4 26c2-9 8-16 18-20 3-1 6 0 6 2-5 1-9 4-11 7 4-1 8 0 10 2-4 0-8 1-10 3 3 0 6 1 7 3-6 0-11 1-15 4-2 1-4 1-5-1z" fill="#ffd8a8"/><path d="M8 24c3-6 8-11 15-14" stroke="#e8590c" stroke-width="1.4" fill="none" opacity="0.6"/></svg>';

/** The egg sitting in its twig nest, glowing as it warms. */
function eggInNest(egg: NonNullable<Profile['nest']>, prog: number, cls: string): HTMLElement {
  return h(
    'div',
    { class: `egg-nest ${cls}${prog >= 1 ? ' ready' : ''}`, style: `--warm:${prog.toFixed(2)}` },
    nestStage(svg(eggSvg(egg.tribe, prog, egg.seed), 'egg-nest-egg' + (prog >= 1 ? ' wobble' : '')), { seed: egg.seed, warm: prog }),
    prog >= 1 ? tapHand() : null,
  );
}

/** Small static scenes for the Race and Lessons cards. */
const RACE_ART = (): string =>
  `<svg viewBox="0 0 200 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="race-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb35c"/><stop offset="0.55" stop-color="#ff6b5b"/><stop offset="1" stop-color="#8e2f52"/></linearGradient></defs><rect width="200" height="110" fill="url(#race-sky)"/><circle cx="150" cy="40" r="22" fill="#ffe8a3" opacity="0.8"/><path d="M0 80 L30 52 L52 70 L84 40 L118 72 L146 50 L176 68 L200 56 V110 H0z" fill="#6a2c4d"/><path d="M0 96 Q50 78 100 92 T200 86 V110 H0z" fill="#3f1834"/></svg>`;
const LESSON_ART = (): string =>
  `<svg viewBox="0 0 200 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="les-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5aa9ff"/><stop offset="0.6" stop-color="#4263eb"/><stop offset="1" stop-color="#2b2a7a"/></linearGradient></defs><rect width="200" height="110" fill="url(#les-sky)"/><path d="M0 84 L36 54 L60 72 L96 44 L130 74 L160 56 L200 76 V110 H0z" fill="#33408f"/><path d="M0 98 Q60 84 110 96 T200 92 V110 H0z" fill="#1f2366"/><g fill="none" stroke="#ffd43b" stroke-width="4"><ellipse cx="168" cy="40" rx="12" ry="20" opacity="0.95"/><ellipse cx="138" cy="52" rx="7" ry="12" opacity="0.7"/><ellipse cx="118" cy="60" rx="4" ry="7" opacity="0.5"/></g></svg>`;

export const hub = (root: HTMLElement): (() => void) => {
  leaveGrownUps();
  const p = profile();
  const d = activeDragon(p);
  const daily = p.daily.date === today() ? p.daily : { races: 0, lessons: 0 };
  const dailyDone = daily.races >= DAILY_RACES || daily.lessons >= 1;
  const rank = riderRank(p.totals.correctKeys);
  const streak = currentStreak(p);
  const prog = eggProgress(p);
  const eggReady = !!p.nest && prog >= 1;
  const buyNow = eggToBuy(p);

  // The small portrait wears the same Spelling powers (aura, rune marks) as the dragon in the cave.
  const avatarArt = d ? svg(powerArt(d, dragonSvg(d.tribe, d.palette, stageFor(d.xp), '', d.skin, d.marking, d.stars)), 'home-avatar-art') : svg(eggSvg(p.nest?.tribe ?? 'emberback', prog, p.nest?.seed ?? 1), 'home-avatar-art egg');
  const top = h(
    'header',
    { class: 'home-top' },
    button(h('span', { class: 'home-avatar-in' }, avatarArt, h('span', { class: 'avatar-swap', 'aria-hidden': 'true' }, '⇄')), () => (sfx.click(), openRiders(root)), 'home-avatar', { 'aria-label': `${riderLabel(p)}. Who’s playing?`, title: 'Who’s playing?' }),
    h(
      'div',
      { class: 'home-who' },
      h('strong', {}, riderLabel(p)),
      h('span', { class: 'rider-title' }, isGuest() ? 'Guest rider' : currentTitle(p) ?? ''),
      h('span', { class: 'rank' }, `Rider rank ${rank.level}`),
      h('span', { class: 'bar' }, h('span', { style: `width:${pct(rank.progress)}` })),
    ),
    // No streak yet: no pill. A zero is never shown.
    streak
      ? h(
          'div',
          { class: 'streak-pill' + (playedToday(p) ? ' lit' : ''), role: 'img', 'aria-label': `${streak} day streak` },
          icon(EMBER_ICON, 'streak-flame'),
          h('span', { class: 'streak-in', 'aria-hidden': 'true' }, h('strong', {}, String(streak)), h('small', {}, 'day streak')),
        )
      : null,
  );

  // The hero: your dragon sitting in its cave and your egg in its nest. A tap on the dragon pets
  // it; the cave around it and the Nest chip open the nest.
  const eggEl = p.nest ? eggInNest(p.nest, prog, d ? 'beside' : 'alone') : null;
  const dragonArt = d ? svg(powerArt(d, dragonSvg(d.tribe, d.palette, stageFor(d.xp), 'idle', d.skin, d.marking, d.stars, 'full', { pose: 'sit' }), { sit: true, blast: true }), 'showcase-dragon') : null;
  // A ready egg comes first: then the whole cave, dragon and all, is the hatch button.
  const petting = !!d && !eggReady;
  const scene = aerieScene(p, petting ? h('div') : dragonArt ?? eggEl ?? h('div'));
  if (d && eggEl) scene.append(eggEl);
  const heroLabel = d ? `${d.name} the ${kindName(d)}` : p.nest ? `${TRIBES[p.nest.tribe].name} egg` : 'Your nest';
  const openNest = (): void => (sfx.click(), eggReady ? hatchNow() : go(nest));
  const eggChip = eggReady ? [icon(EGG_ICON), 'Tap to hatch!'] : p.nest ? [icon(EGG_ICON), `Nest · ${pct(prog)} ›`] : buyNow ? [icon(EGG_ICON), 'Get an egg ›'] : [icon(EGG_ICON), 'Nest ›'];
  // What the dragon says as home opens. It only shows; screen readers get the buttons.
  const races = p.totals.races ?? 0;
  const hello = d
    ? greetingFor({ justRaced: racesAtHome !== null && races > racesAtHome, egg: p.nest ? prog : null, newSeason: !!seasonAt() && !p.seasonLog?.[today().slice(0, 7)], firstToday: !playedToday(p), visit: homeVisits++ })
    : null;
  racesAtHome = races;
  const bubble = hello ? h('span', { class: 'hero-bubble' + (d && eggEl ? ' beside' : ''), 'aria-hidden': 'true' }, hello) : null;
  const hero = h(
    'div',
    { class: 'home-hero' },
    h(
      'div',
      { class: 'hero-frame' + (d ? '' : ' egg-only') },
      // A ready egg cracks open straight away; otherwise the cave opens the nest.
      button(scene, openNest, 'hero-open', { 'aria-label': eggReady ? `${heroLabel}. Hatch your egg` : buyNow ? `${heroLabel}. Get an egg` : `${heroLabel}. Open the nest` }),
      petting && d && dragonArt ? petButton(dragonArt, d, 'hero-pet') : null,
      bubble,
      // A class or family: the wing page has the badge, its QR code and wing races.
      button(h('span', { class: 'chip-in' }, icon(DRAGON_ICON), p.classBadge ? `Wing #${p.classBadge}` : 'Join a wing'), () => (sfx.click(), go(wing)), 'hero-chip class-chip'),
      h('span', { class: 'hero-chip embers-chip', 'aria-label': `${p.embers} embers` }, icon(EMBER_ICON), h('span', { class: 'ember-count' }, String(p.embers))),
      h('span', { class: 'hero-chip name-chip', 'aria-hidden': 'true' }, h('span', { class: 'name-text' }, d ? d.name : heroLabel), d && growthMarkText(d) ? h('small', { class: 'growth-marks' }, growthMarkText(d)) : null),
      // The visible way into the nest. With a dragon to pet it is a button of its own; otherwise taps fall through to the cave.
      petting
        ? button(h('span', { class: 'chip-in' }, ...eggChip), openNest, 'hero-chip egg-chip tap' + (buyNow ? ' ready pulse' : ''), { 'aria-label': buyNow ? 'Get an egg' : 'Nest' })
        : h('span', { class: 'hero-chip egg-chip' + (eggReady || buyNow ? ' ready pulse' : ''), 'aria-hidden': 'true' }, ...eggChip),
      // A tapping finger until this rider has found the nest once.
      // (A ready egg already has its own finger on it: one hand, never two.)
      ((!p.nestSeen && !eggReady) || buyNow) ? h('span', { class: 'hero-hand' }, tapHand()) : null,
    ),
  );
  if (dragonArt && bubble) {
    // The dragon looks up and smiles as it speaks, then the bubble fades away.
    dragonArt.querySelector('svg.dragon')?.classList.add('notice');
    happyFor(dragonArt, 1900);
    window.setTimeout(() => bubble.remove(), 4200);
  }

  const dots = Array.from({ length: DAILY_RACES }, (_, i) => h('span', { class: 'daily-dot' + (dailyDone || i < daily.races ? ' on' : '') }));
  // Not done yet: the card is a Go button to the next lesson, or a race once every lesson is passed.
  const nextLesson = LESSONS.find((l, i) => lessonUnlocked(p, i) && !p.lessons[l.id]?.stars);
  const challenge = nextLesson ? null : nextChallenge(p);
  const dailyGo = (): void => (sfx.click(), go(nextLesson ? playLesson(nextLesson) : challenge ? playChallenge(challenge) : raceMap));
  const dailyCard = h(
    dailyDone ? 'div' : 'button',
    dailyDone ? { class: 'daily-card done', role: 'status' } : { class: 'daily-card go', type: 'button', onclick: dailyGo, 'aria-label': `Daily flight: ${daily.races} of ${DAILY_RACES} races or 1 ${nextLesson ? 'lesson' : 'word challenge'}. ${nextLesson ? 'Start a lesson' : challenge ? 'Start a word challenge' : 'Choose a race'}` },
    h('span', { class: 'daily-icon', 'aria-hidden': 'true', html: WING }),
    h('span', { class: 'daily-text' }, h('strong', {}, 'Daily flight'), h('small', {}, dailyDone ? 'Done! Keep flying' : `${daily.races}/${DAILY_RACES} races or 1 ${nextLesson ? 'lesson' : 'word challenge'}`)),
    h('span', { class: 'daily-track', 'aria-hidden': 'true' }, ...dots),
    dailyDone ? h('span', { class: 'daily-end', 'aria-hidden': 'true' }, '✓') : h('span', { class: 'daily-go', 'aria-hidden': 'true' }, nextLesson ? '▶ Lesson' : challenge ? '▶ Words' : '▶ Race'),
  );

  const card = (label: string, sub: string, cls: string, art: string, dragon: string, to: () => void): HTMLElement =>
    button(
      h('span', { class: 'play-card-in' }, svg(art, 'play-card-bg'), svg(dragon, 'play-card-dragon'), h('span', { class: 'play-card-text' }, h('strong', {}, label), h('small', {}, sub)), h('span', { class: 'play-card-go', 'aria-hidden': 'true' }, '›')),
      () => (sfx.click(), to()),
      `play-card ${cls}`,
    );

  document.body.classList.add('hub-fit');
  root.append(
    top,
    h(
      'main',
      { class: 'hub home' },
      h('h1', { class: 'home-logo' }, 'Keyflame'),
      seasonButton(),
      hero,
      dailyCard,
      h(
        'div',
        { class: 'play-cards' },
        card('Race', 'Beat rival dragons', 'tile-race', RACE_ART(), dragonSvg('emberback', 0, 'adult', ''), () => go(raceMap)),
        card('Lessons', 'Learn new keys', 'tile-lessons', LESSON_ART(), dragonSvg('frostspine', 0, 'adult', ''), () => go(lessons)),
      ),
      // Math and Spelling share the nest: their rounds warm the same egg.
      h(
        'div',
        { class: 'mode-chips' },
        button(h('span', { class: 'chip-in' }, icon(MATH_ICON), 'Math'), () => (sfx.click(), go(mathHome)), 'mode-chip chip-math'),
        button(h('span', { class: 'chip-in' }, icon(SPELL_ICON), 'Spelling'), () => (sfx.click(), go(spellingHome)), 'mode-chip chip-spell'),
      ),
    ),
  );
  const stopTabs = withTabs(root, 'home');

  if (breakDue()) {
    const modal = h(
      'div',
      { class: 'modal-backdrop' },
      h(
        'div',
        { class: 'modal' },
        d ? svg(dragonSvg(d.tribe, d.palette, stageFor(d.xp), 'sleepy', d.skin, d.marking, d.stars), 'modal-dragon') : null,
        h('h2', {}, 'Time for a stretch?'),
        h('p', {}, 'You have been flying for a while. Your dragon is taking a nap. Rest your eyes and hands, and come back anytime.'),
        button('Okay', () => modal.remove()),
      ),
    );
    root.append(modal);
  } else offerKeepOnHome(root);
  if (savesBlocked() && !root.querySelector('.save-blocked')) {
    // Private browsing or full storage: nothing will be here next time. Say so once, calmly.
    root.append(h('p', { class: 'save-blocked', role: 'status' }, "This browser can't keep your dragons. Ask a grown-up to open Settings and back up."));
  }
  return () => {
    stopTabs();
    document.body.classList.remove('hub-fit');
  };
};
