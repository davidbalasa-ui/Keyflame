// Fails if the built game does not open without internet, if a deploy throws a kid out of a
// lesson, if the "page not found" page leads nowhere, or if a page lost its share tags.
// Run: npm run build && node scripts/check-offline.mjs
// OLD_DIST=some/older/build also plays through a deploy: old build open, new build arrives.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const PORT = Number(process.env.PORT ?? 4471);
const NEW = new URL('../dist/', import.meta.url).pathname;
const OLD = process.env.OLD_DIST;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain' };

/** What GitHub Pages does: folders redirect to a trailing slash, misses get 404.html. */
function answer(dir, path) {
  let file = join(dir, decodeURIComponent(path));
  if (existsSync(file) && statSync(file).isDirectory()) {
    if (!path.endsWith('/')) return { status: 301, headers: { Location: `${path}/` }, body: '' };
    file = join(file, 'index.html');
  }
  if (!existsSync(file)) return { status: 404, headers: { 'Content-Type': TYPES['.html'] }, body: readFileSync(join(dir, '404.html')) };
  return { status: 200, headers: { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }, body: readFileSync(file) };
}

let serving = NEW;
const server = createServer((req, res) => {
  const a = answer(serving, new URL(req.url, 'http://x').pathname);
  res.writeHead(a.status, a.headers).end(a.body);
});
await new Promise((r) => server.listen(PORT, r));
const ORIGIN = `http://localhost:${PORT}`;

const failures = [];
const ok = (cond, what) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}`);
  if (!cond) failures.push(what);
};
const HOME = '.hub.home, .math-home, .spell-home';
const browser = await chromium.launch();
/** A context that can reach this server only: a test build must never talk to the real services. */
async function open() {
  const ctx = await browser.newContext({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1 });
  await ctx.route((u) => u.origin !== ORIGIN && !u.hostname.endsWith('.github.io'), (r) => r.abort());
  return ctx;
}
const workerReady = (page) => page.evaluate(async () => {
  await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller) await new Promise((r) => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
});

// 1. Share tags and the basics on every page.
for (const [page, tags] of [['index.html', true], ['math/index.html', true], ['spelling/index.html', true], ['tour/index.html', true], ['privacy.html', true], ['terms.html', true], ['404.html', false]]) {
  const html = readFileSync(join(NEW, page), 'utf8');
  const need = tags ? ['og:title', 'og:description', 'og:url', 'og:image', 'twitter:card', 'rel="canonical"', 'name="description"'] : ['name="robots" content="noindex"'];
  const missing = need.filter((n) => !html.includes(n));
  ok(!missing.length, `${page}: head tags${missing.length ? ` (missing ${missing.join(', ')})` : ''}`);
}
for (const f of ['robots.txt', 'sitemap.xml', 'tour/share.jpg', 'manifest.webmanifest']) ok(existsSync(join(NEW, f)), `${f} is in the build`);

// 2. One visit with internet, then every home opens without it.
{
  const ctx = await open();
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${ORIGIN}/`);
  await page.waitForSelector(HOME);
  await workerReady(page);
  await ctx.setOffline(true);
  for (const path of ['/', '/math/', '/spelling/', '/math', '/index.html', '/privacy.html']) {
    try {
      await page.goto(`${ORIGIN}${path}`, { timeout: 15000 });
      if (path.endsWith('privacy.html')) ok((await page.title()).includes('privacy'), `offline ${path} opens`);
      else {
        await page.waitForSelector(HOME, { timeout: 10000 });
        const fonts = await page.evaluate(() => document.fonts.ready.then(() => [...document.fonts].filter((f) => f.status === 'error').length));
        ok(fonts === 0, `offline ${path} opens with its fonts`);
      }
    } catch (e) {
      ok(false, `offline ${path} opens (${String(e).split('\n')[0]})`);
    }
  }
  // A lesson plays offline: the first lesson's typing panel comes up.
  await page.goto(`${ORIGIN}/`);
  await page.click('.tile-lessons');
  await page.click('.lesson-tile >> nth=0');
  ok(await page.waitForSelector('.kb-typing', { timeout: 10000 }).then(() => true, () => false), 'offline: a lesson opens');
  await page.goto(`${ORIGIN}/no/such/page`).catch(() => undefined);
  ok(await page.locator('#home').count() === 1, 'offline: a wrong address shows the way home');
  ok(!errors.length, `offline: no script errors${errors.length ? ` (${errors[0]})` : ''}`);
  await ctx.close();
}

// 3. The "page not found" page, at the site root and under a project folder.
{
  const ctx = await open();
  const page = await ctx.newPage();
  const res = await page.goto(`${ORIGIN}/nothing/here`);
  ok(res.status() === 404 && (await page.getAttribute('#home', 'href')) === '/', '404 at the root: links go to /');
  await page.click('#math');
  ok(await page.waitForSelector(HOME).then(() => true, () => false) && new URL(page.url()).pathname === '/math/', '404: Math link opens Math');
  await page.goto(`${ORIGIN}/Spell`);
  await page.waitForURL(`${ORIGIN}/spelling/`).then(() => ok(true, '404: /Spell goes to /spelling/'), () => ok(false, '404: /Spell goes to /spelling/'));
  await page.goto(`${ORIGIN}/math/privacy.html`);
  await page.waitForURL(`${ORIGIN}/privacy.html`).then(() => ok(true, '404: /math/privacy.html goes to /privacy.html'), () => ok(false, '404: /math/privacy.html goes to /privacy.html'));
  // name.github.io/keyflame/: the same build one folder down.
  await ctx.route('https://someone.github.io/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (!path.startsWith('/keyflame/')) return route.fulfill({ status: 404, body: 'outside the site' });
    const a = answer(NEW, path.slice('/keyflame'.length));
    return route.fulfill({ status: a.status, headers: a.status === 301 ? { Location: `/keyflame${a.headers.Location}` } : a.headers, body: a.body });
  });
  await page.goto('https://someone.github.io/keyflame/nothing/here');
  ok((await page.getAttribute('#home', 'href')) === '/keyflame/', '404 under /keyflame/: links stay in the folder');
  await page.click('#home');
  ok(await page.waitForSelector(HOME, { timeout: 10000 }).then(() => true, () => false), '404 under /keyflame/: Home opens the game');
  await page.goto('https://someone.github.io/keyflame/maths');
  await page.waitForURL('https://someone.github.io/keyflame/math/', { timeout: 10000 }).then(() => ok(true, '404 under /keyflame/: /maths goes to /math/'), () => ok(false, '404 under /keyflame/: /maths goes to /math/'));
  await ctx.close();
}

// 4. A deploy while a kid is in a lesson: no reload until they are back on a home screen.
if (OLD) {
  serving = OLD;
  const ctx = await open();
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/`);
  await page.waitForSelector(HOME);
  await workerReady(page);
  // A returning kid: the page starts with the old build's worker already in charge.
  await page.reload();
  await page.waitForSelector(HOME);
  const build = () => [...document.querySelectorAll('script[type=module]')].map((x) => x.src).join(' ');
  const oldScript = await page.evaluate(build);
  await page.click('.tile-lessons');
  await page.click('.lesson-tile >> nth=0');
  await page.waitForSelector('.kb-typing');
  await page.evaluate(() => (window.__samePage = true));
  serving = NEW;
  // The old page asks for the new worker only on its next load; a second tab does that.
  const other = await ctx.newPage();
  await other.goto(`${ORIGIN}/`);
  await other.waitForSelector(HOME);
  const otherScript = await other.evaluate(build);
  ok(otherScript !== oldScript, 'deploy: a page opened after the deploy is the new build');
  await other.evaluate(() => (window.__samePage = true));
  await page.waitForTimeout(7000);
  ok(await page.evaluate(() => window.__samePage === true && !!document.querySelector('.kb-typing')), 'deploy: the kid in a lesson is not reloaded');
  ok(await other.evaluate(() => window.__samePage === true), 'deploy: the new page is not reloaded when its worker arrives');
  const versions = await other.evaluate(() => caches.keys());
  ok(versions.length === 1, `deploy: the old cache is cleared (${versions.join(', ')})`);
  // Back home: now the old page moves to the new build by itself.
  await page.click('.top-back');
  await page.click('.tab-home');
  await page.waitForFunction((old) => window.__samePage !== true && !!document.querySelector('.hub.home') && [...document.querySelectorAll('script[type=module]')].map((x) => x.src).join(' ') !== old, oldScript, { timeout: 15000 }).then(() => ok(true, 'deploy: back on Home, the old page reloads into the new build'), () => ok(false, 'deploy: back on Home, the old page reloads into the new build'));
  await ctx.close();
}

await browser.close();
server.close();
if (failures.length) {
  console.error(`\n${failures.length} problem(s):\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log('\nOffline, deploy, 404 and share tags: all good.');
