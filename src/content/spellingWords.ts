// The Rune Tower's spelling words: seven floors (about grades 1 to 7), each floor a set of
// spelling patterns. Every unit teaches one idea (a rule or a family of tricky words) and
// carries a one-line tip the game shows before the round.
//
// Rules for every word (tests/spelling.test.ts enforces most of them):
// - lowercase a-z only, so it can be typed on the tap keyboard;
// - kid-safe: no blocked root inside it at all (so no "class", "grass", "shell");
// - no sound-alikes (sun/son, piece/peace, patience/patients): the game says each word out
//   loud with no sentence, so a sound-alike would have two right answers;
// - spelled the same in the US and the UK (no color, center, traveled, organize);
// - each word appears once in the whole tower.
// Curated by hand. Never pull in an outside list without reading every word.

export interface SpellUnit {
  id: string;
  floor: number;
  label: string;
  /** Short word shown on the unit's door. */
  sample: string;
  /** The idea in one line, shown before the round. */
  tip: string;
  words: string[];
}

const w = (s: string): string[] => s.split(/\s+/).filter(Boolean);

const unit = (floor: number, id: string, label: string, sample: string, tip: string, words: string): SpellUnit => ({ id: `f${floor}-${id}`, floor, label, sample, tip, words: w(words) });

export const SPELL_UNITS: SpellUnit[] = [
  // Floor 1: about grade 1
  unit(1, 'short', 'Short vowels', 'cat', 'One short vowel between two consonants.', 'cat dog hat bed pig cup map fox bus hen jam log net wig mud fan sit hop web'),
  unit(1, 'digraph', 'sh ch th', 'ship', 'Two letters, one sound: sh, ch, th.', 'ship chin moth chop thin wish much shop fish bath chick that this then dish rich'),
  unit(1, 'blends', 'Blends', 'frog', 'Say both sounds: f and r make fr.', 'frog stamp crab flag drum swim black plant trip bring slip snap spot step glad clap'),
  unit(1, 'endings', 'ck ll ss ff', 'duck', 'Short vowel, then a k, l, s or f sound on its own at the end? Spell it ck, ll, ss or ff (duck, but desk).', 'duck kick sock back neck lock hill doll kiss dress mess pack spill smell stuff cliff'),
  unit(1, 'tricky', 'Tricky words 1', 'said', 'No rule here. Look, say, cover, spell.', 'said was the of they come have give live from put were want very'),

  // Floor 2: about grade 2
  unit(2, 'magic-e', 'Magic e', 'cake', 'An e at the end makes the vowel say its name.', 'cake bike rope cube kite bone tune lake home smile stone flute shine slide globe brave snake shape'),
  unit(2, 'teams', 'Vowel teams', 'boat', 'Two vowels walk together: ai, ay, ee, ea, oa, ow.', 'boat tree coat play snow leaf train clean grow float sheep spray paint green dream soap feast snail'),
  unit(2, 'bossy-r', 'Bossy r', 'bird', 'The r changes the vowel: ar, or, ir, ur, er.', 'bird horn farm star girl park storm shirt burn corn card porch sport curl nurse fork barn first'),
  unit(2, 'plurals', 'Plurals with es', 'boxes', 'After s, x, sh or ch, add es.', 'boxes dishes foxes wishes inches lunches benches bushes dresses brushes peaches matches patches buzzes'),
  unit(2, 'compound', 'Two words in one', 'rainbow', 'Spell each small word, then join them.', 'sunset rainbow cupcake football popcorn bathtub backpack starfish snowman sandbox playground goldfish pancake birthday homework sailboat'),
  unit(2, 'tricky', 'Tricky words 2', 'friend', 'No rule here. Look, say, cover, spell.', 'friend people again could should does once many any pretty busy laugh every only other'),

  // Floor 3: about grade 3
  unit(3, 'double', 'Double it', 'hopping', 'Short vowel, one last consonant: double it before ing or ed.', 'hopping running swimming stopped clapped shopping sitting getting planned grabbed dropped skipped hugged winner bigger hottest spotted'),
  unit(3, 'drop-e', 'Drop the e', 'baking', 'Ends in e? Drop the e before ing or ed.', 'baking smiling hoping riding making shining skating diving liked raced saved joking dancing sliding taking closed'),
  unit(3, 'y-to-i', 'Change y to i', 'babies', 'Consonant then y? Change y to i before es, ed, er.', 'babies cities ponies puppies copies flies cries tried happier funniest carried families parties pennies cherries spied hurried'),
  unit(3, 'un-re', 'un and re', 'unlock', 'un means not. re means again. Keep the whole word after it.', 'undo unlock unpack unkind unhappy unsafe unfair untie redo reread rebuild refill replay retell rewind reuse reheat'),
  unit(3, 'ful-less', 'ful and less', 'helpful', 'ful has one l. less has two s.', 'helpful careful hopeful thankful playful painful useful fearless careless helpless spotless endless harmless restless cheerful'),
  unit(3, 'oi-ou', 'oi oy ou ow', 'coin', 'oi in the middle, oy at the end. ou in the middle, ow often at the end.', 'coin boil soil point toy enjoy royal loud round shout house cloud found mouth crown clown town brown'),
  unit(3, 'tricky', 'Tricky words 3', 'because', 'No rule here. Look, say, cover, spell.', 'because beautiful answer enough minute ocean idea sure already although though thought'),

  // Floor 4: about grade 4
  unit(4, 'dis-mis-pre', 'dis mis pre', 'mistake', 'Add the front part. Keep every letter of the word.', 'dislike disagree disappear disobey discover mistake misspell misplace misread preview preheat prefix preschool pretend'),
  unit(4, 'ly-ness-ment', 'ly ness ment', 'kindness', 'Add the ending. Consonant then y? The y turns to i (happy, happiness).', 'quickly slowly kindness darkness sadness happiness loudly softly brightly movement payment enjoyment amazement excitement treatment'),
  unit(4, 'silent', 'Silent letters', 'knee', 'Some letters stay quiet: kn, wr, mb, gh, st.', 'knee knife kneel wrist wrong wreck lamb thumb comb crumb ghost listen castle island half calf knuckle'),
  unit(4, 'le', 'Ends in le', 'table', 'The last sound is often spelled le.', 'table little apple bubble candle puzzle turtle purple jungle simple gentle middle bottle tickle eagle'),
  unit(4, 'tion', 'tion', 'action', 'The shun sound at the end is often tion.', 'action nation station lotion motion fraction caption vacation solution collection direction attention invention'),
  unit(4, 'plural-change', 'Plurals that change', 'wolves', 'Some plurals change inside: f to ves, or a new word.', 'children mice teeth geese women leaves wolves knives halves shelves loaves scarves calves oxen'),
  unit(4, 'long', 'Long words', 'together', 'Clap the parts. Spell one part at a time.', 'different important together remember dinosaur adventure wonderful yesterday tomorrow library family animal breakfast surprise'),

  // Floor 5: about grade 5
  unit(5, 'sion', 'sion', 'vision', 'The zhun sound at the end is sion (vision). After l, n or s, the shun sound is often sion too (tension, permission).', 'vision decision television explosion confusion division version tension mansion permission discussion expression erosion'),
  unit(5, 'able-ible', 'able and ible', 'possible', 'A whole word before it? Usually able. Not a whole word? Often ible.', 'comfortable valuable washable breakable enjoyable reliable possible terrible horrible visible incredible responsible sensible flexible'),
  unit(5, 'greek', 'ph and Greek parts', 'dolphin', 'ph says f. tele far, graph write, scope look.', 'photograph telephone microphone microscope telescope autograph paragraph geography biology thermometer alphabet symphony dolphin elephant'),
  unit(5, 'ous', 'ous', 'famous', 'The us sound at the end of a describing word is ous.', 'famous nervous dangerous enormous generous curious delicious mysterious various jealous fabulous gorgeous courageous adventurous'),
  unit(5, 'qu', 'qu words', 'quiet', 'q always comes with u.', 'question quiet quite quick quilt quiz squirrel square squeeze equal liquid quarter queen frequent request'),
  unit(5, 'tricky', 'Tricky words 5', 'business', 'No rule here. Look, say, cover, spell.', 'business probably interesting chocolate vegetable guess guide biscuit machine sugar height circle'),

  // Floor 6: about grade 6
  unit(6, 'latin', 'Latin roots', 'transport', 'port carry, ject throw, rupt break, struct build.', 'transport import export portable reject project inject erupt interrupt disrupt construct instruct structure destruction'),
  unit(6, 'ance-ence', 'ance and ence', 'distance', 'Listen for the word family: distant, distance. Different, difference.', 'balance distance entrance importance appearance difference silence confidence excellence evidence independence absence performance allowance'),
  unit(6, 'ie-ei', 'ie and ei', 'believe', 'i before e, except after c, and a few rule breakers.', 'believe receive perceive field niece shield chief thief achieve weird receipt deceive relief brief protein either neither foreign'),
  unit(6, 'stress', 'Doubling long words', 'beginning', 'Strong beat on the last part? Double before ing or ed.', 'beginning forgetting forgotten forbidden preferred referred occurred admitted controlled regretted equipped permitted upsetting submitted'),
  unit(6, 'ant-ent', 'ant and ent', 'student', 'Listen for the family: distant, distance. Absent, absence.', 'elegant distant brilliant pleasant restaurant servant vacant fragrant excellent student parent confident absent ancient patient'),
  unit(6, 'tricky', 'Tricky words 6', 'separate', 'No rule here. Look, say, cover, spell.', 'separate definitely knowledge calendar mischief vacuum guarantee rhythm government environment temperature vocabulary'),

  // Floor 7: about grade 7
  unit(7, 'in-im-il-ir', 'in im il ir', 'impossible', 'The front part matches the next letter: im before p and m, il before l, ir before r.', 'impossible impatient incorrect inactive invisible illegible illogical irregular irresponsible immature immobile imperfect inaccurate'),
  unit(7, 'cial-tial', 'cial and tial', 'special', 'The shul sound: cial after a vowel, tial after a consonant, with a few rule breakers.', 'special official social crucial facial artificial beneficial essential potential partial initial confidential residential substantial'),
  unit(7, 'science', 'Science words', 'molecule', 'Break it into parts you know, then spell each part.', 'molecule particle experiment atmosphere population community conclusion parallel category summary language skeleton volcano oxygen'),
  unit(7, 'often-missed', 'Often missed', 'necessary', 'Find the tricky part and say it in a silly way: neCessary has one c, two s.', 'necessary accommodate occasion conscience conscious privilege recommend immediately occasionally disappoint committee millennium until'),
];

/**
 * What the dragon's made-up mistakes must never be: real English words (so Fix the mistake never
 * shows a real word as the wrong one), and a few made-up ones that read as rude or teach a wrong
 * pattern. Reviewed by hand over every mistake the game can make for every tower word; run the
 * sweep in tests/runeTower.test.ts and read its list again after adding words or slips.
 */
export const NOT_MISSPELLINGS = new Set(
  w(`carb form went cub kit tun shin slid glob bot cot sop bran planed siting ridding shinning thou lam mic loves claves confidant nee
  quit reck quean limb firm stir bard perk pork born cord curd parch perch spurt carl trap slap slop spat spit clip clop crib flog dram
  swam swum stomp stump chap wash mach mech both beth thus dosh wont vary pat pet pit leg lug dug dag hit hut het peg pug cap cop cep
  mop fax bis bos bas hon han jim nit nat wag mad med mid mod fen fin set sot hip hap hep cit bon inly math than then ship shop chip
  bad bid bod bud brung brang setting minuet suer woman helves calender spirt hern tho
  hun wog wus fux thot meth frag frig shart fark ferk firk furk plent`),
);

/**
 * Real words that are another tower word's letters in a different order (dog: god, was: saw).
 * Unscramble never deals its tiles in one of these orders. Reviewed by hand for every tower word
 * of up to nine letters.
 */
export const SCRAMBLE_REAL = new Set(
  w(`god act deb amp pam sub ten its tis hips inch hint hops posh baht hits tamps lips lisp pans naps span stop pots post tops opts
  pets pest skis pills dais aids saw eth evil vile veil tup ewer pore repo tike leak kale miles limes slime notes tones onset idles
  sidle sneak heaps phase taco owns sown flea lance aloft prays raspy inapt pinta genre armed feats fates nails slain drib rats arts
  tars tsar ports strop runes rifts hissed niches finder dose odes cone myna nay throe cared cedar files tired udon unite doer rode
  heater filler player pearly parley teller winder reader dearer icon oils silo pinto piton south minuet canoe aide user ruse keen
  writs grown balm silent tinsel enlist inlets cleats bleat lanced impels cation anoint lamina manila eighth cleric filed fiche
  wider wired fiber fibre pointer therein taverns stunted entrap unlit license integral relating altering alerting saviour quester
  onanism gip`),
);

export const unitById = (id: string): SpellUnit | undefined => SPELL_UNITS.find((u) => u.id === id);

export const FLOORS = [...new Set(SPELL_UNITS.map((u) => u.floor))].sort((a, b) => a - b);

export const unitsOnFloor = (floor: number): SpellUnit[] => SPELL_UNITS.filter((u) => u.floor === floor);
