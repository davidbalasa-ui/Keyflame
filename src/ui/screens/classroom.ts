// Classroom mode. A teacher makes a class and gets a six-letter code; riders type the code
// and race classmates live on any device, with a shared class board. No accounts: riders
// show up only by their preset-word rider name and their dragon.

import { dragonSvg, stageFor } from '../../game/dragons';
import { withTabs } from '../tabBar';
import { activeDragon, capitalsKnown, factsUnlocked, isTouch, knownLetters } from '../../game/progress';
import {
  GATHER_MS, MAX_LANES, classRiderName, parseStudentList, classRaceText, estimateProgress, isClassCode, newRace, normalizeCode, quickRacers, raceHost, spacedCode,
  attendance, rematchRacers, teacherRacers, tickEvery, waitingRiders, BOARD_MODES, isBoardMode, rankBoard, type BoardMode, type Member, type RaceStart, type Tick,
} from '../../game/classroom';
import { classBoard, classRaceOk, clearClassBoard, startClassRace, teacherBoard, teacherRiders, createClass, joinBadge, setWingKind, newClassCode, type BoardRow, type TeacherClass } from '../../net/classApi';
import { reportToClass, riderSeat, setRiderSeat } from '../classTrack';
import { readBackupFile, readRetired, readRoster, writeRetired, writeRoster, type Roster } from '../rosterStore';

// The teacher dashboard (badge cards, sheets, the Progress tab, math boards) loads when a teacher
// opens it, not for every kid on first load. Once loaded, the buttons call it straight away.
type Dash = typeof import('./teacherDashboard');
let dashMod: Dash | null = null;
const loadDash = (): Promise<Dash> => import('./teacherDashboard').then((m) => (dashMod = m));
const withDash = (f: (d: Dash) => void): void => (dashMod ? f(dashMod) : void loadDash().then(f));
const badgeCards = (...a: Parameters<Dash['badgeCards']>): void => withDash((d) => void d.badgeCards(...a));
const classSheet = (...a: Parameters<Dash['classSheet']>): void => withDash((d) => void d.classSheet(...a));
const saveBackupFile = (...a: Parameters<Dash['saveBackupFile']>): void => withDash((d) => void d.saveBackupFile(...a));
import { classroomScene, teacherBackdropSvg } from '../teacherArt';
import { MIN_PASSWORD, deriveKeys, newSalt, pullVault, pushVault, type VaultKeys } from '../../net/teacherVault';
import { openClassLink, type ClassLink } from '../../net/classLink';
import { openBigScreen, type RaceView } from '../bigScreen';
import { classGoalBar } from '../classGoalBar';
import type { SessionSummary } from '../../engine/typing';
import type { InputMode } from '../../save/store';
import { go, inputMode, isGuest, profile, saveData, type Screen } from '../app';
import { button, h, svg } from '../dom';
import { sfx } from '../sound';
import { hub, topBar } from './hub';
import { liveRace, raceMap, type LiveRace } from './race';
import { leaveWingParts, wing, wingScreen } from './wing';
import { badgeWord } from '../../game/badgeWord';

export const LAST_CODE_KEY = 'keyflame-class-code';
const TEACHER_KEY = 'keyflame-teacher-class';
const BOARD_MODE_KEY = 'keyflame-board-mode';

/** How long a ready rider waits alone in the class lobby before being offered a course. */
const ALONE_MS = 12000;

export function readStore(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStore(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Private browsing: the code is typed again next time.
  }
}

const randomId = (): string => Math.random().toString(36).slice(2, 10);

function riderMember(): Member {
  const p = profile();
  const d = activeDragon(p);
  return {
    id: randomId(),
    name: classRiderName(p.name),
    look: d ? { tribe: d.tribe, palette: d.palette, stage: stageFor(d.xp), marking: d.marking ?? 0, stars: d.stars ?? 0, skin: d.skin } : null,
    role: 'rider',
    status: 'lobby',
    touch: isTouch(inputMode()),
    since: Date.now(),
    // A number, never a name: only the teacher's device knows whose badge it is.
    ...(p.classBadge ? { badge: p.classBadge } : {}),
  };
}

function memberArt(m: Member, cls: string): HTMLElement {
  const l = m.look;
  return svg(dragonSvg(l?.tribe ?? 'emberback', l?.palette ?? 0, l?.stage ?? 'hatchling', '', l?.skin, l?.marking ?? 0, l?.stars ?? 0), cls);
}

const STATUS_LABEL: Record<Member['status'], string> = { lobby: 'Here', waiting: 'Ready!', racing: 'Racing', done: 'Finished' };

/** `name` is only passed on the teacher's device, from the teacher's own list. */
function rosterChip(m: Member, me = false, name = m.name): HTMLElement {
  return h(
    'li',
    { class: `roster-chip status-${m.status}${me ? ' me' : ''}` },
    memberArt(m, 'roster-art'),
    h('span', { class: 'roster-name' }, me ? `${name} (you)` : name),
    h('small', { class: 'roster-status' }, STATUS_LABEL[m.status]),
  );
}

/** A student on the teacher's list who isn't online: greyed, with their badge number. */
function absentChip(badge: number, name: string): HTMLElement {
  return h('li', { class: 'roster-chip absent' }, h('span', { class: 'badge-num', 'aria-hidden': 'true' }, String(badge)), h('span', { class: 'roster-name' }, name), h('small', { class: 'roster-status' }, 'Not here'));
}

interface BoardOpts {
  /** Teacher's device only: the board with badge numbers, and the names from the teacher's list. */
  load?: () => Promise<Array<BoardRow & { badge?: number | null }>>;
  name?: (r: BoardRow & { badge?: number | null }) => string;
  empty?: string;
  /** What the teacher's board ranks now; kids' boards are always Fastest. */
  mode?: () => BoardMode;
}

type BoardLine = BoardRow & { badge?: number | null; gain?: number };
const IMPROVED_EMPTY = 'Nobody to show yet. Riders show up here when they get faster.';

function boardTable(rows: BoardLine[], highlight?: string, opts: BoardOpts = {}): HTMLElement {
  const mode = opts.mode?.() ?? 'fastest';
  if (!rows.length) return h('p', { class: 'fine board-empty' }, mode === 'improved' ? IMPROVED_EMPTY : opts.empty ?? 'No wing races yet.');
  const score = (r: BoardLine): [string, string] => (mode === 'improved' && r.gain !== undefined ? [`+${r.gain}`, ' WPM'] : mode === 'races' ? [String(r.races), r.races === 1 ? ' race' : ' races'] : [String(Math.round(r.best_wpm)), ' WPM']);
  return h(
    'ol',
    { class: 'class-board' },
    ...rows.map((r, i) =>
      h(
        'li',
        { class: r.rider === highlight ? 'me' : '' },
        h('span', { class: 'cb-place' }, i < 3 ? ['🥇', '🥈', '🥉'][i] : String(i + 1)),
        h('span', { class: 'cb-name' }, opts.name?.(r) ?? classRiderName(r.rider)),
        h('span', { class: 'cb-wpm' }, h('strong', {}, score(r)[0]), score(r)[1]),
        h('span', { class: 'cb-meta', title: r.touch ? 'Best race on a touch screen' : 'Best race on a keyboard' }, r.touch ? '📱' : '⌨️', ` ${r.wins}🏆`),
      ),
    ),
  );
}

/** A board panel that loads itself and has a refresh button. */
function boardPanel(code: string, highlight?: string, extra: HTMLElement | null = null, heading = '🏆 Wing board', opts: BoardOpts = {}): { el: HTMLElement; refresh: () => void } {
  const body = h('div', {}, h('p', { class: 'fine' }, 'Loading…'));
  let asked = 0;
  const refresh = (): void => {
    // Only the newest answer is drawn, so quick taps on the ranking can't land out of order.
    const mine = ++asked;
    // The teacher's board falls back to the plain one, which every server has.
    (opts.load ? opts.load().catch(() => classBoard(code)) : classBoard(code))
      .then((rows) => mine === asked && body.replaceChildren(boardTable(rows, highlight, opts)))
      .catch(() => mine === asked && body.replaceChildren(h('p', { class: 'fine' }, 'The class board needs internet.')));
  };
  refresh();
  const el = h('section', { class: 'board-panel' }, h('div', { class: 'board-head' }, h('h2', {}, heading), button('↻', refresh, 'btn ghost small', { 'aria-label': 'Refresh the class board' }), extra), body);
  return { el, refresh };
}

function linkBanner(link: ClassLink): HTMLElement {
  const el = h('p', { class: 'link-banner', role: 'status' });
  const render = (): void => {
    const s = link.state();
    el.hidden = s === 'online';
    el.textContent = s === 'connecting' ? 'Connecting…' : 'Can’t reach the class. Check the Wi-Fi.';
  };
  render();
  link.onChange(render);
  return el;
}

// ---------- Riders ----------

interface Session {
  code: string;
  link: ClassLink;
  /** The screen that is showing the class right now, if any. */
  here: 'lobby' | 'race' | null;
  /** The race on screen. A rematch replaces it without a trip through the lobby. */
  raceId?: string;
}

let session: Session | null = null;

function endSession(): void {
  session?.link.close();
  session = null;
}

async function startSession(code: string): Promise<Session> {
  if (session?.code === code) return session;
  endSession();
  const link = await openClassLink(code, riderMember());
  const s: Session = { code, link, here: null };
  link.onRace((race) => {
    // A race only pulls in riders who are looking at the class lobby.
    // "Race again" from the teacher also pulls in riders still looking at their results.
    const rematch = (): boolean => s.here === 'race' && link.me.status === 'done' && !!race.byTeacher;
    if ((s.here !== 'lobby' && !rematch()) || !race.racers.includes(link.me.id)) return;
    const begin = (): void => {
      if ((s.here !== 'lobby' && !rematch()) || session !== s) return;
      const live = liveFor(s, race);
      link.setStatus('racing');
      go(liveRace(race.courseId, live));
    };
    // A rider who tapped Race joins a classmate's race at once. Anyone else is only pulled
    // in by the teacher, and the server must confirm the teacher really started it (KF-06).
    if (link.me.status === 'waiting') return begin();
    if (!race.byTeacher) return;
    void classRaceOk(code, race.raceId, link.me.id).then((ok) => ok && begin(), () => undefined);
  });
  session = s;
  return s;
}

/** Leaving the class screens for anywhere else closes the link. */
function leftClass(s: Session): void {
  s.here = null;
  window.setTimeout(() => {
    if (session === s && s.here === null) endSession();
  }, 0);
}

function liveFor(s: Session, race: RaceStart): LiveRace {
  const link = s.link;
  const me = link.me;
  const byId = new Map(link.members().map((m) => [m.id, m]));
  const others = race.racers.filter((id) => id !== me.id);
  const ticks = new Map<string, Tick>();
  const done = new Map<string, { ms: number; wpm: number }>();
  let mine: { ms: number; wpm: number } | null = null;
  const list = h('ol', { class: 'live-results' });
  // After a teacher's race, riders wait here: "Race again" starts the next one in place.
  const wait = h('p', { class: 'rematch-wait', role: 'status', hidden: true }, h('span', { class: 'rematch-dot', 'aria-hidden': 'true' }), 'Waiting for your teacher…');

  // Places go by who crossed the line first, as the finishes arrive. Each device starts its
  // own race clock when the start reaches it, so race times can't be compared across devices.
  const order: string[] = [];
  const renderResults = (): void => {
    const rows = order.map((id) => (id === me.id ? { id, name: me.name, ...mine! } : { id, name: byId.get(id)?.name ?? 'Classmate', ...done.get(id)! }));
    // Classmates who left the class (closed the app, lost the Wi-Fi) aren't waited for.
    // Nor are those who tapped Back out of the race: they are in the lobby, not flying.
    const stillRacing = new Set(link.members().filter((m) => m.status === 'racing').map((m) => m.id));
    const flying = others.filter((id) => !done.has(id) && stillRacing.has(id)).length;
    list.replaceChildren(...rows.map((r, i) => h('li', { class: r.id === me.id ? 'me' : '' }, h('span', {}, `${i + 1}. ${r.name}`), h('strong', {}, `${Math.round(r.wpm)} WPM`))));
    if (flying) list.append(h('li', { class: 'flying' }, `${flying} still flying…`));
    wait.hidden = !(mine && race.byTeacher && link.members().some((m) => m.role === 'teacher'));
  };

  const room = link.joinRace(race.raceId, {
    tick: (id, progress, ms) => ticks.set(id, { progress, ms, at: performance.now() }),
    done: (id, ms, wpm) => {
      if (done.has(id) || !race.racers.includes(id)) return;
      done.set(id, { ms, wpm });
      order.push(id);
      renderResults();
    },
  });
  const offMembers = link.onChange(() => mine && renderResults());
  const every = tickEvery(race.racers.length);
  let lastSent = -Infinity;
  s.here = 'race';
  s.raceId = race.raceId;

  const p = profile();
  const typed = classRaceText(race, knownLetters(p), factsUnlocked(p), capitalsKnown(p));
  return {
    text: typed.text,
    factId: typed.factId,
    rivals: others.slice(0, MAX_LANES).map((id) => ({ id, name: byId.get(id)?.name ?? 'Classmate', look: byId.get(id)?.look ?? null })),
    racers: race.racers.length,
    progress: (id, now) => estimateProgress(ticks.get(id) ?? null, now, done.has(id), every),
    place: () => done.size + 1,
    report(progress, ms) {
      if (ms - lastSent < every) return;
      lastSent = ms;
      room.sendTick(progress, ms);
    },
    finish(ms: number, sum: SessionSummary, place: number, input: InputMode) {
      mine = { ms, wpm: sum.wpm };
      if (!order.includes(me.id)) order.push(me.id);
      room.sendDone(ms, sum.wpm, sum.accuracy);
      // Over the line: classmates and the teacher see this rider as finished, not still racing.
      link.setStatus('done');
      renderResults();
      reportToClass(profile(), { kind: 'class', wpm: sum.wpm, accuracy: sum.accuracy, place, racers: race.racers.length, touch: isTouch(input) });
    },
    results: () => (renderResults(), h('div', { class: 'live-results-card' }, h('strong', {}, 'Wing race'), list)),
    // Shown near the top of the results card: under the reward tiles a phone had it below the fold.
    waitLine: () => wait,
    back: () => go(classLobby(s.code)),
    leave() {
      offMembers();
      room.leave();
      // A rematch already took this rider into the next race.
      if (s.raceId !== race.raceId) return;
      link.setStatus('lobby');
      leftClass(s);
    },
  };
}

/** Where the lobby was opened from, so coming back from a wing race keeps the same Back button. */
let lobbyFrom: 'courses' | 'wing' = 'courses';

/** Straight to the lobby when this rider already joined their class. */
export function classRaceEntry(): (root: HTMLElement) => (() => void) | void {
  const seat = riderSeat(profile());
  return seat ? classLobby(seat.code, 'courses') : wing;
}

/** Shown when the class or badge this rider had no longer works. */
const joinWithNote = (note: string): Screen => wingScreen({ note });

/** The class lobby: who is here, a big Race button, and the class board. */
export function classLobby(code: string, from: 'courses' | 'wing' = lobbyFrom) {
  return (root: HTMLElement): (() => void) => {
    // Back goes where the rider came from, and the tab bar doesn't light Home for My wing.
    lobbyFrom = from;
    const main = h('main', { class: 'class-lobby' }, h('p', { class: 'fine' }, 'Connecting…'));
    root.append(from === 'wing' ? topBar(() => go(wing), 'My wing') : topBar(() => go(raceMap), 'Courses'), main);
    const stopTabs = withTabs(root, from === 'wing' ? null : 'home');
    let s: Session | null = null;
    let gather: number | undefined;
    let off: (() => void) | null = null;
    let gone = false;

    // Riders check in first: the class may have a new code, or the teacher may have
    // taken this badge out.
    const p = profile();
    const seat = riderSeat(p);
    const recheck = (note: string): void => {
      setRiderSeat(p, null, null);
      go(joinWithNote(note));
    };
    if (!seat || seat.code !== code) queueMicrotask(() => !gone && go(wing));
    else
      void joinBadge(seat, null).then(
        (status) => {
          if (gone) return;
          if (status === 'none') {
            writeStore(LAST_CODE_KEY, null);
            recheck('That code has changed. Ask for the new one.');
          } else if (status !== 'ok') recheck('Scan your card again, or type it in.');
          else connect();
        },
        // Offline check-ins don't stop a race; the link reports its own trouble.
        () => connect(),
      );

    const connect = (): void => void startSession(code)
      .then((sess) => {
        if (gone) return leftClass(sess);
        s = sess;
        s.here = 'lobby';
        s.link.setStatus('lobby');
        build(sess);
      })
      .catch(() => {
        if (!gone) main.replaceChildren(h('p', {}, 'Can’t reach the class. Check the Wi-Fi.'), button('Try again', () => go(classLobby(code))));
      });

    let readySince = 0;
    let aloneTimer: number | undefined;
    function build(sess: Session): void {
      const link = sess.link;
      const me = link.me;
      const roster = h('ul', { class: 'roster' });
      const raceBtn = button('', () => {
        sfx.click();
        link.setStatus(me.status === 'waiting' ? 'lobby' : 'waiting');
      }, 'btn race-classmates');
      const hint = h('p', { class: 'fine lobby-hint', 'aria-live': 'polite' });
      const board = boardPanel(code, me.name);
      let boardSeen = new Set<string>();

      const render = (): void => {
        const members = link.members();
        const riders = members.filter((m) => m.role === 'rider');
        roster.replaceChildren(rosterChip(me, true), ...riders.filter((m) => m.id !== me.id).map((m) => rosterChip(m)));
        const waiting = waitingRiders(members);
        const ready = me.status === 'waiting';
        raceBtn.textContent = ready ? '✓ Ready! Tap to cancel' : '🏁 I’m ready!';
        // A classmate just crossed the line: their new result is on its way to the board.
        const finishedNow = members.filter((m) => m.status === 'done').map((m) => m.id);
        if (finishedNow.some((id) => !boardSeen.has(id))) window.setTimeout(board.refresh, 2500);
        boardSeen = new Set(finishedNow);
        raceBtn.classList.toggle('ghost', ready);
        // Alone and ready for a while: say so, and offer a course so nobody waits forever.
        const alone = ready && waiting.length < 2;
        if (!alone) readySince = 0;
        else if (!readySince) {
          readySince = Date.now();
          clearTimeout(aloneTimer);
          aloneTimer = window.setTimeout(render, ALONE_MS + 50);
        }
        const longAlone = alone && Date.now() - readySince >= ALONE_MS;
        hint.replaceChildren(
          !ready ? '' : waiting.length >= 2 ? 'Get your fingers ready, starting soon…' : longAlone ? 'Nobody else is ready yet. ' : 'Waiting for a classmate to be ready…',
          longAlone ? button('Race a course while you wait', () => (sfx.click(), go(raceMap)), 'link') : '',
        );

        // The rider who has waited longest starts the race for everyone who is ready.
        const host = raceHost(waiting);
        if (ready && waiting.length >= 2 && host?.id === me.id) {
          gather ??= window.setTimeout(() => {
            gather = undefined;
            const now = waitingRiders(link.members());
            if (me.status === 'waiting' && now.length >= 2 && raceHost(now)?.id === me.id) link.startRace(newRace(quickRacers(now)));
          }, GATHER_MS);
        } else if (gather !== undefined) {
          clearTimeout(gather);
          gather = undefined;
        }
      };

      // The same grown-up question and Leave / Stay box as the My wing page.
      const leave = leaveWingParts(root, profile(), () => {
        writeStore(LAST_CODE_KEY, null);
        endSession();
        go(wingScreen({ note: 'Left the wing. The dragons are safe.', quiet: true }));
      });
      main.replaceChildren(
        linkBanner(link),
        h('div', { class: 'lobby-head' }, h('h1', {}, '🏁 Wing race'), h('span', { class: 'lobby-chips' }, h('span', { class: 'class-code-chip' }, spacedCode(code)), h('span', { class: 'my-badge pop-in', 'aria-label': `Your badge ${profile().classBadge ?? ''}` }, `#${profile().classBadge ?? '?'}`))),
        h('div', { class: 'lobby-race' }, raceBtn, hint),
        classGoalBar(profile()),
        h('h2', {}, 'Here now'),
        roster,
        board.el,
        h('p', { class: 'fine center' }, leave.link),
        leave.box,
      );
      render();
      off = link.onChange(render);
    }

    return () => {
      stopTabs();
      gone = true;
      clearTimeout(gather);
      clearTimeout(aloneTimer);
      off?.();
      if (s) {
        if (s.link.me.status === 'waiting') s.link.setStatus('lobby');
        if (s.here === 'lobby') leftClass(s);
      }
    };
  };
}

// ---------- Teachers ----------

/** The class this device teaches, and the keys that keep its locked backup up to date. */
type TeacherSave = TeacherClass & { vault?: VaultKeys; kind?: 'family'; kindMarked?: boolean };

/** True when a rider on this device (or this visit's guest) rides in the class: kids play here. */
function sharedDevice(code: string): boolean {
  return saveData().profiles.some((p) => p.classCode === code) || (isGuest() && profile().classCode === code);
}

function readTeacher(): TeacherSave | null {
  try {
    const t = JSON.parse(readStore(TEACHER_KEY) ?? 'null') as TeacherSave | null;
    return t && isClassCode(t.code) && typeof t.key === 'string' ? t : null;
  } catch {
    return null;
  }
}

const writeTeacher = (t: TeacherSave): void => writeStore(TEACHER_KEY, JSON.stringify(t));

/** The name a grown-up gave this badge, when their wing's list is on this device (a family iPad). */
export function localRosterName(code: string, badge: number): string | undefined {
  return readTeacher()?.code === code ? readRoster()[badge] || undefined : undefined;
}

/** A family wing made before the server stored wing kinds tells it once, so its riders count as family. */
function markFamilyWing(): void {
  const t = readTeacher();
  if (t?.kind !== 'family' || t.kindMarked) return;
  void setWingKind(t, 'family')
    .then((ok) => {
      const now = readTeacher();
      if (ok && now?.code === t.code) writeTeacher({ ...now, kindMarked: true });
    })
    .catch(() => undefined);
}

/** Where the teacher screen's Back button goes: a Grown-ups screen. */
let teacherBack: Screen | null = null;
/** A family wing is a class a parent makes for their kids: same codes, homelier words. */
let teacherKind: 'class' | 'family' = 'class';

/** From the Grown-ups tab, which has already asked the grown-up question. */
export function openTeacherFrom(back: Screen, kind: 'class' | 'family' = 'class'): void {
  teacherBack = back;
  teacherKind = kind;
  go(teacherScreen);
}

/** The illustrated banner on top of the teacher screens. */
function teacherHero(...content: HTMLElement[]): HTMLElement {
  return h('section', { class: 'tm-hero' + (content.some((c) => c.classList.contains('teacher-code')) ? ' slim' : '') }, svg(classroomScene(), 'tm-scene'), h('div', { class: 'tm-hero-body' }, ...content));
}

function stepCard(n: number, title: string, text: string): HTMLElement {
  return h('li', { class: 'tm-step' }, h('span', { class: 'tm-step-n', 'aria-hidden': 'true' }, String(n)), h('div', {}, h('strong', {}, title), h('p', {}, text)));
}

function field(label: string, input: HTMLElement, hint = ''): HTMLElement {
  return h('label', { class: 'tm-field' }, h('span', { class: 'tm-label' }, label), input, hint ? h('small', { class: 'tm-hint' }, hint) : null);
}

const HOME_SCREEN_TIP = 'On an iPad, tap Share → Add to Home Screen so Safari doesn’t clear Keyflame’s saved data.';

function passwordInput(label: string, autocomplete: string): HTMLInputElement {
  return h('input', { type: 'password', class: 'label-input', minlength: MIN_PASSWORD, autocomplete, 'aria-label': label, placeholder: `At least ${MIN_PASSWORD} characters` });
}

export const teacherScreen = (root: HTMLElement): (() => void) => {
  // Grown-up screens get a calm dashboard look of their own.
  document.body.classList.add('teacher-mode');
  let link: ClassLink | null = null;
  let raf = 0;
  /** Closes the projector view, while it is up. */
  let bigClose: (() => void) | null = null;
  let tab: 'live' | 'progress' = 'live';
  let progress: { stop: () => void } | null = null;
  const fam = (readTeacher()?.kind ?? teacherKind) === 'family';
  markFamilyWing();
  const back = h('header', { class: 'top-bar' }, button('← Back', () => go(teacherBack ?? hub), 'btn ghost small'), h('strong', {}, fam ? 'Family wing' : 'Classroom'), h('span'));
  const main = h('main', { class: 'teacher' });
  root.append(svg(teacherBackdropSvg(), 'tm-backdrop-wrap'), back, main);

  // Family wings say wing, kids and grown-up; classes say class, students and teacher.
  const wingW = fam ? 'wing' : 'class';
  const listW = fam ? 'Kids list' : 'Student list';
  const pwW = fam ? 'grown-up' : 'teacher';
  // The locked backup follows every change to the student list.
  const backupNote = h('p', { class: 'fine backup-note', role: 'status' });
  let syncTimer: number | undefined;
  /** Backs up the locked list. True only once Keyflame has it. */
  const syncNow = async (): Promise<boolean> => {
    const t = readTeacher();
    if (!t?.vault) {
      backupNote.textContent = `No ${pwW} password yet, so the ${listW.toLowerCase()} is only on this device.`;
      return false;
    }
    try {
      if (!(await pushVault(t, t.vault, readRoster(), readRetired()))) throw new Error('refused');
      backupNote.textContent = `✓ ${listW} backed up (${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })})`;
      return true;
    } catch {
      backupNote.textContent = `${listW} not backed up yet. It will try again after your next change. Check the Wi-Fi.`;
      return false;
    }
  };
  const syncSoon = (): void => {
    clearTimeout(syncTimer);
    syncTimer = window.setTimeout(() => void syncNow(), 800);
  };

  const makeClass = async (names: string[], password: string): Promise<void> => {
    main.replaceChildren(h('p', { class: 'fine' }, `Making your ${wingW}…`));
    try {
      const made = await createClass(fam ? 'family' : 'class');
      const vault = await deriveKeys(password, newSalt());
      const t: TeacherSave = { ...made, vault, ...(fam ? { kind: 'family' as const, kindMarked: true } : {}) };
      const roster: Roster = {};
      names.forEach((n, i) => (roster[i + 1] = n));
      writeRoster(roster);
      writeRetired([]);
      writeTeacher(t);
      writeStore(LAST_CODE_KEY, t.code);
      const backedUp = await syncNow();
      await show(t, 'progress');
      main.append(readySheet(t, backedUp));
    } catch {
      main.replaceChildren(h('p', {}, 'Can’t reach Keyflame right now. Check the Wi-Fi.'), button('Try again', () => void makeClass(names, password)));
    }
  };

  /** Shown once after making a class: paper and file copies of the student list. */
  const readySheet = (t: TeacherSave, backedUp: boolean): HTMLElement => {
    const sheet = h(
      'div',
      { class: 'modal-backdrop' },
      h(
        'div',
        { class: 'modal' },
        h('h2', {}, fam ? 'Your family wing is ready' : 'Your class is ready'),
        h('p', { class: 'teacher-code-inline' }, spacedCode(t.code)),
        h('p', {}, fam ? 'Print a card for each kid. They scan it to join.' : 'Print a card for each student. They scan it to join.'),
        // Families often share one device: each kid can join right here, no card needed.
        fam ? playHereRow(t) : null,
        h('div', { class: 'row center' }, button('Print badge cards', () => badgeCards(t, readRoster())), button(fam ? 'Kids sheet' : 'Class sheet', () => classSheet(t, readRoster()), 'btn ghost')),
        backedUp
          ? h('p', { class: 'fine' }, 'Your list is backed up and locked with your password. Open it on any device with the code and password.')
          : h('p', { class: 'fine warn' }, 'Your list isn’t backed up yet, so it is only on this device. Save a backup file now. Keyflame tries again after your next change.'),
        h('div', { class: 'row center' }, button('Save backup file', () => saveBackupFile(t), 'btn ghost small'), button('Done', () => sheet.remove(), 'btn small')),
      ),
    );
    return sheet;
  };

  /** Family wings: one button per kid that joins their badge as a rider on this device. */
  const playHereRow = (t: TeacherSave): HTMLElement | null => {
    const roster = readRoster();
    const kids = Object.entries(roster).map(([b, name]) => ({ badge: Number(b), name })).filter((k) => k.name);
    if (!kids.length) return null;
    return h(
      'div',
      { class: 'row center play-here' },
      ...kids.map((k) => button(`▶ ${k.name} plays here`, () => go(wingScreen({ join: { code: t.code, badge: k.badge, word: badgeWord(t.key, k.badge), name: k.name } })), 'btn ghost small')),
    );
  };

  const startForm = (): void => {
    const list = h('textarea', { class: 'student-list', rows: 6, placeholder: 'Ava\nBen\nCara\n…', 'aria-label': fam ? 'Your kids, one per line' : 'Your students, one per line' });
    const pw = passwordInput(fam ? 'Grown-up password' : 'Teacher password', 'new-password');
    const msg = h('p', { class: 'fine', role: 'status' });
    const make = (): void => {
      if (pw.value.length < MIN_PASSWORD) {
        msg.textContent = `Pick a ${fam ? 'grown-up' : 'teacher'} password of at least ${MIN_PASSWORD} characters.`;
        return pw.focus();
      }
      void makeClass(parseStudentList(list.value), pw.value);
    };

    const code = h('input', { type: 'text', class: 'label-input code-field', maxlength: 8, autocapitalize: 'characters', autocomplete: 'off', 'aria-label': fam ? 'Wing code' : 'Class code', placeholder: 'ABCDEF' });
    const pw2 = passwordInput(fam ? 'Grown-up password' : 'Teacher password', 'current-password');
    const msg2 = h('p', { class: 'fine', role: 'status' });
    const open = async (): Promise<void> => {
      const c = normalizeCode(code.value);
      if (!isClassCode(c)) return void (msg2.textContent = fam ? 'A wing code is 6 letters.' : 'A class code is 6 letters.');
      msg2.textContent = 'Opening…';
      try {
        const res = await pullVault(c, pw2.value);
        if (!res.ok) {
          msg2.textContent = res.why === 'none' ? (fam ? 'No wing with a grown-up password has that code.' : 'No class with a teacher password has that code.') : 'That password doesn’t match. Check it and try again.';
          return;
        }
        writeRoster(res.data.roster);
        writeRetired(res.data.retired ?? []);
        writeTeacher({ code: c, key: res.data.key, vault: res.keys });
        writeStore(LAST_CODE_KEY, c);
        void show(readTeacher()!, 'progress');
      } catch {
        msg2.textContent = 'Can’t open it right now. Check the Wi-Fi. If there were many wrong passwords, it opens again in an hour.';
      }
    };
    const file = h('input', { type: 'file', accept: '.json,application/json', class: 'visually-hidden', 'aria-label': 'Backup file' });
    file.addEventListener('change', () => {
      const f = file.files?.[0];
      if (!f) return;
      void f.text().then((text) => {
        const b = readBackupFile(text);
        if (!b) return void (msg2.textContent = `That isn’t a Keyflame ${wingW} backup file.`);
        // A backup file opens the class locked with a password, like every other way in.
        passwordForm({ code: b.code, key: b.key, ...(fam ? { kind: 'family' as const } : {}) }, () => {
          writeRoster(b.roster);
          writeRetired(b.retired);
        });
      });
    });

    const fileBtn = h('label', { class: 'btn ghost small file-btn' }, 'Open a backup file', file);
    const newCard = h(
      'section',
      { class: 'tm-card' },
      h('h2', {}, fam ? 'New family wing' : 'New class'),
      field(fam ? 'Kids' : 'Students', list, 'You can add more later.'),
      field(fam ? 'Grown-up password' : 'Teacher password', pw, 'Locks your list. You need it to open it on another device.'),
      msg,
      h('div', { class: 'tm-actions' }, button(fam ? 'Make the wing' : 'Make the class', make, 'btn tm-primary')),
    );
    const openCard = h(
      'section',
      { class: 'tm-card' },
      h('h2', {}, fam ? 'Open an existing wing' : 'Open an existing class'),
      h('div', { class: 'tm-grid2' }, field(fam ? 'Wing code' : 'Class code', code), field(fam ? 'Grown-up password' : 'Teacher password', pw2)),
      msg2,
      h('div', { class: 'tm-actions' }, button(fam ? 'Open my wing' : 'Open my class', () => void open(), 'btn ghost'), fileBtn),
    );
    const jump = (card: HTMLElement, first: HTMLElement): void => {
      card.scrollIntoView({ behavior: 'smooth', block: 'start' });
      first.focus({ preventScroll: true });
    };
    main.replaceChildren(
      fam
        ? teacherHero(h('h1', {}, 'Set up your family wing'), h('p', { class: 'tm-sub' }, 'Races and progress for your kids on any device, with no accounts.'))
        : teacherHero(h('h1', {}, 'Set up your class'), h('p', { class: 'tm-sub' }, 'Live races and typing progress for your class, with no student accounts.')),
      h(
        'div',
        { class: 'tm-actions tm-jump' },
        button(fam ? 'New family wing' : 'Make a new class', () => jump(newCard, list), 'btn tm-primary'),
        button(fam ? 'I already have a wing' : 'I already have a class', () => jump(openCard, code), 'btn ghost'),
      ),
      h(
        'ol',
        { class: 'tm-steps', 'aria-label': 'How it works' },
        stepCard(1, fam ? 'Add your kids' : 'Add your students', 'One name per line. Names stay on your device.'),
        stepCard(2, 'Print badge cards', 'One card each, with a QR code and a secret word.'),
        stepCard(3, fam ? 'Kids scan their card' : 'Students scan their card', 'The camera opens Keyflame and joins them. No accounts.'),
      ),
      newCard,
      openCard,
      h('p', { class: 'tm-tip' }, HOME_SCREEN_TIP),
    );
  };

  const start = (): void => {
    const t = readTeacher();
    if (!t) startForm();
    else if (t.vault && sharedDevice(t.code)) unlockForm(t, t.vault);
    // Kids play here and the class has no password yet: it gets one before it opens.
    else if (!t.vault && sharedDevice(t.code)) passwordForm(t);
    else void show(t);
  };

  /**
   * Picks the teacher password for a class that has none on this device (an old save, or a
   * backup file), then opens it. The locked list is backed up again with this password.
   */
  const passwordForm = (t: TeacherSave, before?: () => void): void => {
    const pw = passwordInput(fam ? 'Grown-up password' : 'Teacher password', 'new-password');
    const msg = h('p', { class: 'fine', role: 'status' });
    let busy = false;
    const save = async (): Promise<void> => {
      if (busy) return;
      if (pw.value.length < MIN_PASSWORD) return void (msg.textContent = `At least ${MIN_PASSWORD} characters.`);
      busy = true;
      const vault = await deriveKeys(pw.value, newSalt());
      before?.();
      const next: TeacherSave = { ...t, vault };
      writeTeacher(next);
      writeStore(LAST_CODE_KEY, next.code);
      await show(next, 'progress');
      void syncNow();
    };
    pw.addEventListener('keydown', (e) => e.key === 'Enter' && void save());
    main.replaceChildren(
      h(
        'section',
        { class: 'tm-card tm-unlock' },
        h('h2', {}, fam ? 'Family wing' : 'Classroom'),
        h('p', { class: 'fine' }, `Pick a password to lock your ${wingW}. Use it to open the ${wingW} on any device.`),
        field(fam ? 'Grown-up password' : 'Teacher password', pw),
        msg,
        h('div', { class: 'tm-actions' }, button('Open', () => void save(), 'btn tm-primary')),
      ),
    );
    pw.focus();
  };

  /**
   * On a device kids play on, the class opens only with the teacher password, because the
   * grown-up question alone won't stop an older kid. The teacher's own device skips this.
   */
  const unlockForm = (t: TeacherSave, vault: VaultKeys): void => {
    const pw = passwordInput(fam ? 'Grown-up password' : 'Teacher password', 'current-password');
    pw.removeAttribute('placeholder');
    const msg = h('p', { class: 'fine', role: 'status' });
    let busy = false;
    const tryIt = async (): Promise<void> => {
      if (busy) return;
      busy = true;
      msg.textContent = 'Checking…';
      const keys = await deriveKeys(pw.value, vault.salt).finally(() => (busy = false));
      if (keys.proof !== vault.proof) {
        msg.textContent = 'That password doesn’t match.';
        pw.select();
        return;
      }
      busy = true;
      void show(t);
    };
    pw.addEventListener('keydown', (e) => e.key === 'Enter' && void tryIt());
    main.replaceChildren(
      h(
        'section',
        { class: 'tm-card tm-unlock' },
        h('h2', {}, fam ? 'Family wing' : 'Classroom'),
        h('p', { class: 'fine' }, fam ? 'Kids play on this device, so the wing needs your password.' : 'Kids play on this device, so the class needs your password.'),
        field(fam ? 'Grown-up password' : 'Teacher password', pw),
        msg,
        h('div', { class: 'tm-actions' }, button('Open', () => void tryIt(), 'btn tm-primary')),
      ),
    );
    pw.focus();
  };

  async function show(t: TeacherSave, startTab: 'live' | 'progress' = tab): Promise<void> {
    main.replaceChildren(h('p', { class: 'fine' }, 'Connecting…'));
    bigClose?.();
    link?.close();
    try {
      link = await openClassLink(t.code, { id: randomId(), name: 'Teacher', look: null, role: 'teacher', status: 'lobby', touch: false, since: Date.now() });
    } catch {
      main.replaceChildren(h('p', {}, 'Can’t reach Keyflame right now. Check the Wi-Fi.'), button('Try again', () => void show(t)));
      return;
    }
    const l = link;
    const roster = h('ul', { class: 'roster' });
    const count = h('span', { class: 'fine' });
    // Names from this device's own list, by badge number. They are never sent anywhere.
    const realName = (badge: number | null | undefined): string | undefined => (badge ? readRoster()[badge] || undefined : undefined);
    const nameOf = (m: Member): string => realName(m.badge) ?? m.name;
    /** The newest race on this screen, for the projector view. */
    let current: RaceView | null = null;
    /** True once a race has finished here: the button then offers the next one. */
    let raced = false;
    const racersNow = (): Member[] => (raced || current?.over() ? rematchRacers(l.members()) : teacherRacers(l.members()));
    let starting = false;
    const startRace = (): void => {
      const racers = racersNow();
      if (racers.length < 1 || starting) return;
      starting = true;
      sfx.click();
      for (const old of races.querySelectorAll('.watch.over')) old.remove();
      const race = { ...newRace(racers), byTeacher: true };
      raceBtn.disabled = true;
      // Recorded on the server first, so kids' devices can check it came from the teacher.
      void startClassRace(t, race.raceId, race.racers)
        .then((ok) => (ok ? l.startRace(race) : alert('Can’t start the race. Check the Wi-Fi and try again.')))
        .catch(() => alert('Can’t start the race. Check the Wi-Fi and try again.'))
        .finally(() => {
          starting = false;
          raceBtn.disabled = false;
        });
    };
    const raceBtn = button('Start a race for everyone', startRace, 'btn race-classmates');
    const showBig = (): void => {
      if (bigClose) return;
      bigClose = openBigScreen({
        racers: racersNow,
        current: () => current,
        nameOf,
        art: memberArt,
        start: startRace,
        onChange: (cb) => l.onChange(cb),
        closed: () => (bigClose = null),
      });
    };
    const bigBtn = button('📺 Big screen', showBig, 'btn ghost big-screen-btn');
    const races = h('div', { class: 'teacher-races' });
    const clearBtn = button('Clear', () => {
      if (!confirm(`Clear every race from the ${wingW} board?`)) return;
      void clearClassBoard(t).then(() => board.refresh());
    }, 'btn ghost small');
    // What the board ranks is this teacher's choice, kept on this device.
    let boardMode: BoardMode = isBoardMode(readStore(BOARD_MODE_KEY)) ? (readStore(BOARD_MODE_KEY) as BoardMode) : 'fastest';
    const modeBtns = BOARD_MODES.map(([m, label]) =>
      button(label, () => {
        boardMode = m;
        writeStore(BOARD_MODE_KEY, m);
        paintModes();
        board.refresh();
      }, 'seg-btn'),
    );
    const paintModes = (): void =>
      modeBtns.forEach((b, i) => {
        const on = BOARD_MODES[i][0] === boardMode;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      });
    paintModes();
    const modeSeg = h('div', { class: 'seg board-mode', role: 'group', 'aria-label': 'What the board ranks' }, ...modeBtns);
    const board = boardPanel(t.code, undefined, h('div', { class: 'board-tools' }, modeSeg, clearBtn), fam ? 'Wing board' : 'Class board', {
      mode: () => boardMode,
      // Most improved needs each rider's recent and earlier speed, from the Progress list.
      load: async () => {
        const mode = boardMode;
        const [rows, speeds] = await Promise.all([teacherBoard(t), mode === 'improved' ? teacherRiders(t).catch(() => []) : []]);
        return rankBoard(rows, mode, speeds);
      },
      name: (r) => realName(r.badge) ?? classRiderName(r.rider),
      empty: 'No races yet. Start one above.',
    });

    const render = (): void => {
      const riders = l.members().filter((m) => m.role === 'rider');
      const list = readRoster();
      const att = attendance(Object.keys(list).map(Number).filter((b) => list[b]), l.members());
      roster.replaceChildren(...riders.map((m) => rosterChip(m, false, nameOf(m))), ...att.absent.map((b) => absentChip(b, list[b])));
      count.textContent = att.absent.length || att.total > riders.length ? `${att.here} of ${att.total} here` : riders.length === 1 ? '1 rider here' : `${riders.length} riders here`;
      raceBtn.textContent = raced ? '🏁 Race again' : 'Start a race for everyone';
      raceBtn.disabled = racersNow().length < 1;
    };

    l.onRace((race) => {
      const w = watchRace(l, race, nameOf, () => {
        board.refresh();
        raced = true;
        render();
      }, showBig);
      current = w.view;
      races.prepend(w);
    });

    const newCode = async (): Promise<void> => {
      if (!confirm(`Give this ${wingW} a new code? The old code stops working, so print new badge cards. Kids type the new code once; their badge numbers and words stay the same, and so does their progress.`)) return;
      const code = await newClassCode(t).catch(() => null);
      if (!code) return alert('Can’t change the code right now. Check the Wi-Fi.');
      const next = { ...t, code };
      writeTeacher(next);
      writeStore(LAST_CODE_KEY, code);
      await show(next, 'progress');
      const note = h('div', { class: 'modal-backdrop' });
      note.append(
        h('div', { class: 'modal' },
          h('h2', {}, fam ? 'New wing code' : 'New class code'),
          h('p', { class: 'teacher-code-inline' }, spacedCode(code)),
          h('p', {}, 'Print new badge cards with the new code. Badge numbers and words stay the same.'),
          h('div', { class: 'row center' }, button('Print badge cards', () => badgeCards(next, readRoster())), button('Done', () => note.remove(), 'btn ghost')),
        ),
      );
      main.append(note);
    };

    const setPassword = (): void => {
      const pw = passwordInput('New teacher password', 'new-password');
      const msg = h('p', { class: 'fine', role: 'status' });
      const box = h('div', { class: 'modal-backdrop' }, h('div', { class: 'modal' },
        h('h2', {}, 'Teacher password'),
        h('p', {}, `Locks your ${listW.toLowerCase()} and backs it up, so you can open this ${wingW} on any device with the code and this password.`),
        pw, msg,
        h('div', { class: 'row center' }, button('Cancel', () => box.remove(), 'btn ghost'), button('Save', () => {
          if (pw.value.length < MIN_PASSWORD) return void (msg.textContent = `At least ${MIN_PASSWORD} characters.`);
          void deriveKeys(pw.value, newSalt()).then((vault) => {
            t.vault = vault;
            writeTeacher(t);
            box.remove();
            void syncNow().then(() => passwordBtn.replaceChildren(fam ? 'Change grown-up password' : 'Change teacher password'));
          });
        })),
      ));
      main.append(box);
      pw.focus();
    };
    const passwordBtn = button(t.vault ? (fam ? 'Change grown-up password' : 'Change teacher password') : fam ? 'Set a grown-up password' : 'Set a teacher password', setPassword, 'btn ghost small');

    const { progressPanel } = dashMod ?? (await loadDash());
    progress?.stop();
    const prog = progressPanel(t, syncSoon);
    progress = prog;
    const live = h(
      'div',
      { class: 'tab-live' },
      h('div', { class: 'lobby-race' }, raceBtn, bigBtn, count),
      roster,
      races,
      board.el,
    );
    const manage = h(
      'section',
      { class: 'board-panel manage' },
      h('h2', {}, fam ? 'Wing' : 'Class'),
      backupNote,
      h('div', { class: 'row center' },
        button('Badge cards', () => badgeCards(t, readRoster()), 'btn ghost small'),
        button(fam ? 'Kids sheet' : 'Class sheet', () => classSheet(t, readRoster()), 'btn ghost small'),
        button('Save backup file', () => saveBackupFile(t), 'btn ghost small'),
        passwordBtn,
      ),
      h('div', { class: 'row center' }, button(fam ? 'New wing code' : 'New class code', () => void newCode(), 'btn ghost small'), button(fam ? 'Clear wing board' : 'Clear class board', () => clearBtn.click(), 'btn ghost small')),
      h('p', { class: 'fine' }, `A new code keeps every ${fam ? 'kid' : 'student'}, badge number and their progress. Use it if the code got out.`),
      h('p', { class: 'fine' }, HOME_SCREEN_TIP),
      h('p', { class: 'fine center' }, button(fam ? 'Make a new wing' : 'Make a new class', () => {
        if (confirm(`Make a brand new ${wingW}? To come back to this one later, use its code and your ${pwW} password.`)) {
          progress?.stop();
          link?.close();
          startForm();
        }
      }, 'link')),
    );
    const tabs = h('div', { class: 'seg tabs', role: 'tablist' });
    const showTab = (which: 'live' | 'progress'): void => {
      tab = which;
      live.hidden = which !== 'live';
      prog.el.hidden = which !== 'progress';
      manage.hidden = which !== 'progress';
      if (which === 'progress') prog.refresh();
      tabs.replaceChildren(
        button('Live', () => showTab('live'), `seg-btn${which === 'live' ? ' on' : ''}`, { role: 'tab', 'aria-selected': String(which === 'live') }),
        button('Progress', () => showTab('progress'), `seg-btn${which === 'progress' ? ' on' : ''}`, { role: 'tab', 'aria-selected': String(which === 'progress') }),
      );
    };

    main.replaceChildren(
      linkBanner(l),
      teacherHero(
        h(
          'div',
          { class: 'teacher-code' },
          h('div', {}, h('small', {}, fam ? 'Wing code' : 'Class code'), h('strong', {}, spacedCode(t.code))),
          h('p', { class: 'tm-sub' }, fam ? 'Kids scan their badge card to join.' : 'Students scan their badge card to join.'),
        ),
      ),
      tabs,
      live,
      prog.el,
      manage,
    );
    showTab(startTab);
    // Catch up on any list changes made while offline.
    void syncNow();
    render();
    l.onChange(render);
    cancelAnimationFrame(raf);
    const frame = (): void => {
      for (const el of races.querySelectorAll<HTMLElement>('.watch')) (el as HTMLElement & { step?: () => void }).step?.();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }

  start();
  return () => {
    document.body.classList.remove('teacher-mode');
    cancelAnimationFrame(raf);
    bigClose?.();
    clearTimeout(syncTimer);
    progress?.stop();
    link?.close();
  };
};

/** The teacher's view of one race: a bar per rider and the finish order. */
function watchRace(link: ClassLink, race: RaceStart, nameOf: (m: Member) => string, finished: () => void, bigScreen?: () => void): HTMLElement & { view: RaceView } {
  const byId = new Map(link.members().map((m) => [m.id, m]));
  const ticks = new Map<string, Tick>();
  const done = new Map<string, { ms: number; wpm: number }>();
  const rows = new Map<string, { bar: HTMLElement; tag: HTMLElement }>();
  const list = h('ul', { class: 'watch-bars' });
  for (const id of race.racers) {
    const m = byId.get(id);
    const bar = h('span', { class: 'wb-fill' });
    const tag = h('small', { class: 'wb-tag' });
    rows.set(id, { bar, tag });
    list.append(h('li', {}, m ? memberArt(m, 'wb-art') : null, h('span', { class: 'wb-name' }, m ? nameOf(m) : 'Classmate'), h('span', { class: 'wb-track' }, bar), tag));
  }
  const startedAt = performance.now();
  const el = h('section', { class: 'watch' }, h('div', { class: 'watch-head' }, h('h2', {}, 'Live race'), bigScreen ? button('📺 Big screen', bigScreen, 'btn ghost small big-screen-btn') : null), list) as unknown as HTMLElement & { step?: () => void; view: RaceView };
  const room = link.joinRace(race.raceId, {
    tick: (id, progress, ms) => ticks.set(id, { progress, ms, at: performance.now() }),
    done: (id, ms, wpm) => {
      if (done.has(id) || !rows.has(id)) return;
      done.set(id, { ms, wpm });
      // Places go by arrival, the way each rider's own device counts them.
      const order = [...done.entries()];
      order.forEach(([who, d], i) => (rows.get(who)!.tag.textContent = `${['🥇', '🥈', '🥉'][i] ?? `#${i + 1}`} ${Math.round(d.wpm)} WPM`));
      checkOver();
    },
  });
  // The race is over when every rider finished, left the class (closed the app, lost the
  // Wi-Fi), or tapped Back out of the race (seen racing, now back in the lobby).
  let over = false;
  const seenRacing = new Set<string>();
  const checkOver = (): void => {
    const members = link.members();
    const here = new Set(members.map((m) => m.id));
    for (const m of members) if (m.status === 'racing') seenRacing.add(m.id);
    const quit = (id: string): boolean => seenRacing.has(id) && members.some((m) => m.id === id && (m.status === 'lobby' || m.status === 'waiting'));
    for (const id of race.racers) {
      if (done.has(id) || !rows.get(id)) continue;
      if (quit(id)) rows.get(id)!.tag.textContent = 'Left';
      if (quit(id) || !here.has(id)) leftIds.add(id);
    }
    if (over || !race.racers.every((id) => done.has(id) || !here.has(id) || quit(id))) return;
    over = true;
    offMembers();
    list.append(...[...done.keys()].map((who) => rows.get(who)!.tag.closest('li')!));
    room.leave();
    el.querySelector('h2')!.textContent = 'Race finished';
    el.classList.add('over');
    window.setTimeout(finished, 1500);
  };
  const offMembers = link.onChange(checkOver);
  const progressOf = (id: string, now: number): number => estimateProgress(ticks.get(id) ?? null, now, done.has(id), tickEvery(race.racers.length));
  el.step = () => {
    const now = performance.now();
    for (const [id, r] of rows) r.bar.style.width = `${(progressOf(id, now) * 100).toFixed(1)}%`;
  };
  const leftIds = new Set<string>();
  el.view = {
    race,
    startedAt,
    member: (id) => byId.get(id),
    progress: progressOf,
    finishers: () => [...done.entries()].map(([id, d]) => ({ id, wpm: d.wpm })),
    left: (id) => leftIds.has(id),
    over: () => over,
  };
  // Old races fold away so the board stays in view.
  window.setTimeout(() => {
    if (!el.isConnected) return;
    offMembers();
    room.leave();
    el.remove();
  }, 5 * 60000);
  return el;
}
