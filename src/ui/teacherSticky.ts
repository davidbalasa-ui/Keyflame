// The teacher's (or grown-up's) "Sticky spots" and "Could use a hand" panel. A sticky spot is a
// kind of question a kid has missed 3 times in 14 days without 3 right since. The kid's device
// sends only the skill, the kind, counts and the seeds of missed questions; this device rebuilds
// each question from its seed (stories say "your dragon") and names kids from its own roster.

import { skillById } from '../game/mathSkills/catalog';
import { answerText } from '../game/mathSkills/num';
import { GEN_VERSION, buildProblem } from '../game/mathSeed';
import { givenText, handText, rankSpots, type HandWhy } from '../game/stickySpots';
import type { Kid } from '../game/goals';
import { teacherHelp, teacherSticky, type HelpRow, type StickyRow, type TeacherClass } from '../net/classApi';
import { slotInVisual } from '../game/mathSkills/slot';
import { visualSvg } from './mathVisual';
import { button, h } from './dom';

const levelOf = (row: StickyRow): 0 | 1 | 2 => {
  const lv = row.samples[row.samples.length - 1]?.lv;
  return lv === 1 || lv === 2 ? lv : 0;
};

const MAX_GROUPS = 8;

/** The question a sample was, rebuilt, or null when another version of Keyflame made it. */
function rebuild(skill: string, s: StickyRow['samples'][number]): ReturnType<typeof buildProblem> {
  if (s.gv !== GEN_VERSION) return null;
  const lv = s.lv === 1 || s.lv === 2 ? s.lv : 0;
  return buildProblem(skill, lv, s.seed >>> 0, s.story, null);
}

export { givenText };

const ago = (iso: string, now: number): string => {
  const min = Math.max(0, Math.round((now - Date.parse(iso)) / 60e3));
  return min < 1 ? 'just now' : `${min} min ago`;
};

export function stickyPanel(t: TeacherClass, kids: () => Kid[], family: boolean): { el: HTMLElement; help: HTMLElement; refresh: () => void } {
  const nameOf = (rid: string): string => {
    const k = kids().find((x) => x.id === rid);
    return k ? k.name || `#${k.badge}` : '';
  };
  const helpBox = h('section', { class: 'board-panel ts-help', 'aria-live': 'polite' });
  const list = h('div', { class: 'ts-list' });
  const status = h('p', { class: 'fine' });

  const drawHelp = (rows: HelpRow[]): void => {
    const now = Date.now();
    const shown = rows.filter((r) => nameOf(r.rider_id));
    helpBox.hidden = !shown.length;
    helpBox.replaceChildren(
      h('h3', {}, '🙋 Could use a hand'),
      h(
        'ul',
        {},
        ...shown.map((r) =>
          h('li', {}, h('b', {}, nameOf(r.rider_id)), ` · ${skillById(r.skill)?.title ?? r.skill} · ${handText[r.why as HandWhy] ?? ''} · `, h('span', { class: 'fine' }, ago(r.at, now))),
        ),
      ),
    );
  };

  // What the teacher opened stays open when the list refreshes every 30 seconds.
  const opened = new Set<string>();
  const keepOpen = (d: HTMLElement, key: string): HTMLElement => {
    d.addEventListener('toggle', () => ((d as HTMLDetailsElement).open ? opened.add(key) : opened.delete(key)));
    return d;
  };

  const question = (row: StickyRow): HTMLElement => {
    const s = [...row.samples].reverse().find((x) => rebuild(row.skill, x));
    const built = s ? rebuild(row.skill, s) : null;
    if (!s || !built) return h('p', { class: 'fine' }, 'Missed a question like this a few times.');
    const p = built.problem;
    const opts = p.answer.kind === 'choice' ? p.answer.options : undefined;
    const said = givenText(s.given, opts);
    const pic = h('div', { class: 'ts-pic' });
    if (p.visual) pic.innerHTML = visualSvg(p.visual, slotInVisual(p));
    return h(
      'div',
      { class: 'ts-q' },
      h('p', { class: 'ts-text' }, ...p.text.split('\n').flatMap((line, i) => (i ? [h('br'), line] : [line]))),
      p.big ? h('p', { class: 'ts-big' }, p.big) : '',
      p.visual ? pic : '',
      h('p', {}, said ? h('span', { class: 'ts-said' }, `${nameOf(row.rider_id) || 'They'} said ${said}`) : '', said ? ' · ' : '', h('span', { class: 'ts-right' }, `Answer ${answerText(p.answer)}`)),
      keepOpen(h('details', { open: opened.has(`steps:${row.skill}`) }, h('summary', {}, 'Show the steps'), h('ol', { class: 'ts-steps' }, ...p.steps.map((x) => h('li', {}, x)))), `steps:${row.skill}`),
    );
  };

  const draw = (rows: StickyRow[]): void => {
    const groups = rankSpots(rows.filter((r) => nameOf(r.rider_id)));
    status.textContent = groups.length ? '' : family ? 'No sticky spots right now.' : 'No sticky spots right now. They show when a student keeps missing one kind of question.';
    list.replaceChildren(
      ...groups.slice(0, MAX_GROUPS).map((g) => {
        const names = g.rows.map((r) => nameOf(r.rider_id));
        const newest = [...g.rows].sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))[0];
        return keepOpen(h(
          'details',
          { class: 'ts-spot', open: opened.has(g.skill) },
          h('summary', {}, h('b', {}, skillById(g.skill)?.title ?? g.skill), ` · ${names.length === 1 ? names[0] : `${names.length} ${family ? 'kids' : 'students'}`}`),
          names.length > 1 ? h('p', { class: 'ts-names' }, names.join(', ')) : '',
          question(newest),
          // Reteach: put this kind of question on the board for everyone (classes only).
          family ? '' : button('📽 Review with the class', () => void import('./classReview').then((m) => m.openClassReview({ skill: g.skill, level: levelOf(newest) })), 'btn ghost small ts-review'),
        ), g.skill);
      }),
    );
  };

  const refresh = (): void => {
    teacherSticky(t).then(draw, () => undefined);
    teacherHelp(t).then(drawHelp, () => undefined);
  };

  const el = h(
    'section',
    { class: 'board-panel ts-panel' },
    h('div', { class: 'board-head' }, h('h2', {}, '🧩 Sticky spots')),
    h('p', { class: 'fine' }, family ? 'Questions someone keeps missing, with what they said.' : 'Questions someone keeps missing, with what they said. Review one with the class, or help them on their own.'),
    status,
    list,
  );
  helpBox.hidden = true;
  refresh();
  return { el, help: helpBox, refresh };
}
