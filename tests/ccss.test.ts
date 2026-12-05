import { describe, expect, it } from 'vitest';
import { SKILLS } from '../src/game/mathSkills/catalog';
import { CCSS, NO_CCSS, ccssDomain } from '../src/game/mathSkills/ccss';

describe('Common Core codes', () => {
  it('covers every skill, or lists it as having none', () => {
    for (const s of SKILLS) expect(!!CCSS[s.id] !== NO_CCSS.includes(s.id), s.id).toBe(true);
    for (const id of [...Object.keys(CCSS), ...NO_CCSS]) expect(SKILLS.some((s) => s.id === id), id).toBe(true);
  });

  it('uses well-formed codes from the skill’s own grade (or lower, for the listed few)', () => {
    const lower = new Set(['geo-surface', 'geo-distance']);
    for (const s of SKILLS) {
      const c = CCSS[s.id];
      if (!c) continue;
      expect(c[0], s.id).toMatch(/^([2-8]\.(OA|NBT|NF|MD|G|RP|NS|EE|F|SP)\.[A-D]\.\d{1,2}[a-e]?|HS[AFG]-[A-Z]{1,3}\.[A-C]\.\d{1,2}[a-c]?)$/);
      expect(c[1].length, s.id).toBeLessThanOrEqual(60);
      const grade = /^\d/.test(c[0]) ? c[0][0] : 'hs';
      const want = /^\d$/.test(s.grade) ? s.grade : 'hs';
      if (!lower.has(s.id)) expect(grade, s.id).toBe(want);
    }
    expect(ccssDomain('4.NF.B.3')).toBe('NF');
    expect(ccssDomain('HSA-REI.B.3')).toBe('HSA-REI');
  });
});
