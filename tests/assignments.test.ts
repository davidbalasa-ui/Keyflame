import { describe, expect, it } from 'vitest';
import { MAX_ASSIGNED_WORDS, cleanSkills, cleanWords, safeWords } from '../src/game/assignments';
import { SKILLS } from '../src/game/mathSkills/catalog';

describe('wing assignments', () => {
  it('every skill id fits the server check', () => {
    for (const s of SKILLS) expect(s.id).toMatch(/^[a-z0-9-]{2,32}$/);
  });
  it('keeps known skills once, in order', () => {
    const [a, b] = [SKILLS[0].id, SKILLS[5].id];
    expect(cleanSkills([b, 'nope', a, b])).toEqual([b, a]);
  });
  it('splits pasted words, lowercases, and says what it left out', () => {
    const r = cleanWords('Cloud, shout\nmouth;found  found x don’t well-known 12');
    expect(r.words).toEqual(['cloud', 'shout', 'mouth', 'found']);
    expect(r.left).toEqual(['x', 'don’t', 'well-known', '12']);
  });
  it('words fit the server check and the letter pad', () => {
    for (const w of cleanWords('rainbow butterfly sunshine').words) expect(w).toMatch(/^[a-z]{2,16}$/);
  });
  it('caps the list', () => {
    const many = Array.from({ length: 70 }, (_, i) => 'cat' + 'abcdefghijklmnopqrstuvwxyz'[i % 26] + 'abcdefghijklmnopqrstuvwxyz'[Math.floor(i / 26)]).join(' ');
    const r = cleanWords(many);
    expect(r.words.length).toBe(MAX_ASSIGNED_WORDS);
    expect(r.left.length).toBe(10);
  });
  it('checks words from the server again', () => {
    expect(safeWords(['cloud', 'BAD', 'a', 'shout'])).toEqual(['cloud', 'shout']);
  });
});
