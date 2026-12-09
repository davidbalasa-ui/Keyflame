import { describe, expect, it } from 'vitest';
import { dragonSvg, stageFor } from '../src/game/dragons';
import { pointsFor } from '../src/game/dragonGrowth';
import { ghostProgress, ghostSpeeds, recordRace } from '../src/game/progress';
import { applyRaceKey, finishTime, newRaceState, perkTuning } from '../src/game/raceRules';
import { createProfile, type OwnedDragon, type Profile } from '../src/save/store';
import rules from '../src/game/raceRules.ts?raw';
import { powerArt } from '../src/game/powerArt';

const dragon = (extra: Partial<OwnedDragon> = {}): OwnedDragon => ({ id: 'd1', tribe: 'tidefin', palette: 1, name: 'Ripple', xp: 5000, marking: 0, stars: 0, ...extra }) as OwnedDragon;
const POWERED = { spark: pointsFor(10), might: pointsFor(10), runes: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'] };

function rider(d: OwnedDragon): Profile {
  const p = createProfile('Fair Flyer');
  p.dragons = [d];
  p.activeDragonId = d.id;
  p.races = [18, 22, 20].map((wpm, i) => ({ at: i + 1, wpm, accuracy: 0.96, place: 2 })) as Profile['races'];
  return p;
}

describe('powers and growth are looks only', () => {
  it('rivals fly at the same speed whether or not my dragon has powers', () => {
    expect(ghostSpeeds(rider(dragon(POWERED)))).toEqual(ghostSpeeds(rider(dragon())));
    expect(ghostSpeeds(rider(dragon(POWERED)), 'touch')).toEqual(ghostSpeeds(rider(dragon()), 'touch'));
  });

  it('the same keys move a powered and a plain dragon the same distance and pay the same', () => {
    const run = (d: OwnedDragon) => {
      const p = rider(d);
      const tune = perkTuning(d.tribe);
      const st = newRaceState();
      const dashes: boolean[] = [];
      for (let i = 0; i < 60; i++) dashes.push(applyRaceKey(st, { correct: i % 9 !== 4, expected: 'a', typed: 'a', done: i === 59 } as never, tune, i / 60));
      const reward = recordRace(p, { wpm: 24, accuracy: 0.95, correct: 120, errors: 6, durationMs: 60000, keyStats: {} }, 1);
      return { st, dashes, tune, embers: reward.embers, xp: p.dragons[0].xp, finish: finishTime(24, 120), at: ghostProgress(24, 30000, 120) };
    };
    expect(run(dragon(POWERED))).toEqual(run(dragon()));
  });

  it('the race rules never read Power, Strength or runes', () => {
    expect(rules).not.toMatch(/\bspark\b|\bmight\b|\brunes\b|spellPowers|dragonGrowth/);
  });

  it('powerArt only adds drawing: the plain art is kept whole, and a plain dragon is unchanged', () => {
    const plain = dragon();
    const art = dragonSvg(plain.tribe, plain.palette, stageFor(plain.xp), 'flap', undefined, 0, 0, true);
    expect(powerArt(plain, art)).toBe(art);
    const worn = powerArt(dragon(POWERED), art, { blast: true });
    const open = art.indexOf('>') + 1;
    expect(worn.startsWith(art.slice(0, open))).toBe(true);
    expect(worn).toContain(art.slice(open, art.lastIndexOf('</svg>')));
    expect(worn).toContain('pw-runes');
    expect(worn).toContain('pw-aura');
    expect(worn).toContain('pd-breath');
    // In a race the art carries no aura and nothing that animates or filters.
    const lane = powerArt(dragon(POWERED), art, { noAura: true });
    expect(lane).not.toContain('pw-aura');
    expect(lane).not.toContain('pd-breath');
    expect(lane).not.toMatch(/filter|animate/);
  });
});
