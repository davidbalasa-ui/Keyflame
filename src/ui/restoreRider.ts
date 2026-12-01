// "Restore here": a grown-up brings a wing rider's progress back onto this device after a
// browser cleared it. The wing's history (lessons, races, checks; numbers only) is replayed
// into a rider here, who then rides as that badge again. Opened from the grown-up's rider
// sheet, which is already behind the wing password, so it needs no further gate.

import type { ActivityRow, TeacherClass } from '../net/classApi';
import { joinBadge } from '../net/classApi';
import { badgeWord, wordIndex } from '../game/badgeWord';
import { alreadyRestored, rebuildFromHistory } from '../game/rebuild';
import { riderLabel } from '../game/wing';
import { createProfile, type Profile } from '../save/store';
import { go, persistNow, randomRiderName, roomForRider, saveData, switchRider } from './app';
import { seatFor, setRiderSeat } from './classTrack';
import { button, h } from './dom';
import { sfx } from './sound';
import { riderAvatar } from './screens/riders';
import { nest } from './screens/nest';

/** Asks which rider gets the progress (or uses the one already riding the badge), then restores. */
export function openRestore(t: TeacherClass, badge: number, name: string | undefined, rows: ActivityRow[], root: HTMLElement = document.getElementById('app') ?? document.body): void {
  const riders = saveData().profiles;
  const seated = riders.find((p) => p.classCode === t.code && p.classBadge === badge);
  const close = (): void => modal.remove();
  const msg = h('p', { class: 'fine center', role: 'status' });
  const pick = (p: Profile | null): void => void restoreInto(t, badge, name, rows, p, msg).then((ok) => ok && (close(), go(nest)));
  const chip = (label: string, art: HTMLElement, onPick: () => void, extra = ''): HTMLElement =>
    button(h('span', { class: 'rider-chip-in' }, art, h('span', {}, label)), () => (sfx.click(), onPick()), `rider-chip${extra}`);
  const who = name || `Badge ${badge}`;
  const modal = h(
    'div',
    { class: 'modal-backdrop', role: 'dialog', 'aria-label': `Restore ${who}` },
    h(
      'div',
      { class: 'modal riders-sheet restore-sheet' },
      h('h2', {}, `↺ Restore ${who}`),
      seated
        ? h('div', { class: 'rider-chips' }, chip(riderLabel(seated), riderAvatar(seated, 'rider-chip-art'), () => pick(seated)))
        : h(
            'div',
            { class: 'rider-chips' },
            ...riders.map((p) => chip(riderLabel(p), riderAvatar(p, 'rider-chip-art'), () => pick(p))),
            roomForRider() ? chip('New rider', h('span', { class: 'rider-chip-plus', 'aria-hidden': 'true' }, '+'), () => pick(null), ' new') : null,
          ),
      h('p', { class: 'fine center' }, `Lessons, races, embers and eggs come back from #${badge}’s history.`),
      msg,
      h('div', { class: 'row' }, button('Cancel', close, 'btn ghost')),
    ),
  );
  modal.addEventListener('click', (e) => e.target === modal && close());
  root.append(modal);
}

/** Restores into `target` (null: a new rider). Resolves true when done. */
async function restoreInto(t: TeacherClass, badge: number, name: string | undefined, rows: ActivityRow[], target: Profile | null, msg: HTMLElement): Promise<boolean> {
  if (target && alreadyRestored(target, t.code, badge)) {
    msg.textContent = 'Already restored.';
    return false;
  }
  const p = target ?? createProfile(randomRiderName());
  const word = badgeWord(t.key, badge);
  if (p.classCode !== t.code || p.classBadge !== badge) {
    // This device (and rider) joins the badge, so new results keep going to the wing.
    msg.textContent = 'Finding your wing…';
    let status: string;
    try {
      status = await joinBadge(seatFor(p, t.code, badge), wordIndex(word));
    } catch {
      status = 'offline';
    }
    if (status !== 'ok') {
      msg.textContent = status === 'offline' ? 'Can’t reach your wing. Check the Wi-Fi.' : 'Can’t restore this badge right now. Try again soon.';
      return false;
    }
    setRiderSeat(p, t.code, badge, word);
  }
  if (name) p.wingName = name;
  rebuildFromHistory(p, rows, t.code, badge);
  if (!target) saveData().profiles.push(p);
  switchRider(p);
  await persistNow();
  sfx.coin();
  return true;
}
