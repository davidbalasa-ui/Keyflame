import { describe, expect, it } from 'vitest';
import { boardCounts, goalSkills, goalStatus, kidDayLabel, kidOrder, knownKind, nextSchoolDays, scoreBand, teacherDayLabel, timeLabel } from '../src/game/goals';
import { cleanGoals } from '../src/game/goals';
import { goalKids, goalTitle, noteGoalWord, GOAL_WORDS_MAX } from '../src/game/goals';
import { noteDay } from '../src/game/dayLog';
import { addSkillSecs, newRecord } from '../src/game/smartScore';
import { createProfile } from '../src/save/store';

const best = (m: Record<string, number>) => ({ best: (id: string) => m[id] });

describe('goals', () => {
  const g = (o: Partial<{ id: string; kind: string; items: string[]; target: number; due: string | null; at: string }>) => ({ id: 'g', kind: 'math', items: ['a', 'b'], target: 80, due: null, at: '2026-12-01', ...o });

  it('counts a goal reached from the best score on every skill', () => {
    expect(goalStatus(g({}), best({}))).toBe('new');
    expect(goalStatus(g({}), best({ a: 90 }))).toBe('working');
    expect(goalStatus(g({}), best({ a: 90, b: 79 }))).toBe('working');
    expect(goalStatus(g({}), best({ a: 90, b: 80 }))).toBe('reached');
  });

  it('counts spelling by the share of words known', () => {
    const sp = g({ kind: 'spell', items: ['cloud', 'shout', 'mouth', 'found'], target: 50 });
    const known = (k: Record<string, boolean>) => ({ best: () => undefined, known: (w: string) => k[w] });
    expect(goalStatus(sp, known({}))).toBe('new');
    expect(goalStatus(sp, known({ cloud: true, shout: false }))).toBe('working');
    expect(goalStatus(sp, known({ cloud: true, shout: true }))).toBe('reached');
  });

  it('orders kid goals: not reached first, soonest day, then newest', () => {
    const a = g({ id: 'a', due: '2026-12-10' });
    const b = g({ id: 'b', due: '2026-12-05' });
    const c = g({ id: 'c', due: null, at: '2026-12-03' });
    const d = g({ id: 'd', due: null, at: '2026-12-02', items: ['z'] });
    expect(kidOrder([a, b, c, d], best({ z: 100 })).map((x) => x.id)).toEqual(['b', 'a', 'c', 'd']);
  });

  it('gives Just Play the skills still below their goal, soonest first, each once', () => {
    const goals = [g({ id: 'x', items: ['a', 'b'], due: '2026-12-20' }), g({ id: 'y', items: ['c', 'a'], due: '2026-12-05', target: 70 }), g({ id: 'z', kind: 'spell', items: ['cloud'] }), g({ id: 'w', kind: 'quiz', items: ['q'] })];
    expect(goalSkills(goals, best({ c: 70 }))).toEqual(['a', 'b']);
    expect(goalSkills(goals, best({}))).toEqual(['c', 'a', 'b']);
  });

  it('shows kids a day in plain words, and nothing once it has passed', () => {
    const now = new Date(2026, 11, 2, 15); // Wednesday
    expect(kidDayLabel(null, now)).toBeNull();
    expect(kidDayLabel('2026-12-02', now)).toBe('For today');
    expect(kidDayLabel('2026-12-03', now)).toBe('For tomorrow');
    expect(kidDayLabel('2026-12-04', now)).toBe('For Friday');
    expect(kidDayLabel('2026-12-14', now)).toBe('For Dec 14');
    expect(kidDayLabel('2026-12-01', now)).toBeNull();
    expect(teacherDayLabel('2026-12-01', now)).toBe('was for Tue Dec 1');
    expect(kidDayLabel('2026-12-04T00:00:00.000Z', now)).toBe('For Friday');
  });

  it('offers the next five school days', () => {
    const fri = new Date(2026, 11, 4, 9);
    expect(nextSchoolDays(fri).map((d) => d.iso)).toEqual(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']);
    expect(nextSchoolDays(new Date(2026, 11, 2)).map((d) => d.label)).toEqual(['Tomorrow', 'Fri', 'Mon', 'Tue', 'Wed']);
  });

  it('sums the board and bands each cell', () => {
    expect(boardCounts(['new', 'working', 'reached', 'reached'])).toEqual({ new: 1, working: 1, reached: 2 });
    expect([scoreBand(undefined, 80), scoreBand(30, 80), scoreBand(60, 80), scoreBand(80, 80)]).toEqual(['none', 'low', 'mid', 'done']);
    expect([timeLabel(0), timeLabel(20), timeLabel(600), timeLabel(3900)]).toEqual(['—', 'under a minute', '10 min', '1 h 5 min']);
  });

  it('skips goal kinds this version does not know, and re-checks what the server sent', () => {
    expect(knownKind('math') && knownKind('spell') && knownKind('path')).toBe(true);
    expect(knownKind('quiz')).toBe(false);
    const out = cleanGoals([
      { id: '1', kind: 'math', items: ['g3-mult', 'not-a-skill'], target: 70, due: '2026-12-10', at: 'x' },
      { id: '2', kind: 'quiz', items: ['q'], target: 80, due: null, at: 'x' },
      { id: '3', kind: 'spell', items: ['cloud', 'Bad Word'], target: 999, due: 'soon', at: 'x' },
      { id: '4', kind: 'math', items: ['nope'], target: 80, due: null, at: 'x' },
    ]);
    expect(out.map((g) => [g.id, g.items, g.target, g.due])).toEqual([['1', ['g3-mult'], 70, '2026-12-10'], ['3', ['cloud'], 100, null]]);
  });

  it('works out who a goal is for, from this device’s roster', () => {
    const kids = [{ id: 'r1', badge: 1, name: 'Ava' }, { id: 'r2', badge: 2, name: 'Ben' }, { id: 'r3', badge: 3, name: 'Cara' }];
    const groups = [{ id: 'G', colour: 'blue' as const, badges: [2, 3] }];
    expect(goalKids({ badges: null, group_id: null }, kids, groups).length).toBe(3);
    expect(goalKids({ badges: [1], group_id: null }, kids, groups).map((k) => k.name)).toEqual(['Ava']);
    expect(goalKids({ badges: null, group_id: 'G' }, kids, groups).map((k) => k.name)).toEqual(['Ben', 'Cara']);
    expect(goalKids({ badges: null, group_id: 'gone' }, kids, groups)).toEqual([]);
    expect(goalTitle({ kind: 'spell', items: ['cloud', 'shout'] })).toBe('🔤 cloud + 1 more');
  });
});

describe('spelling goal words', () => {
  it('keeps misses only for words in the kid’s spelling goals', () => {
    const st: Parameters<typeof noteGoalWord>[0] = { assigned: { goals: [{ kind: 'spell', items: ['cloud', 'shout'] }, { kind: 'math', items: ['g3-mult'] }] } };
    noteGoalWord(st, 'cloud', true);
    noteGoalWord(st, 'cloud', false);
    noteGoalWord(st, 'storm', true);
    noteGoalWord(st, 'g3-mult', true);
    expect(st.goalWords).toEqual({ cloud: { m: 1, unsent: true } });
    const many = { assigned: { goals: [{ kind: 'spell', items: Array.from({ length: GOAL_WORDS_MAX + 5 }, (_, i) => `w${String.fromCharCode(97 + (i % 26))}${i}`) }] } };
    for (const w of many.assigned.goals[0].items) noteGoalWord(many, w, true);
    expect(Object.keys((many as { goalWords?: object }).goalWords ?? {}).length).toBe(GOAL_WORDS_MAX);
  });
});

describe('practice time', () => {
  it('counts at most 30 seconds per answer and marks the skill to send', () => {
    const r = newRecord();
    addSkillSecs(r, 12.4);
    addSkillSecs(r, 600);
    addSkillSecs(r, -5);
    expect(r.secs).toBe(42.4);
    expect(r.unsent).toBe(true);
  });

  it('keeps a per-day log for 60 days, an hour per round at most', () => {
    const p = createProfile('Ava');
    noteDay(p, 'math', 120, 10, '2026-12-01');
    noteDay(p, 'math', 99999, 5, '2026-12-01');
    noteDay(p, 'typing', 60, 300, '2026-12-01');
    expect(p.days).toEqual([{ d: '2026-12-01', math: { secs: 3720, n: 15 }, typing: { secs: 60, n: 300 } }]);
    for (let i = 0; i < 70; i++) noteDay(p, 'spelling', 1, 1, new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));
    expect(p.days!.length).toBe(60);
  });
});
