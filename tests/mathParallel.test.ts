import { describe, expect, it } from 'vitest';
import { parallelMarks, type AngleMark } from '../src/ui/mathVisual';

const size = (m: AngleMark): number => ((m.to - m.from) * 180) / Math.PI;
/** The way an angle opens, from its corner: x to the right, y up. */
const opens = (m: AngleMark): { x: number; y: number } => ({ x: Math.cos((m.from + m.to) / 2), y: Math.sin((m.from + m.to) / 2) });

describe('parallel lines picture', () => {
  for (const deg of [35, 60, 90, 123, 145]) {
    const cross = (m: AngleMark): number => {
      // Which side of the slanted line the angle opens to: positive is the right side.
      const a = (deg * Math.PI) / 180;
      const o = opens(m);
      return o.x * Math.sin(a) - o.y * Math.cos(a);
    };
    it(`marks true pairs at ${deg}°`, () => {
      for (const ask of ['corresponding', 'alternate', 'same-side', 'vertical'] as const) {
        const { up, low, given, asked } = parallelMarks(deg, ask);
        expect(size(given)).toBeCloseTo(deg);
        expect(size(asked)).toBeCloseTo(ask === 'same-side' ? 180 - deg : deg);
        if (ask === 'same-side' || ask === 'alternate') {
          // Both between the lines: the upper one opens down, the lower one opens up.
          expect(given.at).toEqual(low);
          expect(asked.at).toEqual(up);
          expect(opens(given).y).toBeGreaterThan(0);
          expect(opens(asked).y).toBeLessThan(0);
          expect(cross(given) * cross(asked) > 0).toBe(ask === 'same-side');
        } else if (ask === 'corresponding') {
          expect(given.at).not.toEqual(asked.at);
          expect([given.from, given.to]).toEqual([asked.from, asked.to]);
        } else {
          expect(given.at).toEqual(asked.at);
          expect(asked.from - given.from).toBeCloseTo(Math.PI);
        }
      }
    });
  }
});
