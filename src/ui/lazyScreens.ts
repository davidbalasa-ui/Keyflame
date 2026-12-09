// Math and Spelling load when a kid opens them, so a first visit to Home doesn't download the
// math skill catalog, its stories or the spelling word lists. The service worker precaches the
// chunks, so both still open offline; main.ts reloads once if a chunk is missing after a deploy.

import { h } from './dom';

type Screen = (root: HTMLElement) => (() => void) | void;

/** Shows a small loading line at once, then the real screen as soon as its code is in. */
export function lazyScreen(load: () => Promise<Screen>, label: string, theme = ''): Screen {
  let ready: Screen | null = null;
  return (root) => {
    if (ready) return ready(root);
    let gone = false;
    let dispose: (() => void) | void;
    if (theme) document.body.classList.add(theme);
    const wait = h('main', { class: 'loading lazy-loading', role: 'status' }, `${label}…`);
    root.append(wait);
    const open = (s: Screen): void => {
      ready = s;
      if (gone) return;
      if (theme) document.body.classList.remove(theme);
      wait.remove();
      dispose = s(root);
    };
    load().then(open, () => {
      // Offline with nothing cached, or a deploy swapped the files: say so with a way out.
      if (gone) return;
      wait.replaceChildren(
        h('p', {}, 'This part needs the internet once.'),
        h('button', { type: 'button', class: 'btn', onclick: () => location.reload() }, 'Try again'),
      );
    });
    return () => {
      gone = true;
      if (theme) document.body.classList.remove(theme);
      dispose?.();
    };
  };
}

export const mathHome = lazyScreen(() => import('./screens/math').then((m) => m.mathHome), 'Math', 'theme-math');
export const spellingHome = lazyScreen(() => import('./screens/spelling').then((m) => m.spellingHome), 'Spelling', 'theme-spelling');
