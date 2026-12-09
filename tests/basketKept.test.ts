import { describe, expect, it } from 'vitest';
import { normalizeProfile } from '../src/save/store';

describe('waiting eggs survive a load', () => {
  it('keeps the basket of tribe names and drops only junk', () => {
    const p = normalizeProfile({ id: 'a', name: 'Quiet Spark', basket: ['tidefin', null, 'emberback', { x: 1 }, 3] });
    expect(p?.basket).toEqual(['tidefin', 'emberback']);
  });
});
