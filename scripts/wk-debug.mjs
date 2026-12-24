// Temporary: plays Meteor Defense in one engine with one part of the effect switched off.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const pw = createRequire(import.meta.url)('playwright');
const V = process.env.VARIANT ?? 'all';
const SECS = Number(process.env.SECS ?? 100);
const URL = 'http://localhost:4199/';
const server = spawn('npx', ['vite', 'preview', '--port', '4199', '--strictPort'], { stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50; i++) try { await fetch(URL); break; } catch { await new Promise((r) => setTimeout(r, 200)); }
const CSS = {
  'no-charge': '.md-dragon.charge{animation:none!important}',
  'no-slotpop': '.mp-typed,.vis-slot{animation:none!important}',
  'no-beam': '.fire-beam::before,.fire-beam::after{animation:none!important}',
  'no-shadow': '.ac-orb,.mp-typed{box-shadow:none!important} .md-card .mp-card{text-shadow:none!important}',
};
const SKIP = { 'no-orb': '.ac-orb', 'no-pieces': '.ac-word,.ac-piece,.mp-visual svg', 'no-effect': '*' };
const one = async (n) => {
  const browser = await pw[process.env.BROWSER === 'chromium' ? 'chromium' : 'webkit'].launch();
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })).newPage();
  page.setDefaultTimeout(20000);
  await page.addInitScript(({ css, skip }) => {
    addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = css; document.head.append(s); });
    const real = Element.prototype.animate;
    if (skip) Element.prototype.animate = function (f, o) { return this.matches(skip) ? real.call(this, [], { ...o, fill: 'none' }) : real.call(this, f, o); };
  }, { css: CSS[V] ?? '', skip: SKIP[V] ?? '' });
  const t0 = Date.now();
  let right = 0, rounds = 0, last = '';
  const trail = [];
  try {
    while (Date.now() - t0 < SECS * 1000) {
      await page.goto(`${URL}math/`);
      await page.getByRole('tab', { name: 'Grade 2' }).click();
      await page.locator('.skill-tile').first().click();
      await page.click('.pick-meteor');
      rounds++;
      for (let i = 0; i < 200 && Date.now() - t0 < SECS * 1000; i++) {
        const s = await page.evaluate(() => {
          const v = (q) => { const e = document.querySelector(q); return e && e.getClientRects().length ? e : null; };
          return { done: !!v('.drill-result'), next: !!(v('.mp-gotit') ?? v('.drill-next:not([hidden])')), typed: document.querySelector('.mp-typed')?.className, orb: !!v('.ac-orb'), charge: !!v('.md-dragon.charge'), shoot: !!v('.md-dragon.shoot'), big: document.querySelector('.mp-big')?.textContent ?? '', boom: !!v('.meteor.boom') };
        });
        trail.push(`${Date.now() - t0} ${JSON.stringify(s)}`);
        if (s.done) break;
        if (s.next) { await page.evaluate(() => (document.querySelector('.mp-gotit') ?? document.querySelector('.drill-next:not([hidden])'))?.click()); await page.waitForTimeout(200); continue; }
        const m = s.big.replace(/−/g, '-').match(/^(\d+) ([+-]) (\d+) = \D*$/);
        if (m && !/right|told|wrong/.test(s.typed ?? '')) { last = s.big; right++; await page.keyboard.type(String(m[2] === '+' ? +m[1] + +m[3] : m[1] - m[3])); await page.keyboard.press('Enter'); }
        await page.waitForTimeout(i % 2 ? 450 : 130);
      }
    }
    console.log(`RESULT ${V} #${n}: OK rounds=${rounds} right=${right}`);
  } catch (e) {
    console.log(`RESULT ${V} #${n}: ${e.message.split('\n')[0]} at ${Date.now() - t0}ms rounds=${rounds} right=${right} last="${last}"\n  ${trail.slice(-5).join('\n  ')}`);
  }
  await browser.close().catch(() => {});
};
await Promise.all([one(1), one(2)]);
process.exit(0);
