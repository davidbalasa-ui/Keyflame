// The class race on the projector: every racer's dragon flies in its own lane, with a 3-2-1
// countdown and a podium for the first three. It only draws what the teacher's Live tab
// already knows (see `watchRace`), so nothing new goes over the network, and the names come
// from the teacher's own list on this device.

import { bigScreenGrid, type Member, type RaceStart } from '../game/classroom';
import { button, h } from './dom';
import { sfx } from './sound';

/** One race as the teacher's device sees it. */
export interface RaceView {
  race: RaceStart;
  /** `performance.now()` when the race was called: the countdown runs from here. */
  startedAt: number;
  member(id: string): Member | undefined;
  /** 0 to 1 along the course, now. */
  progress(id: string, now: number): number;
  /** Riders over the line, first one first. */
  finishers(): Array<{ id: string; wpm: number }>;
  left(id: string): boolean;
  over(): boolean;
}

export interface BigScreenOpts {
  /** Who would fly if a race started now. */
  racers(): Member[];
  current(): RaceView | null;
  nameOf(m: Member): string;
  art(m: Member, cls: string): HTMLElement;
  /** Starts a race for everyone, the same as the button on the Live tab. */
  start(): void;
  onChange(cb: () => void): () => void;
  closed(): void;
}

/** The kids' own countdown: "3", then a step every 900 ms to "Fly!". */
const COUNT_STEP_MS = 900;
const MEDALS = ['🥇', '🥈', '🥉'];
const calm = (): boolean => document.body.classList.contains('reduced-motion');

type FsDoc = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => void };

/** Opens the big screen and returns the function that closes it. */
export function openBigScreen(o: BigScreenOpts): () => void {
  const status = h('span', { class: 'bs-status', role: 'status' });
  const startBtn = button('🏁 Start race', () => o.start(), 'btn bs-start');
  const closeBtn = button('Close', () => close(), 'btn ghost bs-close');
  const lanes = h('ol', { class: 'bs-lanes' });
  const count = h('div', { class: 'bs-count', 'aria-hidden': 'true' });
  const podium = h('div', { class: 'bs-podium', hidden: true });
  const stage = h('div', { class: 'bs-stage' }, lanes, count, podium);
  const el = h(
    'div',
    { class: 'bigscreen', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Class race on the big screen' },
    h('header', { class: 'bs-head' }, h('h2', {}, '🐉 Class race'), status, startBtn, closeBtn),
    stage,
  );

  interface Lane { run: HTMLElement; tag: HTMLElement; li: HTMLElement }
  let rows = new Map<string, Lane>();
  let shown: RaceView | null = null;
  /** The race whose podium is up (or was closed), so it shows once. */
  let cheered: RaceView | null = null;
  let lastCount = '';
  let lobbyKey = '';

  const fit = (): void => {
    const n = rows.size;
    const g = bigScreenGrid(n);
    const lh = Math.max(18, Math.min(120, Math.floor((lanes.clientHeight - (g.rows - 1) * 2) / g.rows)));
    lanes.style.setProperty('--cols', String(g.cols));
    lanes.style.setProperty('--rows', String(g.rows));
    lanes.style.setProperty('--lh', `${lh}px`);
  };

  const build = (members: Array<Member | undefined>, ids: string[]): void => {
    rows = new Map();
    lanes.replaceChildren(
      ...ids.map((id, i) => {
        const m = members[i];
        const tag = h('span', { class: 'bs-tag' });
        const run = h('span', { class: 'bs-run' }, tag, m ? o.art(m, 'bs-art') : null);
        const li = h('li', { class: 'bs-lane' }, h('span', { class: 'bs-name' }, m ? o.nameOf(m) : 'Classmate'), h('span', { class: 'bs-track' }, run));
        rows.set(id, { run, tag, li });
        return li;
      }),
    );
    fit();
  };

  const lobby = (): void => {
    const racers = o.racers();
    const key = racers.map((m) => `${m.id}:${o.nameOf(m)}`).join('|');
    startBtn.hidden = false;
    startBtn.disabled = racers.length < 1;
    status.textContent = racers.length === 0 ? 'Waiting for riders…' : racers.length === 1 ? '1 rider ready' : `${racers.length} riders ready`;
    lanes.classList.toggle('empty', racers.length === 0);
    if (key === lobbyKey && lanes.childElementCount === racers.length) return;
    lobbyKey = key;
    build(racers, racers.map((m) => m.id));
  };

  const showPodium = (v: RaceView): void => {
    cheered = v;
    const top = v.finishers().slice(0, 3);
    const step = (i: number): HTMLElement | null => {
      const f = top[i];
      const m = f && v.member(f.id);
      if (!f) return null;
      return h(
        'li',
        { class: `bs-step place-${i + 1}` },
        m ? o.art(m, 'bs-step-art') : null,
        h('strong', { class: 'bs-step-name' }, m ? o.nameOf(m) : 'Classmate'),
        h('span', { class: 'bs-step-wpm' }, `${Math.round(f.wpm)} WPM`),
        h('span', { class: 'bs-block' }, MEDALS[i]),
      );
    };
    const again = button('🏁 Race again', () => {
      podium.hidden = true;
      o.start();
    }, 'btn bs-again');
    again.disabled = o.racers().length < 1;
    podium.replaceChildren(
      h('h3', {}, top.length ? 'Great flying, everyone!' : 'Race over'),
      // Second, first, third: the winner stands in the middle.
      top.length ? h('ol', { class: 'bs-steps' }, step(1), step(0), step(2)) : h('p', {}, 'Nobody crossed the line this time.'),
      h('div', { class: 'bs-actions' }, again, button('Close', () => close(), 'btn ghost')),
    );
    podium.hidden = false;
    status.textContent = 'Race finished';
    if (top.length) {
      sfx.fanfare();
      sfx.cheer();
    }
    again.focus();
  };

  const tick = (): void => {
    const v = o.current();
    const now = performance.now();
    if (v && v !== shown && !v.over()) {
      // A new race: fresh lanes, everyone back on the start line.
      shown = v;
      lobbyKey = '';
      podium.hidden = true;
      lanes.classList.remove('empty');
      build(v.race.racers.map((id) => v.member(id)), v.race.racers);
    }
    if (!shown || (shown.over() && cheered === shown && podium.hidden)) {
      // Between races: whoever is here lines up.
      if (shown) shown = null;
      count.textContent = lastCount = '';
      lobby();
      return;
    }
    startBtn.hidden = true;
    const since = now - shown.startedAt;
    const n = since < COUNT_STEP_MS * 3 ? String(3 - Math.floor(since / COUNT_STEP_MS)) : since < COUNT_STEP_MS * 3 + 700 ? 'Fly!' : '';
    if (n !== lastCount) {
      lastCount = n;
      count.textContent = n;
      if (n === 'Fly!') sfx.fly();
      else if (n) sfx.count();
    }
    const done = shown.finishers();
    const place = new Map(done.map((f, i) => [f.id, i]));
    for (const [id, r] of rows) {
      const p = shown.progress(id, now);
      r.run.style.transform = `translateX(${(p * 100).toFixed(1)}%)`;
      const at = place.get(id);
      const tag = at !== undefined ? MEDALS[at] ?? '🏁' : shown.left(id) ? 'Left' : '';
      if (r.tag.textContent !== tag) r.tag.textContent = tag;
      r.li.classList.toggle('done', at !== undefined);
    }
    if (!shown.over()) status.textContent = n && n !== 'Fly!' ? 'Get ready…' : `${done.length} of ${rows.size} finished`;
    else if (cheered !== shown) showPodium(shown);
  };

  // Four looks a second is plenty: each move glides (transform only) until the next one.
  const timer = window.setInterval(tick, 250);
  const offChange = o.onChange(() => !shown && lobby());
  const onResize = (): void => fit();
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') return close();
    if (e.key !== 'Tab') return;
    // Keep the keyboard inside the big screen while it is up.
    const stops = [...el.querySelectorAll<HTMLButtonElement>('button:not([disabled])')].filter((b) => b.offsetParent !== null);
    if (!stops.length) return;
    const first = stops[0];
    const last = stops[stops.length - 1];
    const here = document.activeElement;
    if (e.shiftKey && (here === first || !el.contains(here))) (e.preventDefault(), last.focus());
    else if (!e.shiftKey && (here === last || !el.contains(here))) (e.preventDefault(), first.focus());
  };
  const before = document.activeElement as HTMLElement | null;
  let closed = false;
  const fsDoc = document as FsDoc;
  function close(): void {
    if (closed) return;
    closed = true;
    clearInterval(timer);
    offChange();
    window.removeEventListener('resize', onResize);
    document.removeEventListener('keydown', onKey, true);
    try {
      if ((fsDoc.fullscreenElement ?? fsDoc.webkitFullscreenElement) === el) void (fsDoc.exitFullscreen ? fsDoc.exitFullscreen().catch(() => undefined) : fsDoc.webkitExitFullscreen?.());
    } catch {
      // Already out of full screen.
    }
    el.remove();
    o.closed();
    if (before?.isConnected) before.focus();
  }

  el.classList.toggle('calm', calm());
  document.body.append(el);
  window.addEventListener('resize', onResize);
  document.addEventListener('fullscreenchange', onResize);
  document.addEventListener('keydown', onKey, true);
  // Real full screen where the browser has it (not iPad Safari): the overlay already fills the page.
  try {
    const fs = el as FsEl;
    if (fs.requestFullscreen) void fs.requestFullscreen().catch(() => undefined);
    else fs.webkitRequestFullscreen?.();
  } catch {
    // The fixed overlay is enough.
  }
  tick();
  (startBtn.hidden || startBtn.disabled ? closeBtn : startBtn).focus();
  return close;
}
