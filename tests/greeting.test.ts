import { describe, expect, it } from 'vitest';
import { GREETINGS, greetingFor, type GreetingFacts } from '../src/game/greeting';

const base: GreetingFacts = { justRaced: false, egg: null, newSeason: false, firstToday: false, visit: 0 };
const all = [GREETINGS.eggReady, GREETINGS.raced, GREETINGS.eggNear, GREETINGS.season, GREETINGS.hello, ...GREETINGS.everyday];

describe('home dragon greetings', () => {
  it('picks by what just happened', () => {
    expect(greetingFor({ ...base, egg: 1, justRaced: true })).toBe(GREETINGS.eggReady);
    expect(greetingFor({ ...base, justRaced: true, egg: 0.9 })).toBe(GREETINGS.raced);
    expect(greetingFor({ ...base, egg: 0.8, newSeason: true })).toBe(GREETINGS.eggNear);
    expect(greetingFor({ ...base, newSeason: true, firstToday: true })).toBe(GREETINGS.season);
    expect(greetingFor({ ...base, firstToday: true })).toBe(GREETINGS.hello);
    expect(new Set([0, 1, 2].map((visit) => greetingFor({ ...base, visit }))).size).toBe(3);
  });

  it('keeps every line to two to four words, with no guilt', () => {
    for (const line of all) {
      const words = line.split(' ').length;
      expect(words).toBeGreaterThanOrEqual(2);
      expect(words).toBeLessThanOrEqual(4);
      expect(line).not.toMatch(/away|miss|streak|back|long|where/i);
    }
  });
});
