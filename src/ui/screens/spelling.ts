// Keyflame Spelling: the Rune Tower. Opens from keyflame.org/spelling or the Spelling chip on
// Home. Seven floors of spelling patterns (about grades 1 to 7); each unit is a rune door.
// A round mixes four kinds of question: Hear it, Look-hide-spell, Fix the dragon's mistake and
// Unscramble. Right answers carve runes and give the dragon Power, which unlocks looks
// (breath, bolt, race trail, aura). Mastering a unit puts its rune on the dragon for good.

import { FLOORS, SPELL_UNITS, unitById, unitsOnFloor, type SpellUnit } from '../../content/spellingWords';
import { activeDragon, drillPoints, recordDrill } from '../../game/progress';
import { growthLevel, growthProgress } from '../../game/dragonGrowth';
import { addMyWord, currentFloor, extraLists, isMastered, noteRunes, noteSpell, planRound, removeTricky, startFloor, suggestedUnit, unitStats, type SpellList, type TowerQuestion } from '../../game/runeTower';
import { letterMarks, spelledRight } from '../../game/spelling';
import { nextPower, powerLevel, powersBetween } from '../../game/spellPowers';
import type { DrillProgress, Profile } from '../../save/store';
import { go, persist, profile } from '../app';
import { button, h, keepFocus, replay, svg } from '../dom';
import { BOX_DAYS } from '../../game/drill';
import { ROUND_SIZE, drillState, letterPad, roundDots } from '../drillParts';
import { flushWordResults, refreshAssignments } from '../classMath';
import { noteGoalWord } from '../../game/goals';
import { finishBar } from '../finishBar';
import { newTally, praiseLine, tallyAnswer } from '../../game/praise';
import { sfx } from '../sound';
import { powerDragon, runeSvg } from '../spellFx';
import { hub, refreshEmbers, topBar } from './hub';

/** True when this browser can read words out loud. */
export const canSpeak = (): boolean => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';

let voice: SpeechSynthesisVoice | null | undefined;
function pickVoice(): SpeechSynthesisVoice | null {
  if (voice !== undefined) return voice;
  const all = speechSynthesis.getVoices();
  if (!all.length) return null;
  voice = all.find((v) => v.lang === 'en-US' && v.localService) ?? all.find((v) => v.lang.startsWith('en') && v.localService) ?? all.find((v) => v.lang.startsWith('en')) ?? null;
  return voice;
}

/** Says a word slowly. Safari only allows the first one from a tap, which is how every round starts. */
export function sayWord(word: string): void {
  if (!canSpeak()) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(word);
  u.lang = 'en-US';
  u.rate = 0.8;
  const v = pickVoice();
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}

const THEME = ['theme-spelling', 'theme-rune'];

/** Where a round's words come from: a tower unit, or a list (My tricky words, later a teacher's). */
type Source = { unit: string } | { list: string };

/** The wing's spelling list (from the teacher, or a grown-up in a family wing), if it has one. */
const classLists = (p: Profile, st: DrillProgress): SpellList[] =>
  st.assigned?.items.length ? [{ id: 'class', label: p.wingKind === 'family' ? 'From your grown-up' : 'From your teacher', words: st.assigned.items }] : [];

const sourceOf = (p: Profile, st: DrillProgress, src: Source): { label: string; words: string[]; tip: string; rune: string | null } | null => {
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

// ---------- The tower ----------

export const spellingHome = (root: HTMLElement): (() => void) => {
  document.body.classList.add(...THEME);
  const p = profile();
  const st = drillState(p, 'spelling');
  const from = startFloor(p.settings.readingLevel);
  const sug = suggestedUnit(st, from);
  let open = st.level && unitById(st.level) ? unitById(st.level)!.floor : currentFloor(st, from);
  const d = activeDragon(p);
  const dragon = powerDragon(d, 'rt-hero', 'flap bob');
  const next = d ? nextPower(d) : null;
  const pw = powerBar(p, st);

  const goBtn = button(
    h('span', { class: 'drill-go-in' }, h('strong', {}, '▶ Go'), h('small', {}, sug.label)),
    () => (sfx.click(), go(towerRound({ unit: sug.id }))),
    'btn drill-go',
  );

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
        h('span', { class: 'level-bar', 'aria-hidden': 'true' }, h('span', { style: `width:${Math.round(s.known * 100)}%` })),
        h('span', { class: 'sr-only' }, `${Math.round(s.known * 100)}% known${done ? ', rune carved' : ''}`),
      ),
      () => (sfx.click(), go(towerRound({ unit: u.id }))),
      `level-tile rt-door${u.id === sug.id ? ' suggested' : ''}${done ? ' known' : ''}`,
    );
  };

  const tower = h('div', { class: 'rt-tower' });
  const draw = (): void => {
    tower.replaceChildren(
      h('div', { class: 'rt-beacon', 'aria-hidden': 'true' }),
      ...[...FLOORS].reverse().map((f) => {
        const units = unitsOnFloor(f);
        const lit = units.filter((u) => isMastered(st, u)).length;
        const head = button(
          h(
            'span',
            { class: 'rt-floor-in' },
            h('strong', {}, `Floor ${f}`),
            h('span', { class: 'rt-windows', 'aria-hidden': 'true' }, ...units.map((u) => h('span', { class: `rt-win${isMastered(st, u) ? ' lit' : unitStats(st, u).seen > 0 ? ' warm' : ''}` }))),
          ),
          () => {
            sfx.click();
            open = open === f ? 0 : f;
            draw();
          },
          `rt-floor-btn${f === open ? ' open' : ''}`,
          { 'aria-expanded': String(f === open), 'aria-label': `Floor ${f}. ${lit} of ${units.length} runes` },
        );
        return h('section', { class: `rt-floor${f === open ? ' open' : ''}` }, head, f === open ? h('div', { class: 'level-grid rt-doors' }, ...units.map(door)) : null);
      }),
    );
  };
  draw();

  // The wing's list sits right under Go; it refreshes from the wing in the background.
  const classBox = h('div', { class: 'rt-class' });
  const drawClass = (): void => {
    classBox.replaceChildren(
      ...classLists(p, st).map((l) =>
        button(h('span', {}, `📋 ${l.label}`, h('small', { class: 'rt-count' }, String(l.words.length))), () => (sfx.click(), go(towerRound({ list: l.id }))), 'btn rt-class-btn'),
      ),
    );
  };
  drawClass();
  let live = true;
  void refreshAssignments(p, () => live && drawClass());
  void flushWordResults();
  const trickyBtn = button(h('span', {}, '📜 My tricky words', h('small', { class: 'rt-count' }, String(st.tricky?.length ?? 0))), () => (sfx.click(), go(trickyScreen)), 'btn ghost rt-tricky-btn');

  root.append(
    topBar(() => go(hub), 'Home'),
    h(
      'main',
      { class: 'drill-home spell-home rt-home' },
      h('h1', { class: 'drill-title' }, 'Rune Tower'),
      h(
        'div',
        { class: 'rt-hero-row' },
        dragon.el,
        h('div', { class: 'rt-hero-side' }, pw.el, next ? h('small', { class: 'rt-next' }, `Next: ${next.icon} ${next.name}`) : null, h('small', { class: 'rt-runes' }, `${st.runes?.length ?? 0}/${SPELL_UNITS.length} runes`)),
      ),
      goBtn,
      classBox,
      trickyBtn,
      tower,
    ),
  );
  dragon.el.addEventListener('click', () => dragon.blast(true));
  return () => {
    live = false;
    document.body.classList.remove(...THEME);
  };
};

// ---------- My tricky words ----------

const ADD_ERRORS: Record<string, string> = { empty: '', letters: 'Letters a to z only', long: '2 to 16 letters', unsafe: 'Try another word', have: 'Already on your list' };

export const trickyScreen = (root: HTMLElement): (() => void) => {
  document.body.classList.add(...THEME);
  const p = profile();
  const st = drillState(p, 'spelling');
  const list = h('div', { class: 'rt-chips' });
  const msg = h('small', { class: 'rt-msg', 'aria-live': 'polite' });
  const input = h('input', { type: 'text', class: 'rt-add-input', maxlength: '20', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': 'Add a word', placeholder: 'Type a word to add' }) as HTMLInputElement;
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
  const add = (): void => {
    const why = addMyWord(st, input.value);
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
  root.append(topBar(() => go(spellingHome), 'Tower'), h('main', { class: 'drill-home rt-tricky' }, h('h1', { class: 'drill-title' }, '📜 My tricky words'), practice, list, form, msg));
  return () => document.body.classList.remove(...THEME);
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
  const speak = canSpeak() && p.settings.sound !== false;
  const qs = planRound(st, from.words, Math.min(ROUND_SIZE, Math.max(from.words.length, 'list' in src ? 1 : ROUND_SIZE)), { speak });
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

  const dots = roundDots(qs.length);
  const pw = powerBar(p, st);
  const dragon = powerDragon(d, 'rt-mini');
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
    slots.replaceChildren(...w.split('').map((_, n) => h('span', { class: `slot${typed[n] ? ' on' : ''}${n === typed.length ? ' cur' : ''}` }, typed[n] ?? '')));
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
    if (speak) sayWord(word());
  };

  // Look, hide, spell: the word shows, then hides by itself (or on Ready), then the kid spells it.
  const look = (): void => {
    waiting = true;
    showWord();
    tools.replaceChildren(button('Ready ›', () => endLook(), 'btn spell-peek'));
    note.textContent = '';
    say();
    timer = window.setTimeout(endLook, lookMs(word()));
  };
  const endLook = (): void => {
    if (!waiting || q().kind !== 'look' || typed) return;
    hideWord();
    waiting = false;
    tools.replaceChildren(peekBtn());
    note.textContent = 'Your turn';
  };
  const peekBtn = (): HTMLButtonElement =>
    button(h('span', {}, '👀 Peek'), () => {
      if (waiting) return;
      sfx.click();
      helped = true;
      showWord();
      clearTimeout(timer);
      timer = window.setTimeout(() => (q().kind === 'fix' ? showWrong() : hideWord()), 1400);
    }, 'btn ghost spell-peek');
  // On a Hear it word the button pulses, in case the browser kept quiet on its own.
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
    if (typed === word()) return right(tries === 0);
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
    card.classList.remove('right');
    gotIt.hidden = true;
    next.hidden = true;
    hold(false);
    hideWord();
    dots.mark(i, 'now');
    const k = q().kind;
    kind.textContent = KIND_LABEL[k];
    letters.hidden = k === 'scramble';
    tiles.hidden = k !== 'scramble';
    note.textContent = '';
    drawSlots();
    if (k === 'hear') {
      tools.replaceChildren(hearBtn(true), peekBtn());
      say();
    } else if (k === 'look') {
      look();
    } else if (k === 'fix') {
      showWrong();
      tools.replaceChildren(...(speak ? [hearBtn()] : []));
      note.textContent = 'Spell it right';
      say();
    } else {
      used = (q().tiles ?? []).map(() => false);
      placed = [];
      tools.replaceChildren(...(speak ? [hearBtn()] : []));
      drawTiles();
      say();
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
  const right = (first: boolean): void => {
    waiting = true;
    // A right spelling after the word was shown counts as using the help.
    // A Peek before typing is help too.
    tallyAnswer(tally, true, !first || helped, run);
    const counts = first && !helped;
    if (counts) firstTry++;
    else retry++;
    // A peek is help, not a miss: the word just doesn't move up this time.
    const boxBefore = st.log[word()]?.b ?? 0;
    const dueBefore = st.log[word()]?.d;
    if (counts || tries > 1 || !helped) {
      noteSpell(st, word(), q().kind, counts);
      noteGoalWord(st, word(), false);
    }
    const after = st.log[word()];
    const kept = counts && !!after && after.b > 0 && (after.b > boxBefore || after.d !== dueBefore);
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
    if (tries === 1) {
      tallyAnswer(tally, false, false, run);
      noteSpell(st, w, q().kind, false);
      noteGoalWord(st, w, true);
      note.textContent = '';
      gotIt.hidden = false;
      hold(true);
      gotIt.focus();
      return;
    }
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
      if (k !== 'enter') return;
      if (!gotIt.hidden) hideAndRetry();
      else if (!next.hidden) advance();
      else if (q().kind === 'look') endLook();
      return;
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
    result(root, p, { firstTry, total: qs.length, bestStreak, reward, runes, levelBefore, praise: praiseLine(tally, undefined, 'word'), again: () => go(towerRound(src)), remembered, backIn, nextUnit: 'unit' in src ? nextUnitAfter(st, src.unit) : null });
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
    card.replaceChildren(kind, tools, shown, slots);
    card.classList.remove('rt-intro');
    advance();
  };
  card.classList.add('rt-intro');
  card.append(
    from.rune ? svg(runeSvg(from.rune, 'rune intro-rune'), '') : h('span', { class: 'intro-icon', 'aria-hidden': 'true' }, '📜'),
    h('strong', { class: 'rt-intro-title' }, from.label),
    h('p', { class: 'rt-tip' }, from.tip),
    button('▶ Start', start, 'btn rt-start'),
  );

  root.append(
    topBar(() => go(spellingHome), 'Tower'),
    playEl = h('main', { class: 'drill-play spell-play rt-play' }, h('div', { class: 'drill-head' }, dragon.el, dots.el, pw.el), card, note, gotIt, next, letters, tiles),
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

/** The unit the tower now suggests, when it is not the one just played. */
function nextUnitAfter(st: DrillProgress, id: string): SpellUnit | null {
  const cur = unitById(id);
  if (!cur) return null;
  const nxt = suggestedUnit(st, cur.floor);
  return nxt.id !== id ? nxt : null;
}

// ---------- The finish card ----------

function result(
  root: HTMLElement,
  p: Profile,
  o: { firstTry: number; total: number; bestStreak: number; reward: ReturnType<typeof recordDrill>; runes: string[]; levelBefore: number; praise: string | null; again: () => void; remembered: number; backIn: number; nextUnit: SpellUnit | null },
): void {
  const d = activeDragon(p);
  const card = (icon: Node | string, value: string, label: string, cls = ''): HTMLElement =>
    h('div', { class: `lr-card ${cls}` }, typeof icon === 'string' ? h('span', { class: 'lr-icon', 'aria-hidden': 'true' }, icon) : icon, h('strong', {}, value), h('small', {}, label));
  const after = powerLevel(d);
  const opened = d ? powersBetween(d, o.levelBefore, after) : [];
  const levelUp = after > o.levelBefore;
  const unit = o.runes.length ? unitById(o.runes[0]) : null;
  const cards = [
    card('⭐', `${o.firstTry}/${o.total}`, 'First try'),
    card('🔥', `+${o.reward.embers}`, 'Embers'),
    card('✨', `+${o.reward.points}`, d ? 'Power' : 'For your first dragon'),
    o.remembered ? card('🧠', `${o.remembered}`, 'Remembered today') : null,
    o.bestStreak >= 3 ? card('⚡', `${o.bestStreak}`, 'In a row') : null,
    ...opened.map((pw) => card(pw.icon, pw.name, 'New power', 'gold')),
    ...o.runes.map((r) => card(svg(runeSvg(r, 'rune lr-rune'), 'lr-icon'), unitById(r)?.label ?? '', 'Rune carved', 'gold rune-card')),
  ];
  const dragon = powerDragon(d, `modal-dragon rt-result-dragon${levelUp ? ' level-up' : ''}`, 'flap');
  const title = unit ? 'New rune!' : levelUp ? `Power ${after}!` : o.firstTry >= o.total - 1 ? 'Super speller!' : 'Round done!';
  const modal = h(
    'div',
    { class: 'modal-backdrop' },
    h(
      'div',
      { class: 'modal lesson-result drill-result result-spelling rt-result' },
      dragon.el,
      h('h2', {}, title),
      o.praise ? h('p', { class: 'drill-praise' }, o.praise) : null,
      h('div', { class: 'lr-cards' }, ...cards),
      o.remembered ? h('p', { class: 'rt-back' }, o.backIn <= 1 ? 'Spell them again tomorrow to lock them in.' : `Spell them again in ${o.backIn} days to lock them in.`) : null,
      // Moved on to a new unit? The big button starts it, named; Again steps aside.
      o.nextUnit
        ? finishBar(button(`▶ ${o.nextUnit.label}`, () => go(towerRound({ unit: o.nextUnit!.id }))), [button('↻ Again', o.again, 'btn ghost small'), button('Tower', () => go(spellingHome), 'btn ghost small')])
        : finishBar(button('↻ Again', o.again), [button('Tower', () => go(spellingHome), 'btn ghost small')]),
    ),
  );
  root.append(modal);
  setTimeout(() => dragon.blast(levelUp || !!unit), 300);
  if (levelUp || unit) sfx.fanfare();
  else sfx.cheer();
}
