// The typing panel used by lessons and races: text, finger hint, and keyboard.

import { FINGER_LABEL, ROWS, SHIFT_SYMBOL, TOUCH_ROWS, baseKey, fingerFor, keyLabel, plainText, touchThumb } from '../content/keyboard';
import { TypingSession, type KeystrokeResult } from '../engine/typing';
import type { InputMode } from '../save/store';
import { safeText } from '../content/safety';
import { inputMode, isHardwareKey, noteHardwareKey, persist, profile } from './app';
import { h, replay } from './dom';
import { handsSvg } from './fingerCoach';
import { sfx } from './sound';

export interface TypingViewOptions {
  text: string;
  showKeyboard: boolean;
  input: InputMode;
  relaxed?: boolean;
  /** Starglint's special: no glowing next key and no finger hint, only the text. */
  hideHints?: boolean;
  /** Races: leave out the "Next: l with your right ring finger" sentence (the glowing key stays). */
  quietHint?: boolean;
  /** Show the finger picture for these keys ('all' for every key), for kids who can't read yet. */
  coach?: string[] | 'all';
  /** When false, keys are ignored (for example during a countdown). */
  enabled?: () => boolean;
  onKey?: (r: KeystrokeResult, s: TypingSession) => void;
  onFinish?: (s: TypingSession) => void;
}

export interface TypingView {
  el: HTMLElement;
  session: TypingSession;
  destroy: () => void;
  focus: () => void;
  /** How the player is typing now; a tap keyboard view switches to 'keyboard' when real keys are used. */
  readonly input: InputMode;
}

/** Thumb typing: keys on the left half of the phone keyboard go to the left thumb. */
function thumbFor(ch: string): string {
  const t = touchThumb(ch);
  return t === 'either' ? 'either thumb' : `your ${t} thumb`;
}

const SHIFT_MAP = SHIFT_SYMBOL;

/**
 * Marks the app while a race or lesson is typed on a real keyboard, for the compact
 * computer layout in styles.css. That used to be a :has() rule on #app, which made the
 * browser restyle the whole page after every change inside it (every key, every frame of
 * a race), a big part of why typing stuttered on slower computers.
 */
export function markKeyboardTyping(view: HTMLElement | null): void {
  const app = document.getElementById('app');
  if (!app) return;
  const on = !!view && view.isConnected && !!view.closest('#app > main') && view.classList.contains('input-keyboard');
  if (app.classList.contains('kb-typing') !== on) app.classList.toggle('kb-typing', on);
}
let guideIds = 0;

export function createTypingView(opts: TypingViewOptions): TypingView {
  // Last safety net: nothing rude reaches the screen, whatever made the text.
  const text = safeText(opts.text) || 'fly high';
  const session = new TypingSession(text, { advanceOnError: opts.relaxed });
  let input = opts.input;
  let touch = input !== 'keyboard';
  const chars = [...text].map((c) => h('span', { class: c === ' ' ? 'ch space' : 'ch' }, c));
  const textEl = h('div', { class: 'type-text', 'aria-live': 'off' }, ...chars);
  const hint = h('div', { class: 'finger-hint' });
  const coachEl = h('div', { class: 'finger-coach', hidden: true });
  const coachSet = opts.coach === 'all' ? null : new Set(opts.coach ?? []);
  const keyEls = new Map<string, HTMLElement>();
  let shiftOn = false;
  let capsLock = false;

  let wordLen = 0;
  let wordClean = true;
  const press = (key: string): void => {
    if (opts.enabled && !opts.enabled()) return;
    const r = session.type(key);
    if (!r) return;
    if (r.correct) {
      // The combo: the key tune climbs with the clean streak, every 10 clean keys sparkle,
      // and a word finished with no slips gets a tiny pop. A miss only resets it, quietly.
      sfx.key(r.streak);
      if (r.streak % 10 === 0) sfx.sparkle();
      if (r.expected === ' ' || r.finished) {
        if (wordClean && wordLen > 0) sfx.word();
        wordLen = 0;
        wordClean = true;
      } else wordLen++;
    } else {
      wordClean = false;
      sfx.miss();
      replay(textEl, 'shake');
    }
    render();
    opts.onKey?.(r, session);
    if (r.finished) opts.onFinish?.(session);
  };

  const shiftKey = h('button', { class: 'key key-shift', type: 'button', tabindex: -1, 'aria-label': 'Shift' }, '⇧');
  // Keys read lowercase and switch to capitals and symbols while shift is on, like a phone keyboard.
  const showShifted = (on: boolean): void => {
    keyEls.forEach((el, k) => {
      if (k !== ' ') el.textContent = keyLabel(k, on);
    });
  };
  const setShift = (on: boolean): void => {
    shiftOn = on;
    shiftKey.classList.toggle('on', on);
    showShifted(on);
  };
  // preventDefault on pointerdown stops :active from showing, so pressed keys get a class instead.
  const flash = (el: HTMLElement): void => replay(el, 'down');
  // What each key does when tapped. Taps are matched to keys by the keyboard itself (below).
  const actions = new Map<HTMLElement, () => void>();
  actions.set(shiftKey, () => setShift(!shiftOn));

  const makeKey = (k: string, cls = '', w?: number): HTMLElement => {
    if (k === 'shift') {
      if (w) shiftKey.style.flex = `${w} 1 0`;
      return shiftKey;
    }
    const el = h('button', { class: `key f-${fingerFor(k)} ${k === 'f' || k === 'j' ? 'bump' : ''} ${k === ' ' ? 'key-space' : ''} ${cls}`, type: 'button', tabindex: -1, 'aria-label': k === ' ' ? 'space' : k }, keyLabel(k, false));
    if (w) el.style.flex = `${w} 1 0`;
    actions.set(el, () => {
      let ch = k;
      if (shiftOn) {
        ch = SHIFT_MAP[k] ?? k.toUpperCase();
        setShift(false);
      }
      press(ch);
    });
    keyEls.set(k, el);
    return el;
  };

  // On touch screens the keyboard is pinned to the bottom and laid out like a phone keyboard.
  // Elsewhere it mirrors a real keyboard, with shift left of Z.
  let pinned = opts.input === 'touch';
  const keyboard = h(
    'div',
    { class: `keyboard${pinned ? ' pinned' : ''}`, 'aria-hidden': 'true' },
    ...(pinned
      ? TOUCH_ROWS.map((row, i) => h('div', { class: `kb-row kb-row-${i}` }, ...row.map(({ k, w }) => makeKey(k, '', w))))
      : [
          ...ROWS.map((row, i) => h('div', { class: `kb-row kb-row-${i}` }, i === 2 ? shiftKey : null, ...row.map((k) => makeKey(k)))),
          h('div', { class: 'kb-row kb-row-space' }, makeKey(' ')),
        ]),
  );
  // A tap counts for the nearest key, so a thumb landing in the gap between two keys (or just
  // past the edge of the keyboard) still types instead of doing nothing, as on a phone keyboard.
  const nearestKey = (x: number, y: number): HTMLElement | null => {
    let best: HTMLElement | null = null;
    let bestD = Infinity;
    for (const el of actions.keys()) {
      const b = el.getBoundingClientRect();
      const dx = Math.max(b.left - x, 0, x - b.right);
      const dy = Math.max(b.top - y, 0, y - b.bottom);
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = el;
      }
    }
    return best;
  };
  keyboard.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const el = nearestKey(e.clientX, e.clientY);
    if (!el) return;
    flash(el);
    actions.get(el)?.();
  });
  // On a computer the guide keyboard can be put away (some players don't want it).
  // The choice is saved, so it stays hidden in every race and lesson until shown again.
  let kbShown = opts.showKeyboard;
  keyboard.id = `guide-kb-${++guideIds}`;
  const kbToggle = h('button', { type: 'button', class: 'btn ghost small kb-toggle', 'aria-controls': keyboard.id });
  const syncKbToggle = (): void => {
    keyboard.hidden = !pinned && !kbShown;
    kbToggle.textContent = kbShown ? 'Hide keyboard' : 'Show keyboard';
    kbToggle.setAttribute('aria-expanded', String(kbShown));
  };
  // A mouse click doesn't leave focus on the button, and the button lets go of focus after it
  // is used, so Enter or Space while typing never presses it by accident. Tab still reaches it,
  // and while it has focus Enter and Space press it instead of typing (see onKeyDown).
  kbToggle.addEventListener('mousedown', (e) => e.preventDefault());
  kbToggle.addEventListener('click', () => {
    kbShown = !kbShown;
    syncKbToggle();
    kbToggle.blur();
    try {
      profile().settings.showKeyboard = kbShown;
      persist();
    } catch {
      // No rider to save it for; the choice still holds for this screen.
    }
  });
  syncKbToggle();
  // Phone browsers are unreliable with position: fixed (toolbars that slide away,
  // transformed ancestors, rubber-band scrolling). Instead the whole app becomes a
  // column exactly as tall as the visible screen: the page scrolls inside, and the
  // keyboard is the last row of the column, so it can't drift or be covered.
  const fitViewport = (): void => {
    const vv = window.visualViewport;
    document.documentElement.style.setProperty('--vvh', `${Math.round(vv ? vv.height : window.innerHeight)}px`);
    if (window.scrollY) window.scrollTo(0, 0);
    requestAnimationFrame(keepTextVisible);
  };
  // On short screens (small phones, any phone turned sideways) the race track pushes the
  // text below the keyboard. Scroll the page just enough that the text and hint show;
  // the player's own dragon is in the bottom lane, so it stays in view too.
  const keepTextVisible = (): void => {
    if (!el.isConnected) return;
    const scroller = pinned ? el.closest('main') : document.scrollingElement;
    if (!scroller) return;
    const bottom = pinned ? scroller.getBoundingClientRect().bottom : window.innerHeight;
    const over = hint.getBoundingClientRect().bottom + 4 - bottom;
    if (over > 0) scroller.scrollTop += over;
  };
  let mountTimer = 0;
  if (pinned) {
    document.body.classList.add('kb-pinned');
    fitViewport();
    window.visualViewport?.addEventListener('resize', fitViewport);
    window.addEventListener('resize', fitViewport);
    window.addEventListener('orientationchange', fitViewport);
    // Move the keyboard out of the scrolling page into the app column once it's on screen.
    const mount = (): void => {
      const app = el.closest('#app') ?? document.getElementById('app');
      if (el.isConnected && app) {
        app.append(keyboard);
        keepTextVisible();
      } else mountTimer = requestAnimationFrame(mount);
    };
    mountTimer = requestAnimationFrame(mount);
  }

  let lastTop = -1;
  let shownAt = -1;
  let coachShown = '';
  function render(): void {
    const i = session.index;
    // Only the letters between the last spot and this one can change. Touching every letter
    // on every key made long texts slower to type the further you got.
    const from = Math.max(0, Math.min(shownAt, i) - 1);
    const to = shownAt < 0 ? chars.length - 1 : Math.min(chars.length - 1, Math.max(shownAt, i) + 1);
    for (let j = from; j <= to; j++) {
      const el = chars[j];
      el.classList.toggle('done', j < i);
      el.classList.toggle('current', j === i);
      el.classList.toggle('missed', session.missedAt.has(j) && j < i);
    }
    shownAt = i;
    // Keep the current line at the top of the text box. Scrolling only the box (not the page)
    // stops the page from sliding the text under a pinned keyboard.
    const cur = chars[i];
    if (cur && cur.offsetTop !== lastTop) {
      lastTop = cur.offsetTop;
      const style = getComputedStyle(textEl);
      const lineH = parseFloat(style.lineHeight) || 30;
      textEl.scrollTop = Math.floor((cur.offsetTop - parseFloat(style.paddingTop)) / lineH) * lineH;
    }
    keyEls.forEach((el) => el.classList.remove('next'));
    const next = session.expected;
    const coachOn = !!next && !opts.hideHints && !!opts.coach && (coachSet === null || coachSet.has(baseKey(next).toLowerCase()));
    coachEl.hidden = !coachOn;
    if (coachOn && next) {
      const finger = fingerFor(next);
      // Redraw the hands picture only when it shows a different finger.
      const want = touch ? `t:${touchThumb(next)}` : `k:${finger}`;
      if (want !== coachShown) {
        coachShown = want;
        coachEl.innerHTML = touch ? handsSvg(null, touchThumb(next)) : handsSvg(finger === 'thumb' ? null : finger, finger === 'thumb' ? 'either' : null);
      }
    }
    if (next && opts.hideHints) {
      shiftKey.classList.remove('next');
      hint.textContent = capsLock ? 'Caps Lock is on. Press Caps Lock to turn it off.' : '';
    } else if (next) {
      keyEls.get(baseKey(next))?.classList.add('next');
      const upper = next !== next.toLowerCase() || SHIFT_MAP[baseKey(next)] === next;
      shiftKey.classList.toggle('next', upper);
      const name = next === ' ' ? 'space' : next;
      const finger = fingerFor(next);
      hint.textContent = capsLock
        ? 'Caps Lock is on. Press Caps Lock to turn it off.'
        : opts.quietHint
        ? ''
        : touch
        ? `Next: “${name}” with ${thumbFor(next)}${upper ? ' (tap ⇧ first)' : ''}`
        : `Next: “${name}” with ${finger === 'thumb' ? 'either thumb' : `your ${FINGER_LABEL[finger]}`}${upper ? ' (hold Shift with the other hand)' : ''}`;
    } else {
      hint.textContent = '';
    }
  }

  // The phone's own keyboard types into a hidden field; we read each character and clear it.
  const deviceInput = h('textarea', {
    class: 'device-input',
    autocomplete: 'off',
    autocorrect: 'off',
    autocapitalize: 'off',
    spellcheck: 'false',
    inputmode: 'text',
    enterkeyhint: 'next',
    'aria-label': 'Type here',
  });
  // Phone keyboards (Gboard, Samsung Keyboard) "compose" a word: the field goes t, th, the.
  // Clearing the field mid-word makes them type the word again, so read only what's new
  // since the last input, and clear the field only once the word is committed.
  let seen = '';
  const clearDevice = (): void => {
    deviceInput.value = '';
    seen = '';
  };
  deviceInput.addEventListener('input', (e) => {
    const value = deviceInput.value;
    let same = 0;
    while (same < seen.length && same < value.length && seen[same] === value[same]) same++;
    const added = value.slice(same);
    seen = value;
    for (const ch of plainText(added)) press(ch === '\n' ? ' ' : ch);
    if (!(e as InputEvent).isComposing) clearDevice();
  });
  deviceInput.addEventListener('compositionend', () => setTimeout(() => {
    if (deviceInput.value === seen) clearDevice();
  }));
  const tapPrompt = h('div', { class: 'tap-prompt' }, 'Tap here to open your keyboard');
  const focus = (): void => {
    if (opts.input !== 'device') return;
    deviceInput.focus({ preventScroll: true });
    textEl.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  // Android's back button hides the keyboard but leaves the field focused, and focusing
  // a focused field does nothing. Blur first so a tap always brings the keyboard back.
  const reopen = (): void => {
    deviceInput.blur();
    focus();
  };
  textEl.addEventListener('click', reopen);
  tapPrompt.addEventListener('click', reopen);
  // The prompt hides only while the keyboard is really up (it shrinks the visible screen).
  const fullHeight = window.innerHeight;
  const syncPrompt = (): void => {
    const vv = window.visualViewport;
    const kbUp = document.activeElement === deviceInput && (!vv || vv.height < fullHeight - 120);
    tapPrompt.classList.toggle('hidden', kbUp);
  };
  deviceInput.addEventListener('focus', syncPrompt);
  deviceInput.addEventListener('blur', syncPrompt);
  if (opts.input === 'device') window.visualViewport?.addEventListener('resize', syncPrompt);

  // Holding a real Shift key shows capitals on the guide keyboard too.
  const onShift = (e: KeyboardEvent): void => {
    if (e.key === 'Shift' && !shiftOn) showShifted(e.type === 'keydown');
  };
  // An iPad in a keyboard case still counts as a touch screen. Once real keys are used,
  // put the tap keyboard away (when the player left the choice to the game).
  const unpin = (): void => {
    pinned = false;
    input = 'keyboard';
    touch = false;
    cancelAnimationFrame(mountTimer);
    keyboard.remove();
    document.body.classList.remove('kb-pinned');
    window.visualViewport?.removeEventListener('resize', fitViewport);
    window.removeEventListener('resize', fitViewport);
    window.removeEventListener('orientationchange', fitViewport);
    el.classList.replace('input-touch', 'input-keyboard');
    markKeyboardTyping(el);
    lastTop = -1;
    coachShown = '';
    render();
  };
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.target === deviceInput) return;
    if (e.target === kbToggle && (e.key === ' ' || e.key === 'Enter')) return;
    if (pinned && isHardwareKey(e)) {
      noteHardwareKey();
      if (inputMode() === 'keyboard') unpin();
    }
    onShift(e);
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const caps = e.getModifierState?.('CapsLock') ?? false;
    if (caps !== capsLock) {
      capsLock = caps;
      render();
    }
    if (e.key.length !== 1) return;
    e.preventDefault();
    // Holding a key down repeats it; count only the first press.
    if (e.repeat) return;
    press(e.key);
  };
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onShift);
  render();
  if (!pinned) requestAnimationFrame(keepTextVisible);

  const device = opts.input === 'device';
  const el = h('div', { class: `typing-view input-${opts.input}` }, textEl, device ? tapPrompt : null, device ? deviceInput : null, h('div', { class: 'hint-row' }, coachEl, hint, device || pinned ? null : kbToggle), device || pinned ? null : keyboard);
  // Mark the app as soon as the view is on the page (screens append it right after this).
  let markTimer = 0;
  let markTries = 0;
  const markWhenShown = (): void => {
    if (el.isConnected || ++markTries > 30) markKeyboardTyping(el);
    else markTimer = requestAnimationFrame(markWhenShown);
  };
  queueMicrotask(markWhenShown);
  return {
    el,
    session,
    focus,
    get input() {
      return input;
    },
    destroy: () => {
      cancelAnimationFrame(markTimer);
      markKeyboardTyping(null);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onShift);
      window.visualViewport?.removeEventListener('resize', syncPrompt);
      if (pinned) {
        cancelAnimationFrame(mountTimer);
        keyboard.remove();
        document.body.classList.remove('kb-pinned');
        window.visualViewport?.removeEventListener('resize', fitViewport);
        window.removeEventListener('resize', fitViewport);
        window.removeEventListener('orientationchange', fitViewport);
      }
    },
  };
}
