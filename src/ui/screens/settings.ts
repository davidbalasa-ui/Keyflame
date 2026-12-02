import { carryIn, exportBackupCode, importCarryCode, type Settings } from '../../save/store';
import { READING_LEVEL_LABEL, type ReadingLevel } from '../../content/facts';
import { parentGate } from './supporter';
import { applySettings, go, isGuest, persist, persistNow, playAsGuest, profile, roomForRider, saveData, switchRider } from '../app';
import { button, h } from '../dom';
import { choiceList } from '../picker';
import { canInstall, installApp, isAppleTouch, isInstalled, isOfflineReady, onInstallChange } from '../install';
import { openHomeScreenSteps, openPasteDragons } from '../keepSafe';
import { hub, topBar } from './hub';
import { openRiders } from './riders';
import { feedbackPage } from './feedbackPage';
import { withTabs } from '../tabBar';
import { chooseSimpleArt, simpleArtOn } from '../artSpeed';
import { riderLabel } from '../../game/wing';

type BoolSetting = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];

const TOGGLES: Array<[BoolSetting, string]> = [
  ['sound', 'Sound effects'],
  ['showKeyboard', 'Show the on-screen keyboard (computers)'],
  ['largeText', 'Bigger text'],
  ['dyslexiaFont', 'Easier-to-read font'],
  ['reducedMotion', 'Less motion'],
  ['relaxed', 'Relaxed lessons: no clock, mistakes don’t stop you'],
];

/** Simple dragon art for slow tablets. It belongs to the device, so every rider on it shares it. */
function simpleArtToggle(): HTMLElement {
  const box = h('input', { type: 'checkbox', checked: simpleArtOn(), onchange: () => chooseSimpleArt(box.checked) });
  return h('label', { class: 'toggle' }, box, 'Simple dragon art (for slow tablets)');
}

export const settings = (root: HTMLElement): (() => void) => {
  const p = profile();
  const code = h('textarea', { class: 'code-box', rows: 4, readonly: true, 'aria-label': 'Your backup code' });
  const copied = h('span', { class: 'fine' });

  root.append(
    topBar(() => go(hub), 'Home'),
    h(
      'main',
      { class: 'settings' },
      h('h1', {}, 'Settings'),
      h(
        'section',
        {},
        ...TOGGLES.map(([key, label]) => {
          const box = h('input', {
            type: 'checkbox',
            checked: p.settings[key],
            onchange: () => {
              p.settings[key] = box.checked;
              applySettings();
              persist();
            },
          });
          return h('label', { class: 'toggle' }, box, label);
        }),
        simpleArtToggle(),
      ),
      h(
        'section',
        {},
        h('h2', {}, 'How do you type?'),
        choiceList({
          label: 'How do you type?',
          value: p.settings.input,
          choices: [
            ['auto', 'Pick for me (a real keyboard as soon as you press one)'],
            ['keyboard', 'A real keyboard'],
            ['touch', 'Tap the game’s keyboard (phones and tablets)'],
            ['device', 'My phone or tablet’s own keyboard'],
          ],
          onChange: (v) => {
            p.settings.input = v;
            persist();
          },
        }),
        h('p', { class: 'fine' }, 'Touch typing keeps its own records, so phone races and keyboard races are fair.'),
      ),
      h(
        'section',
        {},
        h('h2', {}, 'Fun facts in races'),
        choiceList({
          label: 'Fun facts in races',
          value: p.settings.readingLevel ?? 'younger',
          choices: (['younger', 'older'] as const).map((v) => [v, READING_LEVEL_LABEL[v]] as const),
          onChange: (v: ReadingLevel) => {
            p.settings.readingLevel = v;
            persist();
          },
        }),
        h('p', { class: 'fine' }, 'Once you know every letter, races use real facts at this reading level.'),
      ),
      h(
        'section',
        {},
        h('h2', {}, 'Backup'),
        h('p', {}, isGuest() ? 'You’re playing as a guest, so your dragons last until this tab closes. Tap your picture on Home and pick Keep me to save them.' : 'Your progress is saved on this device only. Make a backup code to move it to another device, or to keep it safe if the browser is cleared.'),
        !isGuest() && isAppleTouch() && !isInstalled()
          ? h('div', {}, h('p', { class: 'fine warn' }, 'Safari clears saves after a week away. Add Keyflame to your Home Screen to keep them.'), button('🛡️ Keep my dragons safe', () => openHomeScreenSteps(root), 'btn'))
          : '',
        isAppleTouch() && isInstalled() ? h('div', { class: 'row' }, button('📋 Paste dragons from Safari', () => openPasteDragons(root), 'btn ghost')) : '',
        button('Make a backup code', () => {
          code.value = exportBackupCode(p);
          p.lastBackupAt = Date.now();
          persist();
        }),
        code,
        h(
          'div',
          { class: 'row' },
          button('Copy code', async () => {
            if (!code.value) code.value = exportBackupCode(p);
            try {
              await navigator.clipboard.writeText(code.value);
              copied.textContent = 'Copied!';
            } catch {
              code.select();
              copied.textContent = 'Select the code and copy it.';
            }
          }, 'btn ghost'),
          button('Download save file', () => {
            const blob = new Blob([exportBackupCode(p)], { type: 'text/plain' });
            const a = h('a', { href: URL.createObjectURL(blob), download: `keyflame-${p.name.replace(/\s+/g, '-').toLowerCase()}.txt` });
            a.click();
            URL.revokeObjectURL(a.href);
          }, 'btn ghost'),
          copied,
        ),
        h('div', { class: 'row' }, button('Restore from a backup', () => root.append(parentGate(() => restore(root))), 'btn ghost')),
      ),
      offlineSection(),
      h(
        'section',
        {},
        h('h2', {}, 'More'),
        h('div', { class: 'row' }, button('💬 Send an idea or bug', () => go(feedbackPage('settings', settings)), 'btn ghost'), button('⇄ Switch rider', () => openRiders(), 'btn ghost')),
      ),
      isGuest() ? null : h(
        'section',
        {},
        h('h2', {}, 'Remove this rider'),
        h('p', { class: 'fine' }, 'This deletes this rider and all their dragons from this device. Make a backup code first if you might want them back.'),
        button('Remove rider', () => {
          root.append(
            parentGate(() => {
              if (!confirm(`Remove ${riderLabel(p)} and all their dragons from this device?`)) return;
              const save = saveData();
              save.profiles = save.profiles.filter((x) => x.id !== p.id);
              playAsGuest();
              void persistNow().then(() => go(hub));
            }),
          );
        }, 'btn danger'),
      ),
    ),
  );
  return withTabs(root, 'settings');
};

/** Brings back a rider from a backup code, including codes made on the old address. */
function restore(root: HTMLElement): void {
  const input = h('textarea', { rows: 4, placeholder: 'Paste a code that starts with KF1-', class: 'code-box', 'aria-label': 'Backup code to restore' });
  const msg = h('p', { class: 'fine', role: 'status' });
  // The save file from "Download save file" holds the same code, so it can be opened here.
  const file = h('input', { type: 'file', accept: '.txt,text/plain', class: 'visually-hidden', 'aria-label': 'Save file' });
  file.addEventListener('change', () => {
    const f = file.files?.[0];
    if (f) void f.text().then((t) => ((input.value = t.trim()), (msg.textContent = '')));
  });
  const modal = h(
    'div',
    { class: 'modal-backdrop' },
    h(
      'div',
      { class: 'modal' },
      h('h2', {}, 'Restore a rider'),
      input,
      h('label', { class: 'btn ghost small file-btn' }, '📂 Open save file', file),
      msg,
      h(
        'div',
        { class: 'row' },
        button('Cancel', () => modal.remove(), 'btn ghost'),
        button('Restore', () => {
          const all = importCarryCode(input.value);
          const save = saveData();
          // Several riders at once (copied with Keep my dragons safe).
          if (all.length > 1) {
            const landed = carryIn(save, all);
            if (!landed.length) {
              msg.textContent = 'This device already has 4 riders. Remove one first.';
              return;
            }
            switchRider(landed[0]);
            go(hub);
            return;
          }
          const p = all[0];
          if (!p) {
            msg.textContent = 'That code did not work. Check that you copied all of it.';
            return;
          }
          const existing = save.profiles.findIndex((x) => x.id === p.id);
          // An older code never quietly replaces newer progress.
          const here = save.profiles[existing];
          if (here && here.totals.embersEarned > p.totals.embersEarned && !confirm(`${riderLabel(here)} has more progress on this device than this backup. Replace it with the backup?`)) return;
          if (existing >= 0) save.profiles[existing] = p;
          else if (!roomForRider()) {
            msg.textContent = 'This device already has 4 riders. Remove one first.';
            return;
          } else save.profiles.push(p);
          switchRider(p);
          go(hub);
        }),
      ),
    ),
  );
  root.append(modal);
}

function offlineSection(): HTMLElement {
  const body = h('div');
  const render = (): boolean => {
    if (!body.isConnected && body.childNodes.length) return false;
    body.replaceChildren(
      isInstalled()
        ? h('p', {}, 'Keyflame is installed on this device.')
        : canInstall()
          ? h(
              'div',
              {},
              h('p', {}, 'Install Keyflame to open it like any other app on this computer, from the Start menu or the dock.'),
              button('Install Keyflame', () => void installApp()),
            )
          : isAppleTouch()
            ? h('p', {}, 'On iPad or iPhone: tap Keep my dragons safe in Backup, then open Keyflame from its Home Screen icon.')
            : h('p', { class: 'fine' }, 'To install it like an app: in Chrome or Edge, click the install icon at the right end of the address bar. In Safari on a Mac, choose File, then Add to Dock.'),
      h(
        'p',
        { class: 'fine' },
        isOfflineReady() ? 'The whole game is saved on this device, so it plays without internet.' : 'Saving the game for offline play…',
      ),
    );
    return true;
  };
  render();
  onInstallChange(render);
  return h('section', {}, h('h2', {}, 'Play offline'), body);
}
