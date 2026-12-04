import { describe, expect, it } from 'vitest';
import { FLOORS, SPELL_UNITS } from '../src/content/spellingWords';
import { hasBlockedRoot, isSafeToken } from '../src/content/safety';
import { letterMarks, spelledRight } from '../src/game/spelling';

const all = SPELL_UNITS.flatMap((u) => u.words);

// Words that sound like another word. The game says a word with no sentence, so none of these
// (or their partners) may be in the tower.
const SOUND_ALIKES = `ceiling sealing sun son there their rain reign road rode would wood eight ate red read mail male plane plain night knight
right write rite sea see be bee new knew one won two too to for four fore hear here flower flour tail tale deer dear meet meat
week weak whole hole blue blew pair pear bare bear by buy bye no know not knot nit knit rap wrap ring wring cell sell cent scent sent
peace piece patience patients presence presents principal principle stationary stationery weather whether allowed aloud
board bored break brake cereal cereal serial seen scene steal steel some sum you ewe made maid sale sail heal heel berry bury
gate gait wave waive mule throw throe sweet suite turn tern chased chaste build billed climb clime caught court straight strait
hour our ate eight muscle mussel sword weight wait threw through seize sees seas feet feat bell belle fir fur hair hare
herd heard hi high hymn him in inn its knead need knows nose lead led loan lone mind mined morning mourning plum plumb
pole poll pray prey rose rows sole soul stair stare tide tied toe tow vain vein wail whale waist waste war wore way weigh
which witch whine wine wood would yolk yoke ad add aisle isle idle idol ball bawl band banned beat beet bean been
cheap cheep chews choose close clothes coarse course creak creek dew due doe dough fair fare fairy ferry find fined
flea flee flew flu flue for fort fought grate great groan grown guessed guest hall haul hay hey heir air`.split(/\s+/);

describe('Rune Tower words', () => {
  it('are lowercase a to z only, so the tap keyboard can type them', () => {
    for (const w of all) expect(w).toMatch(/^[a-z]+$/);
  });

  it('are kid-safe, with no blocked root inside any word', () => {
    for (const w of all) {
      expect(hasBlockedRoot(w), w).toBe(false);
      expect(isSafeToken(w), w).toBe(true);
    }
  });

  it('appear once across the whole tower', () => {
    const dup = all.filter((w, i) => all.indexOf(w) !== i);
    expect(dup).toEqual([]);
  });

  it('leave out words that sound like another word', () => {
    const found = SOUND_ALIKES.filter((w) => all.includes(w));
    expect(found).toEqual([]);
  });

  it('leave out words spelled differently in the US and the UK', () => {
    const found = all.filter((w) => US_UK.includes(w) || (/(our|ise|ize|yze|yse|ogue)$/.test(w) && !['surprise'].includes(w)) || /(ll|l)(ed|ing|er)$/.test(w) && /(travel|cancel|label|model|fuel|level|signal|marvel|jewel|tunnel|quarrel|total)/.test(w));
    expect(found).toEqual([]);
  });

  it('give every unit enough words for a round, a tip and a sample from its words', () => {
    for (const u of SPELL_UNITS) {
      expect(u.words.length, u.id).toBeGreaterThanOrEqual(12);
      expect(u.tip.length, u.id).toBeGreaterThan(10);
      expect(u.words, u.id).toContain(u.sample.toLowerCase());
    }
  });

  it('cover seven floors with at least four units each', () => {
    expect(FLOORS).toEqual([1, 2, 3, 4, 5, 6, 7]);
    for (const f of FLOORS) expect(SPELL_UNITS.filter((u) => u.floor === f).length).toBeGreaterThanOrEqual(4);
  });

  it('checks a try and marks wrong letters', () => {
    expect(spelledRight('friend', 'friend')).toBe(true);
    expect(spelledRight('friend', 'Friend ')).toBe(true);
    expect(spelledRight('friend', 'freind')).toBe(false);
    expect(letterMarks('friend', 'freind')).toEqual([true, true, false, false, true, true]);
    expect(letterMarks('cat', 'ca')).toEqual([true, true, false]);
  });
});

// Words spelled one way in the US and another in the UK, and words that change by country.
const US_UK = `color colour favorite favourite neighbor neighbour honor honour humor center centre theater theatre meter metre
gray grey defense defence license licence practice practise program programme catalog jewelry pajamas tire tyre curb kerb plow
mom mum aluminum check cheque story storey mold mould organize organise realize realise analyze analyse traveled travelled
canceled cancelled labeled labelled modeling skillful skilful fulfill enroll judgment acknowledgment doughnut donut ax axe
airplane aeroplane cozy cosy skeptical sceptical artifact behavior behaviour flavor flavour harbor labor odor rumor vapor
fiber fibre liter litre maneuver offense pediatric sulfur yogurt draft draught math maths`.split(/\s+/);
