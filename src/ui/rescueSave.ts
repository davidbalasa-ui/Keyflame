import { MAX_PROFILES, rescuedSaves, type Profile } from '../save/store';
import { persistNow, saveData } from './app';
import { button, h } from './dom';
import { riderLabel } from '../game/wing';

/**
 * A Settings section for grown-ups: riders from a save Keyflame set aside (one it could not
 * read fully, or one that was about to be written over), each with a button to bring it back.
 * Null when nothing is set aside or every rider in it is already here with as much progress.
 * `gate` is the grown-up check to pass first; `done` runs after a rider is back.
 */
export function recoverSection(gate: (then: () => void) => void, done: () => void): HTMLElement | null {
  const save = saveData();
  const progress = (p: Profile): number => p.totals.embersEarned + p.dragons.length;
  const seen = new Set<string>();
  const rows = rescuedSaves().flatMap(({ at, riders }) =>
    riders
      .filter((p) => {
        const here = save.profiles.find((x) => x.id === p.id);
        if (seen.has(p.id) || p.demo || (here && progress(here) >= progress(p))) return false;
        if (!here && save.profiles.length >= MAX_PROFILES) return false;
        seen.add(p.id);
        return true;
      })
      .map((p) =>
        h(
          'div',
          { class: 'row' },
          button(`Bring back ${riderLabel(p)} (${p.dragons.length} dragons, saved ${new Date(at).toLocaleDateString()})`, () =>
            gate(() => {
              const i = save.profiles.findIndex((x) => x.id === p.id);
              if (i >= 0) save.profiles[i] = p;
              else save.profiles.push(p);
              void persistNow().then(done);
            }),
          'btn ghost'),
        ),
      ),
  );
  if (!rows.length) return null;
  return h('section', {}, h('h2', {}, 'Recover an older save'), h('p', { class: 'fine' }, 'Keyflame set a save aside on this device. A rider brought back replaces the same rider here.'), ...rows);
}
