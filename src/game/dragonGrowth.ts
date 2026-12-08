// How Math and Spelling change a dragon. Typing hatches and races dragons; Math makes them
// bigger and stronger (Strength); Spelling gives them powers (Power). Both are looks only:
// they never make a dragon faster in a race, so class races stay fair.

/** Points for level n: 100, then 200 more, then 300 more... so early levels come quickly. */
export function growthLevel(points: number): number {
  let level = 0;
  let need = 100;
  let left = points;
  while (left >= need && level < MAX_GROWTH) {
    left -= need;
    level++;
    need += 100;
  }
  return level;
}

export const MAX_GROWTH = 10;

/** Points needed to reach a level from zero. */
export const pointsFor = (level: number): number => (100 * level * (level + 1)) / 2;

/** Progress from this level to the next, 0 to 1 (1 at the top level). */
export function growthProgress(points: number): number {
  const lv = growthLevel(points);
  if (lv >= MAX_GROWTH) return 1;
  return (points - pointsFor(lv)) / (pointsFor(lv + 1) - pointsFor(lv));
}

/** Points still needed for the next level, or null when the dragon is fully grown. */
export function toNextGrowth(points: number): number | null {
  const lv = growthLevel(points);
  return lv >= MAX_GROWTH ? null : pointsFor(lv + 1) - points;
}
