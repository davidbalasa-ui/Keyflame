// Fonts ship with the game so it looks the same offline.
import '@fontsource/fredoka/latin-400.css';
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import '@fontsource/atkinson-hyperlegible/latin-400.css';
import '@fontsource/atkinson-hyperlegible/latin-700.css';
import './styles.css';
import { go, profile, startApp } from './ui/app';
import { checkClassCheer } from './ui/classGoalBar';
import { flushClassOutbox } from './ui/classTrack';
import { watchInstall } from './ui/install';
import { hub } from './ui/screens/hub';
import { wingScreen } from './ui/screens/wing';
import { JOIN_PARAM, joinFromUrl, type WingSeat } from './game/wing';
import { startArtSpeed } from './ui/artSpeed';
import { countVisit, watchUsage } from './ui/usage';
import { mathHome } from './ui/screens/math';
import { spellingHome } from './ui/screens/spelling';
import { startZoomLock } from './ui/zoomLock';

startZoomLock();
watchInstall();
startArtSpeed();
// Ask the browser to keep saves through storage clean-ups. Safari can otherwise
// clear a site's storage after days without a visit, which would wipe a class's progress.
void navigator.storage?.persist?.().catch(() => false);
// A badge's QR code opens keyflame.org/#join=CODE-BADGE-WORD (older cards: ?join=CODE-BADGE):
// join that wing straight away, then wipe it from the address bar and history.
// Everyone else lands on the home screen and plays.
/** Reads a join from the address and wipes it from the address bar and history. */
function takeJoin(): WingSeat | null {
  const url = new URL(location.href);
  const join = joinFromUrl(url);
  if (url.searchParams.has(JOIN_PARAM) || url.hash.includes(`${JOIN_PARAM}=`)) {
    url.searchParams.delete(JOIN_PARAM);
    url.hash = '';
    history.replaceState(null, '', url.toString());
  }
  return join;
}
const join = takeJoin();
// A card scanned while Keyflame is already open in this tab only changes the # part.
// One scanned while the game is still starting waits until it's up.
let started = false;
const joinFromHash = (): void => {
  if (!started) return;
  const next = takeJoin();
  if (next) go(wingScreen({ join: next }));
};
window.addEventListener('hashchange', joinFromHash);
// keyflame.org/math and /spelling are the same game opening on another home (data-start on <body>).
const start = document.body.dataset.start;
const home = start === 'math' ? mathHome : start === 'spelling' ? spellingHome : hub;
const app = document.getElementById('app')!;
/** If the game cannot start, say so and offer a way on, instead of "Warming up" for ever. */
const startFailed = (): void => {
  const again = document.createElement('button');
  again.className = 'btn';
  again.textContent = 'Try again';
  again.onclick = () => location.reload();
  const note = document.createElement('p');
  note.className = 'loading';
  note.textContent = 'The dragons did not wake up. ';
  app.replaceChildren(note, again);
};
void startApp(app, join ? wingScreen({ join }) : home).then(() => {
  started = true;
  joinFromHash();
  // Results from a visit without Wi-Fi reach the class now.
  void flushClassOutbox();
  // One cheer if the class reached its goal for the week since this rider last opened the game.
  window.setTimeout(() => checkClassCheer(profile()), 1200);
  // Anonymous daily totals only: no cookies, names or ids.
  countVisit();
  watchUsage();
}, startFailed);

// A page left open through a deploy asks for a part of the game (say, the class review) that
// only the old build had: load the new build once instead of leaving a button that does nothing.
window.addEventListener('vite:preloadError', (event) => {
  try {
    if (sessionStorage.getItem('keyflame-part-missing')) return;
    sessionStorage.setItem('keyflame-part-missing', '1');
  } catch {
    return;
  }
  event.preventDefault();
  location.reload();
});

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  // When a newer version's worker takes over, reload once so players never keep
  // playing an old build. The first install (no previous worker) doesn't reload, and
  // neither does a page that is this version already: pages come fresh from the network,
  // so after a deploy the page is new before its worker is, and a reload then would only
  // throw a kid out of the lesson or race they had just started.
  const hadWorker = !!navigator.serviceWorker.controller;
  let reloaded = false;
  const sameBuild = (): boolean => {
    try {
      return new URL(navigator.serviceWorker.controller?.scriptURL ?? '').searchParams.get('v') === __BUILD_ID__;
    } catch {
      return false;
    }
  };
  /** True on a home screen, where a reload costs nothing. */
  const atRest = (): boolean => !started || !!document.querySelector('.hub.home, .math-home, .spell-home') || document.hidden;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadWorker || reloaded || sameBuild()) return;
    reloaded = true;
    // An old page (another tab brought the update): wait for a quiet moment, never mid-round.
    const reloadAtRest = (): void => (atRest() ? location.reload() : void setTimeout(reloadAtRest, 2000));
    reloadAtRest();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${document.body.dataset.root ?? './'}sw.js?v=${__BUILD_ID__}`)
      .then((reg) => reg.update())
      .catch(() => undefined);
  });
}
