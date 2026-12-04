import { describe, expect, it } from 'vitest';
import { GRADES, SKILLS, skillById } from '../src/game/mathSkills/catalog';
import { PATHS, WARM_UP, pathNext, warmUpFor } from '../src/game/mathPaths';
import { newRecord } from '../src/game/smartScore';

const rank = (g: string): number => GRADES.findIndex((x) => x.id === g) >= 0 ? Math.min(GRADES.findIndex((x) => x.id === g), GRADES.findIndex((x) => x.id === 'alg1')) : 99;

describe('paths', () => {
  it('use real skills of their own grade, 2 to 5 each, every skill in exactly one path', () => {
    const seen = new Map<string, string>();
    for (const p of PATHS) {
      expect(p.skills.length, p.id).toBeGreaterThanOrEqual(2);
      expect(p.skills.length, p.id).toBeLessThanOrEqual(5);
      for (const id of p.skills) {
        expect(skillById(id)?.grade, `${p.id} ${id}`).toBe(p.grade);
        expect(seen.has(id), `${id} in ${seen.get(id)} and ${p.id}`).toBe(false);
        seen.set(id, p.id);
      }
    }
    expect(SKILLS.filter((s) => !seen.has(s.id)).map((s) => s.id)).toEqual([]);
    expect(new Set(PATHS.map((p) => p.id)).size).toBe(PATHS.length);
  });

  it('warm-ups are real skills, same grade or lower, with no loops', () => {
    for (const [id, under] of Object.entries(WARM_UP)) {
      const s = skillById(id);
      expect(s, id).toBeTruthy();
      for (const u of under) {
        const w = skillById(u);
        expect(w, `${id} -> ${u}`).toBeTruthy();
        expect(rank(w!.grade), `${id} -> ${u}`).toBeLessThanOrEqual(rank(s!.grade));
      }
    }
    const visit = (id: string, path: string[]): void => {
      expect(path.includes(id), `loop ${[...path, id].join(' -> ')}`).toBe(false);
      for (const u of WARM_UP[id] ?? []) visit(u, [...path, id]);
    };
    for (const id of Object.keys(WARM_UP)) visit(id, []);
  });

  it('offers a warm-up only after 3 misses in a row with a low score, and skips mastered ones', () => {
    expect(warmUpFor('g3-missing', 2, 10, {})).toBeNull();
    expect(warmUpFor('g3-missing', 3, 40, {})).toBeNull();
    expect(warmUpFor('g3-missing', 3, 20, {})?.id).toBe('g3-mult');
    const m = { ...newRecord(), best: 100, mastered: '2026-12-01' };
    expect(warmUpFor('g3-missing', 3, 20, { 'g3-mult': m })?.id).toBe('g3-div');
    expect(warmUpFor('g3-missing', 3, 20, { 'g3-mult': m, 'g3-div': m })).toBeNull();
    expect(warmUpFor('g2-add-1d', 5, 0, {})).toBeNull();
  });

  it('lights the next skill on a path', () => {
    const r = (best: number) => ({ ...newRecord(), best });
    expect(pathNext(['a', 'b', 'c'], { a: r(100) })).toBe('b');
    expect(pathNext(['a', 'b'], { a: r(80), b: r(70) }, 80)).toBe('b');
    expect(pathNext(['a', 'b'], { a: r(80), b: r(90) }, 80)).toBeNull();
  });
});
