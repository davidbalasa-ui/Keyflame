// End-to-end check of classroom mode with no internet: a teacher makes a class, an
// iPad-sized and a phone-sized player join with the code and race each other live, then
// the teacher starts a race for everyone. It runs the real game build against
// scripts/fake-supabase.mjs (the real migration in PGlite plus a small Realtime stand-in).
// Run: npm run check:classroom   (needs Playwright with Chromium)
// SHOTS=some/folder saves screenshots along the way.
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { startFakeSupabase } from './fake-supabase.mjs';

const require = createRequire(import.meta.url);
const playwright = require('playwright');
const ENGINE = process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium';

const API_PORT = 54329;
const PORT = 4181;
const OUT = 'dist-classroom';
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const api = await startFakeSupabase(API_PORT);
execSync(`npx vite build --outDir ${OUT} --emptyOutDir`, { stdio: 'ignore', env: { ...process.env, VITE_SUPABASE_URL: api.url } });
const server = spawn('npx', ['vite', 'preview', '--outDir', OUT, '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 50; i++) {
  try {
    await fetch(`http://localhost:${PORT}/`);
    break;
  } catch {
    await new Promise((r) => setTimeout(r, 200));
  }
}

let failures = 0;
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures++;
};
/** Live then Progress reloads the teacher board. From the top of the page first: on a long board WebKit
 * can scroll a tab under the sticky top bar, which then takes the tap. */
const reloadBoard = async (pg) => {
  await pg.evaluate(() => window.scrollTo(0, 0));
  // Switching tabs is set-up, not a check. WebKit on CI sometimes never calls the tab "stable"
  // (30 s timeout on a plain click), so fall back to a direct click and let the checks after it judge.
  for (const name of ['Live', 'Progress']) {
    const tab = pg.getByRole('tab', { name });
    await tab.click({ timeout: 5000 }).catch(async () => {
      console.log(`note: ${name} tab not stable after 5 s, clicking it directly`);
      await tab.dispatchEvent('click');
    });
  }
};
const shot = async (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });

const browser = await playwright[ENGINE].launch();
const IPAD_UA = 'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const PHONE_UA = 'Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36';
const pages = [];
const open = async (opts) => {
  const ctx = await browser.newContext({ serviceWorkers: 'block', ...opts });
  const page = await ctx.newPage();
  pages.push(page);
  page.on('pageerror', (e) => check(false, `page error: ${e.message}`));
  await page.goto(`http://localhost:${PORT}/`);
  return page;
};

// Badge words, worked out the way the game and the server do: from the teacher key.
const BADGE_WORDS = [...readFileSync(new URL('../src/game/badgeWord.ts', import.meta.url), 'utf8').split('BADGE_WORDS: readonly string[] = [')[1].split('];')[0].matchAll(/'([A-Z]+)'/g)].map((m) => m[1]);
const sha = (s) => createHash('sha256').update(s).digest('hex');
let teacherKey = '';
const wordFor = (badge) => BADGE_WORDS[parseInt(sha(`${sha(teacherKey)}:${badge}`).slice(0, 2), 16)];
async function passGate(page) {
  await page.fill('.gate-input', '1985');
  await page.locator('.modal').getByRole('button', { name: 'Continue' }).click();
}

// Opening Keyflame goes straight to the home screen as a guest: nothing to pick.
async function guestHome(page) {
  await page.waitForSelector('.play-cards');
}

// After joining, the wing page shows the badge and its QR code; Wing race opens the lobby.
async function toLobby(page) {
  await page.waitForSelector('.wing-card');
  await page.click('text=🏁 Wing race');
  await page.waitForSelector('.class-lobby .race-classmates');
}

async function joinClass(page, code, badge) {
  await page.click('.tile-race');
  await page.click('.class-card');
  await page.fill('.class-code-input', code.toLowerCase());
  await page.fill('.badge-input', String(badge));
  await page.fill('.word-input', wordFor(badge).toLowerCase());
  await page.click('.wing-join .race-classmates');
  await toLobby(page);
}

async function openClassroom(page) {
  await page.click('.tab-grownups');
  await passGate(page);
  await page.click('.gu-classroom');
}
const PASSWORD = 'dragons1';
// Rows on the teacher's Progress list, and those with a joined rider.
const rowCount = (page, n, joined = null) =>
  page.waitForFunction(([n, joined]) => document.querySelectorAll('.rt-row').length === n && (joined === null || document.querySelectorAll('.rider-table li:not(.rt-waiting):not(.rt-head)').length === joined), [n, joined], { timeout: 6000 });

// Phones type on the game's tap keyboard; Shift then the key for capitals and symbols.
const SHIFTED = { ':': ';', '?': '/', '<': ',', '>': '.' };
async function tapType(page, text, delay) {
  for (const ch of text) {
    // Flame dashes can carry a dragon over the line before the last few letters.
    if (await page.locator('.cel-banner').count()) return;
    const base = SHIFTED[ch] ?? ch.toLowerCase();
    if (ch !== base) await page.tap('.keyboard [aria-label="Shift"]');
    await page.tap(`.keyboard [aria-label="${base === ' ' ? 'space' : base}"]`, { timeout: 3000 }).catch(async () => {
      if (await page.waitForSelector('.cel-banner', { timeout: 3000 }).catch(() => null)) return;
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/fail-tap.png` });
      throw new Error(`no tap key for ${JSON.stringify(ch)}`);
    });
    await page.waitForTimeout(delay);
  }
}
async function keyType(page, text, delay) {
  await page.keyboard.type(text, { delay });
}
const raceText = (page) => page.locator('.type-text').textContent();

try {
  // Teacher on a laptop.
  const teacher = await open({ viewport: { width: 1280, height: 800 } });
  await page0(teacher);
  async function page0(p) {
    await openClassroom(p);
    await p.fill('.student-list', 'Ava\nBen\nCara');
    await p.getByRole('button', { name: 'Make the class', exact: true }).click();
    await p.waitForSelector('text=Pick a teacher password');
    await p.fill('input[type=password][autocomplete=new-password]', PASSWORD);
    await shot(p, '0-teacher-start');
    await p.getByRole('button', { name: 'Make the class', exact: true }).click();
    await p.waitForSelector('text=Your class is ready');
  }
  const code = (await teacher.locator('.teacher-code strong').textContent()).replace(/\s/g, '');
  check(/^[BCDFGHJKLMNPQRSTVWXZ]{6}$/.test(code), `teacher got a class code (${code})`);
  teacherKey = await teacher.evaluate(() => JSON.parse(localStorage.getItem('keyflame-teacher-class')).key);
  await teacher.waitForTimeout(600);
  await shot(teacher, '1-teacher-ready');
  await teacher.click('.modal >> text=Class sheet');
  const sheet = await teacher.locator('.class-sheet').textContent();
  check(/Ava/.test(sheet) && /Cara/.test(sheet) && sheet.includes(code.slice(0, 3)), 'the class sheet lists the code and every student');
  await shot(teacher, '1b-class-sheet');
  await teacher.click('.print-bar >> text=Close');
  await teacher.click('.modal >> text=Print badge cards');
  check((await teacher.locator('.badge-card .bc-qr').count()) === 3, 'every badge card has its QR code');
  const cardText = await teacher.locator('.badge-card').allTextContents();
  check([1, 2, 3].every((b, i) => cardText[i].includes(`Secret word${wordFor(b)}`)), `each card shows its secret word (${[1, 2, 3].map(wordFor).join(', ')})`);
  await shot(teacher, '1c-badge-cards');
  await teacher.click('.print-bar >> text=Close');
  await teacher.click('.modal >> text=Done');
  await teacher.waitForSelector('text=✓ Student list backed up');
  check(true, 'the student list is backed up, locked');
  await rowCount(teacher, 3, 0);
  check(true, 'Progress lists the three students as not joined yet');
  await teacher.getByRole('tab', { name: 'Live' }).click();

  const ipad = await open({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, userAgent: IPAD_UA });
  const phone = await open({ viewport: { width: 412, height: 860 }, hasTouch: true, isMobile: true, userAgent: PHONE_UA, deviceScaleFactor: 2 });
  await guestHome(ipad);
  await guestHome(phone);
  check(!(await phone.locator('text=Who is riding').count()), 'Keyflame opens straight on the home screen, no rider picker');
  await shot(phone, '2-phone-race-map');

  // A wrong code is turned away.
  await phone.click('.tile-race');
  await phone.click('.class-card');
  await phone.fill('.class-code-input', 'BBBBBB');
  await phone.fill('.badge-input', '2');
  await phone.fill('.word-input', 'frog');
  await phone.waitForTimeout(600);
  await shot(phone, '2b-phone-join');
  await phone.click('.wing-join .race-classmates');
  await phone.waitForSelector('text=No wing has that code');
  check(true, 'a wrong code is turned away');
  await phone.click('header.top-bar > .btn:first-child >> nth=0');

  await joinClass(ipad, code, 1);
  // The phone joins from the home screen's Join class button.
  await phone.click('.class-chip');
  await phone.fill('.class-code-input', code);
  await phone.fill('.badge-input', '2');
  await phone.click('.wing-join .race-classmates');
  await phone.waitForSelector('text=Type the secret word on your card');
  check(true, 'joining without the badge word asks for it');
  await phone.fill('.word-input', wordFor(2));
  await phone.click('.wing-join .race-classmates');
  await phone.waitForSelector('.wing-card');
  check((await phone.locator('.wing-badge strong').textContent()) === '#2', 'the wing page shows badge #2');
  check(!(await phone.locator('.wing-card .wing-qr').isVisible()), 'the word and QR code wait behind the grown-up question');
  await phone.click('.wing-reveal');
  await phone.fill('.gate-input', '1985');
  await phone.keyboard.press('Enter');
  await phone.waitForSelector('.wing-card .wing-qr');
  check(true, 'a grown-up can show the word and QR code');
  await phone.waitForTimeout(600);
  await shot(phone, '2c-phone-wing');
  await toLobby(phone);
  check(true, 'a kid can join from the home screen’s Join a wing button');
  await teacher.waitForFunction(() => document.querySelectorAll('.teacher .roster-chip:not(.absent)').length === 2, null, { timeout: 5000 });
  check(true, 'teacher sees both riders');
  // Real names come from the teacher's own list, by badge number; kids' devices never get them.
  const liveNames = await teacher.locator('.teacher .roster-chip .roster-name').allTextContents();
  check(liveNames.join(',') === 'Ava,Ben,Cara' || liveNames.join(',') === 'Ben,Ava,Cara', `the teacher's Live chips show the students' names (${liveNames.join(', ')})`);
  check((await teacher.locator('.teacher .roster-chip.absent').count()) === 1 && /2 of 3 here/.test(await teacher.locator('.tab-live .lobby-race').textContent()), 'Live says 2 of 3 here and greys out Cara');
  await ipad.waitForFunction(() => document.querySelectorAll('.class-lobby .roster-chip').length === 2, null, { timeout: 5000 });
  check(true, 'the iPad sees the phone rider in the lobby');
  check(!/Ava|Ben|Cara/.test(await ipad.locator('.class-lobby').textContent()), 'kids’ lobbies show only preset rider names');
  await shot(phone, '3-phone-lobby');

  // Riders start a race themselves.
  await ipad.click('.race-classmates');
  await phone.click('.race-classmates');
  await phone.waitForSelector('text=starting soon');
  await shot(phone, '4-phone-starting-soon');
  await Promise.all([ipad.waitForSelector('.type-text', { timeout: 10000 }), phone.waitForSelector('.type-text', { timeout: 10000 })]);
  const [t1, t2] = [await raceText(ipad), await raceText(phone)];
  check(t1 === t2 && t1.length > 10, 'both devices race the same text');
  check((await ipad.locator('.racer.classmate').count()) === 1 && (await phone.locator('.racer.classmate').count()) === 1, 'each device shows the other as a classmate lane');
  await teacher.waitForSelector('.watch');
  check(true, 'teacher sees the live race');
  await ipad.waitForTimeout(3000);

  // The iPad types faster on a real keyboard; the phone taps its keys.
  const typing = Promise.all([keyType(ipad, t1, 45), tapType(phone, t2, 70)]);
  await phone.waitForTimeout(4000);
  const moved = await phone.evaluate(() => {
    const el = document.querySelector('.racer.classmate');
    const m = /translate3d\(([\d.]+)px/.exec(el?.style.transform ?? '');
    return m ? Number(m[1]) : 0;
  });
  check(moved > 5, `the iPad's dragon flies across the phone screen (${moved.toFixed(0)}px)`);
  await shot(phone, '5-phone-racing');
  await shot(teacher, '6-teacher-watching');
  await typing;

  await ipad.waitForSelector('.cel-banner', { timeout: 10000 });
  await phone.waitForSelector('.cel-banner', { timeout: 10000 });
  const p1 = await ipad.locator('.cel-banner').textContent();
  const p2 = await phone.locator('.cel-banner').textContent();
  check(/1st/.test(p1) && /2nd/.test(p2), `places: iPad "${p1.trim()}", phone "${p2.trim()}"`);
  await phone.waitForFunction(() => document.querySelectorAll('.live-results li:not(.flying)').length === 2);
  check(true, 'the phone lists both finishers');
  await shot(phone, '7-phone-results');
  await teacher.waitForSelector('.watch h2:has-text("Race finished")');
  check(true, 'teacher sees the race finish');
  await teacher.waitForFunction(() => document.querySelectorAll('.class-board li').length === 2, null, { timeout: 5000 });
  check(true, 'class board has both riders');
  const boardNames = (await teacher.locator('.class-board .cb-name').allTextContents()).sort().join(',');
  check(boardNames === 'Ava,Ben', `the teacher's board shows the students' names (${boardNames})`);
  await phone.waitForFunction(() => document.querySelectorAll('.class-board li').length === 2, null, { timeout: 8000 }).catch(() => undefined);
  check(!/Ava|Ben/.test((await phone.locator('.class-board').allTextContents()).join(' ')), 'a kid’s board shows only preset rider names');
  // The teacher picks what the board ranks; kids' boards stay as they are.
  const modeBtn = (name) => teacher.locator('.board-mode').getByRole('button', { name, exact: true });
  check((await modeBtn('Fastest').getAttribute('aria-pressed')) === 'true', 'the class board starts on Fastest');
  await modeBtn('Most races').click();
  await teacher.waitForFunction(() => document.querySelectorAll('.class-board li').length === 2 && [...document.querySelectorAll('.class-board .cb-wpm')].every((e) => /^\d+ races?$/.test(e.textContent)), null, { timeout: 5000 });
  check((await modeBtn('Most races').getAttribute('aria-pressed')) === 'true', 'Most races ranks the board by races flown');
  await modeBtn('Most improved').click();
  await teacher.waitForFunction(() => document.querySelector('.board-panel .board-empty') || [...document.querySelectorAll('.class-board .cb-wpm')].every((e) => /^\+\d+ WPM$/.test(e.textContent)), null, { timeout: 5000 });
  check(!/-\d/.test(await teacher.locator('.tab-live .board-panel').first().textContent()), 'Most improved lists only riders who got faster');
  check(await teacher.evaluate(() => [...document.querySelectorAll('.board-mode button')].every((b) => b.offsetHeight >= 44 && b.offsetWidth >= 44)), 'the board buttons are big enough to tap');
  await shot(teacher, '6b-board-most-improved');
  await modeBtn('Fastest').click();
  await teacher.waitForFunction(() => [...document.querySelectorAll('.class-board .cb-wpm')].length === 2 && [...document.querySelectorAll('.class-board .cb-wpm')].every((e) => /^\d+ WPM$/.test(e.textContent)), null, { timeout: 5000 });
  check(true, 'Fastest brings the speeds back');
  check(await phone.locator('.rematch-wait').isHidden(), 'no "Waiting for your teacher" after a race kids started themselves');
  await shot(teacher, '8-teacher-board');

  // The teacher's Progress tab follows each student over time.
  await teacher.getByRole('tab', { name: 'Progress' }).click();
  await rowCount(teacher, 3, 2);
  check(true, 'Progress shows Ava and Ben joined, Cara not yet');
  // The phone's result can land a moment after the board updates: let the list catch up.
  for (let i = 0; i < 10; i++) {
    const n = await teacher.locator('.rider-table li:not(.rt-waiting):not(.rt-head) .rt-speed strong').allTextContents();
    if (n.length === 2 && n.every((t) => /^\d+$/.test(t))) break;
    await teacher.waitForTimeout(500);
    await reloadBoard(teacher);
  }
  const speeds = await teacher.locator('.rider-table li:not(.rt-waiting):not(.rt-head) .rt-speed strong').allTextContents();
  check(speeds.length === 2 && speeds.every((t) => /^\d+$/.test(t)), `Progress shows each rider's speed (${speeds.join(', ')})`);
  check((await teacher.locator('.week-chart li').count()) === 1, 'the weekly chart has this week');
  await teacher.locator('.rt-row', { hasText: 'Ava' }).click();
  await teacher.waitForSelector('.rider-sheet .activity-list li');
  check((await teacher.locator('.rider-sheet .badge-qr').count()) === 1, 'the teacher’s rider sheet shows the badge’s QR code');
  check(/Class race/.test(await teacher.locator('.rider-sheet .activity-list').textContent()), 'Ava’s history shows the class race');
  // A lost card: one student's badge card again, from their sheet.
  await teacher.click('.rider-sheet .rs-print-card');
  await teacher.waitForSelector('.print-sheet .badge-card');
  const oneCard = await teacher.locator('.print-sheet .badge-card').allTextContents();
  check(oneCard.length === 1 && oneCard[0].includes('Ava') && oneCard[0].includes(`Secret word${wordFor(1)}`) && (await teacher.locator('.print-sheet .badge-card .bc-qr').count()) === 1, 'Print this card makes just Ava’s card, with her word and QR code');
  check(await teacher.locator('.print-bar').getByRole('button', { name: 'Print' }).isVisible(), 'the card opens over the rider sheet, ready to print');
  await shot(teacher, '8b2-print-one-card');
  await teacher.locator('.print-bar').getByRole('button', { name: 'Close' }).click();
  await teacher.fill('.rider-sheet .label-input', 'Ava R');
  await teacher.waitForTimeout(600);
  await shot(teacher, '8b-teacher-rider-sheet');
  await teacher.click('.rider-sheet >> text=Done');
  await teacher.waitForSelector('.rt-name strong:has-text("Ava R")');
  check(true, 'renaming a student shows in the list');
  // Goals: a whole-class math goal with a target and a day, one goal only for Ava, and spelling words.
  const newGoal = async () => {
    await teacher.click('.tg-new');
    await teacher.waitForSelector('.tg-editor:not([hidden])');
  };
  await newGoal();
  // Standards (teacher only): codes show in the picker, and a code start finds skills in any grade.
  await teacher.locator('.tg-editor .seg-btn', { hasText: 'Standards' }).click();
  await teacher.fill('.tg-std-input', '4.NF');
  const nf = await teacher.locator('.tg-editor .tms-picker .tms-std').allTextContents();
  check(nf.length >= 5 && nf.every((t) => t.startsWith('4.NF')), `the standards filter finds grade 4 fraction skills (${nf.length})`);
  if (SHOTS) await teacher.locator('.tg-editor').screenshot({ path: `${SHOTS}/8k-teacher-standards.png` }).catch(() => undefined);
  await teacher.fill('.tg-std-input', '');
  await teacher.locator('.tg-editor .seg-btn', { hasText: 'Standards' }).click();
  await teacher.locator('.tg-editor .tms-grades').getByRole('button', { name: 'Grade 3' }).click();
  await teacher.click('.tg-editor .tms-picker .tms-skill >> nth=0');
  const assigned = await teacher.locator('.tg-editor .tms-picker .tms-skill >> nth=0 >> strong').textContent();
  await teacher.locator('.tg-targets').getByRole('button', { name: '70', exact: true }).click();
  await teacher.click('.tg-days .seg-btn >> nth=1');
  await teacher.click('.tg-save');
  await teacher.waitForSelector('.tms-panel >> text=Saved.');
  await newGoal();
  await teacher.locator('.tg-editor .tms-grades').getByRole('button', { name: 'Grade 3' }).click();
  await teacher.click('.tg-editor .tms-picker .tms-skill >> nth=1');
  const avaOnly = await teacher.locator('.tg-editor .tms-picker .tms-skill >> nth=1 >> strong').textContent();
  await teacher.locator('.tg-who').getByRole('button', { name: 'Pick students' }).click();
  check((await teacher.locator('.tg-save').isDisabled()), 'a goal for picked students needs at least one student');
  await teacher.locator('.tg-editor .tg-kid', { hasText: 'Ava' }).click();
  await teacher.click('.tg-save');
  await teacher.waitForFunction(() => document.querySelectorAll('.tg-goal').length === 2, null, { timeout: 5000 });
  await newGoal();
  await teacher.locator('.tg-editor .seg-btn', { hasText: 'Spelling words' }).click();
  await teacher.fill('.tg-editor .tms-words', 'Cloud, shout mouth 12');
  check(/3 words/.test(await teacher.locator('.tg-editor .tms-words + small').textContent()), 'the spelling list says how many words it kept');
  await teacher.click('.tg-save');
  await teacher.waitForFunction(() => document.querySelectorAll('.tg-goal').length === 3, null, { timeout: 5000 });
  const whoText = await teacher.locator('.tg-goal summary').allTextContents();
  check(whoText.some((t) => /Ava/.test(t)) && whoText.filter((t) => /Whole class/.test(t)).length === 2, `the goal list says who each goal is for (${whoText.length} goals)`);
  await teacher.click('.tg-new');
  await teacher.locator('.tg-who').getByRole('button', { name: 'Pick students' }).click();
  if (SHOTS) await teacher.locator('.tg-editor').screenshot({ path: `${SHOTS}/8g-teacher-new-goal.png` }).catch(() => undefined);
  await teacher.locator('.tg-editor .btn', { hasText: 'Cancel' }).click();
  check(true, `the teacher set goals: "${assigned.trim()}" to 70 for the class, "${avaOnly.trim()}" for Ava, and three spelling words`);
  for (const [w, hgt, name] of [[820, 1180, '8c-teacher-progress-ipad'], [412, 860, '8d-teacher-progress-phone']]) {
    await teacher.setViewportSize({ width: w, height: hgt });
    await teacher.waitForTimeout(200);
    const wide = await teacher.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    check(!wide, `Progress fits a ${w}px screen without sideways scrolling`);
    await shot(teacher, name);
  }
  await teacher.setViewportSize({ width: 1280, height: 800 });
  await teacher.getByRole('tab', { name: 'Live' }).click();

  // Back to the lobby, then the teacher starts a race for everyone.
  await ipad.click('text=Back to wing');
  await phone.click('text=Back to wing');
  await ipad.waitForSelector('.race-classmates');
  await phone.waitForSelector('.race-classmates');
  await teacher.waitForFunction(() => [...document.querySelectorAll('.teacher .roster-chip:not(.absent) .roster-status')].every((e) => e.textContent === 'Here'), null, { timeout: 5000 });
  await teacher.click('.tab-live .race-classmates');
  await Promise.all([ipad.waitForSelector('.type-text', { timeout: 5000 }), phone.waitForSelector('.type-text', { timeout: 5000 })]);
  check(true, 'teacher’s Race everyone starts a race on both devices');
  await ipad.waitForTimeout(3000);
  await keyType(ipad, await raceText(ipad), 20);
  await ipad.waitForSelector('.cel-banner', { timeout: 10000 });
  check(true, 'second race finishes');

  // Leaving the race mid-way puts the phone back in the lobby, still in the class.
  await phone.click('header.top-bar > .btn:first-child >> nth=0');
  await phone.waitForSelector('.race-classmates');
  check(true, 'leaving a race goes back to the class lobby');

  // Rematch: the iPad waits on its results, and the teacher's Race again starts the next race in place.
  await ipad.waitForSelector('.rematch-wait:not([hidden])');
  check(true, 'after a teacher race the rider sees "Waiting for your teacher"');
  await teacher.waitForSelector('.watch.over');
  await teacher.waitForFunction(() => /Race again/.test(document.querySelector('.tab-live .race-classmates')?.textContent ?? ''));
  check(true, 'the teacher’s button becomes Race again');
  await shot(teacher, '8b-teacher-race-again');
  await shot(ipad, '8c-ipad-waiting');
  // The next race runs on the projector view: Big screen, then its own Start race.
  await teacher.click('.lobby-race .big-screen-btn');
  await teacher.waitForSelector('.bigscreen .bs-lane');
  const chipNames = await teacher.locator('.teacher .roster-chip:not(.absent) .roster-name').allTextContents();
  const laneNames = await teacher.locator('.bs-name').allTextContents();
  check(laneNames.length === 2 && laneNames.every((n) => chipNames.includes(n)), `Big screen lines up both riders under the teacher’s own names (${laneNames.join(', ')})`);
  await teacher.click('.bs-start');
  await teacher.waitForFunction(() => /^[123]$/.test(document.querySelector('.bs-count')?.textContent ?? ''));
  check(true, 'Big screen counts down');
  await Promise.all([ipad.waitForSelector('.type-text', { timeout: 5000 }), phone.waitForSelector('.type-text', { timeout: 5000 })]);
  await ipad.waitForSelector('.cel-banner', { state: 'detached', timeout: 5000 });
  check(true, 'Race again takes the rider from the results straight into the next race');
  check((await teacher.locator('.watch').count()) === 1, 'the finished race folds away when the next one starts');
  await ipad.waitForTimeout(3000);
  await keyType(ipad, await raceText(ipad), 20);
  await ipad.waitForSelector('.cel-banner', { timeout: 10000 });
  await phone.click('header.top-bar > .btn:first-child >> nth=0');
  await teacher.waitForSelector('.bs-podium:not([hidden]) .bs-step.place-1');
  check(chipNames.includes(await teacher.locator('.bs-step.place-1 .bs-step-name').textContent()), 'Big screen ends on a podium with the winner’s name');
  const bsFits = await teacher.evaluate(() => {
    const box = document.querySelector('.bigscreen').getBoundingClientRect();
    return [...document.querySelectorAll('.bs-lane, .bs-head > *, .bs-podium > *')].every((e) => { const b = e.getBoundingClientRect(); return !b.width || (b.left >= box.left - 1 && b.right <= box.right + 1 && b.top >= box.top - 1 && b.bottom <= box.bottom + 1); });
  });
  check(bsFits, 'everything on the Big screen fits the screen');
  await shot(teacher, '8d-big-screen-podium');
  await teacher.locator('.bs-podium').getByRole('button', { name: 'Close' }).click();
  check((await teacher.locator('.bigscreen').count()) === 0, 'Close takes the Big screen away');
  await phone.waitForSelector('.race-classmates');
  await teacher.waitForSelector('.watch.over');
  check(true, 'the rematch finishes');

  // The phone's rider opens Math: the teacher's skill waits on its own tab.
  const mathTab = phone;
  await mathTab.goto(`http://localhost:${PORT}/math/`);
  await mathTab.waitForSelector('.grade-tab.tab-class.on', { timeout: 6000 });
  const kidSkill = await mathTab.locator('.class-skills .skill-tile strong').allTextContents();
  check(kidSkill.length === 1 && kidSkill[0] === assigned.trim(), `Ben sees only the class goal's skill, not Ava's (${kidSkill.join(', ')})`);
  check(/Get to 70/.test(await mathTab.locator('.goal-card .goal-target').first().textContent()), 'the kid sees the target');
  check(/^For /.test((await mathTab.locator('.goal-card .goal-day').first().textContent()) ?? ''), 'the kid sees the day as plain words');
  await shot(mathTab, '8f-phone-goals');
  await mathTab.click('.class-skills .skill-tile');
  await mathTab.click('.pick-practice');
  await mathTab.waitForSelector('.skill-play');
  // A skill's first visit (grades 2 to 5) opens with a worked example: step through it.
  for (let i = 0; i < 8 && (await mathTab.locator('.mp-ex-next').count()); i++) await mathTab.click('.mp-ex-next');
  for (let i = 0; i < 4; i++) {
    const choices = await mathTab.locator('.mp-choice').count();
    if (choices) await mathTab.click('.mp-choice >> nth=0');
    else {
      await mathTab.keyboard.type('1');
      await mathTab.keyboard.press('Enter');
    }
    await mathTab.waitForTimeout(800);
    if (await mathTab.locator('.mp-gotit').count()) await mathTab.click('.mp-gotit');
  }
  await mathTab.click('.mp-done');
  await mathTab.waitForSelector('.drill-result');
  let scored = 0;
  for (let i = 0; i < 12 && !scored; i++) {
    await reloadBoard(teacher);
    const goal = teacher.locator('.tg-goal', { hasText: assigned.trim() }).first();
    await goal.waitFor({ timeout: 5000 });
    if (!(await goal.evaluate((d) => d.open))) await goal.locator('summary').click();
    scored = await goal.locator('.tg-table tbody tr', { hasText: 'Ben' }).locator('.tg-cell.low, .tg-cell.mid, .tg-cell.done').count();
    if (!scored) await teacher.waitForTimeout(1000);
  }
  check(scored === 1, 'the teacher’s goal board shows Ben’s SmartScore on the class goal');
  if (SHOTS) await teacher.locator('.tms-panel').screenshot({ path: `${SHOTS}/8e-teacher-goals.png` }).catch(() => undefined);
  // Ben missed that kind of question 3 times: the teacher sees a sticky spot with the very question
  // rebuilt from its seed, and that Ben could use a hand right now.
  let spot = 0;
  for (let i = 0; i < 12 && !spot; i++) {
    await reloadBoard(teacher);
    spot = await teacher.locator('.ts-spot', { hasText: assigned.trim() }).count();
    if (!spot) await teacher.waitForTimeout(1000);
  }
  check(spot === 1, 'the teacher sees Ben’s sticky spot on the class goal skill');
  check(/3\.OA\.C\.7 .* of \d+ reached/.test((await teacher.locator('.tg-std-report').textContent()) ?? ''), 'the standards report lists the goal’s standard with how many reached it');
  const spotEl = teacher.locator('.ts-spot', { hasText: assigned.trim() }).first();
  await spotEl.locator('summary').first().click();
  check(/Ben said 1/.test(await spotEl.textContent()) && /Answer \d/.test(await spotEl.textContent()), 'the sticky spot shows the question, Ben’s answer and the right one');
  await spotEl.getByText('Show the steps').click();
  check(await spotEl.locator('.ts-steps li').first().isVisible(), 'Show the steps opens the worked steps');
  await teacher.getByRole('button', { name: 'Refresh', exact: true }).click();
  await teacher.waitForTimeout(1500);
  check(await teacher.locator('.ts-spot', { hasText: assigned.trim() }).first().locator('.ts-steps li').first().isVisible().catch(() => false), 'an open sticky spot and its steps stay open when the board refreshes');
  check(/Ben/.test((await teacher.locator('.ts-help').textContent()) ?? ''), 'the teacher sees Ben could use a hand');
  // Class review from the sticky spot: the same skill on the board, answer and steps on a tap.
  await spotEl.locator('.ts-review').click();
  await teacher.waitForSelector('.cr-overlay .cr-card');
  check(/Question 1/.test(await teacher.locator('.cr-count').textContent()), 'Review with the class opens a question on the board');
  await teacher.click('.cr-show');
  check((await teacher.locator('.cr-answer .cr-ans').count()) === 1, 'Show answer reveals the answer and steps');
  if (SHOTS) await teacher.screenshot({ path: `${SHOTS}/8n-class-review.png` });
  await teacher.click('.cr-next');
  check(/Question 2/.test(await teacher.locator('.cr-count').textContent()), 'Next question builds a new one');
  check(!/Ben|Ava/.test((await teacher.locator('.cr-overlay').textContent()) ?? ''), 'the board shows no names');
  await teacher.locator('.cr-head').getByRole('button', { name: 'Change' }).click();
  await teacher.fill('.cr-own-q', 'What is 6 groups of 7?');
  await teacher.fill('.cr-own-a', '42');
  await teacher.click('.cr-own-go');
  check(/6 groups of 7/.test(await teacher.locator('.cr-own-card').textContent()), 'the teacher’s own question shows on the board');
  await teacher.click('.cr-close');
  check((await teacher.locator('.cr-overlay').count()) === 0, 'Close leaves Class review');
  // Printouts: a class page and a page per student.
  await teacher.click('.tg-print');
  await teacher.waitForSelector('.print-sheet .tp-page', { timeout: 5000 });
  check((await teacher.locator('.print-sheet .tp-kid').count()) >= 2, 'Print makes a class page and one page per student');
  if (SHOTS) await teacher.locator('.print-sheet').screenshot({ path: `${SHOTS}/8o-teacher-print.png` }).catch(() => undefined);
  await teacher.locator('.print-bar').getByRole('button', { name: 'Close' }).click();
  // The kid's class tab shows one shared number for the week, never per kid.
  await mathTab.goto(`http://localhost:${PORT}/math/`);
  await mathTab.waitForSelector('.class-week:not([hidden])', { timeout: 6000 }).catch(() => {});
  check(/Our class solved \d+ this week/.test((await mathTab.locator('.class-week').textContent().catch(() => '')) ?? ''), 'Ben sees how many his class solved this week');
  // The teacher sets a class goal for the week: one shared bar for Ben, then one cheer when the class gets there.
  await teacher.locator('.tw-goal').getByRole('button', { name: '100 problems' }).click();
  await teacher.waitForFunction(() => / of 100 solved/.test(document.querySelector('.tw-note')?.textContent ?? ''), null, { timeout: 5000 });
  check((await teacher.locator('.tw-goal [aria-pressed=true]').textContent()) === '100', 'the teacher sets a class goal of 100 for the week');
  await shot(teacher, '8p-teacher-week-goal');
  await mathTab.reload();
  await mathTab.waitForSelector('.class-goal .cg-bar', { timeout: 6000 });
  check(/\d+ of 100 solved/.test(await mathTab.locator('.cg-count').textContent()), 'Ben sees the class goal as one shared bar');
  check((await mathTab.locator('.class-cheer').count()) === 0, 'no cheer before the class gets there');
  await api.db.exec(`update class_week_counts set solved = 120 where class_code = '${code}'`);
  await mathTab.reload();
  await mathTab.waitForSelector('.class-cheer', { timeout: 6000 });
  check(/Our class did it/.test(await mathTab.locator('.class-cheer h2').textContent()), 'the first open after the class reaches the goal brings one dragon cheer');
  await mathTab.waitForTimeout(400);
  await shot(mathTab, '8q-class-goal-cheer');
  await mathTab.locator('.class-cheer').getByRole('button', { name: 'Hooray!' }).click();
  check(/Goal reached/.test(await mathTab.locator('.cg-count').textContent()), 'the bar shows the goal as reached');
  await shot(mathTab, '8r-class-goal-reached');
  await mathTab.reload();
  await mathTab.waitForSelector('.class-goal .cg-bar', { timeout: 6000 });
  await mathTab.waitForTimeout(1800);
  check((await mathTab.locator('.class-cheer').count()) === 0, 'the cheer comes only once');
  await teacher.locator('.tw-goal').getByRole('button', { name: 'No goal' }).click();
  await teacher.waitForFunction(() => /solved this week/.test(document.querySelector('.tw-note')?.textContent ?? ''), null, { timeout: 5000 });
  check((await teacher.locator('.tw-goal [aria-pressed=true]').textContent()) === 'Off', 'Off takes the class goal away again');
  if (SHOTS) {
    await teacher.locator('.ts-help').screenshot({ path: `${SHOTS}/8i-teacher-hand.png` });
    await teacher.locator('.ts-panel').screenshot({ path: `${SHOTS}/8j-teacher-sticky.png` });
  }
  // Check-in: Ben skips through all four areas; he sees "Start here" skills, and the teacher sees
  // his row and turns his next 3 skills into a goal for him alone.
  await mathTab.goto(`http://localhost:${PORT}/math/`);
  await mathTab.click('.check-in-btn');
  await mathTab.click('.grade-chip >> nth=2');
  for (let i = 0; i < 45 && !(await mathTab.locator('.check-in-done').count()); i++) {
    await mathTab.click('.wu-skip', { timeout: 3000 }).catch(() => {});
    await mathTab.waitForTimeout(420);
  }
  check((await mathTab.locator('.ci-skill').count()) >= 1, 'after the check-in Ben sees skills to start with, and no grade band');
  check(!/Grade \d/.test((await mathTab.locator('main').textContent()) ?? ''), 'the kid’s check-in result shows no grade');
  if (SHOTS) await shot(mathTab, '8l-phone-checkin-done');
  let ciRow = 0;
  for (let i = 0; i < 12 && !ciRow; i++) {
    await reloadBoard(teacher);
    ciRow = await teacher.locator('.tc-table tbody tr', { hasText: 'Ben' }).count();
    if (!ciRow) await teacher.waitForTimeout(1000);
  }
  check(ciRow === 1, 'the teacher sees Ben’s check-in');
  const goalsBefore = await teacher.locator('.tg-goal').count();
  await teacher.locator('.tc-table tbody tr', { hasText: 'Ben' }).locator('.tc-make').click();
  await teacher.waitForFunction((n) => document.querySelectorAll('.tg-goal').length === n + 1, goalsBefore, { timeout: 8000 }).catch(() => {});
  check((await teacher.locator('.tg-goal').count()) === goalsBefore + 1, 'one tap turns Ben’s next skills into a goal for him');
  await reloadBoard(teacher);
  await teacher.waitForSelector('.tc-table tbody tr', { timeout: 8000 }).catch(() => {});
  check(/Goal made/.test((await teacher.locator('.tc-table tbody tr', { hasText: 'Ben' }).locator('.tc-make').textContent().catch(() => '')) ?? ''), 'after a reload the check-in still shows Ben’s goal as made');
  if (SHOTS) await teacher.locator('.tc-panel').screenshot({ path: `${SHOTS}/8m-teacher-checkins.png` }).catch(() => undefined);

  // Spelling: Ben plays the class list (spelling every word wrong); the teacher sees his misses.
  await mathTab.goto(`http://localhost:${PORT}/spelling/`);
  await mathTab.waitForSelector('.rt-class-btn', { timeout: 6000 });
  await mathTab.click('.rt-class-btn');
  for (let step = 0; step < 160 && !(await mathTab.locator('.drill-result').count()); step++) {
    if (await mathTab.locator('.rt-start:visible').count()) await mathTab.click('.rt-start', { timeout: 2000 }).catch(() => {});
    else if (await mathTab.locator('.spell-peek:visible', { hasText: 'Ready' }).count()) await mathTab.locator('.spell-peek', { hasText: 'Ready' }).click({ timeout: 2000 }).catch(() => {});
    else if (await mathTab.locator('.drill-next:not([hidden]):visible').count()) await mathTab.locator('.drill-next:not([hidden]):visible').first().click({ timeout: 2000 }).catch(() => {});
    else if (await mathTab.locator('.tile-pad:visible button:not([disabled])').count()) await mathTab.locator('.tile-pad:visible button:not([disabled])').first().click({ timeout: 2000 }).catch(() => {});
    else if (await mathTab.locator('.tp-enter:visible').count()) {
      // Wrong on purpose, tapped on the letter pad like a kid.
      for (const k of ['z', 'q']) await mathTab.locator('.tp-key:visible', { hasText: new RegExp(`^${k}$`) }).first().click({ timeout: 2000 }).catch(() => {});
      await mathTab.locator('.tp-enter:visible').first().click({ timeout: 2000 }).catch(() => {});
    }
    await mathTab.waitForTimeout(350);
  }
  check((await mathTab.locator('.drill-result').count()) === 1, 'Ben finished a round of the class spelling words');
  let missesShown = '';
  for (let i = 0; i < 12 && !/[1-9]/.test(missesShown); i++) {
    await reloadBoard(teacher);
    const sg = teacher.locator('.tg-goal', { hasText: 'cloud' }).first();
    await sg.waitFor({ timeout: 5000 });
    if (!(await sg.evaluate((d) => d.open))) await sg.locator('summary').click();
    missesShown = ((await sg.locator('.tg-table tbody tr', { hasText: 'Ben' }).locator('td').last().textContent().catch(() => '')) ?? '');
    if (!/[1-9]/.test(missesShown)) await teacher.waitForTimeout(1000);
  }
  check(/[1-9]/.test(missesShown), `the teacher sees Ben's spelling misses on the class words (${missesShown})`);
  check((await teacher.locator('.tg-goal', { hasText: 'cloud' }).first().locator('.tg-missed li').count()) > 0, 'the spelling board lists the words missed most');
  if (SHOTS) await teacher.locator('.tg-goal', { hasText: 'cloud' }).first().screenshot({ path: `${SHOTS}/8h-teacher-spelling.png` }).catch(() => undefined);
  await teacher.getByRole('tab', { name: 'Live' }).click();
  // Back to the wing lobby, still in the class.
  await phone.goto(`http://localhost:${PORT}/`);
  await guestHome(phone);
  await phone.click('.class-chip');
  await toLobby(phone);

  // A shared iPad remembers the class for the next rider.
  await ipad.click('text=Back to wing');
  await ipad.click('header.top-bar > .btn:first-child >> nth=0');
  await ipad.click('header.top-bar > .btn:first-child >> nth=0');
  await ipad.click('.home-avatar');
  await ipad.click('.rider-chip >> text=Guest');
  await guestHome(ipad);
  await ipad.click('.tile-race');
  await ipad.click('.class-card');
  // The code is remembered on the shared iPad; the next kid types their own badge.
  check((await ipad.inputValue('.class-code-input')) === code, 'the shared iPad remembers the class code');
  // A classmate who knows Ben's number but not his word can't get into his nest.
  await ipad.fill('.badge-input', '2');
  await ipad.fill('.word-input', BADGE_WORDS[(BADGE_WORDS.indexOf(wordFor(2)) + 1) % 256]);
  await ipad.click('.wing-join .race-classmates');
  await ipad.waitForSelector('text=doesn’t match badge #2');
  check(true, 'badge #2 with the wrong word is turned away');
  await ipad.waitForTimeout(600);
  await shot(ipad, '9-ipad-wrong-word');
  await ipad.fill('.badge-input', '3');
  await ipad.fill('.word-input', wordFor(3));
  await ipad.click('.wing-join .race-classmates');
  await toLobby(ipad);
  check(true, 'the next kid on the shared iPad joins with their own badge');
  await shot(ipad, '9b-ipad-lobby');
  // Leaving reaches the teacher over the network: WebKit on CI can take longer than 5 s.
  await teacher.evaluate(() => window.scrollTo(0, 0));
  await teacher.getByRole('tab', { name: 'Live' }).click();
  await teacher.waitForFunction(() => document.querySelectorAll('.teacher .roster-chip:not(.absent)').length === 2, null, { timeout: 15000 });
  check(true, 'the old rider left the class when they left the screens');

  // The teacher removes Cara (badge 3): her device leaves the class next time it checks in.
  await teacher.setViewportSize({ width: 1280, height: 800 });
  await teacher.getByRole('tab', { name: 'Progress' }).click();
  await rowCount(teacher, 3, 3);
  check(true, 'Cara joined the Progress list');
  await teacher.locator('.rt-row', { hasText: 'Cara' }).click();
  teacher.once('dialog', (d) => d.accept());
  await teacher.click('text=Delete student');
  await rowCount(teacher, 2, 2);
  check(true, 'teacher deleted Cara and her badge');
  await ipad.click('header.top-bar > .btn:first-child >> nth=0');
  await ipad.click('text=🏁 Wing race');
  await ipad.waitForSelector('text=Scan your card again, or type it in.', { timeout: 5000 });
  check(true, 'the removed badge’s device is asked to join again');

  // Adding a student gives the next badge number.
  await teacher.fill('.add-student .label-input', 'Dev');
  await teacher.click('text=Add student');
  await teacher.waitForSelector('text=Dev is badge 4.');
  await rowCount(teacher, 3, 2);
  check(true, 'Add student gives Dev badge 4: the deleted badge 3 is never reused');

  // Fixing a mix-up: Ben's name goes on badge 4 and Dev's on badge 2 (swap).
  await teacher.locator('.rt-row', { hasText: 'Dev' }).click();
  await teacher.fill('.rider-sheet .badge-edit', '3');
  await teacher.click('.rider-sheet >> text=Done');
  await teacher.waitForSelector('text=belonged to a deleted student');
  check(true, 'a deleted badge number can’t be given to someone else');
  await teacher.fill('.rider-sheet .badge-edit', '2');
  teacher.once('dialog', (d) => d.accept());
  await teacher.click('.rider-sheet >> text=Done');
  await teacher.waitForFunction(() => [...document.querySelectorAll('.rt-name .rt-who')].map((e) => e.textContent).join(',') === '1Ava R,2Dev,4Ben', null, { timeout: 5000 });
  check(true, 'editing a badge number swaps two students’ names');

  // A new code keeps everyone; riders on the old code are asked for the new one.
  teacher.once('dialog', (d) => d.accept());
  await teacher.click('text=New class code');
  await teacher.waitForSelector('text=Print new badge cards with the new code');
  const newCode = (await teacher.locator('.teacher-code strong').textContent()).replace(/\s/g, '');
  check(newCode !== code, `the class got a new code (${newCode})`);
  await teacher.click('.modal >> text=Done');
  await rowCount(teacher, 3, 2);
  check(true, 'a new class code keeps every student');
  await phone.click('header.top-bar > .btn:first-child >> nth=0');
  await phone.click('text=🏁 Wing race');
  await phone.waitForSelector('text=That code has changed', { timeout: 5000 });
  check(true, 'a rider on the old code is asked for the new one');
  await teacher.waitForSelector('text=✓ Student list backed up');

  // An old card's link (no word) fills in the code and badge and asks for the word.
  const scanCtx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, userAgent: IPAD_UA });
  const scan = await scanCtx.newPage();
  scan.on('pageerror', (e) => check(false, `page error: ${e.message}`));
  await scan.goto(`http://localhost:${PORT}/?join=${newCode}-4`);
  await scan.waitForSelector('text=Type the secret word on your card', { timeout: 6000 });
  check((await scan.inputValue('.badge-input')) === '4', 'an old QR link without a word fills in the badge and asks for the word');
  // Scanning a new badge card opens keyflame.org/#join=CODE-BADGE-WORD&name=… and joins straight away.
  // Already open in this tab: only the # changes.
  await scan.goto(`http://localhost:${PORT}/#join=${newCode}-4-${wordFor(4)}&name=Ben`);
  await scan.waitForSelector('.wing-card', { timeout: 6000 });
  check((await scan.locator('.wing-badge strong').textContent()) === '#4' && !scan.url().includes('join='), 'a scanned QR link joins badge 4 and cleans the address');
  check((await scan.locator('.wing-name').textContent()) === 'Ben', 'the rider gets the name the teacher typed');
  await scan.click('header.top-bar > .btn:first-child >> nth=0');
  check((await scan.locator('.home-who strong').textContent()) === 'Ben', 'the home screen shows the teacher’s name for the rider');
  await scan.click('.class-chip');
  await scan.waitForTimeout(600);
  await shot(scan, '9c-ipad-qr-joined');
  await reloadBoard(teacher);
  await rowCount(teacher, 3, 3);
  check(true, 'the teacher sees the scanned badge join');

  // The teacher's iPad loses its saved data: code + password bring the class back.
  const fresh = await open({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, userAgent: IPAD_UA });
  await openClassroom(fresh);
  await fresh.fill('input[aria-label="Class code"]', newCode);
  await fresh.fill('input[type=password][autocomplete=current-password]', 'wrong-pass');
  await fresh.click('text=Open my class');
  await fresh.waitForSelector('text=That password doesn’t match');
  check(true, 'a wrong teacher password is turned away');
  await fresh.fill('input[type=password][autocomplete=current-password]', PASSWORD);
  await fresh.click('text=Open my class');
  await rowCount(fresh, 3, 3);
  const names = await fresh.locator('.rt-name strong').allTextContents();
  check(names.join(',') === 'Ava R,Dev,Ben', `code + password bring back every name (${names.join(', ')})`);
  await shot(fresh, '10-ipad-restored');

  // Safari cleared Ava's iPad: a grown-up brings her progress back from the class history.
  await fresh.locator('.rt-row', { hasText: 'Ava' }).click();
  await fresh.click('.rider-sheet >> text=Restore on this device', { timeout: 6000 });
  await fresh.waitForSelector('.restore-sheet');
  await fresh.waitForTimeout(500);
  await shot(fresh, '10b-ipad-restore-pick');
  await fresh.click('.restore-sheet >> text=New rider');
  await fresh.waitForSelector('.restore-sheet', { state: 'detached', timeout: 6000 });
  const back = await fresh.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('keyflame-save'));
    const p = s.profiles.find((x) => x.id === s.activeId);
    return { races: p.totals.races, embers: p.embers, badge: p.classBadge, seats: p.restoredSeats };
  });
  check(back.races >= 1 && back.embers > 0 && back.badge === 1 && back.seats?.length === 1, `Restore on this device rebuilds Ava from her history (${JSON.stringify(back)})`);
  await fresh.waitForTimeout(600);
  await shot(fresh, '10c-ipad-restored-nest');

  // The same iPad becomes a class iPad: Ava joins on it, so the class now needs the password.
  await fresh.goto(`http://localhost:${PORT}/#join=${newCode}-1-${wordFor(1)}&name=Ava`);
  await fresh.waitForSelector('.wing-card', { timeout: 6000 });
  await fresh.click('header.top-bar > .btn:first-child >> nth=0');
  await openClassroom(fresh);
  await fresh.waitForSelector('text=Kids play on this device');
  await fresh.waitForTimeout(400);
  await shot(fresh, '11-ipad-class-locked');
  await fresh.fill('.tm-unlock input[type=password]', 'nope-nope');
  await fresh.click('.tm-unlock >> text=Open');
  await fresh.waitForSelector('text=That password doesn’t match');
  await fresh.fill('.tm-unlock input[type=password]', PASSWORD);
  await fresh.click('.tm-unlock >> text=Open');
  await fresh.waitForSelector('.teacher-code');
  check(true, 'on a class iPad the class opens only with the teacher password');

  // Ben plays a lesson with no Wi-Fi: it waits on the iPad and reaches the class once it's back.
  await scan.goto(`http://localhost:${PORT}/`);
  await guestHome(scan);
  await scan.context().setOffline(true);
  await scan.click('.tile-lessons');
  await scan.click('.lesson-tile >> nth=0');
  await scan.waitForSelector('.type-text');
  await keyType(scan, await raceText(scan), 15);
  await scan.waitForSelector('text=Lesson passed!');
  await scan.waitForTimeout(1500);
  await scan.context().setOffline(false);
  await scan.evaluate(() => window.dispatchEvent(new Event('online')));
  let benActs = 0;
  for (let i = 0; i < 10 && !benActs; i++) {
    await teacher.click('.rt-row:has-text("Ben")');
    await teacher.waitForSelector('.rider-sheet .activity-list, .rider-sheet p:has-text("Nothing played")');
    benActs = await teacher.locator('.rider-sheet .activity-list li').count();
    await teacher.keyboard.press('Escape');
    if (!benActs) await teacher.waitForTimeout(1000);
  }
  check(benActs === 1, `a lesson played offline reached the class once Wi-Fi was back (${benActs} line)`);

  // A backup file opens the class only after picking a teacher password, even on a class iPad.
  const backup = JSON.stringify({ keyflame: 'teacher-backup', v: 1, code: newCode, key: teacherKey, roster: { 1: 'Ava R', 2: 'Ben' }, retired: [3] });
  const kidPad = await open({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, userAgent: IPAD_UA });
  await openClassroom(kidPad);
  await kidPad.setInputFiles('input[aria-label="Backup file"]', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
  await kidPad.waitForSelector('text=Pick a password to lock your class');
  check(!(await kidPad.locator('.teacher-code').count()), 'a backup file asks for a password before the class opens');
  await kidPad.fill('.tm-unlock input[type=password]', PASSWORD);
  await kidPad.locator('.tm-unlock').getByRole('button', { name: 'Open' }).click();
  await kidPad.waitForSelector('.teacher-code');
  check(true, 'with the password the backup file brings the class back');
  await kidPad.goto(`http://localhost:${PORT}/#join=${newCode}-1-${wordFor(1)}&name=Ava`);
  await kidPad.waitForSelector('.wing-card', { timeout: 6000 });
  await kidPad.click('header.top-bar > .btn:first-child >> nth=0');
  await openClassroom(kidPad);
  await kidPad.waitForSelector('text=Kids play on this device');
  check(true, 'once a kid plays there, the restored class needs the password again');

  // Leaving from the lobby is a grown-up's job too: the same question and Leave / Stay box as My wing.
  await kidPad.goto(`http://localhost:${PORT}/`);
  await guestHome(kidPad);
  await kidPad.click('.class-chip');
  await toLobby(kidPad);
  let native = false;
  kidPad.once('dialog', (d) => ((native = true), d.dismiss()));
  await kidPad.click('.class-lobby .leave-wing');
  await kidPad.waitForSelector('.gate-input');
  check(!native && (await kidPad.locator('.class-lobby .leave-confirm').isHidden()), 'Leave wing in the lobby asks the grown-up question first, with no browser pop-up');
  await passGate(kidPad);
  await kidPad.click('.class-lobby .leave-yes');
  await kidPad.waitForSelector('text=Left the wing. The dragons are safe.');
  check(true, 'a grown-up can take the rider out of the wing from the lobby');
} catch (e) {
  const where = String(e.stack ?? '').split('\n').find((l) => l.includes('check-classroom')) ?? '';
  check(false, `${String(e.message ?? e).split('\n')[0]} ${where.trim()}`);
  // Playwright's call log says why a tap never landed (hidden, moving, or covered by another element).
  console.log(String(e.message ?? e).split('\n').slice(1, 14).join('\n'));
  // Where every device was when it stopped.
  for (const [i, pg] of pages.entries()) await shot(pg, `fail-${i}`).catch(() => undefined);
}

await browser.close();
api.close();
server.kill();
console.log(failures ? `${failures} check(s) failed` : 'All classroom checks passed');
process.exit(failures ? 1 : 0);
