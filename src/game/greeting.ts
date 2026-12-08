// What the home dragon says when you open home: one short, glad line picked by what just
// happened. Never about being away and never about a streak.

export interface GreetingFacts {
  /** A race finished since home was last shown. */
  justRaced: boolean;
  /** Egg warmth, 0 to 1; null with no egg in the nest. */
  egg: number | null;
  /** A season is on and this rider has not flown in it yet. */
  newSeason: boolean;
  /** Nothing played yet today. */
  firstToday: boolean;
  /** Counts home visits, so the everyday lines take turns. */
  visit: number;
}

export const GREETINGS = {
  eggReady: 'Egg is ready!',
  raced: 'Great flying!',
  eggNear: 'Egg is close!',
  season: 'New season colors!',
  hello: 'Hi! Ready to fly?',
  everyday: ['Tap me!', 'Let’s fly!', 'Race time?'],
} as const;

export function greetingFor(f: GreetingFacts): string {
  if (f.egg !== null && f.egg >= 1) return GREETINGS.eggReady;
  if (f.justRaced) return GREETINGS.raced;
  if (f.egg !== null && f.egg >= 0.75) return GREETINGS.eggNear;
  if (f.newSeason) return GREETINGS.season;
  if (f.firstToday) return GREETINGS.hello;
  return GREETINGS.everyday[Math.abs(f.visit) % GREETINGS.everyday.length];
}
