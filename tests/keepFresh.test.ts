import { describe, expect, it } from 'vitest';
import { FRESH_GAPS, dueSkills, noteFresh, overdue } from '../src/game/keepFresh';
import { newRecord, type SkillRecord } from '../src/game/smartScore';
import { praiseLine, newTally } from '../src/game/praise';

const mastered = (day: string, extra: Partial<SkillRecord> = {}): SkillRecord => ({ ...newRecord(), s: 100, best: 100, n: 20, right: 18, last: day, mastered: day, ...extra });

describe('Keep it fresh', () => {
  it('skips skills that are not mastered', () => {
    expect(overdue({ ...newRecord(), s: 80, best: 85, last: '2026-01-01' }, '2026-12-01')).toBe(-1);
  });
  it('first check comes 3 days after mastering', () => {
    const r = mastered('2026-12-01');
    expect(overdue(r, '2026-12-03')).toBe(-1);
    expect(overdue(r, '2026-12-04')).toBe(0);
    expect(overdue(r, '2026-12-06')).toBe(2);
  });
  it('practicing the skill counts as fresh', () => {
    expect(overdue(mastered('2026-11-01', { last: '2026-12-02' }), '2026-12-04')).toBe(-1);
  });
  it('a passed check pushes the next one further out, a shaky one brings it sooner', () => {
    const r = mastered('2026-11-01');
    expect(noteFresh(r, 3, 3, '2026-12-01')).toBe('stronger');
    expect(r.fresh).toEqual({ n: 1, day: '2026-12-01' });
    expect(overdue(r, '2026-12-07')).toBe(-1);
    expect(overdue(r, '2026-12-08')).toBe(0);
    expect(noteFresh(r, 1, 3, '2026-12-08')).toBe('soon');
    expect(r.fresh).toEqual({ n: 0, day: '2026-12-08' });
    // A star is never taken away.
    expect(r.mastered).toBe('2026-11-01');
    expect(r.s).toBe(100);
  });
  it('one miss in three still passes; gaps cap at the longest', () => {
    const r = mastered('2026-01-01');
    expect(noteFresh(r, 2, 3, '2026-01-05')).toBe('stronger');
    for (let i = 0; i < 10; i++) noteFresh(r, 2, 2, '2026-01-05');
    expect(r.fresh?.n).toBe(FRESH_GAPS.length - 1);
  });
  it('lists due skills most overdue first', () => {
    const skills = { a: mastered('2026-11-28'), b: mastered('2026-11-20'), c: mastered('2026-12-02'), d: { ...newRecord(), s: 40, best: 40, last: '2026-01-01' } };
    expect(dueSkills(skills, '2026-12-03')).toEqual(['b', 'a']);
  });
});

describe('praise wording', () => {
  it('spelling names studying the word', () => {
    const t = { ...newTally(), answered: 3, right: 2, usedSteps: 1 };
    expect(praiseLine(t, undefined, 'word')).toBe('You studied the word and then spelled it.');
    expect(praiseLine(t)).toBe('You used the steps and got the next one right.');
  });
});
