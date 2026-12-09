// The teacher's (or grown-up's) Math and Spelling panel: goals. A goal is some math skills or
// spelling words, a target (a SmartScore, or the share of words known), maybe a day it's for, and
// who it's for: everyone, a colour group, or some kids. Each goal has a board: who hasn't started,
// who is working, who reached it, with every kid's score per skill and time spent.
// Names stay on this device: the server knows badges and rider ids, and the roster here names them.

import { weekGoalRow } from './teacherWeekGoal';
import { MAX_ASSIGNED_SKILLS, cleanSkills, cleanWords } from '../game/assignments';
import {
  DEFAULT_TARGET, KNOWN_WORD_BOX, goalKids, goalTitle, MATH_TARGETS, MAX_GOALS, SPELL_TARGETS, boardCounts, goalStatus, knownKind, nextSchoolDays, scoreBand, teacherDayLabel, timeLabel, type GoalStatus,
} from '../game/goals';
import { GRADES, SKILLS, skillById, skillsIn } from '../game/mathSkills/catalog';
import { CCSS, CCSS_NOTICE } from '../game/mathSkills/ccss';
import { pathsIn } from '../game/mathPaths';
import type { GradeId } from '../game/mathSkills/types';
import {
  archiveGoal, saveGoal, saveGroup, teacherGoals, teacherGroups, teacherScoresFor, teacherWordResults, type WordResultRow, type GoalDraft, type GoalRow, type GoalScoreRow, type GroupColour, type GroupRow, type TeacherClass,
} from '../net/classApi';
import { button, h } from './dom';

export type { Kid } from '../game/goals';
import type { Kid } from '../game/goals';

export const COLOURS: Array<{ id: GroupColour; label: string; dot: string }> = [
  { id: 'red', label: 'Red', dot: '#ff8787' },
  { id: 'blue', label: 'Blue', dot: '#74c0fc' },
  { id: 'green', label: 'Green', dot: '#8ce99a' },
  { id: 'gold', label: 'Gold', dot: '#ffd43b' },
  { id: 'purple', label: 'Purple', dot: '#d0bfff' },
  { id: 'silver', label: 'Silver', dot: '#ced4da' },
];
/** Teacher-only: show Common Core codes in the skill picker (remembered while the page is open). */
let showStd = false;
let stdFilter = '';

const colourOf = (id: GroupColour): (typeof COLOURS)[number] => COLOURS.find((c) => c.id === id) ?? COLOURS[0];

export function mathSpellingPanel(t: TeacherClass, kids: () => Kid[], family: boolean): { el: HTMLElement; refresh: () => void } {
  let goals: GoalRow[] = [];
  let groups: GroupRow[] = [];
  let scores: GoalScoreRow[] = [];
  let wordRows: WordResultRow[] = [];
  const open = new Set<string>();
  let groupsOpen = false;
  const status = h('p', { class: 'fine', role: 'status' });
  const list = h('div', { class: 'tg-list' });
  const editor = h('div', { class: 'tg-editor', hidden: true });
  const groupsBox = h('div', { class: 'tg-groups' });
  const newBtn = button('＋ New goal', () => edit(null), 'btn small tg-new') as HTMLButtonElement;
  const someone = family ? 'Your kids see it next time they open Math or Spelling.' : 'Students see it next time they open Math or Spelling.';

  const who = (g: GoalRow): string => {
    if (g.badges) {
      const names = kids().filter((k) => g.badges!.includes(k.badge)).map((k) => k.name || `#${k.badge}`);
      return names.length <= 3 ? names.join(', ') : `${names.length} ${family ? 'kids' : 'students'}`;
    }
    if (g.group_id) {
      const gr = groups.find((x) => x.id === g.group_id);
      return gr ? `${colourOf(gr.colour).label} group` : 'A group';
    }
    return family ? 'Everyone' : 'Whole class';
  };

  // ---- The goal list and each goal's board ----
  const board = (g: GoalRow): HTMLElement => {
    const forKids = goalKids(g, kids(), groups).sort((a, b) => a.badge - b.badge);
    if (g.kind === 'spell') return spellBoard(g, forKids);
    const skills = g.items.map((id) => skillById(id)).filter((s): s is NonNullable<typeof s> => !!s);
    const row = (k: Kid): HTMLElement => {
      const mine = scores.filter((r) => r.rider_id === k.id);
      const secs = mine.filter((r) => g.items.includes(r.skill)).reduce((a, r) => a + (r.secs ?? 0), 0);
      return h(
        'tr',
        {},
        h('th', { scope: 'row' }, h('span', { class: 'badge-num' }, String(k.badge)), ' ', k.name),
        ...skills.map((s) => {
          const r = mine.find((x) => x.skill === s.id);
          const band = scoreBand(r?.best, g.target);
          return h('td', { class: `tg-cell ${band}`, title: r ? `${s.title}: now ${r.score}, best ${r.best}, ${r.answered} answered` : `${s.title}: not started` }, r ? (band === 'done' ? `✓ ${r.best}` : String(r.score)) : '·');
        }),
        h('td', { class: 'tg-time' }, timeLabel(secs)),
      );
    };
    return h(
      'div',
      { class: 'tg-board' },
      forKids.length
        ? h(
            'div',
            { class: 'tg-table-wrap' },
            h(
              'table',
              { class: 'tg-table' },
              h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, family ? 'Kid' : 'Student'), ...skills.map((s) => h('th', { scope: 'col', title: s.title }, s.title)), h('th', { scope: 'col' }, 'Time'))),
              h('tbody', {}, ...forKids.map(row)),
            ),
          )
        : h('p', { class: 'fine' }, 'No one is in this goal yet.'),
      h('p', { class: 'tg-legend fine' }, `✓ reached ${g.target} · a number is the SmartScore now · a dot means not started yet`),
    );
  };

  /** Spelling: each kid's words known / learning / not tried, and the words the group misses most. */
  const spellBoard = (g: GoalRow, forKids: Kid[]): HTMLElement => {
    const ids = new Set(forKids.map((k) => k.id));
    const rows = wordRows.filter((r) => ids.has(r.rider_id) && g.items.includes(r.word));
    const missed = g.items
      .map((w) => ({ w, n: rows.filter((r) => r.word === w).reduce((a, r) => a + r.misses, 0), who: rows.filter((r) => r.word === w && r.box < KNOWN_WORD_BOX && r.misses > 0) }))
      .filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n)
      .slice(0, 5);
    const nameOf = (id: string): string => forKids.find((k) => k.id === id)?.name ?? '';
    return h(
      'div',
      { class: 'tg-board' },
      h('p', { class: 'tg-words' }, g.items.join(', ')),
      forKids.length
        ? h(
            'div',
            { class: 'tg-table-wrap' },
            h(
              'table',
              { class: 'tg-table' },
              h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, family ? 'Kid' : 'Student'), h('th', { scope: 'col' }, 'Known'), h('th', { scope: 'col' }, 'Learning'), h('th', { scope: 'col' }, 'Not tried'), h('th', { scope: 'col' }, 'Misses'))),
              h(
                'tbody',
                {},
                ...forKids.map((k) => {
                  const mine = rows.filter((r) => r.rider_id === k.id);
                  const known = mine.filter((r) => r.box >= KNOWN_WORD_BOX).length;
                  const reached = known * 100 >= g.target * g.items.length;
                  return h(
                    'tr',
                    {},
                    h('th', { scope: 'row' }, h('span', { class: 'badge-num' }, String(k.badge)), ' ', k.name),
                    h('td', { class: `tg-cell ${reached ? 'done' : known ? 'mid' : 'none'}` }, reached ? `✓ ${known}` : String(known)),
                    h('td', {}, String(mine.length - known)),
                    h('td', { class: 'tg-time' }, String(g.items.length - mine.length)),
                    h('td', { class: 'tg-time' }, String(mine.reduce((a, r) => a + r.misses, 0))),
                  );
                }),
              ),
            ),
          )
        : h('p', { class: 'fine' }, 'No one is in this goal yet.'),
      missed.length
        ? h(
            'div',
            { class: 'tg-missed' },
            h('h4', {}, 'Missed most'),
            h(
              'ul',
              {},
              ...missed.map((m) =>
                h('li', {}, h('strong', {}, m.w), h('small', {}, ` ${m.n} miss${m.n === 1 ? '' : 'es'}`), m.who.length ? h('span', { class: 'tg-who-tricky' }, ` · still tricky for ${m.who.map((r) => nameOf(r.rider_id)).join(', ')}`) : null),
              ),
            ),
          )
        : null,
      h('p', { class: 'tg-legend fine' }, 'Known = spelled right on two different days.'),
    );
  };

  // Teacher-only: the standards in the active math goals, each with how many kids reached its target.
  const stdBox = h('details', { class: 'tg-std-report', hidden: true });
  const drawStandards = (active: GoalRow[]): void => {
    const by = new Map<string, { about: string; kids: Set<string>; reached: Set<string> }>();
    for (const g of active) {
      if (g.kind === 'spell') continue;
      const forKids = goalKids(g, kids(), groups);
      for (const id of g.items) {
        const std = CCSS[id];
        if (!std) continue;
        const e = by.get(std[0]) ?? { about: std[1], kids: new Set<string>(), reached: new Set<string>() };
        for (const k of forKids) {
          e.kids.add(k.id);
          const best = scores.find((r) => r.rider_id === k.id && r.skill === id)?.best ?? 0;
          if (best >= g.target) e.reached.add(k.id);
        }
        by.set(std[0], e);
      }
    }
    stdBox.hidden = family || !by.size;
    const rows = [...by.entries()].sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }));
    stdBox.replaceChildren(
      h('summary', {}, h('strong', {}, '📐 Standards in these goals')),
      h(
        'ul',
        { class: 'tg-std-list' },
        ...rows.map(([code, e]) => h('li', {}, h('b', {}, code), ` ${e.about} `, h('span', { class: 'tg-std-n' }, `${e.reached.size} of ${e.kids.size} reached`))),
      ),
      h('p', { class: 'fine' }, CCSS_NOTICE),
    );
  };

  const statusFor = (g: GoalRow, k: Kid): GoalStatus => {
    if (g.kind === 'spell') {
      const mine = wordRows.filter((r) => r.rider_id === k.id);
      return goalStatus(g, { best: () => undefined, known: (w) => { const r = mine.find((x) => x.word === w); return r ? r.box >= KNOWN_WORD_BOX : undefined; } });
    }
    const mine = scores.filter((r) => r.rider_id === k.id);
    return goalStatus(g, { best: (id) => mine.find((r) => r.skill === id)?.best });
  };

  const drawList = (): void => {
    const active = goals.filter((g) => !g.archived_at && knownKind(g.kind));
    const done = goals.filter((g) => g.archived_at && knownKind(g.kind)).slice(0, 10);
    newBtn.disabled = active.length >= MAX_GOALS;
    const card = (g: GoalRow): HTMLElement => {
      const forKids = goalKids(g, kids(), groups);
      const c = boardCounts(forKids.map((k) => statusFor(g, k)));
      const day = teacherDayLabel(g.due, new Date());
      const det = h(
        'details',
        { class: `tg-goal${g.archived_at ? ' archived' : ''}`, open: open.has(g.id) },
        h(
          'summary',
          {},
          h('span', { class: 'tg-goal-title' }, h('strong', {}, goalTitle(g)), h('small', {}, `${who(g)} · ${g.kind === 'spell' ? `${g.target}% of words` : `get to ${g.target}`}`)),
          day ? h('span', { class: `tg-day${day.startsWith('was') ? ' past' : ''}` }, day) : null,
          c ? h('span', { class: 'tg-counts', 'aria-label': `${c.reached} reached, ${c.working} working, ${c.new} not started` }, h('b', { class: 'reached' }, `✓ ${c.reached} reached`), h('b', { class: 'working' }, `✏️ ${c.working} working`), h('b', { class: 'new' }, `${c.new} not started`)) : null,
        ),
        board(g),
        g.archived_at
          ? null
          : h(
              'div',
              { class: 'tg-goal-btns' },
              button('Change', () => edit(g), 'btn ghost small'),
              button('Put away', () => void putAway(g), 'btn ghost small'),
            ),
      ) as HTMLDetailsElement;
      det.addEventListener('toggle', () => (det.open ? open.add(g.id) : open.delete(g.id)));
      return det;
    };
    drawStandards(active);
    list.replaceChildren(
      ...(active.length ? active.map(card) : [h('p', { class: 'fine tg-empty' }, 'No goals yet. Tap ＋ New goal to give skills a target and a day.')]),
      ...(done.length ? [h('h3', { class: 'tg-done-title' }, 'Put away'), ...done.map(card)] : []),
    );
  };

  const putAway = async (g: GoalRow): Promise<void> => {
    status.textContent = 'Saving…';
    try {
      if (!(await archiveGoal(t, g.id))) throw new Error('refused');
      status.textContent = 'Put away.';
      refresh();
    } catch {
      status.textContent = 'Can’t reach Keyflame right now. Check the Wi-Fi, then try again.';
    }
  };

  // ---- Groups (classes only): colours, never names on the server ----
  const drawGroups = (): void => {
    if (family) {
      groupsBox.replaceChildren();
      return;
    }
    const roster = kids().sort((a, b) => a.badge - b.badge);
    let colour: GroupColour = groups[0]?.colour ?? 'blue';
    const body = h('div', { class: 'tg-group-body' });
    const draw = (): void => {
      const gr = groups.find((g) => g.colour === colour);
      const inIt = new Set(gr?.badges ?? []);
      body.replaceChildren(
        h(
          'div',
          { class: 'seg small tg-colours', role: 'group', 'aria-label': 'Group colour' },
          ...COLOURS.map((c) =>
            button(
              h('span', {}, h('i', { class: 'tg-dot', style: `background:${c.dot}` }), ` ${c.label}`, groups.find((g) => g.colour === c.id)?.badges.length ? ` (${groups.find((g) => g.colour === c.id)!.badges.length})` : ''),
              () => ((colour = c.id), draw()),
              `seg-btn${c.id === colour ? ' on' : ''}`,
              { 'aria-pressed': String(c.id === colour) },
            ),
          ),
        ),
        roster.length
          ? h(
              'div',
              { class: 'tg-kid-chips' },
              ...roster.map((k) =>
                button(`#${k.badge} ${k.name}`, () => void toggle(k.badge), `tms-chip tg-kid${inIt.has(k.badge) ? ' on' : ''}`, { 'aria-pressed': String(inIt.has(k.badge)) }),
              ),
            )
          : h('p', { class: 'fine' }, 'Students show here once they join.'),
        h('p', { class: 'fine' }, 'Groups are only for you: students never see their group or its colour.'),
      );
    };
    const toggle = async (badge: number): Promise<void> => {
      const gr = groups.find((g) => g.colour === colour);
      const next = gr?.badges.includes(badge) ? gr.badges.filter((b) => b !== badge) : [...(gr?.badges ?? []), badge].sort((a, b) => a - b);
      status.textContent = 'Saving…';
      try {
        const id = await saveGroup(t, colour, next);
        if (!id) throw new Error('refused');
        if (gr) gr.badges = next;
        else groups.push({ id, colour, badges: next });
        status.textContent = 'Saved.';
        draw();
        drawList();
      } catch {
        status.textContent = 'Can’t reach Keyflame right now. Check the Wi-Fi, then try again.';
      }
    };
    draw();
    const box = h('details', { class: 'tg-groups-box', open: groupsOpen }, h('summary', {}, h('strong', {}, '👥 Groups'), h('small', {}, ' Put students in colour groups to give a group its own goal')), body) as HTMLDetailsElement;
    box.addEventListener('toggle', () => (groupsOpen = box.open));
    groupsBox.replaceChildren(box);
  };

  // ---- The goal editor ----
  const edit = (g: GoalRow | null): void => {
    const d: GoalDraft = g
      ? { id: g.id, kind: g.kind, items: [...g.items], target: g.target, due: g.due ? g.due.slice(0, 10) : null, badges: g.badges ? [...g.badges] : null, group: g.group_id }
      : { id: null, kind: 'math', items: [], target: DEFAULT_TARGET.math, due: null, badges: null, group: null };
    let grade: GradeId = (g && g.kind !== 'spell' ? skillById(g.items[0])?.grade : undefined) ?? '3';
    const note = h('small', { class: 'fine', role: 'status' });
    const body = h('div', { class: 'tg-ed-body' });
    const wordBox = h('textarea', {
      class: 'tms-words', rows: 4, maxlength: 2000, placeholder: 'cloud, shout, mouth, found', 'aria-label': 'Spelling words', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false',
    }) as HTMLTextAreaElement;
    if (d.kind === 'spell') wordBox.value = d.items.join(', ');
    const saveBtn = button(g ? 'Save changes' : 'Save goal', () => void submit(), 'btn small tg-save') as HTMLButtonElement;
    const chip = (label: string, on: boolean, onTap: () => void, extra: Record<string, string> = {}): HTMLElement =>
      button(label, onTap, `seg-btn${on ? ' on' : ''}`, { 'aria-pressed': String(on), ...extra });
    const items = (): string[] => (d.kind === 'spell' ? cleanWords(wordBox.value).words : d.items);
    // Standards filter: a code start like "4.NF" or "6.EE" shows matching skills from every grade.
    const stdInput = h('input', { type: 'text', class: 'label-input tg-std-input', maxlength: 16, placeholder: 'Code, like 4.NF', 'aria-label': 'Filter by standard code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', value: stdFilter }) as HTMLInputElement;
    stdInput.addEventListener('input', () => {
      stdFilter = stdInput.value;
      const at = stdInput.selectionStart;
      draw();
      stdInput.focus();
      if (at !== null) stdInput.setSelectionRange(at, at);
    });
    const pickable = () => {
      const f = stdFilter.trim().toUpperCase();
      if (!showStd || family || !f) return skillsIn(grade);
      return SKILLS.filter((s) => CCSS[s.id]?.[0].toUpperCase().startsWith(f));
    };

    const draw = (): void => {
      const days = nextSchoolDays(new Date());
      const roster = kids().sort((a, b) => a.badge - b.badge);
      const usable = groups.filter((x) => x.badges.length);
      const whoMode = d.badges ? 'kids' : d.group ? 'group' : 'all';
      const words = d.kind === 'spell' ? cleanWords(wordBox.value) : null;
      body.replaceChildren(
        h('h4', {}, 'What'),
        h(
          'div',
          { class: 'seg small', role: 'group', 'aria-label': 'Goal kind' },
          chip('🔢 Math skills', d.kind !== 'spell', () => {
            if (d.kind === 'spell') ((d.kind = 'math'), (d.items = []), (d.target = DEFAULT_TARGET.math), draw());
          }),
          chip('🔤 Spelling words', d.kind === 'spell', () => {
            if (d.kind !== 'spell') ((d.kind = 'spell'), (d.items = []), (d.target = DEFAULT_TARGET.spell), draw());
          }),
        ),
        ...(d.kind === 'spell'
          ? [
              wordBox,
              h('small', { class: 'fine' }, `${words!.words.length} word${words!.words.length === 1 ? '' : 's'}${words!.left.length ? `. Left out (letters only, 2 to 16, kid-safe): ${words!.left.slice(0, 8).join(', ')}` : ''}`),
            ]
          : [
              h(
                'div',
                { class: 'tms-chosen' },
                ...(d.items.length
                  ? d.items.map((id) => {
                      const s = skillById(id);
                      return button(h('span', {}, `${s?.title ?? id} `, h('small', {}, s ? (GRADES.find((x) => x.id === s.grade)?.short ?? '') : ''), ' ✕'), () => ((d.items = d.items.filter((x) => x !== id)), draw()), 'tms-chip', {
                        'aria-label': `Take off ${s?.title ?? id}`,
                      });
                    })
                  : [h('small', { class: 'fine' }, 'No skills yet. Pick some below.')]),
              ),
              h('div', { class: 'seg small tms-grades', role: 'group', 'aria-label': 'Grade' }, ...GRADES.map((x) => chip(x.short, x.id === grade && !(showStd && stdFilter), () => ((grade = x.id), (stdFilter = ''), draw()), { 'aria-label': x.label }))),
              // A whole Path as one goal: its skills, in order (kids see the next one lit).
              showStd && stdFilter
                ? ''
                : h(
                    'div',
                    { class: 'tg-paths', role: 'group', 'aria-label': 'Paths' },
                    h('small', { class: 'fine' }, 'Paths:'),
                    ...pathsIn(grade).map((path) => {
                      const on = path.skills.every((id) => d.items.includes(id));
                      return chip(`🧭 ${path.title}`, on, () => {
                        d.items = on ? d.items.filter((id) => !path.skills.includes(id)) : [...d.items, ...path.skills.filter((id) => !d.items.includes(id))].slice(0, MAX_ASSIGNED_SKILLS);
                        draw();
                      }, { 'aria-label': `${path.title} path, ${path.skills.length} skills` });
                    }),
                  ),
              family
                ? ''
                : h(
                    'div',
                    { class: 'tg-std-bar' },
                    chip('📐 Standards', showStd, () => ((showStd = !showStd), draw()), { 'aria-label': 'Show Common Core standards' }),
                    showStd ? stdInput : '',
                  ),
              h(
                'div',
                { class: 'tms-picker' },
                ...pickable().map((s) => {
                  const on = d.items.includes(s.id);
                  const std = showStd && !family ? CCSS[s.id] : undefined;
                  return button(
                    h('span', {}, h('strong', {}, s.title), h('small', {}, s.sample), std ? h('small', { class: 'tms-std' }, `${std[0]} · ${std[1]}`) : ''),
                    () => {
                      if (on) d.items = d.items.filter((x) => x !== s.id);
                      else if (d.items.length < MAX_ASSIGNED_SKILLS) d.items = [...d.items, s.id];
                      draw();
                    },
                    `tms-skill${on ? ' on' : ''}`,
                    { 'aria-pressed': String(on) },
                  );
                }),
              ),
            ]),
        h('h4', {}, d.kind === 'spell' ? 'Target: words known' : 'Target SmartScore'),
        h(
          'div',
          { class: 'seg small tg-targets', role: 'group', 'aria-label': 'Target' },
          ...(d.kind === 'spell' ? SPELL_TARGETS : MATH_TARGETS).map((n) => chip(d.kind === 'spell' ? (n === 100 ? 'All' : `${n}%`) : n === 100 ? '⭐ 100' : String(n), d.target === n, () => ((d.target = n), draw()))),
        ),
        h('h4', {}, 'For'),
        h(
          'div',
          { class: 'seg small tg-days', role: 'group', 'aria-label': 'Day it is for' },
          chip('Any time', !d.due, () => ((d.due = null), draw())),
          ...days.map((x) => chip(x.label, d.due === x.iso, () => ((d.due = x.iso), draw()), { 'aria-label': x.iso })),
          ...(d.due && !days.some((x) => x.iso === d.due) ? [chip(teacherDayLabel(d.due, new Date()) ?? d.due, true, () => draw())] : []),
        ),
        h('h4', {}, 'Who'),
        h(
          'div',
          { class: 'seg small tg-who', role: 'group', 'aria-label': 'Who it is for' },
          chip(family ? 'Everyone' : 'Whole class', whoMode === 'all', () => ((d.badges = null), (d.group = null), draw())),
          ...(family ? [] : usable.map((x) => chip(`${colourOf(x.colour).label} group`, d.group === x.id, () => ((d.group = x.id), (d.badges = null), draw())))),
          chip(family ? 'Pick kids' : 'Pick students', whoMode === 'kids', () => ((d.group = null), (d.badges = d.badges ?? []), draw())),
        ),
        ...(whoMode === 'kids'
          ? [
              h(
                'div',
                { class: 'tg-kid-chips' },
                ...roster.map((k) => {
                  const on = d.badges!.includes(k.badge);
                  return button(`#${k.badge} ${k.name}`, () => ((d.badges = on ? d.badges!.filter((b) => b !== k.badge) : [...d.badges!, k.badge].sort((a, b) => a - b)), draw()), `tms-chip tg-kid${on ? ' on' : ''}`, {
                    'aria-pressed': String(on),
                  });
                }),
              ),
            ]
          : []),
        h('div', { class: 'tg-ed-btns' }, button('Cancel', () => close(), 'btn ghost small'), saveBtn),
        note,
      );
      const ready = items().length > 0 && (whoMode !== 'kids' || d.badges!.length > 0);
      saveBtn.disabled = !ready;
    };
    wordBox.addEventListener('input', () => {
      const n = cleanWords(wordBox.value).words.length;
      saveBtn.disabled = n === 0;
      const small = wordBox.nextElementSibling;
      if (small) {
        const w = cleanWords(wordBox.value);
        small.textContent = `${w.words.length} word${w.words.length === 1 ? '' : 's'}${w.left.length ? `. Left out (letters only, 2 to 16, kid-safe): ${w.left.slice(0, 8).join(', ')}` : ''}`;
      }
    });
    const close = (): void => {
      editor.hidden = true;
      editor.replaceChildren();
      newBtn.hidden = false;
      newBtn.focus();
    };
    const submit = async (): Promise<void> => {
      const draft: GoalDraft = { ...d, items: d.kind === 'spell' ? cleanWords(wordBox.value).words : cleanSkills(d.items) };
      if (!draft.items.length) return;
      saveBtn.disabled = true;
      note.textContent = 'Saving…';
      try {
        const id = await saveGoal(t, draft);
        if (!id) throw new Error('refused');
        open.add(id);
        status.textContent = `Saved. ${someone}`;
        close();
        refresh();
      } catch {
        note.textContent = 'Can’t save right now. Check the Wi-Fi, then Save again.';
        saveBtn.disabled = false;
      }
    };
    newBtn.hidden = true;
    editor.hidden = false;
    editor.replaceChildren(h('h3', {}, g ? 'Change goal' : 'New goal'), body);
    draw();
    editor.scrollIntoView({ block: 'nearest' });
  };

  // Paper copies: a class page (every active goal with each kid's status) and one page per kid.
  const print = (): void => {
    const active = goals.filter((g) => !g.archived_at && knownKind(g.kind));
    const roster = kids().sort((a, b) => a.badge - b.badge);
    const word = (s: GoalStatus): string => (s === 'reached' ? 'Reached ✓' : s === 'working' ? 'Working' : 'Not started');
    const classPage = h(
      'div',
      { class: 'tp-page' },
      h('p', { class: 'tp-note no-print' }, 'From a Keyflame icon on an iPad home screen, open keyflame.org in Safari to print.'),
      h('h1', {}, family ? 'Family goals' : 'Class goals'),
      h('p', {}, new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })),
      ...active.map((g) => {
        const forKids = goalKids(g, roster, groups);
        return h(
          'section',
          { class: 'tp-goal' },
          h('h2', {}, `${goalTitle(g)} · ${g.kind === 'spell' ? `${g.target}% of words` : `get to ${g.target}`}`),
          h('table', { class: 'tp-table' }, h('tbody', {}, ...forKids.map((k) => h('tr', {}, h('th', {}, `#${k.badge} ${k.name}`), h('td', {}, word(statusFor(g, k))))))),
        );
      }),
    );
    const kidPage = (k: Kid): HTMLElement =>
      h(
        'div',
        { class: 'tp-page tp-kid' },
        h('h1', {}, k.name || `#${k.badge}`),
        ...active
          .filter((g) => goalKids(g, [k], groups).length)
          .map((g) =>
            h(
              'section',
              { class: 'tp-goal' },
              h('h2', {}, `${goalTitle(g)} · ${word(statusFor(g, k))}`),
              g.kind === 'spell'
                ? h('p', {}, `${wordRows.filter((r) => r.rider_id === k.id && g.items.includes(r.word) && r.box >= KNOWN_WORD_BOX).length} of ${g.items.length} words known`)
                : h('table', { class: 'tp-table' }, h('tbody', {}, ...g.items.map((id) => {
                    const r = scores.find((x) => x.rider_id === k.id && x.skill === id);
                    return h('tr', {}, h('th', {}, skillById(id)?.title ?? id), h('td', {}, r ? `best ${r.best}` : 'not started'));
                  }))),
            ),
          ),
      );
    void import('./screens/teacherDashboard').then((m) => m.printView(h('div', { class: 'tp-pages' }, classPage, ...roster.map(kidPage))));
  };

  let openedFirst = false;
  const refresh = (): void => {
    Promise.all([teacherGoals(t), family ? Promise.resolve([] as GroupRow[]) : teacherGroups(t).catch(() => [] as GroupRow[])])
      .then(async ([gs, grs]) => {
        goals = gs;
        groups = grs;
        const skills = [...new Set(gs.filter((g) => g.kind !== 'spell').flatMap((g) => g.items))].slice(0, 400);
        scores = skills.length ? await teacherScoresFor(t, skills).catch(() => scores) : [];
        wordRows = gs.some((g) => g.kind === 'spell') ? await teacherWordResults(t).catch(() => wordRows) : [];
        // The first active goal starts open, so progress shows without a tap.
        const first = gs.find((g) => !g.archived_at);
        // Only once: a teacher who folded every goal away keeps them folded on Refresh.
        if (first && !open.size && !openedFirst) open.add(first.id);
        openedFirst = true;
        drawList();
        if (!groupsBox.contains(document.activeElement)) drawGroups();
      })
      .catch(() => {
        status.textContent = 'Can’t reach Keyflame right now. Check the Wi-Fi.';
      });
  };

  const weekGoal = weekGoalRow(t, family);
  const el = h(
    'section',
    { class: 'board-panel tms-panel' },
    h('div', { class: 'board-head' }, h('h2', {}, '🎯 Math and Spelling goals'), button('🖨 Print', print, 'btn ghost small tg-print'), family ? '' : button('📽 Class review', () => void import('./classReview').then((m) => m.openClassReview()), 'btn ghost small tg-review'), newBtn),
    weekGoal.el,
    status,
    editor,
    list,
    stdBox,
    groupsBox,
  );
  refresh();
  return { el, refresh };
}
