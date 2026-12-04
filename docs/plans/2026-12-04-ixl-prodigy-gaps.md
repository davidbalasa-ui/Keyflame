# Plan: close the gaps with IXL and Prodigy (Math + Spelling)

Status: DRAFT v1 (2026-12-04). Waits on: ChatGPT #152 and Gemini #153 reviews, then a critical Fable 5.2 review.
David asked to close every gap. Build order below. One PR per phase, CI green (Chromium + WebKit) before the next.

## 0. Ground rules for every phase
- Product rules (CLAUDE.md): no ads, original IP, nothing controversial, works in Safari on iPad and on phones,
  kids' names never leave the device unencrypted, lesson text typeable on the tap keyboard.
- Love-of-learning rules: no countdowns or "late" shown to kids, no public per-kid ranks, no "do X to get a reward",
  no streak loss, no fixed labels ("struggling", "below grade") shown to kids. Teacher views may show plain data.
- Privacy: kids' devices send only badge numbers, skill ids, numbers, seeds and pad answers. Never free text.
  Teacher-entered text (group labels, questions) is checked on the teacher's device against the local roster so a
  kid's name can't be saved to the server.
- Old cached clients (PWA) keep working: never change the signature of an existing RPC; add new ones.
- Each phase adds: vitest for every pure rule, PGlite migration tests (pattern: tests/teacherDashboard.test.ts),
  an extension of check:classroom for teacher+kid flows, check:overflow for new screens (phone 390x844, iPad
  portrait and landscape), check:a11y. One migration file per phase, named 20261204HHMMSS_<topic>.sql.

## Today (baseline, from code)
- classes.math_skills (<=40) and classes.spell_words (<=60): one list for the whole wing (teacher_set_assignments,
  class_assignments). Kids see a "From your teacher" tab; Just Play mixes assigned skills ~1/3 until mastered.
- class_skill_scores: per rider and skill: score, best, answered. Teacher sees them in teacherMath.ts.
- No target, no due day, no groups, no status board, no time spent, no spelling results, no miss details.
- Kids get worked steps only after a wrong answer (mathSkill.ts "Not yet. Here's how"), one Hint (first step).
- Speech exists only in spelling (spelling.ts speak/canSpeak).
- Skills have strand + grade but no standards codes and no prerequisites.

## Phase A. Hear it and See an example (kid side only, no backend). ~1 day
A1. Move speech to src/ui/speech.ts (canSpeak, speak, cancel; voice pick as in spelling.ts). Spelling imports it.
A2. speakMath(text): pure function in src/game/mathSpeech.ts turning a problem into words: × "times", ÷ "divided by",
    − "minus", "=" "equals", "?"/blank "what number", a/b "a over b" (and "one half", "three fourths" for small
    common ones), decimals "3 point 2 5", negatives "negative 4", money "$3.50" "3 dollars and 50 cents",
    times "7:05" "seven oh five", powers "squared"/"cubed"/"to the power of", √ "square root of", units spelled out.
    Unit tests for each rule plus a sweep: every skill x level x 20 seeds produces text with no raw symbols left.
A3. 🔊 button on Practice (mathSkill.ts), the worked-steps card, the example card (A4) and Just Play practice.
    Not in Meteor Defense (it is a game with moving targets). iPad Safari: speak only from a tap; the setting
    "Read math out loud" (Settings, off by default, on by default for grade 2 in Just Play) reads each new question
    only after the first tap of the session has unlocked speech. Choice answers read as "A ..., B ...".
A4. "See an example" (worked example first, then faded). Shown automatically the first time a rider opens a
    skill (rec.n === 0) for grades 2 to 5; a 📖 button in the tools row always.
    Card flow: example problem at level 0 with its picture/model -> steps appear one per tap ("Next step") ->
    "Your turn": a new problem of the same skill with the first step already filled in -> then normal practice.
    Never moves SmartScore; no rewards. Respects reduced motion.
A5. Steps audit: test that every skill at every level gives steps.length >= 2 and the last step contains the
    answer text; a human-readable dump (scripts/dumpSteps.ts) so Claude can read the steps for quality.
Checks: vitest mathSpeech + steps; check:flows extended (first open shows example, Your turn, then practice);
check:a11y; manual iPad Safari speech check by David later (real device).

## Phase B. Assignments with a goal. ~1.5 days
Data (migration B):
- class_goals: id uuid pk, class_code, kind 'math'|'spell'|'plan'|'checkin', items text[] (skill ids or words,
  <=40 / <=60), target smallint (math: 70..100, default 80; spelling: percent of words known 50..100, default 100),
  due date null (a calendar day, no time), badges int[] null (null = whole class), group_id uuid null,
  created_at, archived bool. Max 30 not-archived goals per class.
- class_groups: id, class_code, label from a fixed list (Red, Blue, Green, Gold, Purple, Silver: no typing, so no
  names), badges int[]. Max 6 per class.
- class_skill_scores gets secs int default 0 (active seconds). New RPC post_skill_score2(... p_secs); the old one
  stays and keeps working.
- RPCs: teacher_save_goal, teacher_archive_goal, teacher_save_group (all teacher_ok-gated, validated like
  teacher_set_assignments), class_goals_for(code, badge, rider_key) returns the goals for the whole class plus the
  ones that name this badge or its group (checks the rider key like post_skill_score).
- Back-compat: when a teacher saves goals, classes.math_skills/spell_words are set to the union of active goal
  items so old kid clients still get a list from class_assignments. A class with an old list and no goals shows it
  in the new panel as one goal "Everyone, 100" so nothing is lost.
Rules (src/game/goals.ts, pure): status per rider per goal: not started (no answers), working, reached
(best >= target for every skill; spelling: known words / items >= target%). "Reached" uses best, so a later dip
never undoes it. Ordering for kids: not reached first, then by due day, then newest.
Teacher UI (teacherMath.ts split into teacherGoals.ts): "New goal" sheet: pick skills (existing picker) or words,
target chips 70/80/90/100, "For" day chips (none, tomorrow, the next 5 school days by name, or a date picker using
src/ui/picker.ts, never a native select), Who: Everyone / a group / pick badges. Status board per goal: counts
(not started / working / reached) and a kid x skill grid with score cells colored by band, time spent, last
active. Overdue shown to the teacher as a muted "was for Fri". Archive button. Groups editor (badges into colors).
Kid UI: the 📌 tab lists goals as cards: skill tiles with a small flag on the SmartScore bar at the target, "For
Friday" as plain text (no countdown, nothing after the day passes), "Goal reached ✓" once reached (stays). Just
Play mix weights: unreached goal skills ~1/3 of questions, earliest day first.
Time: mathSkill/meteor/mathFeed track active seconds per skill (pauses after 30 s with no input, page hidden
pauses), saved on SkillRecord.secs, sent with scores.
Checks: PGlite tests (auth, limits, group filter, back-compat union), vitest goals.ts, check:classroom: teacher
sets an 80 goal for the Blue group with a day -> Blue kid sees it, a non-Blue kid doesn't -> kid reaches 80 ->
teacher board shows reached.

## Phase C. Spelling results for teachers. ~0.5 day
- class_word_results: rider_id, word ^[a-z]{2,16}$, box smallint 0..5, misses int, updated_at; pk (rider, word).
  Only words in an active spelling goal are posted (cap 120 rows per rider). RPCs post_word_result,
  teacher_word_results.
- Kid: after each Rune Tower round, post changed assigned words (outbox like flushSkillScores, 2 s spacing).
  "Known" = the existing runeTower rule (right on two different days).
- Teacher: per spelling goal: each kid's known / learning / not tried, the class's 5 hardest words (most misses),
  tap a word to see who has it tricky (badges + local names).
Checks: PGlite + check:classroom spelling path.

## Phase D. Trouble spots and "who needs a hand now". ~1.5 days
D1. Seeded problems: every generated problem gets a seed (mulberry32, 32-bit). mathFeed/mathSkill/meteor generate
    with rand = seeded(seed). Story vs plain choice is part of the seed. Test: same skill+level+seed+storyFlag gives
    the same numbers for any dragon name and tribe (so the teacher's device can rebuild the question without the
    kid's dragon name).
D2. Item kinds: Problem gets optional kind (short slug, e.g. 'regroup', 'no-regroup', 'remainder'). Default kind is
    "L" + level. Add real kinds to the ~40 skills where one skill mixes clearly different question types (list made
    during the build, audited).
D3. class_misses: rider_id, skill, kind, level, seed bigint, story bool, given text ^[0-9./ -]{0,16}$ or choice
    index, at. Cap 300 per rider per day; rows older than 60 days deleted by the insert function. RPCs post_misses
    (batched, max 20 per call), teacher_misses(code, key, since).
D4. Rules (src/game/troubleSpots.ts): a trouble spot = a rider missed 3+ of the same skill+kind in the last 14 days
    (IXL's rule) and has not since got 3 right in that kind. Class view ranks spots by how many kids share them.
    Needs a hand now (last 15 min): 3+ misses in a row on one skill, or score fell 15+ in the session, or 3+ hints.
D5. Teacher UI: "Trouble spots" panel on Progress: each spot shows the skill, kids (badge + local name), and 2-3 of
    the real missed questions rebuilt from seeds with the kid's given answer ("answered 52"), plus the worked steps.
    "Needs a hand now" strip at the top of Live and Progress, refreshes every 30 s, quiet (no sound, no red).
Checks: vitest determinism + troubleSpots rules, PGlite, check:classroom (kid misses 3 regrouping questions ->
teacher sees the spot with the rebuilt questions).

## Phase E. Standards (Common Core). ~1 day
- MathSkill gets ccss: string[] (e.g. '3.NBT.A.2'; HS codes like 'HSA-REI.B.3' for alg1, 'HSG-...' for geo).
  All 126 skills tagged by Claude, then audited against the CCSS text (corestandards.org). Test: format regex,
  every skill tagged, grade prefix matches skill grade (or the documented exceptions list).
- Teacher picker: "By grade" / "By standard" toggle, filter box for a code ("4.NF"), standard text one line each.
- Coverage view: for a grade, each standard with: skills that cover it, kids reached 80 / 100. Standards with no
  skill are listed as "not in Keyflame yet" (honest gap list for us).
- Other state standards (TEKS etc.): not in v1.

## Phase F. Skill plans and warm-up skills. ~1 day
- src/game/mathPlans.ts: ready-made ordered sets, 3 to 5 per grade (about 35), e.g. "Grade 3: Multiplying",
  "Grade 4: Fractions". Each plan: id, title, grade, skills in order. Test: all ids exist, no duplicates.
- Skills get after?: string[] (prerequisites, mostly the previous skill in the same strand). Test: no cycles, all ids
  exist, prerequisites are same grade or lower.
- Kid: when a rider misses 3 in a row and SmartScore < 40, a calm card "Want a warm-up first?" offers one
  prerequisite skill (one tap there, a "Back to <skill>" button after 5 right). Never forced.
- Teacher: assign a whole plan as one goal (kind 'plan'), kids see the plan as a path with the next skill lit.
- Kid: "Plans" row on each grade tab so kids can pick a plan too.

## Phase G. Check-in (placement) the teacher can see. ~1.5 days
- Four areas from strands: Numbers and operations (Add and subtract, Multiply and divide, Place value),
  Fractions and decimals (Fractions, Decimals, Ratios and percents), Shapes and measuring (Geometry, Measurement,
  Time and money), Algebra and data (Patterns, Expressions, Equations, Functions, Integers, Exponents and roots,
  Data, Probability).
- Check-in = the Just Play staircase run per area, 8 questions per area (about 12 min total), can stop after any
  area and resume. Doesn't touch SmartScore. Kid sees "Start here" per area, never "below grade".
- Result per area: a level on the existing ladder (grade + step). Saved on the device and posted as
  class_checkins(rider_id, area, level numeric, at); keep every check-in so growth shows (then vs now).
  A new check-in is offered after 30 days.
- Teacher: grid kids x areas with the level as "Gr 3.5", class median, and per kid "Next 3 skills" (first
  not-mastered skills at that level in that area, prerequisites first). One tap turns a kid's next skills into a
  goal for that kid. Teacher can post a 'checkin' goal so kids see "Your teacher asked for a check-in".
- Just Play warm-up reuses the check-in result when there is one.

## Phase H. Review together (whole class, like IXL Instant Review / Group Jam). ~2 days
- Teacher (Live tab) "Review together": pick 3 to 8 questions from the class's trouble spots, or any skill. The
  teacher's screen (projector) shows the question big with its picture.
- Uses the existing class realtime channel (src/net/classLink.ts, broadcast). New events: review-start, review-q
  (skill, level, seed, story=false so no dragon names), review-reveal, review-end. Kids' class screen opens the
  question with the number pad; each answer is broadcast as {badge-free id, right:boolean}. Teacher screen shows
  only totals ("19 of 24 answered, 15 right"), never names or order. "Show how" shows the steps.
- Class goal: a shared bar for the class (e.g. "Class got 80% right" lights a rune on the class banner).
  Cooperative only, no ranks, no per-kid display on the projector.
- Late joiners join at the current question. Works on iPad Safari (test in WebKit).
- Answers in review count as practice for SmartScore only if right on first try (same as Practice), so it's never a
  test that drops scores in public.

## Phase I. Family weekly summary + teacher printouts. ~1 day
- Grown-ups page: "This week" per rider on this device: minutes in typing / math / spelling, skills that climbed
  (from -> to), words learned, then vs now, and one talk prompt chosen from what they did (about 40 prompts in
  src/content/talkPrompts.ts, kid-safe, audited). On device only; no email (COPPA). Print button.
- Teacher: printable one-page per kid (names from the local roster): goals and status, check-in levels, trouble
  spots, next skills. Printable class page: goals board and top trouble spots. window.print with print CSS.

## Phase J. Teacher-written questions. ~1.5 days
- Teacher writes up to 20 questions per set, up to 5 sets: text <= 140 chars, answer = a number (pad) or 2 to 4
  choices. Checked with isSafeText on both devices and against the local roster (blocks any roster first or last
  name, case-insensitive whole word). Stored in class_question_sets; posted as a goal kind 'quiz'.
- Kids answer in the Practice screen style (no SmartScore; shows right/try again; one retry). Results per question
  go to class_quiz_answers (badge-keyed, numbers only). Teacher sees per-question % right and per-kid scores.

## Phase K. A quest that ties skills together (Prodigy's world, without the shop). ~2.5 days
- "Hoard Quest": a map per grade (reuse race-map art style). Each chapter = one skill plan (Phase F) with a short
  story beat starring the kid's dragon (stories in src/game/mathSkills/stories/ style, audited kid-safe).
  Finishing a chapter's skills at 80 lights the path and opens the next chapter's story. Free choice: any chapter
  can be played any time; the path only shows progress.
- Rules: no shop, no timers, no energy, nothing paid. Map screens must stay a small share of time (a test that
  the map is one tap from questions; the quest starts practice directly).
- Surprise reward on each chapter finish (a dragon look, like growth), never announced in advance.

## Order and size
A 1 d -> B 1.5 d -> C 0.5 d -> D 1.5 d -> E 1 d -> F 1 d -> G 1.5 d -> H 2 d -> I 1 d -> J 1.5 d -> K 2.5 d.
Total about 15 build days. After each phase: Claude verifies (code read of the diff, tests, the narrowest check,
screens at the changed sizes), then merge. One batched Astra review after B+C+D, one after G+H, one at the end.

## Risks
- Supabase load: misses and word results add writes. Mitigation: batching, per-rider caps, 60-day retention.
- Speech voices vary on iPad; fall back to hiding the 🔊 button when canSpeak() is false.
- Seeds must stay stable across versions: changing a generator changes old seeds' questions. Store a generator
  version with each miss; the teacher view shows "question changed" instead of a wrong rebuild when versions differ.
- CCSS tags are judgement calls: audit pass + listed exceptions.
- Teacher-written text is the only free text on the server: roster check + safety filter + 140 chars.
