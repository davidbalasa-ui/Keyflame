import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { badgeWord, wordIndex } from '../src/game/badgeWord';
import { WEEK_GOALS, cheerKey, clampWeekGoal, cleanWeekGoal, shouldCheer, weekGoalProgress } from '../src/game/classGoal';

describe('class goal for the week', () => {
  it('clamps any number to one of the four sizes, or off', () => {
    expect(WEEK_GOALS).toEqual([100, 250, 500, 1000]);
    expect([null, undefined, 'x', NaN, 0, -5].map(clampWeekGoal)).toEqual([null, null, null, null, null, null]);
    expect([1, 100, 101, 250, 251, 500, 501, 1000, 999999].map(clampWeekGoal)).toEqual([100, 100, 250, 250, 500, 500, 1000, 1000, 1000]);
  });
  it('reads only clean rows from the server', () => {
    expect(cleanWeekGoal(null)).toBeNull();
    expect(cleanWeekGoal({ solved: 12.7, goal: 250, week: '2026-12-07' })).toEqual({ solved: 12, goal: 250, week: '2026-12-07' });
    expect(cleanWeekGoal({ solved: -3, goal: 7777, week: 'soon' })).toEqual({ solved: 0, goal: 1000, week: '' });
    expect(cleanWeekGoal({ solved: 5, goal: null, week: '2026-12-07T00:00:00' })).toEqual({ solved: 5, goal: null, week: '2026-12-07' });
  });
  it('fills the bar and knows when the class is there', () => {
    expect(weekGoalProgress({ solved: 50, goal: 100 })).toEqual({ part: 0.5, reached: false });
    expect(weekGoalProgress({ solved: 100, goal: 100 })).toEqual({ part: 1, reached: true });
    expect(weekGoalProgress({ solved: 400, goal: 250 })).toEqual({ part: 1, reached: true });
    expect(weekGoalProgress({ solved: 400, goal: null })).toEqual({ part: 0, reached: false });
  });
  it('cheers once per wing, week and goal size', () => {
    const s = { solved: 260, goal: 250 as const, week: '2026-12-07' };
    expect(shouldCheer('BCDFGH', s, null)).toBe(true);
    expect(shouldCheer('BCDFGH', s, cheerKey('BCDFGH', s))).toBe(false);
    expect(shouldCheer('BCDFGH', { ...s, solved: 249 }, null)).toBe(false);
    // Next week, a bigger goal or another wing: a new cheer when that one is reached.
    expect(shouldCheer('BCDFGH', { ...s, week: '2026-12-14' }, cheerKey('BCDFGH', s))).toBe(true);
    expect(shouldCheer('BCDFGH', { solved: 600, goal: 500, week: s.week }, cheerKey('BCDFGH', s))).toBe(true);
    expect(shouldCheer('ZZZZZZ', s, cheerKey('BCDFGH', s))).toBe(true);
    expect(shouldCheer('BCDFGH', { solved: 900, goal: null, week: s.week }, null)).toBe(false);
  });
});

describe('class goal in the database', () => {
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
  let code = '';
  let key = '';
  const set = (goal: number | null, k = key) => one<number | null>('teacher_set_week_goal', { p_code: code, p_key: k, p_goal: goal });

  beforeAll(async () => {
    db = new PGlite();
    await db.exec('create role anon; create role authenticated; grant usage on schema public to anon, authenticated;');
    const migrations = import.meta.glob<string>('../supabase/migrations/*.sql', { query: '?raw', import: 'default', eager: true });
    const files = Object.keys(migrations).sort();
    for (const f of files) await db.exec(migrations[f]);
    // The newest migration can run twice without harm.
    await db.exec(migrations[files.find((f) => f.includes('class_week_goal'))!]);
    const [c] = await call<{ class_code: string; teacher_key: string }>('create_class');
    code = c.class_code;
    key = c.teacher_key;
    expect(await one('join_badge', { p_code: code, p_badge: 1, p_word: wordIndex(badgeWord(key, 1)), p_rider_key: K1, p_name: 'Brave Comet' })).toBe('ok');
  }, 30000);

  it('clamps the same way as the game', async () => {
    for (const n of [-1, 0, 1, 100, 101, 250, 251, 500, 501, 1000, 5000]) {
      expect(await one('clamp_week_goal', { p_goal: n }), String(n)).toBe(clampWeekGoal(n));
    }
    expect(await one('clamp_week_goal', { p_goal: null })).toBeNull();
  });

  it('only the teacher sets it, and only to a preset size', async () => {
    await expect(set(500, 'nope')).rejects.toThrow(/teacher/);
    await expect(call('teacher_week_goal', { p_code: code, p_key: 'nope' })).rejects.toThrow(/teacher/);
    expect((await call('teacher_week_goal', { p_code: code, p_key: key }))[0]).toMatchObject({ solved: 0, goal: null });
    expect(await set(300)).toBe(500);
    expect(await set(99999)).toBe(1000);
    expect(await set(250)).toBe(250);
    expect((await call('teacher_week_goal', { p_code: code, p_key: key }))[0]).toMatchObject({ solved: 0, goal: 250 });
    await expect(db.exec(`update classes set week_goal = 7 where code = '${code}'`)).rejects.toThrow();
  });

  it('a rider in the wing sees the shared count and goal; anyone else sees nothing', async () => {
    await db.exec(`insert into class_week_counts (class_code, week, solved) values ('${code}', date_trunc('week', now() at time zone 'UTC')::date, 120)`);
    const mine = await call<{ solved: number; goal: number; week: unknown }>('class_week_goal', { p_code: code, p_badge: 1, p_rider_key: K1 });
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ solved: 120, goal: 250 });
    expect(Object.keys(mine[0]).sort()).toEqual(['goal', 'solved', 'week']);
    expect(await call('class_week_goal', { p_code: code, p_badge: 1, p_rider_key: 'x'.repeat(32) })).toEqual([]);
    expect(await call('class_week_goal', { p_code: code, p_badge: 2, p_rider_key: K1 })).toEqual([]);
    expect(await set(null)).toBeNull();
    expect((await call('class_week_goal', { p_code: code, p_badge: 1, p_rider_key: K1 }))[0]).toMatchObject({ solved: 120, goal: null });
    // The older one-number call still answers.
    expect(await one('class_week_total', { p_code: code, p_badge: 1, p_rider_key: K1 })).toBe(120);
  });
});
