import { describe, expect, it } from 'vitest';
import { NOT_MISSPELLINGS, SCRAMBLE_REAL, SPELL_UNITS, unitById } from '../src/content/spellingWords';
import { SPELL_SENTENCES } from '../src/content/spellSentences';
import { hasBlockedRoot } from '../src/content/safety';
import { TEST_MAX, addMyWord, addTestWord, anagramsOf, didYouMean, dueWords, extraLists, isMastered, isRealWord, misspell, misspellings, noteRunes, noteSpell, planRound, removeTestWord, scramble, smartGo, splitWords, startFloor, suggestedUnit, testReady, unscrambled, wasRemembered } from '../src/game/runeTower';
import { BOLTS, POWER_STEP_MAX, ROUND_PAY, hasPower, nextPower, powerList, powersBetween, powersGained, roundsToNext } from '../src/game/spellPowers';
import { pointsFor } from '../src/game/dragonGrowth';
import type { DrillProgress, OwnedDragon } from '../src/save/store';

const fresh = (): DrillProgress => ({ log: {}, rounds: 0 });
const seq = (...n: number[]): (() => number) => {
  let i = 0;
  return () => n[i++ % n.length];
};
const DAY = '2026-12-02';
const all = SPELL_UNITS.flatMap((u) => u.words);

describe('answers and mastery', () => {
  it('moves a new word up a box on a first-try right, and keeps it there until it is due', () => {
    const st = fresh();
    noteSpell(st, 'cat', 'hear', true, DAY);
    expect(st.log.cat.b).toBe(1);
    // Again the same day: not due, so no second box (known means right on two days).
    noteSpell(st, 'cat', 'hear', true, DAY);
    expect(st.log.cat.b).toBe(1);
    noteSpell(st, 'cat', 'look', true, '2026-12-03');
    expect(st.log.cat.b).toBe(2);
  });

  it('never moves a word up for Unscramble or Fix the mistake', () => {
    const st = fresh();
    noteSpell(st, 'cat', 'scramble', true, DAY);
    noteSpell(st, 'dog', 'fix', true, DAY);
    expect(st.log).toEqual({});
  });

  it('drops a missed word to box 0 and puts it on My tricky words until it is known', () => {
    const st = fresh();
    st.log.said = { b: 3, d: DAY };
    noteSpell(st, 'said', 'hear', false, DAY);
    expect(st.log.said.b).toBe(0);
    expect(st.tricky).toEqual(['said']);
    noteSpell(st, 'said', 'hear', true, DAY);
    noteSpell(st, 'said', 'hear', true, '2026-12-03');
    expect(st.tricky).toEqual([]);
  });

  it('does not count a missed tile in Unscramble against the word', () => {
    const st = fresh();
    noteSpell(st, 'cat', 'scramble', false, DAY);
    expect(st.log.cat).toBeUndefined();
    expect(st.tricky).toBeUndefined();
  });

  it('masters a unit at 80% known and carves its rune once, onto the dragon', () => {
    const st = fresh();
    const u = SPELL_UNITS[0];
    for (const w of u.words.slice(0, Math.ceil(u.words.length * 0.8))) st.log[w] = { b: 2, d: DAY };
    expect(isMastered(st, u)).toBe(true);
    const d = { id: 'd', tribe: 'emberback', palette: 0, name: 'Blaze', xp: 0, hatchedAt: 0 } as OwnedDragon;
    expect(noteRunes(st, d)).toEqual([u.id]);
    expect(d.runes).toEqual([u.id]);
    expect(noteRunes(st, d)).toEqual([]);
  });

  it('keeps runes carved before the first dragon for that dragon', () => {
    const st = fresh();
    const u = SPELL_UNITS[1];
    for (const w of u.words) st.log[w] = { b: 2, d: DAY };
    expect(noteRunes(st, null)).toEqual([u.id]);
    const d = { id: 'd', tribe: 'tidefin', palette: 0, name: 'Wave', xp: 0, hatchedAt: 0 } as OwnedDragon;
    noteRunes(st, d);
    expect(d.runes).toEqual([u.id]);
    expect(st.runeBank).toEqual([]);
  });

  it('suggests the first unit not yet practiced, from the start floor up', () => {
    expect(suggestedUnit(fresh()).id).toBe('f1-short');
    expect(startFloor('older')).toBe(3);
    expect(suggestedUnit(fresh(), startFloor('older')).floor).toBe(3);
    const st = fresh();
    for (const w of unitById('f1-short')!.words) st.log[w] = { b: 1, d: DAY };
    expect(suggestedUnit(st).id).toBe('f1-digraph');
  });
});

describe('making questions', () => {
  it('makes believable, safe misspellings that are never a tower word', () => {
    // hoping is a real tower word, so it is never offered as the dragon's mistake for hopping.
    for (let r = 0; r < 1; r += 0.05) expect(misspell('hopping', seq(r))).not.toBe('hoping');
    for (const w of all) {
      const m = misspell(w);
      if (!m) continue;
      expect(m, w).not.toBe(w);
      expect(m, w).toMatch(/^[a-z]+$/);
      expect(hasBlockedRoot(m), `${w} -> ${m}`).toBe(false);
      expect(all, `${w} -> ${m}`).not.toContain(m);
    }
    // Nearly every word gets a mistake to fix.
    expect(all.filter((w) => misspell(w)).length / all.length).toBeGreaterThan(0.95);
  });

  it('uses the pattern slips kids really make', () => {
    expect(misspell('believe', seq(0))).toBe('beleive');
    expect(misspell('kick', seq(0.99))).not.toBeNull();
  });

  it('scrambles letters out of order and never into a rude word', () => {
    for (const w of all.filter((x) => x.length <= 9)) {
      const t = scramble(w, seq(0.3, 0.7, 0.1, 0.9, 0.5));
      if (!t) continue;
      expect([...t].sort().join('')).toBe([...w].sort().join(''));
      expect(t.join('')).not.toBe(w);
      expect(hasBlockedRoot(t.join(''))).toBe(false);
    }
    expect(scramble('beginning')).not.toBeNull();
    expect(scramble('irresponsible')).toBeNull();
  });

  it('starts new words as Look, hide, spell and mixes kinds once words are known', () => {
    const st = fresh();
    const u = unitById('f2-teams')!;
    const first = planRound(st, u.words, 10, { speak: true, day: DAY });
    expect(first).toHaveLength(10);
    expect(first.filter((q) => q.kind === 'look').length).toBeGreaterThanOrEqual(8);
    expect(first.some((q) => q.kind === 'fix')).toBe(false);
    for (const w of u.words) st.log[w] = { b: 1, d: DAY };
    const later = planRound(st, u.words, 10, { speak: true, day: DAY });
    const kinds = new Set(later.map((q) => q.kind));
    expect(kinds.has('hear')).toBe(true);
    expect(kinds.has('fix')).toBe(true);
    expect(kinds.has('scramble')).toBe(true);
    for (const q of later) {
      if (q.kind === 'fix') expect(q.wrong).not.toBe(q.word);
      if (q.kind === 'scramble') expect(q.tiles?.join('')).not.toBe(q.word);
    }
  });

  it('never asks Hear it without a voice', () => {
    const st = fresh();
    const u = unitById('f2-teams')!;
    for (const w of u.words) st.log[w] = { b: 1, d: DAY };
    expect(planRound(st, u.words, 10, { speak: false, day: DAY }).some((q) => q.kind === 'hear')).toBe(false);
  });
});

describe('My tricky words', () => {
  it('adds a typed word once, newest first, and refuses odd or unsafe ones', () => {
    const st = fresh();
    expect(addMyWord(st, ' Necessary ')).toBeNull();
    expect(addMyWord(st, 'necessary')).toBe('have');
    expect(addMyWord(st, "don't")).toBe('letters');
    expect(addMyWord(st, 'a')).toBe('long');
    expect(addMyWord(st, 'abcdefghijklmnopq')).toBe('long');
    expect(addMyWord(st, '')).toBe('empty');
    expect(addMyWord(st, 'crapple')).toBe('unsafe');
    expect(addMyWord(st, 'rhythm')).toBeNull();
    expect(st.tricky).toEqual(['rhythm', 'necessary']);
    expect(extraLists(st)[0]).toEqual({ id: 'tricky', label: 'My tricky words', words: ['rhythm', 'necessary'] });
  });

  it('splits a typed or pasted test list into words', () => {
    expect(splitWords('1. Cat, 2. dog\nplanet;  rocket.')).toEqual(['cat', 'dog', 'planet', 'rocket']);
    expect(splitWords("don't")).toEqual(["don't"]);
    expect(splitWords(' 3) ')).toEqual([]);
  });

  it('keeps My test in the order typed, with the same safety rules, and counts ready words', () => {
    const st = fresh();
    expect(addTestWord(st, 'planet')).toBeNull();
    expect(addTestWord(st, 'rocket')).toBeNull();
    expect(addTestWord(st, 'planet')).toBe('have');
    expect(addTestWord(st, "don't")).toBe('letters');
    expect(addTestWord(st, 'crapple')).toBe('unsafe');
    expect(st.tricky).toBeUndefined();
    expect(extraLists(st)).toEqual([{ id: 'test', label: 'My test', words: ['planet', 'rocket'] }]);
    noteSpell(st, 'planet', 'look', true, DAY);
    expect(testReady(st)).toBe(1);
    st.test!.day = DAY;
    removeTestWord(st, 'planet');
    expect(st.test).toEqual({ words: ['rocket'], day: DAY });
    st.test = { words: Array.from({ length: TEST_MAX }, (_, n) => `w${n}`) };
    expect(addTestWord(st, 'comet')).toBe('full');
  });

  it('puts the wing list after My tricky words', () => {
    const lists = extraLists(fresh(), [{ id: 'class-1', label: 'Week 3', words: ['island'] }]);
    expect(lists.map((l) => l.id)).toEqual(['class-1']);
  });
});

describe('powers', () => {
  const d = (spark: number): OwnedDragon => ({ id: 'd', tribe: 'stormcrest', palette: 0, name: 'Zap', xp: 0, hatchedAt: 0, spark });

  it('unlock in order: breath, big breath, bolt, race trail, aura', () => {
    expect(hasPower(d(0), 'breath')).toBe(false);
    expect(hasPower(d(pointsFor(1)), 'breath')).toBe(true);
    expect(hasPower(d(pointsFor(3)), 'bolt')).toBe(true);
    expect(hasPower(d(pointsFor(3)), 'trail')).toBe(false);
    expect(hasPower(d(pointsFor(5)), 'aura')).toBe(true);
    expect(powersBetween(d(pointsFor(4)), 3, 4).map((p) => p.id)).toEqual(['trail']);
  });

  it('keep the first seven powers on the levels they always opened at', () => {
    const at = Object.fromEntries(powerList(d(0)).map((p) => [p.id, p.at]));
    expect([at.breath, at['big-breath'], at.bolt, at.trail, at.aura, at['bright-aura'], at['star-breath']]).toEqual([1, 2, 3, 4, 5, 7, 10].map(pointsFor));
  });

  it('never leave more than five rounds between one new look and the next', () => {
    const list = powerList(d(0));
    expect(list.map((p) => p.at)).toEqual([...list.map((p) => p.at)].sort((a, b) => a - b));
    expect(new Set(list.map((p) => p.name)).size).toBe(list.length);
    let from = 0;
    for (const p of list) {
      expect(p.at - from, p.id).toBeLessThanOrEqual(POWER_STEP_MAX);
      from = p.at;
    }
    expect(from).toBe(pointsFor(10));
  });

  it('say truthfully what comes next and in how many rounds', () => {
    const z = d(pointsFor(5) + 10);
    expect(nextPower(z)?.id).toBe('gold-runes');
    expect(roundsToNext(z)).toBe(Math.ceil((1900 - 1510) / ROUND_PAY));
    // Playing exactly that many usual rounds does open it.
    expect(hasPower(d(1510 + roundsToNext(z) * ROUND_PAY), 'gold-runes')).toBe(true);
    expect(roundsToNext(d(1899))).toBe(1);
    expect(roundsToNext(d(pointsFor(10)))).toBe(0);
    expect(nextPower(d(pointsFor(10)))).toBeNull();
    // A step inside a level shows on the finish card of the round that earned it.
    expect(powersGained(d(1950), 1860, 1950).map((p) => p.id)).toEqual(['gold-runes']);
    expect(powersGained(d(1890), 1800, 1890)).toEqual([]);
  });

  it('give each tribe its own bolt', () => {
    expect(powerList(d(0)).find((p) => p.id === 'bolt')?.name).toBe('Lightning bolt');
    expect(new Set(Object.values(BOLTS).map((b) => b.name)).size).toBe(Object.keys(BOLTS).length);
  });
});

describe('Fix the mistake never shows a real word', () => {
  it('skips the reviewed real words for every tower word and many seeds', () => {
    for (const w of SPELL_UNITS.flatMap((u) => u.words)) {
      for (let k = 1; k < 60; k++) {
        let s = k / 61;
        const m = misspell(w, () => (s = (s * 9301 + 49297) % 233280 / 233280));
        if (m) expect(NOT_MISSPELLINGS.has(m), `${w} > ${m}`).toBe(false);
      }
    }
    expect(misspell('from', () => 0)).not.toBe('form');
  });
});

describe('Fix the mistake, every word swept', () => {
  const sentenceWords = new Set(Object.values(SPELL_SENTENCES).flatMap((t) => t.toLowerCase().split(/[^a-z]+/)));
  it('never shows a real word the game knows, a tower word, or anything unsafe', () => {
    for (const w of all) {
      for (const m of misspellings(w)) {
        expect(m, w).not.toBe(w);
        expect(all, `${w} > ${m}`).not.toContain(m);
        expect(NOT_MISSPELLINGS.has(m), `${w} > ${m}`).toBe(false);
        expect(sentenceWords.has(m), `${w} > ${m}`).toBe(false);
        expect(isRealWord(m), `${w} > ${m}`).toBe(false);
        expect(hasBlockedRoot(m), `${w} > ${m}`).toBe(false);
        expect(m.length, `${w} > ${m}`).toBeGreaterThanOrEqual(3);
      }
    }
  });
  it('keeps the slips believable', () => {
    // quit is a real word; the gh slip is only for ght; short words skip the ant and able slips.
    expect(misspellings('quite')).not.toContain('quit');
    expect(misspellings('ghost')).toEqual(['gost']);
    expect(misspellings('laugh')).toEqual([]);
    expect(misspellings('thought')).toContain('thout');
    expect(misspellings('table')).not.toContain('tible');
    expect(misspellings('plant')).not.toContain('plent');
    expect(misspellings('elegant')).toContain('elegent');
    // One-vowel words get the wrong vowel, never shuffled letters.
    expect(misspellings('ship')).toEqual(['shap', 'shep', 'shup']);
    for (const w of unitById('f1-short')!.words) for (const m of misspellings(w)) expect([...m].filter((ch, i) => ch !== w[i]).length, `${w} > ${m}`).toBe(1);
    // No mistake is two letters swapped at random any more.
    for (const w of all) for (const m of misspellings(w)) if (m.length === w.length && [...m].sort().join('') === [...w].sort().join('')) expect(m, w).toMatch(/ie|ei|el$|[aiou]e[^aeiou]$/);
  });
});

describe('Unscramble', () => {
  it('takes another real tower word made of the same letters', () => {
    expect(anagramsOf('from').sort()).toEqual(['from']);
    expect(anagramsOf('could').sort()).toEqual(['cloud', 'could']);
    expect(unscrambled('could', 'cloud')).toBe(true);
    expect(unscrambled('quiet', 'quite')).toBe(true);
    expect(unscrambled('quiet', 'quiet')).toBe(true);
    expect(unscrambled('quiet', 'quiet'.split('').reverse().join(''))).toBe(false);
    expect(unscrambled('dog', 'god')).toBe(false);
  });
  it('never deals the tiles already spelling a real word', () => {
    expect(SCRAMBLE_REAL.has('god')).toBe(true);
    for (const w of all.filter((x) => x.length <= 9)) {
      for (let k = 1; k < 80; k++) {
        let s = k / 81;
        const t = scramble(w, () => (s = (s * 9301 + 49297) % 233280 / 233280))?.join('');
        if (!t) continue;
        expect(all, `${w} > ${t}`).not.toContain(t);
        expect(SCRAMBLE_REAL.has(t), `${w} > ${t}`).toBe(false);
        expect(isRealWord(t), `${w} > ${t}`).toBe(false);
      }
    }
    // dog has six orders: dog itself and god are out, the rest are fine.
    const seen = new Set<string>();
    for (let k = 0; k < 200; k++) seen.add(scramble('dog')!.join(''));
    expect([...seen].sort()).toEqual(['dgo', 'gdo', 'odg', 'ogd']);
  });
});

describe('Smart Go', () => {
  const unit = unitById('f1-short')!;
  it('plays the suggested unit for a new rider', () => {
    const go = smartGo(fresh(), 1, 10, DAY);
    expect(go.due).toBe(0);
    expect(go.unit?.id).toBe('f1-short');
    expect(go.words).toEqual(unit.words);
  });
  it('comes back to due words from every unit met, before new ones', () => {
    const st = fresh();
    // Yesterday: the whole first unit right once, so the tower now suggests the next unit.
    for (const w of unit.words) noteSpell(st, w, 'look', true, '2026-12-01');
    expect(suggestedUnit(st).id).toBe('f1-digraph');
    expect(dueWords(st, '2026-12-01')).toEqual([]);
    expect(dueWords(st, DAY).sort()).toEqual([...unit.words].sort());
    const go = smartGo(st, 1, 10, DAY);
    expect(go.due).toBe(10);
    expect(go.unit).toBeNull();
    const qs = planRound(st, go.words, 10, { speak: true, day: DAY, rand: seq(0.11, 0.52, 0.93, 0.34) });
    expect(qs.every((q) => unit.words.includes(q.word))).toBe(true);
    expect(qs.filter((q) => q.kind === 'hear').length).toBeGreaterThanOrEqual(6);
    expect(qs.some((q) => q.kind === 'scramble')).toBe(true);
    // Spelling them right today makes them known: the rune is carved without ever opening the door.
    for (const w of unit.words) noteSpell(st, w, 'hear', true, DAY);
    expect(isMastered(st, unit)).toBe(true);
    expect(dueWords(st, DAY)).toEqual([]);
  });
  it('mixes a few due words with the next unit, missed words first', () => {
    const st = fresh();
    noteSpell(st, 'cat', 'look', true, '2026-12-01');
    noteSpell(st, 'dog', 'look', true, '2026-12-01');
    noteSpell(st, 'ship', 'hear', false, DAY);
    expect(dueWords(st, DAY)).toEqual(['ship', 'cat', 'dog']);
    const go = smartGo(st, 1, 10, DAY);
    expect(go.due).toBe(3);
    expect(go.unit?.id).toBe('f1-short');
    const qs = planRound(st, go.words, 10, { speak: true, day: DAY });
    for (const w of ['ship', 'cat', 'dog']) expect(qs.map((q) => q.word)).toContain(w);
  });
  it('leaves out words that are not from the tower', () => {
    const st = fresh();
    st.log.zebra = { b: 1, d: '2026-12-01' };
    expect(dueWords(st, DAY)).toEqual([]);
  });
});

describe('Remembered today', () => {
  it('counts only a word that was met before and due, never a brand-new one', () => {
    const st = fresh();
    noteSpell(st, 'cat', 'look', true, '2026-12-01');
    expect(wasRemembered(undefined, st.log.cat, '2026-12-01')).toBe(false);
    const before = { ...st.log.cat };
    // Not due yet on the same day: nothing moves.
    noteSpell(st, 'cat', 'hear', true, '2026-12-01');
    expect(wasRemembered(before, st.log.cat, '2026-12-01')).toBe(false);
    noteSpell(st, 'cat', 'hear', true, DAY);
    expect(wasRemembered(before, st.log.cat, DAY)).toBe(true);
    // A missed word (box 0) spelled right again is practice, not remembering.
    noteSpell(st, 'dog', 'hear', false, DAY);
    const missed = { ...st.log.dog };
    noteSpell(st, 'dog', 'look', true, DAY);
    expect(wasRemembered(missed, st.log.dog, DAY)).toBe(false);
  });
});

describe('Did you mean', () => {
  it('offers the tower word one letter away from a typed misspelling', () => {
    expect(didYouMean('necesary')).toBe('necessary');
    expect(didYouMean('freind')).toBe('friend');
    expect(didYouMean('beleive')).toBe('believe');
    expect(didYouMean('Tommorow')).toBeNull();
  });
  it('leaves real and short words alone', () => {
    expect(didYouMean('necessary')).toBeNull();
    expect(didYouMean('bat')).toBeNull();
    expect(didYouMean('zebra')).toBeNull();
    expect(didYouMean('there')).toBeNull();
    // Real words the tower does not teach are not corrected to a look-alike.
    for (const w of ['planet', 'rocket', 'comet', 'orbit', 'desert', 'stair', 'cloud', 'crown']) expect(didYouMean(w)).toBeNull();
  });
});

describe('rune ids', () => {
  it('the small id list that rune art uses matches the spelling units, in order', async () => {
    const { RUNE_IDS, runeIndex } = await import('../src/game/runeIds');
    expect([...RUNE_IDS]).toEqual(SPELL_UNITS.map((u) => u.id));
    expect(runeIndex(SPELL_UNITS[3].id)).toBe(3);
  });
});
