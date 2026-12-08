import { describe, expect, it } from 'vitest';
import { AGE_PITCH, chirpPlan, type Voice } from '../src/ui/dragonVoice';
import { MAX_VOICE_GAIN } from '../src/ui/sound';

const VOICES: Voice[] = ['emberback', 'tidefin', 'stormcrest', 'mossclaw', 'frostspine', 'duneskimmer', 'shadeglide', 'starglint'];
const top = (v: Voice, stage: 'hatchling' | 'young' | 'adult'): number => Math.max(...chirpPlan(v, stage).notes.map((n) => Math.max(n.from, n.to)));

describe('dragon chirps', () => {
  it('get lower as a dragon grows, for every tribe', () => {
    expect(AGE_PITCH.hatchling).toBeGreaterThan(AGE_PITCH.young);
    for (const v of VOICES) {
      expect(top(v, 'hatchling')).toBeGreaterThan(top(v, 'young') * 1.2);
      expect(top(v, 'young')).toBeGreaterThan(top(v, 'adult') * 1.2);
    }
  });

  it('sound different for every tribe', () => {
    const calls = new Set(VOICES.map((v) => JSON.stringify(chirpPlan(v, 'adult'))));
    expect(calls.size).toBe(VOICES.length);
  });

  it('stay short, soft and in a kind range', () => {
    for (const v of VOICES) {
      for (const stage of ['hatchling', 'young', 'adult'] as const) {
        for (const n of [0, 1, 2]) {
          const plan = chirpPlan(v, stage, n);
          const end = Math.max(...plan.notes.map((x) => x.at + x.dur));
          expect(end).toBeLessThan(0.5);
          expect(plan.gain).toBeLessThanOrEqual(MAX_VOICE_GAIN * 0.5);
          for (const x of plan.notes) {
            expect(Math.min(x.from, x.to)).toBeGreaterThan(200);
            expect(Math.max(x.from, x.to)).toBeLessThan(2400);
          }
        }
      }
    }
  });

  it('varies a little from tap to tap', () => {
    expect(chirpPlan('emberback', 'adult', 0)).not.toEqual(chirpPlan('emberback', 'adult', 1));
  });
});
