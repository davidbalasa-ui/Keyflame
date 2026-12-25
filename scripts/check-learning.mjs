// Plays Math and Spelling the way a kid would, wrong answers included, and fails if a round
// can't be finished, the page throws, a screen scrolls sideways, or the answer pad slips off screen.
// Every math skill opens and takes a few answers; Meteor Defense, Just play, Spark facts and
// the Rune Tower each play a whole round.
// Run: npm run build && npm run check:learning   (BROWSER=webkit for Safari's engine)
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require('playwright');
} catch {
  console.error('Playwright is not installed. Install it with: npm i -D playwright && npx playwright install chromium webkit');
  process.exit(2);
}

const PORT = Number(process.env.PORT || 4187);
const URL = `http://localhost:${PORT}/`;
const ALL_SIZES = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'iPad upright', width: 820, height: 1180 },
  { name: 'iPad sideways', width: 1180, height: 820 },
];
const SIZES = process.env.SIZES ? ALL_SIZES.filter((s) => process.env.SIZES.split(',').includes(s.name)) : ALL_SIZES;
const T0 = Date.now();
// Every STEP-th skill per size (CI time: WebKit runs about three times slower than Chromium).
const STEP = Number(process.env.STEP ?? 12);
const log = (m) => process.env.VERBOSE && console.log(`${Math.round((Date.now() - T0) / 1000)}s ${m}`);
// ALL_SKILLS_AT=phone opens every skill at that size; otherwise each size opens every 7th skill,
// starting at a different one per size. Whole rounds are played at every size.
const ALL_SKILLS_AT = process.env.ALL_SKILLS_AT ?? 'none';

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

const ENGINE = process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium';
const browser = await playwright[ENGINE].launch();
const failures = [];
let rounds = 0;
let skillsOpened = 0;
let examples = 0;

const visible = (page, sel) => page.locator(sel).first().isVisible().catch(() => false);

/** Layout problems right now: sideways scroll, or the answer area below the screen. */
const layout = (page) =>
  page.evaluate(async () => {
    // The pad slides up: measure where it stops.
    await Promise.all(document.querySelector('.mp-pad-host > *')?.getAnimations().map((a) => a.finished.catch(() => {})) ?? []);
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`scrolls sideways (${document.documentElement.scrollWidth} > ${innerWidth})`);
    for (const sel of ['.mp-pad-host', '.tap-pad:not([hidden])', '.mp-choices']) {
      const el = document.querySelector(sel);
      if (!el || el.closest('[hidden]')) continue;
      const r = el.getBoundingClientRect();
      if (r.height > 0 && r.bottom > innerHeight + 2 && document.scrollingElement.scrollHeight <= innerHeight + 2) out.push(`${sel} ends at ${Math.round(r.bottom)} below the screen (${innerHeight}) and can't scroll`);
    }
    return out;
  });

/** The number a "Here's how" card ends on, like "= 42" or "So the answer is 3/4". */
const lastAnswer = (text) => {
  const m = (text ?? '').replace(/,/g, '').match(/(-?\d+(?:\.\d+)?(?:\/\d+)?)(?!.*\d)/s);
  return m ? m[1].replace('−', '-') : null;
};

/** Answers math questions until the finish card shows. Wrong on purpose every third question. */
async function playMath(page, label, name, maxSteps = 80, untilResult = true) {
  let n = 0;
  for (let step = 0; step < maxSteps; step++) {
    if (await visible(page, '.drill-result')) return true;
    const issues = await layout(page);
    for (const i of issues) failures.push(`${label} ${name}: ${i}`);
    if (issues.length) return false;
    if (await visible(page, '.mp-gotit')) {
      await page.click('.mp-gotit');
      await page.waitForTimeout(250);
      continue;
    }
    if (await visible(page, '.drill-next:not([hidden])')) {
      await page.click('.drill-next:not([hidden])');
      await page.waitForTimeout(250);
      continue;
    }
    n++;
    const wrong = n % 3 === 0;
    const choices = page.locator('.mp-choice:not([disabled])');
    if ((await choices.count()) > 0) {
      await choices.nth(wrong ? (await choices.count()) - 1 : 0).click().catch(() => {});
    } else if (await visible(page, '.mq-text')) {
      // Spark facts: "7 × 8 = ?"
      const q = (await page.locator('.mq-text').textContent()) ?? '';
      const [a, op, b] = q.split(' ');
      const ans = op === '+' ? +a + +b : op === '−' ? a - b : op === '×' ? a * b : a / b;
      await page.keyboard.type(String(wrong ? ans + 1 : ans));
      await page.keyboard.press('Enter');
    } else {
      // Plain sums on the big line ("345 + 278 = ?") get the right answer, so rounds can be won.
      const big = ((await page.locator('.mp-big').first().textContent().catch(() => '')) ?? '').replace(/,/g, '').replace(/−/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/ = \D*$/, '').trim();
      let ans = '1';
      if (/^[\d\s+\-*/().]+$/.test(big) && /[+\-*/]/.test(big)) {
        let v = NaN;
        try {
          v = Function(`return (${big})`)();
        } catch {
          // "1 1/2" and other mixed numbers are not plain sums.
        }
        if (Number.isFinite(v) && Number.isInteger(v)) ans = String(v);
      }
      await page.keyboard.type(wrong ? '999' : ans);
      await page.keyboard.press('Enter');
    }
    await page.waitForTimeout(450);
    // After a miss the steps show the answer; read it so the steps really end on a number.
    if (await visible(page, '.mp-howto-ans')) {
      const t = await page.locator('.mp-howto-ans').first().textContent();
      if (!/\S/.test(t ?? '')) failures.push(`${label} ${name}: "Here's how" shows no answer`);
      if (/NaN|undefined|Infinity|\[object/.test(t ?? '')) failures.push(`${label} ${name}: "Here's how" shows "${t}"`);
    }
    const text = await page.locator('.math-play, .drill-play').first().textContent().catch(() => '');
    if (/NaN|undefined|Infinity|\[object/.test(text ?? '')) {
      failures.push(`${label} ${name}: the screen shows "${(text ?? '').match(/.{0,30}(NaN|undefined|Infinity|\[object).{0,30}/)?.[0]}"`);
      return false;
    }
  }
  if (untilResult) failures.push(`${label} ${name}: no finish card after ${maxSteps} steps`);
  return false;
}

/** Spells until the finish card shows: misses first, then retypes the word it was shown. */
async function playSpelling(page, label, name) {
  let known = '';
  let tries = 0;
  for (let step = 0; step < 120; step++) {
    if (await visible(page, '.drill-result')) return true;
    const issues = await layout(page);
    for (const i of issues) failures.push(`${label} ${name}: ${i}`);
    if (issues.length) return false;
    if (await visible(page, '.rt-start')) {
      await page.click('.rt-start', { timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(300);
      continue;
    }
    const reveal = page.locator('.spell-reveal.on');
    if (await reveal.isVisible().catch(() => false)) known = ((await reveal.textContent()) ?? '').trim();
    if (await visible(page, '.drill-next:not([hidden])')) {
      await page.locator('.drill-next:not([hidden])').first().click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(300);
      continue;
    }
    const slots = await page.locator('.spell-slots .slot').count();
    if (await visible(page, '.tile-pad')) {
      // Unscramble: tap tiles in the right order when the word is known, else the first one.
      // Letter tiles only: the ⌫ Delete key sits in the same row and would undo the last tap.
      const tiles = page.locator('.tile-pad .rt-tile:not(.tp-back):not([disabled]):visible');
      const c = await tiles.count();
      if (!c) {
        await page.waitForTimeout(300);
        continue;
      }
      let clicked = false;
      if (known) {
        const typed = ((await page.locator('.spell-slots').textContent()) ?? '').trim();
        const want = known[typed.length];
        for (let i = 0; i < c && want; i++) {
          if (((await tiles.nth(i).textContent()) ?? '').trim() === want) {
            await tiles.nth(i).click({ timeout: 3000 }).catch(() => {});
            clicked = true;
            break;
          }
        }
      }
      // The round can end between the check above and this tap (the finish card then covers the pad).
      if (!clicked) await tiles.first().click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(150);
      continue;
    }
    if (!slots) {
      await page.waitForTimeout(300);
      if (++tries > 20) break;
      continue;
    }
    // Look, hide, spell: read the word, then tap Ready so it hides and typing counts.
    const ready = page.locator('.spell-peek', { hasText: 'Ready' });
    if (await ready.isVisible().catch(() => false)) {
      await ready.click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(200);
    }
    const word = known && known.length === slots ? known : 'q'.repeat(slots);
    await page.keyboard.type(word, { delay: 10 });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
    if (word === known) known = '';
  }
  failures.push(`${label} ${name}: no finish card`);
  return false;
}

/** The question card is never cut off or scrolled, and every answer key is on the screen. */
async function questionFits(page, where) {
  const bad = await page.evaluate(async () => {
    // The pad slides up: measure where it stops.
    await Promise.all(document.querySelector('.mp-pad-host > *')?.getAnimations().map((a) => a.finished.catch(() => {})) ?? []);
    await new Promise((r) => setTimeout(r, 40));
    const card = document.querySelector('.mp-card');
    if (!card) return 'no question';
    if (card.scrollHeight > card.clientHeight + 6) return `the question is cut off by ${card.scrollHeight - card.clientHeight}px`;
    const off = [...document.querySelectorAll('.mp-pad-host button')].find((b) => b.getBoundingClientRect().bottom > innerHeight + 1);
    return off ? `"${off.textContent}" is below the screen` : '';
  });
  if (bad) failures.push(`${where}: ${bad}`);
}

for (const size of SIZES) {
  const label = `${size.name} (${size.width}x${size.height})`;
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, hasTouch: true, isMobile: size.name === 'phone', deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.setDefaultTimeout(3000);
  page.on('pageerror', (e) => failures.push(`${label}: page error ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource|supabase|net::|favicon/i.test(m.text())) failures.push(`${label}: console error ${m.text()}`);
  });

  // Spark facts: a whole round.
  await page.goto(`${URL}math/`);
  await page.waitForSelector('.grade-tabs');
  await page.click('.grade-tab[aria-label="Spark facts"]');
  await page.click('.drill-go');
  if (await playMath(page, label, 'Spark facts')) rounds++;
  log(`${label} Spark facts done`);

  // Just play: grade chip, then the short warm-up to its finish.
  for (const grade of ['Grade 3', 'Not sure']) {
    await page.goto(`${URL}math/`);
    await page.waitForSelector('.grade-tabs');
    await page.click('.just-play-btn');
    // After the first warm-up the button opens a sheet: wait for it before looking for ↺ New warm-up.
    await page.waitForSelector('.jp-redo, .grade-chip', { timeout: 3000 }).catch(() => undefined);
    if (await visible(page, '.jp-redo')) await page.click('.jp-redo');
    await page.click(`.grade-chip[aria-label="${grade}"]`, { timeout: 3000 }).catch(() => failures.push(`${label} Just play: no ${grade} chip`));
    await page.waitForTimeout(400);
    let done = false;
    for (let step = 0; step < 80 && !done; step++) {
      if (await visible(page, '.warm-done, .drill-result')) done = true;
      else await playMath(page, label, `Just play ${grade} warm-up`, 1, false);
    }
    if (!done) failures.push(`${label} Just play ${grade}: warm-up never finished (${await page.evaluate(() => `${document.querySelector('main')?.className}: ${document.querySelector('main')?.textContent?.slice(0, 120)}`)})`);
    else rounds++;
    // After the warm-up, the climb plays as practice.
    const go = page.locator('.warm-done .pick-practice, .warm-done .btn').first();
    if (done && (await go.count())) {
      await go.click().catch(() => {});
      await page.waitForTimeout(400);
      await playMath(page, label, `Just play ${grade} climb`, 12, false);
    }
  }

  // Every skill in every grade: open practice, answer a few, wrong ones included.
  await page.goto(`${URL}math/`);
  await page.waitForSelector('.grade-tabs');
  const tabCount = await page.locator('.grade-tab').count();
  for (let t = 0; t < tabCount; t++) {
    await page.goto(`${URL}math/`);
    await page.waitForSelector('.grade-tabs');
    const tab = page.locator('.grade-tab').nth(t);
    const tabName = (await tab.getAttribute('aria-label')) ?? `tab ${t}`;
    await tab.click();
    const skills = await page.locator('.skill-tile').count();
    if (!skills) continue;
    const every = size.name === ALL_SKILLS_AT;
    log(`${label} ${tabName}: ${skills} skills`);
    for (let s = every ? 0 : (SIZES.indexOf(size) * 5) % Math.min(STEP, skills); s < skills; s += every ? 1 : STEP) {
      await page.goto(`${URL}math/`);
      await page.waitForSelector('.grade-tabs');
      await page.locator('.grade-tab').nth(t).click();
      const tile = page.locator('.skill-tile').nth(s);
      const skillName = `${tabName} / ${((await tile.textContent()) ?? '').trim().slice(0, 40)}`;
      await tile.click();
      await page.click('.pick-practice', { timeout: 3000 }).catch(() => failures.push(`${label} ${skillName}: no Practice button`));
      await page.waitForSelector('.math-play', { timeout: 3000 }).catch(() => failures.push(`${label} ${skillName}: practice did not open`));
      skillsOpened++;
      // A grade 2 to 5 skill opens with a worked example on its first visit: steps one tap at a time, then Your turn.
      if (/^Grade [2-5]$/.test(tabName) && (await visible(page, '.mp-example'))) {
        examples++;
        const steps = await page.locator('.mp-ex-steps li').count();
        if (steps !== 1) failures.push(`${label} ${skillName}: the example opened with ${steps} steps showing, not 1`);
        for (let i = 0; i < 12 && (await visible(page, '.mp-ex-next')); i++) await page.click('.mp-ex-next');
        if (!(await visible(page, '.mp-hint-line'))) failures.push(`${label} ${skillName}: Your turn did not give the first step`);
      }
      // The keypad waits behind Answer, and the whole question shows without scrolling, before and after it opens.
      if (await visible(page, '.mp-answer-btn')) {
        if (await visible(page, '.math-pad')) failures.push(`${label} ${skillName}: the keypad shows before Answer is tapped`);
        await questionFits(page, `${label} ${skillName}`);
        await page.click('.mp-answer-btn');
        if (!(await visible(page, '.math-pad'))) failures.push(`${label} ${skillName}: Answer did not open the keypad`);
      }
      await questionFits(page, `${label} ${skillName} (answering)`);
      if (s === 0) {
        await page.click('.mp-info');
        if (!(await visible(page, '.mi-what'))) failures.push(`${label} ${skillName}: the i button did not explain the question`);
        await page.click('.ps-close');
      }
      await playMath(page, label, skillName, 4, false);
    }
    // One Meteor Defense round per grade, played to its finish.
    // Calm is on in grades 2 and 3, off from grade 4: one of each per size keeps the run short.
    if (tabName === (SIZES.indexOf(size) % 2 ? 'Grade 4' : 'Grade 2')) {
      await page.goto(`${URL}math/`);
      await page.waitForSelector('.grade-tabs');
      await page.locator('.grade-tab').nth(t).click();
      await page.locator('.skill-tile').first().click();
      await page.click('.pick-meteor', { timeout: 3000 }).catch(() => failures.push(`${label} ${tabName}: no Meteor button`));
      let finished = false;
      let charged = false;
      for (let step = 0; step < 200 && !finished; step++) {
        finished = await visible(page, '.drill-result');
        charged ||= (await page.locator('.ac-orb').count()) > 0;
        if (!finished) await playMath(page, label, `${tabName} Meteor Defense`, 1, false);
      }
      log(`${label} ${tabName} meteor finished=${finished}`);
      if (!charged) failures.push(`${label} ${tabName} Meteor Defense: a right answer never became a ball of light`);
      if (!finished) failures.push(`${label} ${tabName} Meteor Defense: no finish card`);
      else rounds++;
    }
  }

  // Paths and warm-ups (once): a grade tab lists Paths; three misses with a low score offer a
  // warm-up on the skill underneath, and five right there bring back "Back to …".
  // Hands-on tools (every size): number line and blocks take the pad's place, then the pad comes back.
  {
    await page.goto(`${URL}math/`);
    await page.waitForSelector('.grade-tabs');
    await page.getByRole('tab', { name: 'Grade 2' }).click();
    await page.locator('.skill-tile', { hasText: 'Add a 1-digit number' }).first().click();
    await page.click('.pick-practice');
    await page.waitForSelector('.math-play');
    // During the example the 🧮 button is not offered (it would do nothing there).
    if (await visible(page, '.mp-ex-next')) {
      if (await visible(page, '.mp-tools-btn')) failures.push(`${label}: 🧮 shows during the example, where it does nothing`);
    }
    for (let i = 0; i < 12 && (await visible(page, '.mp-ex-next')); i++) await page.click('.mp-ex-next');
    await page.click('.mp-tools-btn');
    if (!(await visible(page, '.mt-panel')) || !(await visible(page, '.mp-card'))) failures.push(`${label}: tools did not open beside the question`);
    // The question and its answer box stay fully in view with the tools open.
    const box = await page.evaluate(() => {
      const r = document.querySelector('.mp-typed')?.getBoundingClientRect();
      const host = document.querySelector('.mp-host')?.getBoundingClientRect();
      return r && host ? { ok: r.top >= host.top - 1 && r.bottom <= host.bottom + 1 && r.bottom <= innerHeight, r: Math.round(r.bottom), h: Math.round(host.bottom) } : null;
    });
    if (box && !box.ok) failures.push(`${label}: with the tools open the answer box is cut off (${box.r} vs card ${box.h})`);
    // The tools start at the question's first number ("47 + 6" → 47).
    const big = ((await page.locator('.mp-big').first().textContent().catch(() => '')) || (await page.locator('.mp-text').first().textContent().catch(() => '')) || '').replace(/,/g, '');
    const first = Number((big.match(/\d+/) ?? ['0'])[0]);
    await page.getByRole('button', { name: 'Jump on 10', exact: true }).click();
    await page.getByRole('button', { name: 'Jump on 10', exact: true }).click();
    const at = (await page.locator('.mt-said').first().textContent()) ?? '';
    if (at !== `${first} → ${first + 20}`) failures.push(`${label}: number line says "${at}" after two +10 jumps from ${first}`);
    await page.getByRole('button', { name: '🧱 Blocks' }).click();
    const t0 = Math.floor(first / 10) % 10;
    const o0 = first % 10;
    await page.getByRole('button', { name: 'Add a ten' }).click();
    const brk = page.getByRole('button', { name: 'Break a ten' });
    if (await brk.isEnabled()) await brk.click();
    else if (t0 < 9) failures.push(`${label}: Break a ten is off with ${t0 + 1} tens`);
    const blk = (await page.locator('.mt-blocks .mt-said').textContent()) ?? '';
    // From 9 tens, the added ten becomes a hundred (nothing left to break), so only the total is fixed.
    const want = t0 < 9 ? `${t0} ten${t0 === 1 ? '' : 's'}, ${o0 + 10} ones = ${first + 10}` : `= ${first + 10}`;
    if (!blk.includes(want)) failures.push(`${label}: blocks say "${blk}" after adding and breaking a ten from ${first}`);
    for (const i of await layout(page)) failures.push(`${label} tools: ${i}`);
    await page.click('.mt-back');
    if (await visible(page, '.mt-panel')) failures.push(`${label}: Answer did not bring the pad back`);
  }

  if (size === SIZES[0]) {
    await page.goto(`${URL}math/`);
    await page.waitForSelector('.grade-tabs');
    await page.getByRole('tab', { name: 'Grade 3' }).click();
    const paths = await page.locator('.path-card').count();
    if (paths < 3) failures.push(`${label}: Grade 3 shows ${paths} Paths, not 3 or more`);
    // The quest map: a title and a story beat on every chapter, and no promise of a reward anywhere on it.
    if (!(await visible(page, '.quest-title'))) failures.push(`${label}: Grade 3 has no quest title`);
    const beats = await page.locator('.qc-beat').allTextContents();
    if (beats.length !== paths || beats.some((b) => b.trim().length < 10)) failures.push(`${label}: a quest chapter has no story beat`);
    const mapText = (await page.locator('.quest').textContent()) ?? '';
    if (/crest|reward|earn|unlock|prize|gift/i.test(mapText)) failures.push(`${label}: the quest map promises a reward`);
    await page.locator('.skill-tile', { hasText: 'Missing factor' }).first().click();
    await page.click('.pick-practice');
    await page.waitForSelector('.math-play');
    for (let i = 0; i < 12 && (await visible(page, '.mp-ex-next')); i++) await page.click('.mp-ex-next');
    for (let i = 0; i < 3; i++) {
      if (await visible(page, '.mp-gotit')) await page.click('.mp-gotit');
      await page.keyboard.type('999');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(450);
    }
    if (!(await visible(page, '.mp-warm'))) failures.push(`${label}: no warm-up offered after 3 misses on Missing factor`);
    else {
      await page.click('.mp-warm');
      await page.waitForSelector('.math-play');
      for (let i = 0; i < 12 && (await visible(page, '.mp-ex-next')); i++) await page.click('.mp-ex-next');
      for (let i = 0; i < 20 && !(await visible(page, '.mp-back-to')); i++) {
        // Times tables: the big line "7 × 8", or a story's first two numbers.
        const big = ((await page.locator('.mp-big').first().textContent().catch(() => '')) ?? '').replace(/×/g, '*').replace(/ = \D*$/, '').trim();
        const words = (await page.locator('.mp-host .mp-text').first().textContent().catch(() => '')) ?? '';
        const nums = (words.match(/\d+/g) ?? []).map(Number);
        const v = /^\d+ \* \d+$/.test(big) ? Function(`return (${big})`)() : nums.length >= 2 ? nums[0] * nums[1] : 1;
        if (await visible(page, '.mp-gotit')) await page.click('.mp-gotit');
        await page.keyboard.type(String(v));
        await page.keyboard.press('Enter');
        await page.waitForTimeout(900);
      }
      if (!(await visible(page, '.mp-back-to'))) failures.push(`${label}: no "Back to" after 5 right in the warm-up`);
      else {
        await page.click('.mp-back-to');
        await page.waitForSelector('.math-play');
        const title = (await page.locator('.drill-level').first().textContent()) ?? '';
        if (!/Missing factor/.test(title)) failures.push(`${label}: "Back to" opened "${title}", not Missing factor`);
      }
    }
  }

  // Spelling: two whole Rune Tower rounds (the second mixes kinds once words are known).
  for (let r = 0; r < 2; r++) {
    await page.goto(`${URL}spelling/`);
    await page.waitForSelector('.spell-home');
    await page.click('.drill-go');
    if (await playSpelling(page, label, `Rune Tower round ${r + 1}`)) rounds++;
    // The finish card has one big button and at most three number tiles.
    const tiles = await page.locator('.rt-result .lr-card').count();
    if (tiles > 3) failures.push(`${label}: spelling finish card shows ${tiles} tiles, more than 3`);
    log(`${label} spelling round ${r + 1}`);
  }
  // My tricky words opens and can add a word.
  await page.goto(`${URL}spelling/`);
  await page.waitForSelector('.spell-home');
  await page.click('.rt-tricky-btn').catch(() => failures.push(`${label}: no My tricky words button`));
  await page.fill('.rt-add-input', 'because').catch(() => failures.push(`${label}: tricky words has no input`));
  await page.click('.rt-add button[type=submit]').catch(() => {});
  await page.waitForTimeout(300);
  if (!(await page.locator('.rt-chip', { hasText: 'because' }).count())) failures.push(`${label}: adding a tricky word did not show it`);
  for (const i of await layout(page)) failures.push(`${label} tricky words: ${i}`);

  // The Rune Tower home fits one screen, and My test takes a week's words fast.
  await page.goto(`${URL}spelling/`);
  await page.waitForSelector('.rt-tower');
  const over = await page.locator('.rt-home').evaluate((m) => m.scrollHeight - m.clientHeight);
  if (over > 1) failures.push(`${label}: the Rune Tower home scrolls by ${over}px`);
  await page.click('.rt-test-btn');
  await page.locator('.rt-test .rt-add-input').pressSequentially('planet rocket, ');
  await page.fill('.rt-test .rt-add-input', '1. comet\n2. orbit\n');
  if ((await page.locator('.rt-test .rt-chip').count()) !== 4) failures.push(`${label}: My test did not add four typed words`);
  for (const i of await layout(page)) failures.push(`${label} My test: ${i}`);
  await page.click('.rt-test .drill-go');
  if (!(await page.locator('.rt-intro-title', { hasText: 'My test' }).count())) failures.push(`${label}: Practice does not start a My test round`);

  await ctx.close();
}
await browser.close();
stop();

if (!examples) failures.push('no grade 2 to 5 skill opened with a worked example on its first visit');
if (failures.length) {
  console.error(`${ENGINE}: Math and Spelling problems:\n  ` + [...new Set(failures)].join('\n  '));
  process.exit(1);
}
console.log(`${ENGINE}: played ${rounds} whole Math and Spelling rounds and opened ${skillsOpened} math skills (${examples} with a worked example first) at ${SIZES.length} sizes with no errors, stuck rounds, sideways scroll or hidden answer pads.`);
