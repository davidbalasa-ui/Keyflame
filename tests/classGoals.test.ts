import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { badgeWord, wordIndex } from '../src/game/badgeWord';

describe('goals in the database', () => {
  let db: PGlite;
  const call = async <T = Record<string, unknown>>(fn: string, args: Record<string, unknown> = {}): Promise<T[]> => {
    const names = Object.keys(args);
    return db.transaction(async (tx) => {
      await tx.exec('set local role anon');
      const out = await tx.query<T>(`select * from public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(', ')})`, names.map((n) => args[n]));
      return out.rows;
    });
  };
  const one = async <T>(fn: string, args: Record<string, unknown>): Promise<T> => Object.values((await call(fn, args))[0])[0] as T;
  const K1 = '1'.repeat(32);
  const K2 = '2'.repeat(32);
  const K3 = '3'.repeat(32);
  let code = '';
  let key = '';
  const join = (badge: number, k: string) =>
    one<string>('join_badge', { p_code: code, p_badge: badge, p_word: wordIndex(badgeWord(key, badge)), p_rider_key: k, p_name: 'Brave Comet' });
  const goal = (extra: Record<string, unknown>) =>
    one<string | null>('teacher_save_goal', { p_code: code, p_key: key, p_id: null, p_kind: 'math', p_items: ['g3-mult-tens'], p_target: 80, p_due: null, p_badges: null, p_group: null, ...extra });
  const goalsFor = (badge: number, k: string) => one<{ status: string; goals?: Array<{ id: string; kind: string; items: string[]; target: number; due: string | null }> }>('class_goals_for', { p_code: code, p_badge: badge, p_rider_key: k });
  const lists = async () => (await db.query<{ math_skills: string[]; spell_words: string[] }>('select math_skills, spell_words from classes where code = $1', [code])).rows[0];
  const unslow = () => db.exec(`update class_skill_scores set updated_at = updated_at - interval '1 minute'`);

  beforeAll(async () => {
    db = new PGlite();
    await db.exec('create role anon; create role authenticated; grant usage on schema public to anon, authenticated;');
    const migrations = import.meta.glob<string>('../supabase/migrations/*.sql', { query: '?raw', import: 'default', eager: true });
    for (const f of Object.keys(migrations).sort()) await db.exec(migrations[f]);
    const [c] = await call<{ class_code: string; teacher_key: string }>('create_class');
    code = c.class_code;
    key = c.teacher_key;
    expect(await join(1, K1)).toBe('ok');
    expect(await join(2, K2)).toBe('ok');
    expect(await join(3, K3)).toBe('ok');
  }, 30000);

  it('only the teacher saves goals, and only clean ones', async () => {
    expect(await one('teacher_save_goal', { p_code: code, p_key: 'nope', p_id: null, p_kind: 'math', p_items: ['g3-mult-tens'], p_target: 80, p_due: null, p_badges: null, p_group: null })).toBeNull();
    expect(await goal({ p_items: ['Bad Id!'] })).toBeNull();
    expect(await goal({ p_items: ['a', 'a'] })).toBeNull();
    expect(await goal({ p_items: [] })).toBeNull();
    expect(await goal({ p_target: 40 })).toBeNull();
    expect(await goal({ p_target: 101 })).toBeNull();
    expect(await goal({ p_kind: 'spell', p_items: ['cloud', 'Shout'] })).toBeNull();
    expect(await goal({ p_kind: 'Math' })).toBeNull();
    expect(await goal({ p_due: '2020-01-01' })).toBeNull();
    expect(await goal({ p_badges: [0] })).toBeNull();
    expect(await goal({ p_badges: [1], p_group: '00000000-0000-0000-0000-000000000000' })).toBeNull();
    expect(await goal({ p_group: '00000000-0000-0000-0000-000000000000' })).toBeNull();
    expect(await goal({ p_items: Array.from({ length: 41 }, (_, i) => `s-${i}`) })).toBeNull();
  });

  it('shows each kid only their goals, never the group or other badges', async () => {
    const blue = await one<string>('teacher_save_group', { p_code: code, p_key: key, p_colour: 'blue', p_badges: [2] });
    expect(blue).toMatch(/[0-9a-f-]{36}/);
    expect(await one('teacher_save_group', { p_code: code, p_key: key, p_colour: 'pink', p_badges: [2] })).toBeNull();
    const all = await goal({ p_items: ['g3-mult-tens', 'g3-div-100'], p_due: new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10) });
    const grp = await goal({ p_items: ['g4-factors'], p_group: blue, p_target: 90 });
    const solo = await goal({ p_kind: 'spell', p_items: ['cloud', 'shout'], p_badges: [3], p_target: 100 });
    expect(all && grp && solo).toBeTruthy();
    const k1 = await goalsFor(1, K1);
    expect(k1.status).toBe('ok');
    expect(k1.goals!.map((g) => g.id)).toEqual([all]);
    const k2 = await goalsFor(2, K2);
    expect(k2.goals!.map((g) => g.id).sort()).toEqual([all, grp].sort());
    expect(JSON.stringify(k2)).not.toMatch(/blue|badges|group/);
    const k3 = await goalsFor(3, K3);
    expect(k3.goals!.map((g) => g.id).sort()).toEqual([all, solo].sort());
    // A device that isn't the badge learns nothing.
    expect((await goalsFor(2, K1)).status).toBe('removed');
    expect((await one<{ status: string }>('class_goals_for', { p_code: 'ZZZZZZ', p_badge: 1, p_rider_key: K1 })).status).toBe('none');
    // Moving badge 1 into blue gives it the group goal.
    await one('teacher_save_group', { p_code: code, p_key: key, p_colour: 'blue', p_badges: [1, 2] });
    expect((await goalsFor(1, K1)).goals!.length).toBe(2);
    expect((await call('teacher_groups', { p_code: code, p_key: key })).length).toBe(1);
  });

  it('keeps old devices working: whole-wing goals only, newest first, cut to 40 and 60', async () => {
    const l = await lists();
    expect(l.math_skills).toEqual(['g3-mult-tens', 'g3-div-100']);
    expect(l.spell_words).toEqual([]);
    expect((await one<{ math: string[] }>('class_assignments', { p_code: code })).math).toEqual(['g3-mult-tens', 'g3-div-100']);
    for (let i = 0; i < 3; i++) await goal({ p_items: Array.from({ length: 20 }, (_, j) => `x${i}-${j}`) });
    const m = (await lists()).math_skills;
    expect(m.length).toBe(40);
    expect(m[0]).toBe('x2-0');
    expect(m).not.toContain('g4-factors');
  });

  it('turns an old teacher device save into legacy goals, leaving new-device goals alone', async () => {
    type G = { id: string; kind: string; items: string[]; target: number; due: string | null; legacy: boolean; archived_at: string | null; badges: number[] | null; group_id: string | null };
    const list = async () => (await call<G>('teacher_goals', { p_code: code, p_key: key })).filter((g) => !g.archived_at);
    const before = (await list()).filter((g) => !g.legacy);
    const modernItem = before.find((g) => !g.badges && !g.group_id && g.kind === 'math')!.items[0];
    // The old device sends its whole list back: a new skill plus one already in a new-device goal.
    expect(await one('teacher_set_assignments', { p_code: code, p_key: key, p_math: ['g2-add-20', modernItem], p_words: ['cloud'] })).toBe(true);
    let active = await list();
    // Every new-device goal is still there, with its own target and day.
    for (const g of before) expect(active.find((a) => a.id === g.id), g.id).toMatchObject({ target: g.target, due: g.due, items: g.items });
    // Only what isn't already in a whole-wing goal becomes a legacy goal.
    expect(active.filter((g) => g.legacy).map((g) => [g.kind, g.items])).toEqual(expect.arrayContaining([['math', ['g2-add-20']], ['spell', ['cloud']]]));
    expect(active.filter((g) => g.legacy).length).toBe(2);
    // A second old-device save replaces only the legacy goals.
    expect(await one('teacher_set_assignments', { p_code: code, p_key: key, p_math: ['g2-add-20', 'g3-mult'], p_words: [] })).toBe(true);
    active = await list();
    expect(active.filter((g) => g.legacy).map((g) => [g.kind, g.items])).toEqual([['math', ['g2-add-20', 'g3-mult']]]);
    for (const g of before) expect(active.some((a) => a.id === g.id)).toBe(true);
    expect((await goalsFor(1, K1)).goals!.some((g) => g.items.includes('g2-add-20'))).toBe(true);
  });

  it('caps active goals at 30 and archives on request', async () => {
    const goals = await call<{ id: string; archived_at: string | null }>('teacher_goals', { p_code: code, p_key: key });
    let active = goals.filter((g) => !g.archived_at).length;
    while (active < 30) {
      expect(await goal({})).toBeTruthy();
      active++;
    }
    expect(await goal({})).toBeNull();
    const first = goals.find((g) => !g.archived_at)!;
    expect(await one('teacher_archive_goal', { p_code: code, p_key: 'nope', p_id: first.id })).toBe(false);
    expect(await one('teacher_archive_goal', { p_code: code, p_key: key, p_id: first.id })).toBe(true);
    expect(await one('teacher_archive_goal', { p_code: code, p_key: key, p_id: first.id })).toBe(false);
    expect(await goal({})).toBeTruthy();
  });

  it('takes batched scores with clamped totals, and counts the week', async () => {
    const post = (rows: unknown, badge = 1, k = K1) => one<string>('post_skill_scores2', { p_code: code, p_badge: badge, p_rider_key: k, p_rows: JSON.stringify(rows) });
    expect(await post([{ skill: 'g3-mult-tens', score: 85, best: 85, answered: 12, secs: 300 }, { skill: 'g3-div-100', score: 40, best: 50, answered: 8, secs: 120 }])).toBe('ok');
    expect(await post([{ skill: 'g3-mult-tens', score: 90, best: 90, answered: 13, secs: 310 }])).toBe('slow');
    await unslow();
    // Made-up numbers are clamped: score to 100, answered +500 at most, secs +3600 at most, junk rows skipped.
    expect(await post([
      { skill: 'g3-mult-tens', score: 1e12, best: 70, answered: 1e12, secs: 1e12 },
      { skill: 'BAD!', score: 1, best: 1, answered: 1, secs: 1 },
      { skill: 'g4-factors', score: 'x', best: 1, answered: 1, secs: 1 },
    ])).toBe('ok');
    const rows = await call<{ skill: string; score: number; best: number; answered: number; secs: number }>('teacher_scores_for', { p_code: code, p_key: key, p_skills: ['g3-mult-tens', 'g3-div-100', 'g4-factors'] });
    const mt = rows.find((r) => r.skill === 'g3-mult-tens')!;
    expect([mt.score, mt.best, mt.answered, mt.secs]).toEqual([100, 85, 512, 3900]);
    expect(rows.some((r) => r.skill === 'g4-factors')).toBe(false);
    await unslow();
    expect(await post(Array.from({ length: 21 }, () => ({ skill: 'g3-mult-tens', score: 1, best: 1, answered: 1, secs: 1 })))).toBe('ok');
    expect(await post([{ skill: 'g3-mult-tens', score: 1, best: 1, answered: 1, secs: 1 }], 2, K1)).toBe('removed');
    const week = (await db.query<{ solved: number }>('select solved from class_week_counts where class_code = $1', [code])).rows[0];
    expect(Number(week.solved)).toBe(12 + 8 + 500);
    // The old one-skill call still works.
    await unslow();
    expect(await one('post_skill_score', { p_code: code, p_badge: 1, p_rider_key: K1, p_skill: 'g3-div-100', p_score: 60, p_best: 60, p_answered: 9 })).toBe('ok');
    await expect(call('teacher_scores_for', { p_code: code, p_key: 'nope', p_skills: ['g3-div-100'] })).rejects.toThrow();
  });

  it('keeps spelling results only for words in the kid’s own spelling goals', async () => {
    const goals = await call<{ id: string; archived_at: string | null }>('teacher_goals', { p_code: code, p_key: key });
    // Room under the 30-goal cap.
    for (const g of goals.filter((x) => !x.archived_at).slice(0, 3)) await one('teacher_archive_goal', { p_code: code, p_key: key, p_id: g.id });
    expect(await goal({ p_kind: 'spell', p_items: ['brave', 'storm'], p_badges: [1], p_target: 100 })).toBeTruthy();
    const post = (rows: unknown, badge = 1, k = K1) => one<string>('post_word_results', { p_code: code, p_badge: badge, p_rider_key: k, p_rows: JSON.stringify(rows) });
    expect(await post([{ w: 'storm', box: 2, miss: 1 }, { w: 'hacker', box: 5, miss: 0 }, { w: 'brave', box: 'x', miss: 0 }])).toBe('ok');
    expect(await post([{ w: 'brave', box: 1, miss: 0 }])).toBe('slow');
    await db.exec(`update class_word_results set updated_at = updated_at - interval '1 minute'`);
    // Badge 2 doesn't have this goal: its words are dropped.
    expect(await post([{ w: 'brave', box: 1, miss: 3 }], 2, K2)).toBe('ok');
    expect(await post([{ w: 'storm', box: 99, miss: 1e9 }])).toBe('ok');
    expect(await post([{ w: 'storm', box: 1, miss: 1 }], 1, K2)).toBe('removed');
    const rows = await call<{ word: string; box: number; misses: number }>('teacher_word_results', { p_code: code, p_key: key });
    expect(rows.map((r) => [r.word, r.box, r.misses])).toEqual([['storm', 9, 51]]);
    // The same word 30 times in one call still adds at most 50 misses.
    await db.exec(`update class_word_results set updated_at = updated_at - interval '1 minute'`);
    expect(await post(Array.from({ length: 30 }, () => ({ w: 'storm', box: 1, miss: 1e9 })))).toBe('ok');
    expect((await call<{ word: string; misses: number }>('teacher_word_results', { p_code: code, p_key: key }))[0].misses).toBe(101);
    await db.exec(`update class_word_results set updated_at = updated_at - interval '1 minute'`);
    expect(await post({ not: 'an array' })).toBe('ok');
    await expect(call('teacher_word_results', { p_code: code, p_key: 'nope' })).rejects.toThrow();
    await expect(db.transaction(async (tx) => { await tx.exec('set local role anon'); await tx.query('select * from class_word_results'); })).rejects.toThrow();
  });

  it('keeps every new table closed to direct reads', async () => {
    for (const t of ['class_goals', 'class_groups', 'class_week_counts', 'class_sticky', 'class_help', 'class_checkins']) {
      await expect(db.transaction(async (tx) => { await tx.exec('set local role anon'); await tx.query(`select * from ${t}`); })).rejects.toThrow();
    }
  });

  it('keeps sticky spots as seeds and numbers only, and help flags for 15 minutes', async () => {
    const unslowFlags = () => db.exec(`update class_sticky set updated_at = updated_at - interval '5 seconds'; update class_help set at = at - interval '5 seconds'`);
    const flags = (spots: unknown, help: unknown, badge = 1, k = K1) =>
      one<string>('post_skill_flags', { p_code: code, p_badge: badge, p_rider_key: k, p_spots: JSON.stringify(spots), p_help: JSON.stringify(help) });
    const sample = { seed: 123, lv: 1, story: true, gv: 1, given: '42' };
    expect(await flags([{ skill: 'g3-mult-tens', kind: 'L1', misses: 3, cleared: false, samples: [sample, { ...sample, given: 'Ava<b>', seed: -1, lv: 9, extra: 'x' }, { ...sample, given: '#2' }, sample] }], { skill: 'g3-mult-tens', why: 'misses' })).toBe('ok');
    expect(await flags([], null)).toBe('slow');
    await unslowFlags();
    // Seeds that are not plain whole numbers are dropped without breaking the call.
    expect(await flags([{ skill: 'g3-mult-tens', kind: 'L1', misses: 3, cleared: false, samples: [{ ...sample, seed: 'abc' }, { ...sample, seed: 1e20 }, { ...sample, seed: 1.5 }] }], { skill: 'g3-mult-tens', why: 'misses' })).toBe('ok');
    expect(await flags({ not: 'an array' }, null)).toBe('slow');
    await unslowFlags();
    expect(await flags([{ skill: 'Bad Id', kind: 'L1', misses: 3, cleared: false, samples: [] }, { skill: 'g3-div', kind: 'L0', misses: 'x', cleared: false }, { skill: 'g3-div', kind: 'L1', misses: 3 }], { skill: 'g3-div', why: 'cry' })).toBe('ok');
    expect(await flags([], null, 1, K2)).toBe('removed');
    expect(await one('post_skill_flags', { p_code: 'ZZZZZZ', p_badge: 1, p_rider_key: K1, p_spots: '[]', p_help: null })).toBe('none');
    const rows = await call<{ skill: string; kind: string; misses: number; samples: Array<Record<string, unknown>> }>('teacher_sticky', { p_code: code, p_key: key });
    expect(rows.map((r) => [r.skill, r.kind, r.misses])).toEqual([['g3-mult-tens', 'L1', 3]]);
    // Bad samples drop out, at most 3 stay, and nothing but the five fields is kept.
    expect(rows[0].samples.length).toBeLessThanOrEqual(3);
    for (const s of rows[0].samples) {
      expect(Object.keys(s).sort()).toEqual(['given', 'gv', 'lv', 'seed', 'story']);
      expect(String(s.given)).toMatch(/^([0-9./ -]{0,16}|#[0-9])$/);
    }
    const help = await call<{ skill: string; why: string }>('teacher_help', { p_code: code, p_key: key });
    expect(help.map((r) => [r.skill, r.why])).toEqual([['g3-mult-tens', 'misses']]);
    await db.exec(`update class_help set at = at - interval '20 minutes'`);
    expect(await call('teacher_help', { p_code: code, p_key: key })).toEqual([]);
    // Cleared spots leave the teacher's list.
    await unslowFlags();
    expect(await flags([{ skill: 'g3-mult-tens', kind: 'L1', misses: 3, cleared: true, samples: [] }], null)).toBe('ok');
    expect(await call('teacher_sticky', { p_code: code, p_key: key })).toEqual([]);
    await expect(call('teacher_sticky', { p_code: code, p_key: 'nope' })).rejects.toThrow();
    await expect(call('teacher_help', { p_code: code, p_key: 'nope' })).rejects.toThrow();
  });

  it('keeps check-ins as clamped steps and catalog-shaped skill ids, for the teacher only', async () => {
    const post = (areas: unknown, next: string[], badge = 2, k = K2) => one<string>('post_checkin', { p_code: code, p_badge: badge, p_rider_key: k, p_areas: JSON.stringify(areas), p_next: next });
    expect(await post({ num: 4, frac: 2, shape: 99, alg: -3 }, ['g3-frac-name', 'Bad Id!', 'g3-frac-name', 'g3-area', 'g3-time'])).toBe('ok');
    expect(await post({ num: 4, frac: 2, shape: 5, alg: 3 }, [])).toBe('slow');
    await db.exec(`update class_checkins set at = at - interval '10 minutes'`);
    expect(await post({ num: 'x', frac: 2, shape: 5, alg: 3 }, [])).toBe('bad');
    expect(await post({ num: 4 }, [])).toBe('bad');
    expect(await post({ num: 4, frac: 2, shape: 5, alg: 3 }, [], 2, K1)).toBe('removed');
    const rows = await call<{ num: number; frac: number; shape: number; alg: number; next: string[] }>('teacher_checkins', { p_code: code, p_key: key });
    expect(rows.length).toBe(1);
    expect([rows[0].num, rows[0].frac, rows[0].shape, rows[0].alg]).toEqual([4, 2, 26, 0]);
    expect(rows[0].next.length).toBeLessThanOrEqual(3);
    expect(rows[0].next.every((x) => /^[a-z0-9-]+$/.test(x))).toBe(true);
    await expect(call('teacher_checkins', { p_code: code, p_key: 'nope' })).rejects.toThrow();
  });

  it('tells riders only the class total for this week', async () => {
    const total = await one<number | null>('class_week_total', { p_code: code, p_badge: 1, p_rider_key: K1 });
    expect(typeof total).toBe('number');
    expect(total).toBeGreaterThan(0);
    expect(await one('class_week_total', { p_code: code, p_badge: 1, p_rider_key: K2 })).toBeNull();
  });

  it('lets a teacher edit a goal whose day has passed, keeping that day', async () => {
    const id = (await goal({}))!;
    await db.exec(`update class_goals set due = '2020-01-06' where id = '${id}'`);
    const edit = (due: string | null) => one<string | null>('teacher_save_goal', { p_code: code, p_key: key, p_id: id, p_kind: 'math', p_items: ['g3-mult-tens', 'g3-div'], p_target: 90, p_due: due, p_badges: null, p_group: null });
    expect(await edit('2020-01-06')).toBe(id);
    expect(await edit('2020-01-07')).toBeNull();
    expect(await goal({ p_due: '2020-01-06' })).toBeNull();
  });
});
