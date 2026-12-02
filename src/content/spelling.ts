// Spelling words, hand-picked by level. Rules for this list:
// - lowercase a-z only, so every word can be typed on the tap keyboard;
// - kid-safe (tests run every word through safety.ts);
// - no words that sound like another word (sun/son, there/their, rain/reign): the game says
//   each word out loud with no sentence, so a sound-alike would have two right answers;
// - US spellings, and no words that are spelled differently in the US and UK.
// Keep it curated by hand: never pull words from an outside list without review.

export interface SpellLevel {
  id: string;
  label: string;
  /** Short tag shown on the level button. */
  sample: string;
  words: string[];
}

const list = (s: string): string[] => s.split(/\s+/).filter(Boolean);

export const SPELL_LEVELS: SpellLevel[] = [
  { id: 'short', label: 'Short words', sample: 'cat', words: list('cat dog hat bed pig cup map fox bus hen jam log net wig mud fan') },
  { id: 'blends', label: 'Blends', sample: 'frog', words: list('ship chin frog stamp crab flag drum swim moth chop thin wish black plant trip much bring sock') },
  { id: 'magic-e', label: 'Magic e', sample: 'cake', words: list('cake bike rope cube gate kite bone tune lake home mule wave smile stone flute shine') },
  { id: 'teams', label: 'Vowel teams', sample: 'boat', words: list('boat tree coat play snow leaf train sweet clean grow float sheep spray cloud mouth') },
  { id: 'bossy-r', label: 'Bossy r', sample: 'bird', words: list('bird horn farm turn star girl park storm shirt burn corn card porch sport curl') },
  { id: 'tricky', label: 'Tricky words', sample: 'said', words: list('said because friend people again could should were does once many any laugh pretty busy') },
  { id: 'long', label: 'Long words', sample: 'together', words: list('beautiful different important together remember dinosaur adventure careful wonderful yesterday tomorrow library family animal breakfast surprise') },
  { id: 'challenge', label: 'Challenge', sample: 'rhythm', words: list('necessary separate rhythm definitely knowledge island science believe receive calendar beginning mischief vacuum weird guarantee restaurant') },
];

export const spellLevel = (id: string): SpellLevel => SPELL_LEVELS.find((l) => l.id === id) ?? SPELL_LEVELS[0];
