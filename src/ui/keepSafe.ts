// Keeping saves on iPad and iPhone. Safari erases a site's saves after a week away unless
// the game is opened from a Home Screen icon. That icon starts with its own empty storage,
// so the dragons are carried across by copy and paste: Copy in Safari, Paste in the icon.

import { carryIn, exportCarryCode, importCarryCode } from '../save/store';
import { LATER_DAYS, keepSafeDue } from '../game/keepSafe';
import { go, isGuest, persistNow, saveData, switchRider } from './app';
import { button, h } from './dom';
import { isAppleTouch, isInstalled } from './install';
import { sfx } from './sound';

const LATER_KEY = 'kf-homescreen-later';
const FRESH_KEY = 'kf-carry-skip';
let shownThisVisit = false;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Private mode: the tip just comes back next visit. */
  }
}

/** Called by Home: opens the sheet that is due, once per visit. */
export function maybeKeepSafe(root: HTMLElement): void {
  if (shownThisVisit) return;
  // Automated checks tap through Home on iPad sizes; only check:flows asks for this sheet.
  if (navigator.webdriver && read('kf-keep-safe-check') !== '1') return;
  const due = keepSafeDue(saveData(), {
    apple: isAppleTouch(),
    installed: isInstalled(),
    guest: isGuest(),
    later: Number(read(LATER_KEY)) || 0,
    skipped: read(FRESH_KEY) === '1',
    now: Date.now(),
  });
  if (!due) return;
  shownThisVisit = true;
  if (due === 'homescreen') openHomeScreenSteps(root);
  else openPasteDragons(root);
}

const SHARE_ICON =
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';

function sheet(root: HTMLElement, label: string, ...children: (HTMLElement | null)[]): { modal: HTMLElement; close: () => void } {
  const modal = h('div', { class: 'modal-backdrop', role: 'dialog', 'aria-label': label }, h('div', { class: 'modal keep-safe' }, ...children));
  const close = (): void => modal.remove();
  root.append(modal);
  return { modal, close };
}

/** Safari, not yet on the Home Screen: Copy, Add to Home Screen, Paste. */
export function openHomeScreenSteps(root: HTMLElement = document.getElementById('app') ?? document.body): void {
  const status = h('span', { class: 'carry-status', role: 'status' });
  const box = h('textarea', { rows: 3, readonly: true, class: 'code-box', 'aria-label': 'Your dragons code', hidden: true });
  const later = (): void => {
    write(LATER_KEY, String(Date.now() + LATER_DAYS * 86400000));
    close();
  };
  const copy = async (): Promise<void> => {
    sfx.click();
    const code = exportCarryCode(saveData().profiles, saveData().activeId);
    try {
      await navigator.clipboard.writeText(code);
      status.textContent = '✓ Copied';
      copyBtn.classList.add('done');
    } catch {
      box.value = code;
      box.hidden = false;
      box.select();
      status.textContent = 'Select all and copy';
    }
  };
  const copyBtn = button('📋 Copy my dragons', () => void copy(), 'btn');
  const { modal, close } = sheet(
    root,
    'Keep your dragons safe',
    h('h2', {}, '🛡️ Keep your dragons safe'),
    h('p', { class: 'fine' }, 'Safari forgets games after a week away. A Home Screen icon keeps them.'),
    h(
      'ol',
      { class: 'carry-steps' },
      h('li', {}, h('span', { class: 'carry-num', 'aria-hidden': 'true' }, '1'), h('span', { class: 'carry-do' }, copyBtn, status)),
      h('li', {}, h('span', { class: 'carry-num', 'aria-hidden': 'true' }, '2'), h('span', { class: 'carry-do' }, 'Tap Share', h('span', { class: 'carry-icon', html: SHARE_ICON }), 'then ', h('strong', {}, 'Add to Home Screen'))),
      h('li', {}, h('span', { class: 'carry-num', 'aria-hidden': 'true' }, '3'), h('span', { class: 'carry-do' }, 'Open the new icon, tap ', h('strong', {}, 'Paste'))),
    ),
    box,
    h('div', { class: 'row' }, button('Later', later, 'btn ghost')),
  );
  modal.addEventListener('click', (e) => e.target === modal && later());
}

/** The Home Screen app's first visit: bring the dragons copied in Safari. */
export function openPasteDragons(root: HTMLElement = document.getElementById('app') ?? document.body): void {
  const msg = h('p', { class: 'fine center', role: 'status' });
  const box = h('textarea', { rows: 3, class: 'code-box', placeholder: 'Paste here', 'aria-label': 'Paste your dragons code', hidden: true });
  const bring = async (text: string): Promise<void> => {
    const riders = importCarryCode(text);
    const landed = riders.length ? carryIn(saveData(), riders) : [];
    if (!landed.length) {
      msg.textContent = 'No dragons found. Copy them again in Safari.';
      box.hidden = false;
      return;
    }
    switchRider(landed[0]);
    await persistNow();
    sfx.coin();
    close();
    const { hub } = await import('./screens/hub');
    go(hub);
  };
  const paste = async (): Promise<void> => {
    sfx.click();
    if (!box.hidden && box.value.trim()) return bring(box.value);
    try {
      return await bring(await navigator.clipboard.readText());
    } catch {
      box.hidden = false;
      box.focus();
      msg.textContent = 'Press and hold in the box, then Paste.';
    }
  };
  const fresh = (): void => {
    write(FRESH_KEY, '1');
    close();
  };
  const { close } = sheet(
    root,
    'Bring your dragons',
    h('h2', {}, '🐉 Bring your dragons'),
    h('p', { class: 'fine' }, 'Copied them in Safari? Paste them here.'),
    box,
    msg,
    h('div', { class: 'row' }, button('📋 Paste my dragons', () => void paste(), 'btn'), button('Start fresh', fresh, 'btn ghost')),
  );
}
