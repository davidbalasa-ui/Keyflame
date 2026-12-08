// Offline support: keep a copy of the game files so it plays without internet.
// Each build registers this file with a new ?v= so every deploy gets its own cache.
const CACHE = `keyflame-${new URL(self.location.href).searchParams.get('v') || 'v1'}`;

// The build (vite.config.ts) swaps in the full list of game files here, so the
// whole game is saved on install, before the player ever goes offline.
const PRECACHE = /* PRECACHE_LIST */ ['./', './index.html'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(PRECACHE.map((url) => new Request(url, { cache: 'no-cache' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Never cache ads or payment pages.
  if (/googlesyndication|doubleclick|stripe/.test(url.hostname)) return;

  if (req.mode === 'navigate') {
    // Fresh page when online, saved page when offline or when the network does not answer.
    event.respondWith(navigate(req, url));
    return;
  }
  // Game files: cached copy first, then fill the cache from the network.
  // ignoreVary: the game's scripts are fetched with an Origin header that the
  // saved copies were not, and some hosts answer with Vary: Origin.
  event.respondWith(
    caches.match(req, { ignoreVary: true }).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok && url.origin === self.location.origin) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});

// School Wi-Fi often accepts a connection and then sends nothing. A page that is saved on
// the device opens from that copy after this long instead of leaving a kid on a blank tab.
const NAVIGATE_WAIT_MS = 4000;

const savedPage = (req) => caches.match(req, { ignoreSearch: true, ignoreVary: true });

async function navigate(req, url) {
  // Skip the browser's HTTP cache so a new deploy shows up right away.
  const fresh = fetch(req, { cache: 'no-store' }).then((res) => {
    if (res.ok && !res.redirected) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(url.origin + url.pathname, copy));
    }
    return res;
  });
  const saved = await savedPage(req);
  if (saved) {
    // The network may still fail after the saved page has been shown; that is fine.
    fresh.catch(() => undefined);
    const slow = new Promise((resolve) => setTimeout(resolve, NAVIGATE_WAIT_MS, saved));
    return Promise.race([fresh, slow]).catch(() => saved);
  }
  try {
    return await fresh;
  } catch {
    // Offline and not a saved page. keyflame.org/math is saved as /math/: send it there.
    if (!url.pathname.endsWith('/') && (await caches.match(`${url.pathname}/`, { ignoreVary: true }))) return Response.redirect(`${url.pathname}/${url.search}`, 302);
    // An address inside the game's folder that is not a page: the home page's files would
    // not load from there, so show the way home instead.
    const lost = url.pathname.replace(new URL('./', self.location.href).pathname, '').includes('/') && (await caches.match('./404.html'));
    return lost || (await caches.match('./')) || Response.error();
  }
}
