// The quest map: each grade is a quest, each Path is a chapter of it, told as a short story beat
// starring the kid's own dragon (by name, in its tribe's home). A chapter lights up when every skill
// in it reaches 80. Every chapter is open from the start: no locks, timers, energy or shop.
//
// The first time a chapter lights, the dragon the kid is flying gets a crest (a glowing gem in the
// sparkle trail under its tail). That is a surprise: nothing on the map promises or mentions it (tests check this).

import { activeDragon } from './progress';
import { PATHS, type MathPath } from './mathPaths';
import { storyCtx, type StoryCtx } from './mathSkills/stories/world';
import type { GradeId } from './mathSkills/types';
import type { SkillRecord } from './smartScore';
import type { Profile } from '../save/store';

/** A chapter lights when every skill in it has reached this best score. */
export const QUEST_LIT = 80;
/** Crests the dragon's tail trail shows (the newest); every lit chapter's crest stays in the save. */
export const MAX_CRESTS = 7;

/** Each grade's quest title. */
export const QUEST_TITLES: Record<GradeId, (c: StoryCtx) => string> = {
  '2': (c) => `${c.Name} and the hidden hoard`,
  '3': (c) => `${c.Name} builds a new nest`,
  '4': (c) => `${c.Name} maps ${c.w.home}`,
  '5': (c) => `${c.Name} and the great feast`,
  '6': (c) => `${c.Name} trades at the far market`,
  '7': (c) => `${c.Name} crosses the sky bridge`,
  '8': (c) => `${c.Name} and the star tower`,
  alg1: (c) => `${c.Name} and the code of the old doors`,
  geo: (c) => `${c.Name} builds a castle in the clouds`,
};

/** One story beat per chapter (Path): what the dragon is doing while the kid works on it. */
export const BEATS: Record<string, (c: StoryCtx) => string> = {
  'p2-add': (c) => `${c.Name} finds a trail of ${c.w.gems} and counts them up.`,
  'p2-sub': (c) => `Some ${c.w.gems} roll away. ${c.Name} checks how many are left.`,
  'p2-numbers': (c) => `The hoard grows past a hundred. ${c.Name} sorts it into piles.`,
  'p2-world': (c) => `${c.Name} trades ${c.w.embers} at the morning market.`,
  'p3-times': (c) => `${c.Name} carries ${c.w.logs} in equal loads.`,
  'p3-frac': (c) => `${c.Name} shares the ${c.w.pie} in fair pieces.`,
  'p3-big': (c) => `${c.Name} counts the ${c.w.friends} who come to help.`,
  'p3-measure': (c) => `${c.Name}'s new nest needs a floor and a fence.`,
  'p4-multdiv': (c) => `${c.Name} flies in neat rows over ${c.w.home}.`,
  'p4-factors': (c) => `${c.Name} finds number patterns carved on a cliff.`,
  'p4-pv': (c) => `${c.Name} marks big distances on the map.`,
  'p4-frac': (c) => `${c.Name} helps the ${c.w.friends} split the ${c.w.water}.`,
  'p4-measure': (c) => `${c.Name} measures the turns of every valley.`,
  'p5-whole': (c) => `${c.Name} plans a feast for all of ${c.w.home}.`,
  'p5-dec': (c) => `${c.Name} weighs the ${c.w.water} to the last drop.`,
  'p5-frac': (c) => `${c.Name} gives each guest a fair part of the ${c.w.pie}.`,
  'p5-measure': (c) => `${c.Name} plans where every table goes.`,
  'p6-ratio': (c) => `At the market, ${c.Name} finds the best trade.`,
  'p6-numbers': (c) => `Prices go up and down. ${c.Name} keeps track.`,
  'p6-expr': (c) => `A trader asks ${c.name} number riddles.`,
  'p6-geo': (c) => `${c.Name} paints a sign for the market stall.`,
  'p7-int': (c) => `${c.Name}'s bridge dips below the clouds and climbs above them.`,
  'p7-prop': (c) => `${c.Name} builds a small model of the bridge first.`,
  'p7-eq': (c) => `${c.Name} solves the number puzzle on each plank.`,
  'p7-geo': (c) => `${c.Name} checks the angles before the last step.`,
  'p8-exp': (c) => `The stars are very far away. ${c.Name} counts the distance.`,
  'p8-lines': (c) => `${c.Name} charts a straight path up the tower.`,
  'p8-geo': (c) => `${c.Name} reaches a dome of glass and light.`,
  'pa-eq': (c) => `The first door asks ${c.name} for a missing number.`,
  'pa-lines': (c) => `${c.Name} makes two lines meet to open a door.`,
  'pa-poly': (c) => `${c.Name} solves the square puzzle on a great door.`,
  'pa-seq': (c) => `Behind the last door, ${c.name} finds a pattern that grows and grows.`,
  'pg-angles': (c) => `${c.Name} sets the towers at just the right angles.`,
  'pg-measure': (c) => `${c.Name} measures walls, roofs and a moat.`,
};

export interface Chapter {
  path: MathPath;
  /** 1-based chapter number within the grade. */
  n: number;
  beat: string;
  lit: boolean;
  /** Skills in it that have reached QUEST_LIT. */
  done: number;
}

const best = (recs: Record<string, SkillRecord>, id: string): number => recs[id]?.best ?? 0;
export const chapterLit = (path: MathPath, recs: Record<string, SkillRecord>): boolean => path.skills.every((id) => best(recs, id) >= QUEST_LIT);

/** A grade's quest: its title and chapters, with the kid's dragon in the story. */
export function questFor(grade: GradeId, recs: Record<string, SkillRecord>, c: StoryCtx): { title: string; chapters: Chapter[] } {
  const chapters = PATHS.filter((p) => p.grade === grade).map((path, i) => ({
    path,
    n: i + 1,
    beat: BEATS[path.id]?.(c) ?? '',
    lit: chapterLit(path, recs),
    done: path.skills.filter((id) => best(recs, id) >= QUEST_LIT).length,
  }));
  return { title: QUEST_TITLES[grade]?.(c) ?? '', chapters };
}

/** The story context for a profile's flying dragon. */
export function questCtx(p: Profile): StoryCtx {
  const d = activeDragon(p);
  return storyCtx(d?.name ?? null, d?.tribe ?? null);
}

/**
 * Lights every chapter that has newly reached QUEST_LIT, once ever per rider. The flying dragon gets
 * a crest for each (or they wait in crestBank until the first dragon). Returns the newly lit paths.
 */
export function lightChapters(p: Profile): MathPath[] {
  const st = p.math;
  if (!st) return [];
  const recs = (st.skills ?? {}) as Record<string, SkillRecord>;
  const lit = new Set(st.questLit ?? []);
  const fresh = PATHS.filter((path) => !lit.has(path.id) && chapterLit(path, recs));
  if (!fresh.length) return [];
  st.questLit = [...lit, ...fresh.map((x) => x.id)];
  const ids = fresh.map((x) => x.id);
  const d = activeDragon(p);
  if (d) {
    // Crests earned before the first dragon go to it too.
    d.crests = [...new Set([...(d.crests ?? []), ...(st.crestBank ?? []), ...ids])];
    delete st.crestBank;
  } else st.crestBank = [...(st.crestBank ?? []), ...ids];
  return fresh;
}
