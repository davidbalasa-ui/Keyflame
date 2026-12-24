// Fails if any screen scrolls sideways on a phone or tablet. Every screen should fit the
// width; only vertical scrolling is allowed. On tablets it also checks that pressing a real
// key (an iPad in a keyboard case) puts the tap keyboard away.
// Run: npm run build && npm run check:overflow   (needs Playwright with Chromium installed)
// BROWSER=webkit uses Safari's engine instead (npx playwright install webkit).
// SHOTS=some/folder saves a screenshot of every screen at every size.
// No emulator shows the iPad's own on-screen keyboard; that still needs a real iPad.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require('playwright');
} catch {
  console.error('Playwright is not installed. Install it with: npm i -D playwright && npx playwright install chromium');
  process.exit(2);
}

const PORT = Number(process.env.PORT || 4179);
const URL = `http://localhost:${PORT}/`;
// Phones, then iPads (mini, 10.2", Air 11", Pro 12.9") held upright and sideways.
const SIZES = [
  { name: 'phone 320', width: 320, height: 740 },
  { name: 'phone 360', width: 360, height: 740 },
  { name: 'phone 412', width: 412, height: 740 },
  ...[
    ['iPad mini', 744, 1133],
    ['iPad 10.2', 810, 1080],
    ['iPad Air', 820, 1180],
    ['iPad Pro 12.9', 1024, 1366],
  ].flatMap(([name, w, h]) => [
    { name: `${name} upright`, width: w, height: h, tablet: true },
    { name: `${name} sideways`, width: h, height: w, tablet: true },
  ]),
  // Computers: a school laptop and a full HD screen, with a mouse instead of touch.
  { name: 'PC 1366', width: 1366, height: 768, pc: true },
  { name: 'PC 1920', width: 1920, height: 1080, pc: true },
  // Laptops with the browser's tab and bookmark bars showing: races and lessons must fit, keyboard and all.
  { name: 'PC 1366 browser', width: 1366, height: 625, pc: true, fit: true },
  { name: 'PC 1280 browser', width: 1280, height: 600, pc: true, fit: true },
  // The same laptop with Windows display scaling at 125% and 150%, and both sides of 800px tall.
  { name: 'PC 125%', width: 1093, height: 500, pc: true, fit: true },
  { name: 'PC 150%', width: 911, height: 417, pc: true, fit: true },
  { name: 'PC 800 tall', width: 1366, height: 800, pc: true, fit: true },
  { name: 'PC 801 tall', width: 1366, height: 801, pc: true, fit: true },
];
// ONLY=text runs just the sizes whose name contains it (for example ONLY=PC).
if (process.env.ONLY) SIZES.splice(0, SIZES.length, ...SIZES.filter((s) => s.name.includes(process.env.ONLY)));
const ENGINE = process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium';
const SHOTS = process.env.SHOTS;
if (SHOTS) (await import('node:fs')).mkdirSync(SHOTS, { recursive: true });

// Each step opens one screen from the hub by clicking what a player would click.
// GATE answers the grown-up question.
const GATE = 'GATE';
async function answerGate(page) {
  await page.fill('.gate-input', '1985');
  await page.locator('.modal').getByRole('button', { name: 'Continue' }).click();
}
const SCREENS = [
  ['hub', []],
  ['settings', ['.tab-settings']],
  ['progress', ['.tab-progress']],
  ['achievements', ['.tab-progress', '.ach-link']],
  ['ideas', ['.tab-settings', 'text=Send an idea or bug']],
  ['grown-ups', ['.tab-grownups', GATE]],
  ['family', ['.tab-grownups', GATE, '.gu-family']],
  ['supporter', ['.tab-grownups', GATE, '.gu-support']],
  ['season', ['.season-btn']],
  ['lessons', ['.tile-lessons']],
  ['lesson', ['.tile-lessons', '.lesson-tile >> nth=0']],
  ['race map', ['.tile-race']],
  ['race', ['.tile-race', '.course-card >> nth=0']],
  ['class join', ['.class-chip']],
  ['nest', ['.tab-dragon']],
  ['codex', ['.tab-dragon', '.seg >> nth=1']],
  ['math', ['.chip-math']],
  ['math round', ['.chip-math', '.drill-go']],
  ['spelling', ['.chip-spell']],
  ['spelling round', ['.chip-spell', '.drill-go']],
  ['spelling my test', ['.chip-spell', '.rt-test-btn']],
  ['spelling tricky words', ['.chip-spell', '.rt-tricky-btn']],
  ['math skills', ['.chip-math', '.grade-tab >> nth=5']],
  ['skill practice round', ['.chip-math', '.grade-tab >> nth=5', '.skill-tile >> nth=1', '.pick-practice']],
  ['meteor round', ['.chip-math', '.grade-tab >> nth=3', '.skill-tile >> nth=0', '.pick-meteor']],
];

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
const stop = () => server.kill();
process.on('exit', stop);
for (let i = 0; i < 50; i++) {
  try {
    await fetch(URL);
    break;
  } catch {
    await new Promise((r) => setTimeout(r, 200));
  }
}

const overflow = (page) =>
  page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const wide = [...document.querySelectorAll('body *')]
      .filter((el) => el.getBoundingClientRect().right > vw + 1 && getComputedStyle(el).position !== 'fixed')
      .filter((el) => !el.closest('.track, .tbl'))
      .slice(0, 3)
      .map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`);
    return { scrollW: document.documentElement.scrollWidth, vw, wide };
  });

// If the browser dies (WebKit can crash a page), say which size and screen it was on.
let at = 'starting';
process.on('uncaughtException', (e) => {
  console.error(`check:overflow crashed at ${at}: ${String(e.message).split('\n')[0]}`);
  process.exit(1);
});
const browser = await playwright[ENGINE].launch();
const failures = [];
const slow = [];
for (const size of SIZES) {
  const { width, height } = size;
  const label = `${size.name} (${width}x${height})`;
  if (process.env.CI) console.log(`checking ${label}`);
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: !size.pc, isMobile: !size.pc && ENGINE !== 'firefox', deviceScaleFactor: size.pc ? 1 : 2 });
  const page = await ctx.newPage();
  await page.goto(URL);
  const check = async (name) => {
    at = `${label} ${name}`;
    const o = await overflow(page);
    if (o.scrollW > o.vw) failures.push(`${label} ${name}: page is ${o.scrollW}px wide (${o.wide.join(', ') || 'unknown element'})`);
    if (name === 'hub') {
      // The home screen fits one screen: nothing may be cut off below the tab bar.
      const cut = await page.evaluate(() => {
        const bottom = document.querySelector('.tab-bar')?.getBoundingClientRect().bottom ?? 0;
        const tooTall = [...document.querySelectorAll('.home-top, .hub.home > *, .tab-bar')].some((el) => el.getBoundingClientRect().bottom > innerHeight + 1);
        return tooTall || bottom > innerHeight + 1;
      });
      if (cut) failures.push(`${label} hub: the home screen does not fit without scrolling`);
    }
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${size.name.replace(/\W+/g, '-')}-${name.replace(/\W+/g, '-')}.png` });
  };
  // Keyflame opens on the home screen as a guest. Keep me saves the guest as a rider.
  await page.waitForSelector('.play-cards');
  await check('hub');
  await page.click('.home-avatar');
  await check('riders');
  await page.click('.rider-chip.new');
  await check('keep me');
  await page.click('.modal .wp-face >> nth=0');
  await page.waitForSelector('.picker-sheet');
  await check('name sheet');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.picker-backdrop', { state: 'detached' });
  await page.click('.modal .btn:not(.ghost)');
  await page.waitForTimeout(600); // let the save land before reloading
  for (const [name, clicks] of SCREENS) {
    at = `${label} opening ${name}`;
    await page.goto(URL);
    await page.waitForSelector('.play-cards');
    const opened = Date.now();
    try {
      // CI's WebKit paints in software, so a click on a heavy screen (the race map's five dragons)
      // can take several seconds to be acknowledged even though the screen opens. Allow 15 s,
      // and say when opening was slow, so a real slowdown still shows.
      for (const sel of clicks) await (sel === GATE ? answerGate(page) : page.click(sel, { timeout: 15000 }));
      const took = Date.now() - opened;
      if (took > 3000) slow.push(`${label} ${name}: took ${(took / 1000).toFixed(1)} s to open`);
    } catch (e) {
      // Say why (covered, moving, gone), and keep a picture, so a failure here can be fixed, not re-run.
      const why = String(e?.message ?? e).split('\n').map((l) => l.trim()).filter(Boolean).slice(-8).join(' / ');
      // Where the thing to tap was, and what sat on top of its middle.
      const where = await page
        .evaluate((sel) => {
          const el = document.querySelector(sel.split(' >> ')[0]);
          if (!el) return 'not on the page';
          const r = el.getBoundingClientRect();
          const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          const tag = (n) => (n ? `${n.tagName.toLowerCase()}.${[...n.classList].join('.')}` : 'nothing');
          return `at y ${Math.round(r.top)}-${Math.round(r.bottom)} of ${innerHeight} (page ${document.documentElement.scrollHeight}), on top: ${tag(top)}, body: ${document.body.className}`;
        }, clicks.find((c) => c !== GATE) ?? 'body')
        .catch((err) => `page gone: ${String(err.message).split('\n')[0]}`);
      failures.push(`${label} ${name}: could not open the screen (${why || 'no reason given'}) [${where}]`);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/FAILED-${size.name.replace(/\W+/g, '-')}-${name.replace(/\W+/g, '-')}.png` }).catch(() => undefined);
      continue;
    }
    await page.waitForTimeout(150);
    await check(name);
    if (name.endsWith(' round')) {
      // Math and Spelling rounds fit one screen: the whole pad and the question card show without scrolling.
      // Math keeps its pad behind an Answer button: that has to be on the screen, then the pad has to fit.
      const answer = page.locator('.mp-answer-btn');
      if (await answer.isVisible()) {
        if (await answer.evaluate((b) => b.getBoundingClientRect().bottom > innerHeight + 1)) failures.push(`${label} ${name}: the Answer button is cut off`);
        await answer.click();
      }
      const cut = await page.evaluate(async () => {
        await Promise.all(document.querySelector('.mp-pad-host > *')?.getAnimations().map((a) => a.finished.catch(() => {})) ?? []);
        const question = document.querySelector('.mp-card');
        if (question && question.scrollHeight > question.clientHeight + 6) return true;
        const pad = document.querySelector('.tap-pad')?.getBoundingClientRect();
        const card = document.querySelector('.drill-card, .mp-host')?.getBoundingClientRect();
        return !pad || !card || pad.bottom > innerHeight + 1 || card.height < 60 || (card.right > pad.left && card.left < pad.right && card.bottom > pad.top + 1) || document.documentElement.scrollHeight > innerHeight + 1;
      });
      if (cut) failures.push(`${label} ${name}: the question or the pad is cut off`);
    }
    if (size.fit && (name === 'race' || name === 'lesson')) {
      // The whole guide keyboard (space bar included) is on screen without scrolling.
      const cut = await page.evaluate(() => {
        const space = document.querySelector('.typing-view .keyboard .key-space')?.getBoundingClientRect();
        const main = document.querySelector('main');
        return !space || space.height < 20 || space.bottom > innerHeight || document.documentElement.scrollHeight > innerHeight + 1 || (main && main.scrollHeight > main.clientHeight + 1);
      });
      if (cut) failures.push(`${label} ${name}: the race or lesson needs scrolling, so the keyboard is cut off`);
    }
  }
  if (size.tablet) {
    // A touch screen starts with the tap keyboard; one real key press should put it away.
    await page.goto(URL);
    await page.click('.tile-lessons');
    await page.click('.lesson-tile >> nth=0');
    const tap = await page.waitForSelector('.keyboard.pinned', { timeout: 3000 }).catch(() => null);
    if (!tap) failures.push(`${label}: the tap keyboard did not show on a touch screen`);
    await page.keyboard.press('j');
    await page.waitForTimeout(100);
    if (await page.locator('.keyboard.pinned').count()) failures.push(`${label}: the tap keyboard stayed after a real key press`);
  }
  await ctx.close();
}
await browser.close();
stop();

if (slow.length) console.log(`Slow to open (not a failure):\n  ${slow.join("\n  ")}`);
if (failures.length) {
  console.error('Sideways scrolling found:\n  ' + failures.join('\n  '));
  process.exit(1);
}
console.log(`${ENGINE}: no sideways scrolling on ${SCREENS.length + 4} screens at ${SIZES.length} sizes, the home screen fits without scrolling, races and lessons fit short laptop screens, Math and Spelling rounds fit one screen, and a real key press puts the tap keyboard away on tablets.`);
