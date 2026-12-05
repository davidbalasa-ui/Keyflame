import { describe, expect, it } from 'vitest';
import { SPELL_UNITS } from '../src/content/spellingWords';
import { SPELL_SENTENCES } from '../src/content/spellSentences';
import { isSafeText } from '../src/content/safety';

describe('spelling sentences', () => {
  const words = SPELL_UNITS.flatMap((u) => u.words);
  it('has one for every tower word and no others', () => {
    expect(words.filter((w) => !SPELL_SENTENCES[w])).toEqual([]);
    expect(Object.keys(SPELL_SENTENCES).filter((w) => !words.includes(w))).toEqual([]);
  });
  it('uses its word exactly once, is short, plain and kid-safe', () => {
    for (const w of words) {
      const t = SPELL_SENTENCES[w];
      const n = t.toLowerCase().split(/[^a-z']+/).filter((x) => x === w).length;
      expect(n, `${w}: ${t}`).toBe(1);
      expect(t.split(/\s+/).length, t).toBeLessThanOrEqual(14);
      expect(t, t).toMatch(/^[A-Z][A-Za-z ,.!?'-]+[.!?]$/);
      expect(isSafeText(t), t).toBe(true);
    }
  });
});
