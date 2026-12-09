// Who's playing: the riders saved on this device and this visit's guest. Tapping one swaps
// whose nest and dragons are showing. Joining a class or family happens on the wing page.

import { dragonSvg, eggSvg, stageFor } from '../../game/dragons';
import { activeDragon } from '../../game/progress';
import { riderLabel } from '../../game/wing';
import { NAME_ADJECTIVES, NAME_NOUNS, type Profile } from '../../save/store';
import { answerKeep, go, guestCameBack, isGuest, keepGuest, keepUnanswered, startFreshGuest, playAsGuest, profile, roomForRider, saveData, switchRider } from '../app';
import { button, h, svg } from '../dom';
import { diceButton, randomOf, wordPicker } from '../picker';
import { sfx } from '../sound';
import { hub } from './hub';

export function riderAvatar(p: Profile, cls: string): HTMLElement {
  const d = activeDragon(p);
  if (d) return svg(dragonSvg(d.tribe, d.palette, stageFor(d.xp), '', d.skin, d.marking, d.stars), cls);
  return svg(eggSvg(p.nest?.tribe ?? 'emberback', 0, p.nest?.seed ?? 1), `${cls} egg`);
}

/** A sheet over the current screen with every rider on this device, plus the guest. */
export function openRiders(root: HTMLElement = document.getElementById('app') ?? document.body): void {
  const me = profile();
  const guest = isGuest();
  const close = (): void => modal.remove();
  const chip = (label: string, art: HTMLElement, on: boolean, pick: () => void, extra = ''): HTMLElement =>
    button(h('span', { class: 'rider-chip-in' }, art, h('span', {}, label)), () => (sfx.click(), pick()), `rider-chip${on ? ' on' : ''}${extra}`, { 'aria-pressed': on ? 'true' : 'false' });
  const ride = (fn: () => void): void => {
    fn();
    close();
    go(hub);
  };
  const modal = h(
    'div',
    { class: 'modal-backdrop', role: 'dialog', 'aria-label': 'Who’s playing?' },
    h(
      'div',
      { class: 'modal riders-sheet' },
      h('h2', {}, 'Who’s playing?'),
      h(
        'div',
        { class: 'rider-chips' },
        ...saveData().profiles.map((r) => chip(riderLabel(r), riderAvatar(r, 'rider-chip-art'), r.id === me.id, () => ride(() => switchRider(r)))),
        chip(guest ? `${me.name} (guest)` : 'Guest', guest ? riderAvatar(me, 'rider-chip-art') : h('span', { class: 'rider-chip-plus', 'aria-hidden': 'true' }, '👋'), guest, () => ride(() => playAsGuest())),
        guest && roomForRider() ? chip('Keep me', h('span', { class: 'rider-chip-plus', 'aria-hidden': 'true' }, '+'), false, () => (close(), keepPicker(root)), ' new') : null,
      ),
      guest && !roomForRider() ? h('p', { class: 'fine center' }, 'This device has 4 riders, the most it can keep. A grown-up can remove one in Settings.') : null,
      h('div', { class: 'row' }, button('Close', close, 'btn ghost')),
    ),
  );
  modal.addEventListener('click', (e) => e.target === modal && close());
  root.append(modal);
}

/**
 * Offers a guest the Keep me sheet right after a hatch. The dragon is already kept on this
 * device; this is where the guest picks a rider name. One tap on "Not now" puts it away.
 * Does nothing for saved riders or on a full device.
 */
export function offerKeepAfterHatch(dragonName: string, after: () => void): void {
  if (!isGuest() || !roomForRider()) return;
  keepPicker(document.getElementById('app') ?? document.body, { title: `Keep ${dragonName}?`, note: 'Pick your rider name to save your dragons here.', back: 'Not now', after });
}

/**
 * Home asks again while the question is still open: the sheet was lost to a reload, or the
 * guest's dragon was waiting on the device from an earlier visit (then whoever is here now
 * can also say it isn't theirs and start fresh).
 */
export function offerKeepOnHome(root: HTMLElement): void {
  if (!keepUnanswered() || root.querySelector('.keep-sheet')) return;
  const d = activeDragon(profile()) ?? profile().dragons[0];
  keepPicker(root, { title: `Keep ${d.name}?`, note: 'Pick your rider name to save your dragons here.', back: 'Not now', notMine: guestCameBack() });
}

/** Saves the guest as a rider on this device, with a name from preset words. */
function keepPicker(root: HTMLElement, opts: { title?: string; note?: string; back?: string; after?: () => void; notMine?: boolean } = {}): void {
  // Names come from preset parts so kids never type personal information.
  const [a0, n0] = profile().name.split(' ');
  let adj = NAME_ADJECTIVES.includes(a0) ? a0 : randomOf(NAME_ADJECTIVES);
  let noun = NAME_NOUNS.includes(n0) ? n0 : randomOf(NAME_NOUNS);
  const preview = h('div', { class: 'name-preview', 'aria-live': 'polite' });
  const update = (): void => {
    preview.textContent = `${adj} ${noun}`;
  };
  const first = wordPicker({ words: NAME_ADJECTIVES, value: adj, label: 'First word', onChange: (v) => ((adj = v), update()), preview: (v) => `${v} ${noun}` });
  const second = wordPicker({ words: NAME_NOUNS, value: noun, label: 'Second word', onChange: (v) => ((noun = v), update()), preview: (v) => `${adj} ${v}` });
  const dice = diceButton(() => {
    first.set(randomOf(NAME_ADJECTIVES.filter((w) => w !== adj)));
    second.set(randomOf(NAME_NOUNS.filter((w) => w !== noun)));
  });
  update();
  const modal = h(
    'div',
    { class: 'modal-backdrop', role: 'dialog', 'aria-label': opts.title ?? 'Keep your dragons here' },
    h(
      'div',
      { class: 'modal keep-sheet' },
      riderAvatar(profile(), 'modal-egg'),
      h('h2', {}, opts.title ?? 'Keep your dragons here'),
      opts.note ? h('p', { class: 'fine center' }, opts.note) : null,
      preview,
      // Stacked like the dragon name picker: side by side, the outer arrows fell off a phone.
      h('div', { class: 'name-pickers' }, h('div', { class: 'name-rows' }, first.el, second.el)),
      h('div', { class: 'name-dice' }, dice, h('span', { class: 'fine' }, 'Surprise me')),
      h(
        'div',
        { class: 'row' },
        button(opts.back ?? 'Back', () => (answerKeep(), modal.remove()), 'btn ghost'),
        button('Keep me', () => {
          if (keepGuest(`${adj} ${noun}`)) {
            sfx.coin();
            modal.remove();
            if (opts.after) opts.after();
            else go(hub);
          }
        }),
      ),
      opts.notMine
        ? button('Not my dragon', () => {
            startFreshGuest();
            modal.remove();
            go(hub);
          }, 'btn ghost small keep-not-mine')
        : null,
    ),
  );
  root.append(modal);
}
