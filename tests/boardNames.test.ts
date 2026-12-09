import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { badgeWord, wordIndex } from '../src/game/badgeWord';
import { memberFromWire } from '../src/net/classLink';
import { NAME_ADJECTIVES, NAME_NOUNS } from '../src/save/store';

const migrations = import.meta.glob<string>('../supabase/migrations/*.sql', { query: '?raw', import: 'default', eager: true });
const latest = migrations[Object.keys(migrations).find((f) => f.endsWith('_board_names.sql'))!];

describe('rider names on the class board (server)', () => {
  let db: PGlite;
  let code = '';
  let key = '';
  const K1 = 'a'.repeat(32);
  const rows = async <T>(fn: string, args: Record<string, unknown> = {}): Promise<T[]> => {
    const names = Object.keys(args);
    return db.transaction(async (tx) => {
      await tx.exec('set local role anon');
      return (await tx.query<T>(`select * from public.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(', ')})`, names.map((n) => args[n]))).rows;
    });
  };
  const race = (name: string, wpm: number, id: string): Promise<unknown> =>
    rows('post_class_activity', {
      p_code: code, p_badge: 4, p_rider_key: K1, p_name: name, p_kind: 'class', p_lesson: null, p_stars: null,
      p_wpm: wpm, p_accuracy: 0.95, p_place: 1, p_racers: 2, p_touch: false, p_id: id, p_at: new Date().toISOString(),
    });

  beforeAll(async () => {
    db = new PGlite();
    await db.exec('create role anon; create role authenticated; grant usage on schema public to anon, authenticated;');
    for (const f of Object.keys(migrations).sort()) await db.exec(migrations[f]);
    // Applying the newest migration twice must be harmless.
    await db.exec(latest);
    const made = (await rows<{ class_code: string; teacher_key: string }>('create_class'))[0];
    code = made.class_code;
    key = made.teacher_key;
    await rows('join_badge', { p_code: code, p_badge: 4, p_word: wordIndex(badgeWord(key, 4)), p_rider_key: K1, p_name: 'Brave Comet' });
  }, 30000);

  it('no longer has the post-a-race-under-any-name function', async () => {
    const left = await db.query(`select 1 from pg_proc where proname = 'post_class_race'`);
    expect(left.rows.length).toBe(0);
    await expect(rows('post_class_race', { p_code: code, p_rider: 'Anything I like', p_wpm: 300, p_accuracy: 1, p_place: 1, p_racers: 2, p_touch: false })).rejects.toThrow();
  });

  it('uses the same word lists as the game', () => {
    const lists = [...latest.matchAll(/array\[([^\]]+)\]/g)].map((m) => m[1].split(',').map((w) => w.trim().replace(/'/g, '')));
    expect(lists[0]).toEqual(NAME_ADJECTIVES);
    expect(lists[1]).toEqual(NAME_NOUNS);
  });

  it('keeps preset names and turns anything else into Rider', async () => {
    const clean = async (n: string | null): Promise<string> => (await db.query<{ c: string }>('select public.clean_rider_name($1) as c', [n])).rows[0].c;
    expect(await clean('Brave Comet')).toBe('Brave Comet');
    expect(await clean('  Swift   Ember ')).toBe('Swift Ember');
    expect(await clean('Jane Smith')).toBe('Rider');
    expect(await clean('Brave Comet Extra')).toBe('Rider');
    expect(await clean('Brave')).toBe('Rider');
    expect(await clean(null)).toBe('Rider');
  });

  it('stores and shows only preset names', async () => {
    await race('Call me at home', 40, '11111111-1111-4111-8111-111111111111');
    expect((await db.query<{ name: string }>('select name from class_riders')).rows[0].name).toBe('Rider');
    expect((await rows<{ rider: string }>('class_board', { p_code: code }))[0].rider).toBe('Rider');
    // Past the 3-second brake on floods.
    await db.exec(`update class_activity set received_at = now() - interval '1 minute'`);
    await race('Swift Ember', 50, '22222222-2222-4222-8222-222222222222');
    expect((await rows<{ rider: string }>('class_board', { p_code: code }))[0].rider).toBe('Swift Ember');
    // A name written before the check existed still reads clean.
    await db.exec(`alter table class_races disable trigger clean_rider_name; insert into class_races (class_code, rider, wpm, accuracy, place, racers, touch) values ('${code}', 'Old Free Text', 99, 1, 1, 2, false); alter table class_races enable trigger clean_rider_name;`);
    expect((await rows<{ rider: string }>('class_board', { p_code: code })).map((r) => r.rider)).toEqual(['Rider', 'Swift Ember']);
  });

  it('gives the teacher the board with badge numbers, and nobody else', async () => {
    const board = await rows<{ badge: number | null; rider: string; best_wpm: number; races: number }>('teacher_board', { p_code: code, p_key: key });
    expect(board.map((r) => [r.badge, r.rider, r.best_wpm])).toEqual([[null, 'Rider', 99], [4, 'Swift Ember', 50]]);
    expect(board[1].races).toBe(2);
    await expect(rows('teacher_board', { p_code: code, p_key: 'not-the-key' })).rejects.toThrow();
  });
});

describe('rider names arriving live', () => {
  const wire = { id: 'abc', n: 'Brave Comet', l: null, r: 'rider' as const, s: 'lobby' as const, t: false, since: 1 };
  it('keeps preset names and badge numbers', () => {
    expect(memberFromWire({ ...wire, b: 7 })).toMatchObject({ name: 'Brave Comet', badge: 7 });
  });
  it('never shows free text or odd badges', () => {
    expect(memberFromWire({ ...wire, n: 'Meet me after school' }).name).toBe('Rider');
    expect(memberFromWire({ ...wire, n: 42 as unknown as string }).name).toBe('Rider');
    expect(memberFromWire({ ...wire, b: 'x' as unknown as number }).badge).toBeUndefined();
    expect(memberFromWire({ ...wire, b: 500 }).badge).toBeUndefined();
  });
});
