// The teacher's (or grown-up's) Check-ins: for each kid, where they landed in four areas ("Gr 3"),
// growth since the check-in before (only whole grades), and their next 3 skills, which one tap
// turns into a goal for that kid. Kids never see grade bands. Names come from this device's roster.

import { AREAS, bandLabel, bandShort, gradesGrown, type AreaId } from '../game/checkIn';
import { DEFAULT_TARGET, type Kid } from '../game/goals';
import { skillById } from '../game/mathSkills/catalog';
import { saveGoal, teacherCheckins, teacherGoals, type CheckinRow, type GoalRow, type TeacherClass } from '../net/classApi';
import { button, h } from './dom';

export function checkinsPanel(t: TeacherClass, kids: () => Kid[], family: boolean, goalsChanged: () => void): { el: HTMLElement; refresh: () => void } {
  const body = h('div', { class: 'tc-body' });
  const status = h('p', { class: 'fine', role: 'status' });
  const made = new Set<string>();
  // A goal already on the board for this kid with these skills counts as made, after a reload too.
  let goals: GoalRow[] = [];
  const hasGoal = (k: Kid, next: string[]): boolean => {
    const want = [...next.slice(0, 3)].sort().join(',');
    return goals.some((g) => !g.archived_at && g.kind === 'math' && g.badges?.length === 1 && g.badges[0] === k.badge && [...g.items].sort().join(',') === want);
  };

  const draw = (rows: CheckinRow[]): void => {
    const byKid = new Map<string, CheckinRow[]>();
    for (const r of rows) byKid.set(r.rider_id, [...(byKid.get(r.rider_id) ?? []), r]);
    const roster = kids()
      .filter((k) => byKid.has(k.id))
      .sort((a, b) => a.badge - b.badge);
    el.hidden = !roster.length;
    if (!roster.length) return;
    const cell = (k: Kid, a: AreaId): HTMLElement => {
      const [now, before] = byKid.get(k.id)!;
      const grew = before ? gradesGrown(before[a], now[a]) : 0;
      return h('td', { class: 'tc-cell', title: `${AREAS.find((x) => x.id === a)!.title}: around ${bandLabel(now[a])}` }, bandShort(now[a]), grew ? h('span', { class: 'tc-grew', 'aria-label': `up ${grew} grade${grew === 1 ? '' : 's'}` }, ` ↑${grew}`) : '');
    };
    body.replaceChildren(
      h(
        'div',
        { class: 'tg-table-wrap' },
        h(
          'table',
          { class: 'tg-table tc-table' },
          h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, family ? 'Kid' : 'Student'), ...AREAS.map((a) => h('th', { scope: 'col', title: a.title }, `${a.icon} ${a.title.split(' ')[0]}`)), h('th', { scope: 'col' }, 'Next 3'))),
          h(
            'tbody',
            {},
            ...roster.map((k) => {
              const now = byKid.get(k.id)![0];
              const next = now.next.map((id) => skillById(id)).filter((s): s is NonNullable<typeof s> => !!s);
              const key = `${k.id}|${now.at}`;
              if (hasGoal(k, now.next)) made.add(key);
              const make = button(made.has(key) ? 'Goal made ✓' : 'Make a goal', () => void makeGoal(k, now, key, make as HTMLButtonElement), 'btn ghost small tc-make') as HTMLButtonElement;
              make.disabled = made.has(key) || !next.length;
              return h(
                'tr',
                {},
                h('th', { scope: 'row' }, h('span', { class: 'badge-num' }, String(k.badge)), ' ', k.name),
                ...AREAS.map((a) => cell(k, a.id)),
                h('td', { class: 'tc-next' }, h('span', { class: 'tc-skills' }, next.map((s) => s.title).join(' · ')), ' ', make),
              );
            }),
          ),
        ),
      ),
      h('p', { class: 'fine tg-legend' }, 'Around which grade each area landed. ↑ means up a whole grade since the check-in before. Kids see only “Start here”.'),
    );
  };

  const makeGoal = async (k: Kid, row: CheckinRow, key: string, btn: HTMLButtonElement): Promise<void> => {
    btn.disabled = true;
    try {
      const id = await saveGoal(t, { id: null, kind: 'math', items: row.next.slice(0, 3), target: DEFAULT_TARGET.math, due: null, badges: [k.badge], group: null });
      if (!id) throw new Error('refused');
      made.add(key);
      btn.textContent = 'Goal made ✓';
      status.textContent = `Made a goal for ${k.name || `#${k.badge}`}.`;
      goalsChanged();
    } catch {
      btn.disabled = false;
      status.textContent = 'Can’t save right now. Check the Wi-Fi, then try again.';
    }
  };

  const refresh = (): void => {
    Promise.all([teacherCheckins(t), teacherGoals(t).catch(() => goals)]).then(([rows, gs]) => {
      goals = gs;
      draw(rows);
    }, () => undefined);
  };
  const el = h('section', { class: 'board-panel tc-panel', hidden: true }, h('div', { class: 'board-head' }, h('h2', {}, '🧭 Check-ins')), status, body);
  refresh();
  return { el, refresh };
}
