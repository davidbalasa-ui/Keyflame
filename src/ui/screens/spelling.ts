// Keyflame Spelling: the Rune Tower. Opens from keyflame.org/spelling or the Spelling chip on
// Home. Seven floors of spelling patterns (about grades 1 to 7); each unit is a rune door.
// A round mixes four kinds of question: Hear it, Look-hide-spell, Fix the dragon's mistake and
// Unscramble. Right answers carve runes and give the dragon Power, which unlocks looks
// (breath, bolt, race trail, aura). Mastering a unit puts its rune on the dragon for good.

import { FLOORS, SPELL_UNITS, unitById, unitsOnFloor, type SpellUnit } from '../../content/spellingWords';
import { activeDragon, drillPoints, recordDrill } from '../../game/progress';
import { growthLevel, growthProgress } from '../../game/dragonGrowth';
import { MY_WORD_MAX, TEST_MAX, addMyWord, addTestWord, currentFloor, didYouMean, dueWords, extraLists, isMastered, noteRunes, noteSpell, planRound, removeTestWord, removeTricky, smartGo, splitWords, startFloor, suggestedUnit, testReady, unitOfWord, unitStats, unscrambled, wasRemembered, type SpellList, type TowerQuestion } from '../../game/runeTower';
import { letterMarks, spelledRight } from '../../game/spelling';
import { boltOf, nextPower, powerLevel, powerList, powersGained, roundsToNext } from '../../game/spellPowers';
import { today, type DrillProgress, type OwnedDragon, type Profile } from '../../save/store';
import { go, persist, profile } from '../app';
import { button, h, keepFocus, replay, svg } from '../dom';
import { BOX_DAYS, addDays } from '../../game/drill';
import { ROUND_SIZE, drillState, letterPad, roundDots } from '../drillParts';
import { flushWordResults, refreshAssignments } from '../classMath';
import { noteGoalWord } from '../../game/goals';
import { finishBar } from '../finishBar';
import { newTally, praiseLine, tallyAnswer } from '../../game/praise';
import { sfx } from '../sound';
import { powerArt, powerDragon, runeCarveSvg, runeSvg, waitingEgg } from '../spellFx';
import { petButton } from '../dragonPet';
import { dragonSvg, stageFor } from '../../game/dragons';
import { hub, icon, refreshEmbers, topBar } from './hub';
import { PENCIL_ICON, SCROLL_ICON } from '../../game/art/icons';

export { canSpeak, sayWord } from '../speech';
import { canSpeak, sayWord, speak as speak2, speechSilent, warmVoice } from '../speech';
import { SPELL_SENTENCES } from '../../content/spellSentences';

const THEME = ['theme-spelling', 'theme-rune'];

/** Where a round's words come from: Go (due words, then the next unit), a tower unit, or a list. */
type Source = { go: true } | { unit: string } | { list: string };

/** Set by "No sound? Show words": every word is shown first until the page is opened again. */
let noSound = false;
/** True when words can be said out loud here and now. */
const voiceOn = (p: Profile): boolean => canSpeak() && p.settings.sound !== false && !noSound && !speechSilent();

/** The wing's spelling list (from the teacher, or a grown-up in a family wing), if it has one. */
const classLists = (p: Profile, st: DrillProgress): SpellList[] =>
  st.assigned?.items.length ? [{ id: 'class', label: p.wingKind === 'family' ? 'From your grown-up' : 'From your teacher', words: st.assigned.items }] : [];

const sourceOf = (p: Profile, st: DrillProgress, src: Source): { label: string; words: string[]; tip: string; rune: string | null; due?: number } | null => {
  if ('go' in src) {
    const g = smartGo(st, startFloor(p.settings.readingLevel), ROUND_SIZE);
    return g.unit ? { label: g.unit.label, words: g.words, tip: g.unit.tip, rune: g.unit.id, due: g.due } : { label: '🧠 Words ready', words: g.words, tip: 'You know these. Spell each one from memory.', rune: null, due: g.due };
  }
  if ('unit' in src) {
    const u = unitById(src.unit);
    return u ? { label: u.label, words: u.words, tip: u.tip, rune: u.id } : null;
  }
  const l = extraLists(st, classLists(p, st)).find((x) => x.id === src.list);
  return l && l.words.length ? { label: l.label, words: l.words, tip: 'Look, say, cover, spell. Then check.', rune: null } : null;
};

/** The Power bar beside the dragon: level, fill, and what the next level unlocks. */
function powerBar(p: Profile, st: DrillProgress): { el: HTMLElement; update: (earned: number) => void } {
  const d = activeDragon(p);
  const base = d ? d.spark ?? 0 : st.bank ?? 0;
  const fill = h('span', {});
  const label = h('small', { class: 'gm-label' });
  const el = h('div', { class: 'growth-meter gm-spelling rt-power' }, h('span', { class: 'gm-bar', 'aria-hidden': 'true' }, fill), label);
  const update = (earned: number): void => {
    const pts = base + earned;
    fill.style.width = `${Math.round(growthProgress(pts) * 100)}%`;
    label.textContent = d ? `✨ Power ${growthLevel(pts)}` : `✨ ${pts}`;
  };
  update(0);
  return { el, update };
}

/** The list of powers: what the dragon has, and what comes next. Tap an earned one to see it. */
function openPowers(root: HTMLElement, p: Profile, st: DrillProgress): void {
  const d = activeDragon(p);
  // No dragon yet: the list shows what the first one will get.
  const show: OwnedDragon = d ?? ({ id: 'none', tribe: 'emberback', palette: 0, name: '', xp: 0, hatchedAt: 0, spark: st.bank ?? 0 } as OwnedDragon);
  const level = powerLevel(show);
  const have0 = show.spark ?? 0;
  const dragon = powerDragon(d, 'modal-dragon rt-powers-dragon', 'flap');
  const close = (): void => {
    back.remove();
    window.removeEventListener('keydown', onEsc);
  };
  const onEsc = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') close();
  };
  // What the dragon has, then only the next three: a short list with the next thing in sight.
  const all = powerList(show);
  const rows = all.filter((pw, n) => pw.at <= have0 || all.filter((q) => q.at <= have0).length + 3 > n).map((pw) => {
    const have = have0 >= pw.at;
    const row = button(
      h('span', { class: 'rt-pw-in' }, h('span', { class: 'rt-pw-icon', 'aria-hidden': 'true' }, pw.icon), h('strong', {}, !d && pw.id === 'bolt' ? 'Bolt' : pw.name), h('small', {}, have ? '✓' : `${pw.at - have0} ✨`)),
      () => (sfx.click(), dragon.blast(pw.level >= 3)),
      `rt-pw${have ? ' have' : ''}`,
      { disabled: !have || !d, 'aria-label': `${pw.name}: ${have ? 'earned' : `${pw.at - have0} more points`}` },
    );
    return row;
  });
  const nextUp = nextPower(show);
  const rounds = roundsToNext(show);
  const back = h(
    'div',
    { class: 'modal-backdrop rt-powers-back' },
    h(
      'div',
      { class: 'modal rt-powers', role: 'dialog', 'aria-label': 'Powers' },
      dragon.el,
      h('h2', {}, d ? `✨ Power ${level}` : '✨ Powers'),
      h('p', { class: 'rt-pw-note' }, d ? (nextUp ? `Next: ${nextUp.icon} ${nextUp.name} · about ${rounds} ${rounds === 1 ? 'round' : 'rounds'}` : 'Every power earned!') : 'For your first dragon'),
      h('div', { class: 'rt-pw-list' }, ...rows),
      button('Close', () => (sfx.click(), close()), 'btn rt-pw-close'),
    ),
  );
  back.addEventListener('click', (e) => e.target === back && close());
  window.addEventListener('keydown', onEsc);
  root.append(back);
  (back.querySelector('.rt-pw-close') as HTMLElement).focus();
  // The newest powers and the next ones are at the end of the list.
  const listEl = back.querySelector('.rt-pw-list') as HTMLElement;
  listEl.scrollTop = listEl.scrollHeight;
  if (d) setTimeout(() => dragon.blast(level >= 3), 350);
}

/** A short version of a unit's idea, to sit beside a missed word. */
function shortTip(word: string): string {
  const u = unitOfWord(word);
  if (!u) return 'Look at the red letters.';
  if (u.tip.length <= 60) return u.tip;
  const first = u.tip.match(/^[^.?!]+[.?!]/)?.[0] ?? '';
  return first && first.length <= 60 ? first : u.label;
}

// ---------- The tower ----------

/** The tower drawing's sizes in px (drawn 1:1, so the floor buttons line up with their bands). */
const T = { w: 172, left: 74, wide: 92, roof: 48, base: 20 };
/** A floor's height: 46px with room to spare, down to 26px so the whole screen fits without scrolling. */
const FLOOR_MAX = 46;
const FLOOR_MIN = 26;

/** The tower as SVG. `floors` runs top to bottom; each window is 0 dark, 1 started or 2 lit. `at` is the row with the dragon's ledge. */
function towerSvg(floors: number[][], at: number, names: number[], fh: number): string {
  const { w, left: x0, wide, roof, base } = T;
  // Windows and numbers stay in the middle of a shorter floor.
  const mv = (fh - FLOOR_MAX) / 2;
  const x1 = x0 + wide;
  const bottom = roof + floors.length * fh;
  const line = '#0b0f2a';
  const bands = floors
    .map((wins, i) => {
      const y = roof + i * fh;
      const pitch = Math.min(12, (wide - 26) / wins.length);
      const wx = x0 + 22 + (wide - 26 - pitch * wins.length) / 2;
      const windows = wins
        .map((v, n) => {
          const x = wx + n * pitch + (pitch - 8) / 2;
          const arch = `M${x.toFixed(1)} ${y + 31 + mv} v-10 a4 4 0 0 1 8 0 v10Z`;
          return (v === 2 ? `<ellipse cx="${(x + 4).toFixed(1)}" cy="${y + 24 + mv}" rx="8" ry="11" fill="#66d9e8" opacity="0.3"/>` : '') + `<path d="${arch}" fill="${v === 2 ? '#c5f6fa' : v === 1 ? '#5c7cfa' : '#10153c'}" stroke="${line}" stroke-width="1.6" stroke-linejoin="round"/>`;
        })
        .join('');
      const done = wins.every((v) => v === 2);
      // A few bricks so the wall reads as stone, then the floor's ledge.
      const bricks = `<path d="M${x0 + 6} ${y + fh - 6} h12 M${x1 - 30} ${y + fh - 6} h14 M${x0 + 30} ${y + 12} h12 M${x1 - 20} ${y + 13} h10" stroke="#2a3375" stroke-width="2" stroke-linecap="round"/>`;
      return `${bricks}<text x="${x0 + 13}" y="${y + 32 + mv}" text-anchor="middle" font-size="15" font-weight="700" fill="${done ? '#ffd43b' : '#c5d0ff'}">${names[i]}</text>${windows}<rect x="${x0 - 4}" y="${y - 3}" width="${wide + 8}" height="6" rx="3" fill="#5c6fd6" stroke="${line}" stroke-width="2"/>`;
    })
    .join('');
  const ly = roof + (at + 1) * fh - 7;
  const ledge = at >= 0 ? `<path d="M${x0 - 2} ${ly + 7} L${x0 - 2} ${ly + 22} L${x0 - 30} ${ly + 7}Z" fill="#34408a" stroke="${line}" stroke-width="2" stroke-linejoin="round"/><rect x="6" y="${ly}" width="${x0 - 4}" height="8" rx="4" fill="#5c6fd6" stroke="${line}" stroke-width="2"/>` : '';
  const mid = x0 + wide / 2;
  return `<svg viewBox="0 0 ${w} ${bottom + base}" width="${w}" height="${bottom + base}" aria-hidden="true" font-family="inherit">
<ellipse cx="${mid}" cy="${bottom + base - 5}" rx="${wide * 0.8}" ry="6" fill="#0b0f2a" opacity="0.6"/>
<rect x="${x0}" y="${roof}" width="${wide}" height="${bottom - roof}" fill="#3b4aa0" stroke="${line}" stroke-width="3"/>
<rect x="${x1 - 20}" y="${roof + 1.5}" width="18.5" height="${bottom - roof - 3}" fill="#2f3b8f"/>
${bands}
<path d="M${x0 - 8} ${bottom} h${wide + 16} v${base - 8} h-${wide + 16}Z" fill="#4a5bb5" stroke="${line}" stroke-width="3" stroke-linejoin="round"/>
<circle cx="${mid}" cy="14" r="15" fill="#66d9e8" opacity="0.28"/>
<path d="M${x0 - 10} ${roof} L${mid} 12 L${x1 + 10} ${roof}Z" fill="#7048e8" stroke="${line}" stroke-width="3" stroke-linejoin="round"/>
<path d="M${mid} 14 L${x1 + 7} ${roof - 1.5} L${mid + 14} ${roof - 1.5}Z" fill="#5f3dc4"/>
<circle cx="${mid}" cy="12" r="7" fill="#e3fafc" stroke="${line}" stroke-width="2"/><circle cx="${mid - 2}" cy="10" r="2.2" fill="#fff"/>
${ledge}</svg>`;
}

export const spellingHome = (root: HTMLElement): (() => void) => {
  document.body.classList.add(...THEME);
  const p = profile();
  const st = drillState(p, 'spelling');
  const from = startFloor(p.settings.readingLevel);
  const sug = suggestedUnit(st, from);
  let open = st.level && unitById(st.level) ? unitById(st.level)!.floor : currentFloor(st, from);
  const d = activeDragon(p);
  const next = d ? nextPower(d) : null;
  const pw = powerBar(p, st);

  // Go comes back to words that are due before it moves on, so old words are never left behind.
  const ready = dueWords(st).length;
  const plan = smartGo(st, from, ROUND_SIZE);
  const goBtn = button(
    h('span', { class: 'drill-go-in' }, h('strong', {}, '▶ Go'), plan.unit ? h('small', {}, plan.unit.label) : null, ready ? h('span', { class: 'rt-ready' }, `🧠 ${ready} ${ready === 1 ? 'word' : 'words'} ready`) : null),
    () => (sfx.click(), go(towerRound({ go: true }))),
    'btn drill-go',
  );
  warmVoice();

  const door = (u: SpellUnit): HTMLElement => {
    const s = unitStats(st, u);
    const done = isMastered(st, u);
    return button(
      h(
        'span',
        { class: 'level-in' },
        svg(runeSvg(u.id, 'rune door-rune'), ''),
        h('span', { class: 'level-sample' }, u.sample, ' '),
        h('strong', {}, u.label),
        // Two tones: the pale part is words spelled right once, the bright part words that stuck.
        h('span', { class: 'level-bar rt-bar', 'aria-hidden': 'true' }, h('span', { class: 'rt-bar-seen', style: `width:${Math.round(s.seen * 100)}%` }), h('span', { class: 'rt-bar-known', style: `width:${Math.round(s.known * 100)}%` })),
        h('span', { class: 'sr-only' }, `${Math.round(s.seen * 100)}% started, ${Math.round(s.known * 100)}% known${done ? ', rune carved' : ''}`),
      ),
      () => (sfx.click(), go(towerRound({ unit: u.id }))),
      `level-tile rt-door${u.id === sug.id ? ' suggested' : ''}${done ? ' known' : ''}`,
    );
  };

  // The tower is one drawing: a floor for each grade band, a window for each rune (lit once it
  // is carved), and the dragon sitting on a ledge at the floor Go is working on. Each floor is
  // a real button laid over its band; the open floor's doors stand beside the tower.
  const tower = h('div', { class: 'rt-tower-row' });
  const tops = [...FLOORS].reverse();
  let fh = FLOOR_MAX;
  const yOf = (f: number): number => T.roof + tops.indexOf(f) * fh;
  const perchArt = d ? svg(powerArt(d, dragonSvg(d.tribe, d.palette, stageFor(d.xp), 'idle', d.skin, d.marking, d.stars, 'full', { pose: 'sit' }), { sit: true, blast: true, noAura: true }), 'rt-perch-art') : null;
  // A close crop of the sitting dragon, so it reads at ledge size.
  perchArt?.querySelector('svg')?.setAttribute('viewBox', '62 14 150 128');
  const perch = d && perchArt ? petButton(perchArt, d, 'rt-perch') : h('span', { class: 'rt-perch rt-perch-egg', 'aria-hidden': 'true' }, waitingEgg());
  const draw = (): void => {
    const units = unitsOnFloor(open);
    perch.style.top = `${yOf(sug.floor) + fh - 7 - 66}px`;
    tower.replaceChildren(
      h(
        'div',
        { class: 'rt-tower', style: `min-height:${T.roof + tops.length * fh + T.base}px` },
        svg(towerSvg(tops.map((f) => unitsOnFloor(f).map((u) => (isMastered(st, u) ? 2 : unitStats(st, u).seen > 0 ? 1 : 0))), tops.indexOf(sug.floor), tops, fh), 'rt-tower-art'),
        ...tops.map((f) => {
          const all = unitsOnFloor(f);
          const lit = all.filter((u) => isMastered(st, u)).length;
          return button(
            '',
            () => {
              sfx.click();
              open = f;
              draw();
              tower.querySelector<HTMLElement>('.rt-floor-btn.open')?.focus();
            },
            `rt-floor-btn${f === open ? ' open' : ''}`,
            { 'aria-pressed': String(f === open), 'aria-label': `Floor ${f}. ${lit} of ${all.length} runes`, style: `top:${yOf(f)}px;height:${fh}px` },
          );
        }),
        perch,
        h('small', { class: 'rt-runes' }, `${st.runes?.length ?? 0}/${SPELL_UNITS.length} runes`),
      ),
      h('section', { class: 'rt-side', 'aria-label': `Floor ${open}` }, h('strong', { class: 'rt-side-head', 'aria-hidden': 'true' }, `Floor ${open}`), h('div', { class: 'level-grid rt-doors' }, ...units.map(door))),
    );
  };
  draw();

  // The word lists share one row right under Go: the wing's list, My test and My tricky words.
  // The wing's list refreshes from the wing in the background.
  const listBtn = (art: string, label: string, count: string, cls: string, act: () => void): HTMLButtonElement =>
    button(h('span', { class: 'rt-list-in' }, h('span', { class: 'rt-list-label' }, icon(art), label), count ? h('small', { class: 'rt-count' }, count) : null), () => (sfx.click(), act()), `btn rt-list-btn ${cls}`);
  const testWords = st.test?.words.length ?? 0;
  const testDay = testWords && st.test?.day && st.test.day >= today() ? dayName(st.test.day) : '';
  const testBtn = listBtn(PENCIL_ICON, !testDay ? 'My test' : st.test?.day === today() ? 'Test today' : `${testDay.slice(0, 3)} test`, testWords ? `${testReady(st)}/${testWords}` : '+', 'rt-test-btn', () => go(testScreen));
  testBtn.setAttribute('aria-label', testWords ? `${testBtn.textContent}, my test words ready` : 'My test +, add your words');
  const trickyBtn = listBtn(SCROLL_ICON, 'Tricky', String(st.tricky?.length ?? 0), 'ghost rt-tricky-btn', () => go(trickyScreen));
  trickyBtn.setAttribute('aria-label', `Tricky ${st.tricky?.length ?? 0}, words to practice`);
  const lists = h('div', { class: 'rt-lists' });
  const drawClass = (): void => {
    lists.replaceChildren(
      ...classLists(p, st).map((l) => {
        const b = listBtn('📋', p.wingKind === 'family' ? 'Family' : 'Teacher', String(l.words.length), 'rt-class-btn', () => go(towerRound({ list: l.id })));
        b.setAttribute('aria-label', `${l.label}, ${l.words.length} words`);
        return b;
      }),
      testBtn,
      trickyBtn,
    );
  };
  drawClass();
  let live = true;
  void refreshAssignments(p, () => live && drawClass());
  void flushWordResults();

  const main = h(
    'main',
    { class: 'drill-home spell-home rt-home' },
    h('h1', { class: 'drill-title' }, 'Rune Tower'),
    h(
      'div',
      { class: 'rt-hero-row' },
      h(
        'div',
        { class: 'rt-hero-side' },
        // The power line is a button: it opens the list of powers.
        button(h('span', { class: 'rt-power-in' }, pw.el, h('small', { class: 'rt-next' }, next && d ? `Next: ${next.icon} ${next.name} · about ${roundsToNext(d)} ${roundsToNext(d) === 1 ? 'round' : 'rounds'}` : 'All powers', h('span', { class: 'rt-chev', 'aria-hidden': 'true' }, ' ›'))), () => (sfx.click(), openPowers(root, p, st)), 'rt-power-btn', { 'aria-label': 'See powers' }),
      ),
    ),
    goBtn,
    lists,
    tower,
  );
  root.append(topBar(() => go(hub), 'Home'), main);
  document.body.classList.add('drill-fit');

  // The tower takes the room that is left, so the whole screen shows without scrolling. On
  // short, wide screens it stands on the left with the full height to itself.
  const fit = (): void => {
    const box = getComputedStyle(main);
    const end = parseFloat(box.paddingBottom);
    // From where the tower starts to the bottom of the screen.
    const top = tower.querySelector('.rt-tower')!.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop;
    const room = main.clientHeight - end - top;
    const runes = tower.querySelector<HTMLElement>('.rt-runes')?.offsetHeight ?? 0;
    const want = Math.max(FLOOR_MIN, Math.min(FLOOR_MAX, Math.floor((room - T.roof - T.base - runes) / tops.length)));
    if (want === fh) return;
    fh = want;
    draw();
  };
  const sizes = new ResizeObserver(fit);
  sizes.observe(main);
  sizes.observe(lists);
  fit();
  return () => {
    live = false;
    sizes.disconnect();
    document.body.classList.remove('drill-fit');
    document.querySelector('.rt-powers-back')?.remove();
    document.body.classList.remove(...THEME);
  };
};

// ---------- My tricky words ----------

const ADD_ERRORS: Record<string, string> = { empty: '', letters: 'Letters a to z only', long: `2 to ${MY_WORD_MAX} letters`, unsafe: 'Try another word', have: 'Already on your list' };

export const trickyScreen = (root: HTMLElement): (() => void) => {
  document.body.classList.add(...THEME);
  const p = profile();
  const st = drillState(p, 'spelling');
  const list = h('div', { class: 'rt-chips' });
  const msg = h('div', { class: 'rt-msg', 'aria-live': 'polite' });
  const input = h('input', { type: 'text', class: 'rt-add-input', maxlength: String(MY_WORD_MAX), autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': 'Add a word', placeholder: 'Type a word to add' }) as HTMLInputElement;
  const practice = button('▶ Practice', () => (sfx.click(), go(towerRound({ list: 'tricky' }))), 'btn drill-go');
  const draw = (): void => {
    const words = st.tricky ?? [];
    list.replaceChildren(
      ...(words.length
        ? words.map((w) => h('span', { class: 'rt-chip' }, w, button('×', () => (removeTricky(st, w), persist(), draw()), 'rt-chip-x', { 'aria-label': `Remove ${w}` })))
        : [h('p', { class: 'rt-empty' }, 'Missed words land here, or add your own.')]),
    );
    practice.hidden = !words.length;
  };
  const add = (word = input.value, sure = false): void => {
    // A near miss of a tower word ("necesary"): offer the real one, so nobody drills a misspelling.
    const meant = sure ? null : didYouMean(word);
    if (meant && !(st.tricky ?? []).includes(word.trim().toLowerCase())) {
      const mine = word.trim().toLowerCase();
      msg.replaceChildren('Did you mean ', button(meant, () => add(meant, true), 'btn small rt-mean'), '?', button(`Keep ${mine}`, () => add(mine, true), 'btn ghost small rt-mean'));
      return;
    }
    const why = addMyWord(st, word);
    msg.textContent = why ? ADD_ERRORS[why] : '';
    if (!why) {
      sfx.coin();
      input.value = '';
      persist();
      draw();
    }
  };
  const form = h('form', { class: 'rt-add' }, input, button('+ Add', () => undefined, 'btn small', { type: 'submit' }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    add();
  });
  draw();
  root.append(topBar(() => go(spellingHome), 'Tower'), h('main', { class: 'drill-home rt-tricky' }, h('h1', { class: 'drill-title' }, icon(SCROLL_ICON), ' My tricky words'), practice, list, form, msg));
  return () => document.body.classList.remove(...THEME);
};

// ---------- My test ----------

/** "Friday" for a day (YYYY-MM-DD). Noon, so no time zone can shift it. */
const dayName = (day: string): string => new Date(`${day}T12:00`).toLocaleDateString('en-US', { weekday: 'long' });

const TEST_ERRORS: Record<string, string> = { letters: 'letters a to z only', long: `2 to ${MY_WORD_MAX} letters`, unsafe: 'try another word', full: `${TEST_MAX} words is the most` };

/**
 * The rider's own words for this week's test. A space, a comma or Enter adds the word, so a kid
 * can type straight down the sheet; a pasted list goes in all at once.
 */
export const testScreen = (root: HTMLElement): (() => void) => {
  document.body.classList.add('drill-fit', ...THEME);
  const p = profile();
  const st = drillState(p, 'spelling');
  const chips = h('div', { class: 'rt-chips' });
  const ready = h('p', { class: 'rt-empty', 'aria-live': 'polite' });
  const msg = h('div', { class: 'rt-msg', 'aria-live': 'polite' });
  const input = h('textarea', { rows: '1', class: 'rt-add-input', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': 'Add your test words', placeholder: 'Word, space, word…' }) as HTMLTextAreaElement;
  const days = h('div', { class: 'rt-days', role: 'group', 'aria-label': 'Test day' });
  const practice = button('▶ Practice', () => {
    sfx.click();
    commit();
    if (st.test?.words.length) go(towerRound({ list: 'test' }));
  }, 'btn drill-go');
  // Words that look like a slip of a word the game knows, waiting for the kid to say which.
  let doubts: Array<[mine: string, meant: string]> = [];

  const drawMsg = (errors: string[] = []): void => {
    const [first] = doubts;
    const settle = (swap: boolean): void => {
      sfx.click();
      doubts = doubts.slice(1);
      if (swap && st.test) {
        const words = st.test.words.map((w) => (w === first[0] ? first[1] : w));
        st.test = { ...st.test, words: [...new Set(words)] };
        persist();
      }
      draw();
      drawMsg();
    };
    msg.replaceChildren(
      ...errors.map((e) => h('span', {}, e)),
      ...(first ? [h('span', {}, `${first[0]}: did you mean`), button(first[1], () => settle(true), 'btn small rt-mean'), button(`Keep ${first[0]}`, () => settle(false), 'btn ghost small rt-mean')] : []),
    );
  };
  const draw = (): void => {
    const words = st.test?.words ?? [];
    chips.replaceChildren(
      ...words.map((w) => {
        const ok = (st.log[w]?.b ?? 0) >= 1;
        return h(
          'span',
          { class: `rt-chip${ok ? ' ok' : ''}` },
          ok ? h('span', { 'aria-hidden': 'true' }, '✓ ') : null,
          w,
          button('×', () => {
            removeTestWord(st, w);
            doubts = doubts.filter(([mine]) => mine !== w);
            persist();
            draw();
            drawMsg();
          }, 'rt-chip-x', { 'aria-label': `Remove ${w}` }),
        );
      }),
    );
    const over = !!st.test?.day && st.test.day < today();
    ready.textContent = !words.length ? 'Type this week’s words. Space adds each one.' : over ? 'Test done? Start a new one.' : words.some((w) => st.log[w]) ? `${testReady(st)} of ${words.length} spelled right` : `${words.length} ${words.length === 1 ? 'word' : 'words'} added`;
    practice.hidden = !words.length;
    fresh.hidden = !words.length;
    // The next seven days, school days only; tap the picked one again to clear it.
    days.hidden = !words.length;
    days.replaceChildren(
      h('span', { class: 'rt-days-label', 'aria-hidden': 'true' }, 'Test day'),
      ...Array.from({ length: 7 }, (_, n) => addDays(today(), n))
        .filter((day) => ![0, 6].includes(new Date(`${day}T12:00`).getDay()))
        .map((day) => {
          const on = st.test?.day === day;
          const name = dayName(day);
          return button(name.slice(0, 3), () => {
            sfx.click();
            st.test = { words: st.test?.words ?? [], ...(on ? {} : { day }) };
            persist();
            draw();
            days.querySelectorAll<HTMLElement>('.rt-day').forEach((b) => b.getAttribute('aria-label') === name && b.focus());
          }, `rt-day${on ? ' on' : ''}`, { 'aria-pressed': String(on), 'aria-label': name });
        }),
    );
  };
  const addAll = (raw: string): void => {
    const errors: string[] = [];
    let added = 0;
    for (const word of splitWords(raw)) {
      const why = addTestWord(st, word);
      if (why === 'full') {
        errors.push(TEST_ERRORS.full);
        break;
      }
      // Never show an unkind word back; a word already on the list needs no fuss.
      if (why && why !== 'have') errors.push(why === 'unsafe' ? 'Try another word' : `${word.slice(0, 20)}: ${TEST_ERRORS[why]}`);
      if (why) continue;
      added++;
      const meant = didYouMean(word);
      if (meant) doubts.push([word, meant]);
    }
    if (added) {
      sfx.coin();
      persist();
      draw();
      chips.scrollTop = chips.scrollHeight;
    }
    drawMsg(errors.slice(0, 3));
  };
  const commit = (): void => {
    const raw = input.value;
    input.value = '';
    if (raw.trim()) addAll(raw);
  };
  input.addEventListener('input', (e) => {
    // Everything up to the last space, comma or Enter is finished. A paste is finished whole.
    const pasted = (e as InputEvent).inputType === 'insertFromPaste';
    const done = pasted ? input.value : /^[\s\S]*[\s,;]/.exec(input.value)?.[0];
    if (!done) return;
    input.value = input.value.slice(done.length);
    if (done.trim()) addAll(done);
  });
  const form = h('form', { class: 'rt-add' }, input, button('+ Add', () => undefined, 'btn small', { type: 'submit' }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    commit();
    input.focus();
  });
  const fresh = button('New test', () => {
    sfx.click();
    const old = st.test;
    st.test = undefined;
    doubts = [];
    persist();
    draw();
    msg.replaceChildren('List cleared.', button('Undo', () => {
      sfx.click();
      // Words typed since then stay.
      st.test = old && { ...old, words: [...new Set([...old.words, ...(st.test?.words ?? [])])].slice(0, TEST_MAX) };
      persist();
      draw();
      drawMsg();
    }, 'btn small rt-mean'));
    input.focus();
  }, 'btn ghost small rt-new-test');
  draw();
  root.append(topBar(() => go(spellingHome), 'Tower'), h('main', { class: 'drill-home rt-tricky rt-test' }, h('h1', { class: 'drill-title' }, icon(PENCIL_ICON), ' My test'), form, msg, ready, chips, days, h('div', { class: 'rt-test-go' }, practice, fresh)));
  if (!st.test?.words.length) input.focus();
  return () => {
    // A last word typed but not added still counts.
    commit();
    document.body.classList.remove('drill-fit', ...THEME);
  };
};

// ---------- A round ----------

const KIND_LABEL: Record<TowerQuestion['kind'], string> = { hear: '🔊 Hear it', look: '👀 Look, hide, spell', fix: '🐉 Fix the mistake', scramble: '🔀 Unscramble' };
const lookMs = (word: string): number => 1800 + word.length * 150;

export const towerRound = (src: Source) => (root: HTMLElement): (() => void) => {
  const p = profile();
  const st = drillState(p, 'spelling');
  const from = sourceOf(p, st, src);
  if (!from) {
    go(spellingHome);
    return () => undefined;
  }
  if ('unit' in src) st.level = src.unit;
  // Asked each time, not once: a device that turns out to be silent switches to showing words.
  const speak = (): boolean => voiceOn(p);
  const qs = planRound(st, from.words, Math.min(ROUND_SIZE, Math.max(from.words.length, 'list' in src ? 1 : ROUND_SIZE)), { speak: speak() });
  const d = activeDragon(p);
  const levelBefore = powerLevel(d);
  const started = Date.now();
  let i = -1;
  let typed = '';
  let tries = 0;
  let helped = false;
  let firstTry = 0;
  let retry = 0;
  let streak = 0;
  let bestStreak = 0;
  // Words moved up a box this round (remembered on a due day), and the soonest one comes back.
  let remembered = 0;
  let backIn = 0;
  // What the kid did this round, for the finish card's praise line.
  const tally = newTally();
  const run = { now: 0, lastMiss: false };
  let waiting = true;
  let timer = 0;
  let used: boolean[] = [];
  // True while a word is on show before the kid spells it (Look, or Unscramble with no voice).
  let previewing = false;
  let shownAt = 0;
  // Peeks at Hear it words this round: after two, the kid may simply not be able to hear.
  let peeks = 0;

  const dots = roundDots(qs.length);
  const pw = powerBar(p, st);
  const dragon = powerDragon(d, 'rt-mini rt-card-dragon');
  // Beside a missed word: Almost, and the unit's idea in a few words.
  const why = h('div', { class: 'rt-why', 'aria-live': 'polite' });
  const setWhy = (...kids: Array<Node | string>): void => why.replaceChildren(...kids);
  const kind = h('div', { class: 'rt-kind' });
  const shown = h('div', { class: 'spell-reveal', 'aria-live': 'polite' });
  const slots = h('div', { class: 'spell-slots', role: 'status', 'aria-live': 'polite' });
  const tools = h('div', { class: 'spell-tools' });
  const card = h('div', { class: 'drill-card spell-card rt-card' });
  const note = h('p', { class: 'drill-note', 'aria-live': 'polite' });
  const gotIt = button('Got it ›', () => hideAndRetry(), 'btn drill-next');
  const next = button('Next ›', () => advance(), 'btn drill-next');
  gotIt.hidden = true;
  next.hidden = true;
  const letters = letterPad((k) => onKey(k));
  // The rule card comes first: no keyboard until Start.
  letters.hidden = true;
  const tiles = h('div', { class: 'tap-pad tile-pad' });
  tiles.hidden = true;

  let playEl: HTMLElement | null = null;
  /** While Got it or Next waits, the pad dims so taps there don't seem lost. */
  const hold = (on: boolean): void => void playEl?.classList.toggle('rt-hold', on);
  const q = (): TowerQuestion => qs[i];
  const word = (): string => q().word;
  const isScramble = (): boolean => q().kind === 'scramble';

  const drawSlots = (): void => {
    const w = word();
    slots.replaceChildren(...w.split('').map((_, n) => h('span', { class: `slot${typed[n] ? ' on' : ''}${n === typed.length ? ' cur' : ''}`, style: `--i:${n}` }, typed[n] ?? '')));
    if (typed.length > w.length) slots.append(...typed.slice(w.length).split('').map((ch) => h('span', { class: 'slot on extra' }, ch)));
    slots.setAttribute('aria-label', typed ? `Typed ${typed.split('').join(' ')}` : `${w.length} letters`);
  };
  const showWord = (marks?: boolean[]): void => {
    shown.className = 'spell-reveal on';
    shown.replaceChildren(...word().split('').map((ch, n) => h('span', { class: marks && !marks[n] ? 'bad' : '' }, ch)));
  };
  const hideWord = (): void => {
    clearTimeout(timer);
    shown.className = 'spell-reveal';
    shown.replaceChildren();
  };
  const showWrong = (): void => {
    shown.className = 'spell-reveal on rt-wrong';
    shown.replaceChildren(h('span', { class: 'rt-crack' }, q().wrong ?? ''));
  };
  const say = (): void => {
    if (!speak()) return;
    const at = i;
    // Nothing came out (no voice on this device): show the word instead, for this word and the rest.
    sayWord(word(), () => at === i && goSilent());
  };
  /** The voice turned out to be silent, or the kid said so: this word switches to being shown. */
  const goSilent = (): void => {
    if (previewing || i < 0 || i >= qs.length || card.classList.contains('right') || !gotIt.hidden || !next.hidden) return;
    const k = q().kind;
    if (k === 'hear') {
      // Look, hide, spell still tests the spelling, and a right answer still moves the word up.
      q().kind = 'look';
      typed = '';
      tries = 0;
      kind.textContent = KIND_LABEL.look;
      drawSlots();
      look();
    } else if (k === 'fix') tools.replaceChildren();
    else if (k === 'scramble') {
      if (placed.length) tools.replaceChildren(peekBtn());
      else look();
    }
  };

  // Look, hide, spell: the word shows, then hides by itself (on Ready, or when the kid starts to
  // type), then the kid spells it. Unscramble borrows it when there is no voice to give the word.
  const look = (): void => {
    waiting = true;
    previewing = true;
    shownAt = Date.now();
    showWord();
    tools.replaceChildren(button('Ready ›', () => endLook(), 'btn spell-peek'));
    note.textContent = '';
    playEl?.classList.toggle('rt-preview', isScramble());
    say();
    clearTimeout(timer);
    timer = window.setTimeout(endLook, lookMs(word()));
  };
  const endLook = (): void => {
    if (!previewing) return;
    previewing = false;
    hideWord();
    waiting = false;
    playEl?.classList.remove('rt-preview');
    tools.replaceChildren(peekBtn());
    note.textContent = 'Your turn';
  };
  const noSoundBtn = (): HTMLButtonElement =>
    button(h('span', {}, '🔇 No sound? Show words'), () => {
      sfx.click();
      noSound = true;
      goSilent();
    }, 'btn ghost spell-nosound');
  const peekBtn = (): HTMLButtonElement =>
    button(h('span', {}, '👀 Peek'), () => {
      if (waiting) return;
      sfx.click();
      helped = true;
      showWord();
      clearTimeout(timer);
      timer = window.setTimeout(() => (q().kind === 'fix' ? showWrong() : hideWord()), 1400);
      // Two peeks at words that should be heard: maybe there is no sound here at all.
      if (q().kind === 'hear' && ++peeks >= 2 && !tools.querySelector('.spell-nosound')) tools.append(noSoundBtn());
    }, 'btn ghost spell-peek');
  // On a Hear it word the button pulses, in case the browser kept quiet on its own.
  // 🗣 In a sentence: the word, then one short sentence with it (tower words only; never shown).
  const sentenceBtn = (): HTMLElement[] => {
    const line = SPELL_SENTENCES[word()];
    return speak() && line ? [button(h('span', {}, '🗣 In a sentence'), () => (sfx.click(), speak2(`${word()}. ${line}`, 0.85)), 'btn ghost spell-sentence')] : [];
  };
  const hearBtn = (pulse = false): HTMLButtonElement => button(h('span', {}, '🔊 Hear it'), () => (sfx.click(), say()), `btn spell-hear${pulse ? ' pulse' : ''}`);

  // Unscramble: tap tiles in any order to build the word; ⌫ takes the last one back. When every
  // tile is placed it checks: a wrong order clears for one more go, a second miss shows the word.
  let placed: number[] = [];
  const tapBtn = (label: string, cls: string, aria: string, fn: () => void, off = false): HTMLButtonElement => {
    const b = h('button', { type: 'button', class: `tp-key ${cls}`, 'aria-label': aria, disabled: off }, label);
    b.addEventListener('pointerdown', (e) => (e.preventDefault(), fn()));
    b.addEventListener('click', (e) => {
      if ((e as MouseEvent).detail === 0) fn();
    });
    return b;
  };
  const drawTiles = (): void => {
    const t = q().tiles ?? [];
    tiles.replaceChildren(
      h('div', { class: 'tp-row rt-tiles' }, ...t.map((ch, n) => tapBtn(ch, `rt-tile${used[n] ? ' used' : ''}`, ch, () => tapTile(n), used[n])), tapBtn('⌫', 'rt-tile tp-back', 'Delete', () => untap(), !placed.length)),
    );
  };
  const untap = (): void => {
    if (waiting || !placed.length) return;
    used[placed.pop()!] = false;
    typed = typed.slice(0, -1);
    sfx.key();
    drawSlots();
    drawTiles();
  };
  const tapTile = (n: number): void => {
    if (waiting || used[n]) return;
    const t = q().tiles ?? [];
    used[n] = true;
    placed.push(n);
    typed += t[n];
    sfx.key();
    drawSlots();
    drawTiles();
    if (typed.length < word().length) return;
    // Another real word from the same tiles (could, cloud) is a right answer too.
    if (unscrambled(word(), typed)) return right(tries === 0, typed !== word() ? `✓ ${typed} is a word too` : '');
    tries++;
    sfx.miss();
    replay(card, 'shake');
    streak = 0;
    if (tries === 1) {
      waiting = true;
      note.textContent = 'Close! Try again';
      timer = window.setTimeout(() => {
        waiting = false;
        typed = '';
        placed = [];
        used = t.map(() => false);
        drawSlots();
        drawTiles();
      }, 700);
      return;
    }
    waiting = true;
    showWord(letterMarks(word(), typed));
    setWhy(h('strong', {}, 'Here it is.'), ' It comes back soon.');
    note.textContent = '';
    dots.mark(i, 'miss');
    next.hidden = false;
    hold(true);
    next.focus();
  };

  const begin = (): void => {
    typed = '';
    tries = 0;
    helped = false;
    waiting = false;
    previewing = false;
    setWhy();
    card.classList.remove('right');
    gotIt.hidden = true;
    next.hidden = true;
    hold(false);
    playEl?.classList.remove('rt-preview');
    hideWord();
    dots.mark(i, 'now');
    // No voice (none on the device, or it stayed silent): a Hear it word is shown first instead.
    if (q().kind === 'hear' && !speak()) q().kind = 'look';
    const k = q().kind;
    kind.textContent = KIND_LABEL[k];
    letters.hidden = k === 'scramble';
    tiles.hidden = k !== 'scramble';
    note.textContent = '';
    drawSlots();
    if (k === 'hear') {
      tools.replaceChildren(hearBtn(true), ...sentenceBtn(), peekBtn(), ...(peeks >= 2 ? [noSoundBtn()] : []));
      say();
    } else if (k === 'look') {
      look();
    } else if (k === 'fix') {
      showWrong();
      tools.replaceChildren(...(speak() ? [hearBtn(), ...sentenceBtn()] : []));
      note.textContent = 'Spell it right';
      say();
    } else {
      used = (q().tiles ?? []).map(() => false);
      placed = [];
      drawTiles();
      if (speak()) {
        tools.replaceChildren(hearBtn(), ...sentenceBtn());
        say();
      } else look(); // nothing to hear: show the word first, or the tiles are only a guess
    }
    keepFocus(card);
  };
  const advance = (): void => {
    i++;
    if (i >= qs.length) return finish();
    begin();
  };
  const hideAndRetry = (): void => {
    hideWord();
    if (q().kind === 'fix') showWrong();
    gotIt.hidden = true;
    hold(false);
    waiting = false;
    typed = '';
    note.textContent = 'Your turn';
    drawSlots();
  };
  const right = (first: boolean, say = ''): void => {
    waiting = true;
    // Whatever the note said before (Your turn, Spell it right) is stale now.
    note.textContent = say;
    setWhy();
    // A right spelling after the word was shown counts as using the help.
    // A Peek before typing is help too.
    tallyAnswer(tally, true, !first || helped, run);
    const counts = first && !helped;
    if (counts) firstTry++;
    else retry++;
    // A peek is help, not a miss: the word just doesn't move up this time.
    const before = st.log[word()] ? { ...st.log[word()] } : undefined;
    if (counts || tries > 1 || !helped) {
      noteSpell(st, word(), q().kind, counts);
      noteGoalWord(st, word(), false);
    }
    const after = st.log[word()];
    // Remembered = met on an earlier day, due today, and spelled right with no help. Not a new word.
    const kept = counts && wasRemembered(before, after);
    if (kept && after) {
      remembered++;
      const days = BOX_DAYS[after.b];
      backIn = backIn ? Math.min(backIn, days) : days;
    }
    dots.mark(i, counts ? 'first' : 'retry');
    pw.update(drillPoints(firstTry, retry));
    card.classList.add('right');
    hideWord();
    streak = counts ? streak + 1 : 0;
    bestStreak = Math.max(bestStreak, streak);
    const storm = streak > 0 && streak % 3 === 0;
    dragon.blast(storm);
    if (storm) {
      note.textContent = `⚡ Rune storm! ${streak} in a row`;
      sfx.dash();
    } else {
      if (kept) note.textContent = '🧠 Remembered today';
      sfx.coin();
    }
    timer = window.setTimeout(advance, storm ? 1100 : 750);
  };
  const check = (): void => {
    if (waiting || !typed || isScramble()) return;
    // A Peek still counting down would hide the marked word (or the next word's Look) early.
    clearTimeout(timer);
    const w = word();
    tries++;
    if (spelledRight(w, typed)) return right(tries === 1);
    sfx.miss();
    replay(card, 'shake');
    streak = 0;
    waiting = true;
    showWord(letterMarks(w, typed));
    note.textContent = '';
    if (tries === 1) {
      tallyAnswer(tally, false, false, run);
      noteSpell(st, w, q().kind, false);
      noteGoalWord(st, w, true);
      // Kind and useful: nearly there, and the idea that fixes it.
      setWhy(h('strong', {}, 'Almost!'), ` 💡 ${from.rune || 'go' in src ? shortTip(w) : 'Look at the red letters.'}`);
      gotIt.hidden = false;
      hold(true);
      gotIt.focus();
      return;
    }
    setWhy(h('strong', {}, 'Here it is.'), ' It comes back soon.');
    dots.mark(i, 'miss');
    next.hidden = false;
    hold(true);
    next.focus();
  };
  const onKey = (k: string): void => {
    if (i < 0) {
      if (k === 'enter') start();
      return;
    }
    if (waiting) {
      if (previewing && k !== 'back') {
        // A key still coming from the last word must not hide this one before it is seen.
        if (k !== 'enter' && Date.now() - shownAt < 400) return;
        // Ready, or just starting to type: the word hides and that first letter counts.
        endLook();
        if (k === 'enter') return;
      } else {
        if (k !== 'enter') return;
        if (!gotIt.hidden) hideAndRetry();
        else if (!next.hidden) advance();
        return;
      }
    }
    if (isScramble()) {
      if (k === 'back') return untap();
      const n = (q().tiles ?? []).findIndex((ch, j) => !used[j] && ch === k);
      if (n >= 0) tapTile(n);
      return;
    }
    if (k === 'enter') return check();
    if (k === 'back') typed = typed.slice(0, -1);
    else if (/^[a-z]$/.test(k) && typed.length < word().length + 3) typed += k;
    else return;
    sfx.key();
    drawSlots();
  };
  let recorded = false;
  const save = (): { reward: ReturnType<typeof recordDrill>; runes: string[] } => {
    recorded = true;
    const reward = recordDrill(p, { mode: 'spelling', firstTry, retry, durationMs: Date.now() - started });
    const runes = noteRunes(st, activeDragon(p));
    persist();
    void flushWordResults();
    refreshEmbers();
    return { reward, runes };
  };
  const finish = (): void => {
    if (canSpeak()) speechSynthesis.cancel();
    const { reward, runes } = save();
    result(root, p, { firstTry, total: qs.length, bestStreak, reward, runes, levelBefore, praise: praiseLine(tally, undefined, 'word'), again: () => go(towerRound(src)), list: 'list' in src, remembered, backIn });
  };
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.modal-backdrop')) return;
    const k = e.key === 'Enter' ? 'enter' : e.key === 'Backspace' ? 'back' : e.key.toLowerCase();
    if (k === 'enter' || k === 'back' || /^[a-z]$/.test(k)) {
      e.preventDefault();
      onKey(k);
    }
  };
  window.addEventListener('keydown', onKeyDown);

  // The rule card: the unit's idea in one line. Its Start tap also lets Safari speak.
  const start = (): void => {
    if (i >= 0) return;
    sfx.click();
    card.replaceChildren(kind, h('div', { class: 'rt-top' }, dragon.el, tools), shown, why, slots);
    card.classList.remove('rt-intro');
    advance();
  };
  // The slots flash in the dragon's own bolt colours when its breath lands on them.
  if (d) card.style.setProperty('--hit', boltOf(d).colors[0]);
  card.classList.add('rt-intro');
  card.append(
    from.rune ? svg(runeSvg(from.rune, 'rune intro-rune'), '') : icon(SCROLL_ICON, 'intro-icon'),
    h('strong', { class: 'rt-intro-title' }, from.label),
    h('p', { class: 'rt-tip' }, from.tip),
    from.due && from.rune ? h('small', { class: 'rt-ready' }, `🧠 ${from.due} ready ${from.due === 1 ? 'word' : 'words'} first`) : '',
    button('▶ Start', start, 'btn rt-start'),
  );

  root.append(
    topBar(() => go(spellingHome), 'Tower'),
    playEl = h('main', { class: 'drill-play spell-play rt-play' }, h('div', { class: 'drill-head' }, dots.el, pw.el), card, note, gotIt, next, letters, tiles),
  );
  document.body.classList.add('drill-fit', ...THEME);
  return () => {
    clearTimeout(timer);
    // Back during the cheer after the last word: the round is done, so keep it.
    if (!recorded && i === qs.length - 1 && card.classList.contains('right')) save();
    else if (!recorded && i >= 0) persist();
    document.body.classList.remove('drill-fit', ...THEME);
    window.removeEventListener('keydown', onKeyDown);
    if (canSpeak()) speechSynthesis.cancel();
  };
};

// ---------- The finish card ----------

function result(
  root: HTMLElement,
  p: Profile,
  o: { firstTry: number; total: number; bestStreak: number; reward: ReturnType<typeof recordDrill>; runes: string[]; levelBefore: number; praise: string | null; again: () => void; list: boolean; remembered: number; backIn: number },
): void {
  const d = activeDragon(p);
  const card = (icon: Node | string, value: string, label: string, cls = ''): HTMLElement =>
    h('div', { class: `lr-card ${cls}` }, typeof icon === 'string' ? h('span', { class: 'lr-icon', 'aria-hidden': 'true' }, icon) : icon, h('strong', {}, value), h('small', {}, label));
  const after = powerLevel(d);
  const opened = d ? powersGained(d, (d.spark ?? 0) - o.reward.points, d.spark ?? 0) : [];
  const levelUp = after > o.levelBefore;
  const unit = o.runes.length ? unitById(o.runes[0]) : null;
  // A floor is lit when the rune just carved was its last one.
  const st = drillState(p, 'spelling');
  const floorDone = unit && unitsOnFloor(unit.floor).every((u) => isMastered(st, u)) ? unit.floor : 0;
  // One hero tile: the rune that carves itself in, stroke by stroke, or the new power.
  const hero = unit
    ? h(
        'div',
        { class: `rt-hero-tile rune-hero${floorDone ? ' floor-done' : ''}` },
        floorDone ? h('span', { class: 'rt-burst', 'aria-hidden': 'true' }, ...Array.from({ length: 8 }, (_, n) => h('span', { style: `--a:${n * 45}deg` }, '✦'))) : null,
        svg(runeCarveSvg(unit.id), 'rt-carve'),
        h('strong', {}, unit.label),
        h('small', {}, floorDone ? `Rune carved. Floor ${floorDone} is lit!` : o.runes.length > 1 ? `Rune carved, and ${o.runes.length - 1} more` : 'Rune carved'),
        floorDone ? h('span', { class: 'rt-windows rt-floor-lit', 'aria-hidden': 'true' }, ...unitsOnFloor(floorDone).map((_, n) => h('span', { class: 'rt-win lit', style: `--n:${n}` }))) : null,
      )
    : opened.length
      ? h('div', { class: 'rt-hero-tile power-hero' }, h('span', { class: 'rt-hero-icon', 'aria-hidden': 'true' }, opened[opened.length - 1].icon), h('strong', {}, opened[opened.length - 1].name), h('small', {}, 'New power'))
      : null;
  // Three numbers at most: first tries, embers, and the best other thing that happened.
  const cards = [
    card('⭐', `${o.firstTry}/${o.total}`, 'First try'),
    card('🔥', `+${o.reward.embers}`, 'Embers'),
    o.remembered ? card('🧠', `${o.remembered}`, 'Remembered') : o.bestStreak >= 3 ? card('⚡', `${o.bestStreak}`, 'In a row') : card('✨', `+${o.reward.points}`, d ? 'Power' : 'For your first dragon'),
  ];
  // How far the next power is, in rounds like this one.
  const np = d ? nextPower(d) : null;
  const roundsLeft = d ? roundsToNext(d, Math.max(o.reward.points, 40)) : 0;
  const dragon = powerDragon(d, `modal-dragon rt-result-dragon${levelUp ? ' level-up' : ''}`, 'flap');
  const title = floorDone ? `Floor ${floorDone} lit!` : unit ? 'New rune!' : levelUp ? `Power ${after}!` : o.firstTry >= o.total - 1 ? 'Super speller!' : 'Round done!';
  // One big button. The others fold away behind More.
  const fold = h('div', { class: 'fin-chips rt-fold', hidden: true }, ...(o.list ? [button('▶ Go', () => go(towerRound({ go: true })), 'btn ghost small')] : [button('↻ Again', o.again, 'btn ghost small')]), button('Tower', () => go(spellingHome), 'btn ghost small'));
  const more: HTMLButtonElement = button('⋯ More', () => {
    sfx.click();
    fold.hidden = !fold.hidden;
    more.setAttribute('aria-expanded', String(!fold.hidden));
  }, 'btn ghost small rt-more', { 'aria-expanded': 'false' });
  const modal = h(
    'div',
    { class: 'modal-backdrop' },
    h(
      'div',
      { class: `modal lesson-result drill-result result-spelling rt-result${hero ? ' has-hero' : ''}` },
      dragon.el,
      h('h2', {}, title),
      hero,
      o.praise && !hero ? h('p', { class: 'drill-praise' }, o.praise) : null,
      h('div', { class: 'lr-cards' }, ...cards),
      // With a rune as the hero, a new power still gets its line.
      opened.length && unit
        ? h('p', { class: 'rt-back rt-nextpow' }, `New power: ${opened[opened.length - 1].icon} ${opened[opened.length - 1].name}`)
        : np && !opened.length
          ? h('p', { class: 'rt-back rt-nextpow' }, `${np.icon} ${np.name} in ${roundsLeft} ${roundsLeft === 1 ? 'round' : 'rounds'}`)
          : null,
      finishBar(o.list ? button('↻ Again', o.again) : button('▶ Go', () => go(towerRound({ go: true }))), [more]),
      fold,
    ),
  );
  root.append(modal);
  setTimeout(() => dragon.blast(levelUp || !!unit), 300);
  if (levelUp || unit) sfx.fanfare();
  else sfx.cheer();
}
