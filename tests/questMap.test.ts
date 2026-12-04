import { describe, expect, it } from 'vitest';
import { BEATS, MAX_CRESTS, QUEST_LIT, QUEST_TITLES, chapterLit, lightChapters, questFor } from '../src/game/questMap';
import { PATHS } from '../src/game/mathPaths';
import { GRADES } from '../src/game/mathSkills/catalog';
import { WORLDS, storyCtx } from '../src/game/mathSkills/stories/world';
import { isSafeText } from '../src/content/safety';
import { createProfile } from '../src/save/store';
import type { TribeId } from '../src/game/dragons';

const recs = (ids: string[], best: number) => Object.fromEntries(ids.map((id) => [id, { s: best, best, n: 10, right: 8, last: '2026-12-04' }]));

describe('quest map', () => {
  it('has a title for every grade and a story beat for every chapter, safe in every tribe and with a name', () => {
    for (const g of GRADES) expect(QUEST_TITLES[g.id], g.id).toBeTypeOf('function');
    for (const path of PATHS) expect(BEATS[path.id], path.id).toBeTypeOf('function');
    for (const tribe of Object.keys(WORLDS) as TribeId[])
      for (const name of [null, 'Blaze']) {
        const c = storyCtx(name, tribe);
        for (const g of GRADES) {
          const t = QUEST_TITLES[g.id](c);
          expect(isSafeText(t), t).toBe(true);
        }
        for (const path of PATHS) {
          const b = BEATS[path.id](c);
          expect(b.length, b).toBeLessThanOrEqual(80);
          expect(isSafeText(b), b).toBe(true);
        }
      }
  });

  it('never promises a reward on the map (the crest is a surprise)', () => {
    const c = storyCtx('Blaze', 'emberback');
    const all = [...GRADES.map((g) => QUEST_TITLES[g.id](c)), ...PATHS.map((p) => BEATS[p.id](c))].join(' ');
    expect(all).not.toMatch(/crest|reward|earn|unlock|prize|win |gift|get a|you will get|collect a/i);
  });

  it('lights a chapter only when every skill reaches 80, and every chapter is open (has a next skill)', () => {
    const path = PATHS[0];
    expect(chapterLit(path, recs(path.skills.slice(0, -1), 100))).toBe(false);
    expect(chapterLit(path, recs(path.skills, QUEST_LIT - 1))).toBe(false);
    expect(chapterLit(path, recs(path.skills, QUEST_LIT))).toBe(true);
    const q = questFor('2', {}, storyCtx(null, null));
    expect(q.chapters.length).toBeGreaterThanOrEqual(3);
    expect(q.chapters.every((ch) => !ch.lit && ch.beat)).toBe(true);
  });

  it('gives the flying dragon one crest per chapter, once ever; banks them with no dragon', () => {
    const p = createProfile('Brave Rider');
    p.math = { log: {}, rounds: 0, skills: recs(PATHS[0].skills, 85) };
    p.dragons = [];
    expect(lightChapters(p).map((x) => x.id)).toEqual([PATHS[0].id]);
    expect(p.math.crestBank).toEqual([PATHS[0].id]);
    expect(lightChapters(p)).toEqual([]);
    p.dragons = [{ id: 'd1', tribe: 'emberback', palette: 0, name: 'Blaze', xp: 0, hatchedAt: 0 }];
    p.activeDragonId = 'd1';
    p.math.skills = { ...p.math.skills, ...recs(PATHS[1].skills, 90) };
    expect(lightChapters(p).map((x) => x.id)).toEqual([PATHS[1].id]);
    expect(p.dragons[0].crests).toEqual([PATHS[0].id, PATHS[1].id]);
    expect(p.math.crestBank).toBeUndefined();
    p.math.skills = recs(PATHS.flatMap((x) => x.skills), 100);
    lightChapters(p);
    // Every crest stays in the save; the tail trail draws the newest MAX_CRESTS.
    expect(p.dragons[0].crests?.length).toBe(PATHS.length);
    expect(MAX_CRESTS).toBe(7);
    expect(lightChapters(p)).toEqual([]);
  });
});
