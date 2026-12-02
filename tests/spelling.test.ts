import { describe, expect, it } from 'vitest';
import { SPELL_LEVELS } from '../src/content/spelling';
import { hasBlockedRoot, isSafeToken } from '../src/content/safety';
import { letterMarks, spelledRight, suggestedSpellLevel } from '../src/game/spelling';

const all = SPELL_LEVELS.flatMap((l) => l.words);

describe('spelling words', () => {
  it('are lowercase a to z only, so the tap keyboard can type them', () => {
    for (const w of all) expect(w).toMatch(/^[a-z]+$/);
  });

  it('are kid-safe', () => {
    for (const w of all) {
      expect(hasBlockedRoot(w), w).toBe(false);
      expect(isSafeToken(w), w).toBe(true);
    }
  });

  it('appear once across every level', () => {
    expect(new Set(all).size).toBe(all.length);
  });

  it('give every level enough words for a round', () => {
    for (const l of SPELL_LEVELS) expect(l.words.length).toBeGreaterThanOrEqual(12);
  });

  it('leave out words that sound like another word', () => {
    const soundAlikes = ['sun', 'son', 'there', 'their', 'rain', 'road', 'would', 'eight', 'red', 'mail', 'plane', 'night', 'knight', 'right', 'write', 'sea', 'see', 'be', 'bee', 'new', 'knew', 'one', 'won', 'two', 'too', 'to', 'for', 'four', 'hear', 'here', 'flower', 'flour', 'tail', 'tale', 'deer', 'dear', 'meet', 'meat', 'week', 'weak', 'whole', 'hole', 'blue', 'blew', 'pair', 'pear', 'bear', 'bare'];
    for (const w of soundAlikes) expect(all).not.toContain(w);
  });

  it('checks a try and marks wrong letters', () => {
    expect(spelledRight('friend', 'friend')).toBe(true);
    expect(spelledRight('friend', 'Friend ')).toBe(true);
    expect(spelledRight('friend', 'freind')).toBe(false);
    expect(letterMarks('friend', 'freind')).toEqual([true, true, false, false, true, true]);
    expect(letterMarks('cat', 'ca')).toEqual([true, true, false]);
  });

  it('suggests the first level to start', () => {
    expect(suggestedSpellLevel({}).id).toBe(SPELL_LEVELS[0].id);
  });
});
