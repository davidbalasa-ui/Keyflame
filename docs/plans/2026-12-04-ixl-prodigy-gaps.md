# Plan: close the gaps with IXL and Prodigy (Math + Spelling)

Status: v3 (2026-12-04). Gemini review (#153) and a critical Fable 5.2 code-checked review folded in.
ChatGPT (#152) pending; its points get added before the phase they touch. David asked to close every gap and
chose Claude threads to build it. One PR per phase, CI green (Chromium + WebKit), Claude verifies, then merge.

## 0. Ground rules for every phase
- Product rules (CLAUDE.md): no ads, original IP (own feature names, not IXL's: "Sticky spots", "Paths",
  "Class review"), nothing controversial, works in Safari on iPad and phones, kids' names never leave the device
  unencrypted.
- Love-of-learning rules: no countdowns or "late" shown to kids, no public per-kid ranks, no streak loss, no
  "do X to get a reward", no fixed labels for kids (kids never see their group colour or "needs a hand").
- No stored free text from anyone except what already exists. Kids' devices send only badge, rider key, skill ids,
  indexes, numbers, seeds and pad answers. The server checks every value against a whitelist (skill id exists in
  a goal, word index into a goal list, numbers clamped).
- Old cached clients keep working: never change an existing RPC signature; new clients fall back when a new RPC
  is missing. Goal kinds are a slug and clients skip unknown kinds (test).
- Family wings use the same panel (teacherMath.ts family flag). Families get goals, results and plans; groups,
  class review, sticky-spot class ranking and standards are hidden. Every new string has a family variant and
  check:classroom covers one family path.
- Each phase: vitest for every pure rule, PGlite tests for every migration (tests/teacherDashboard.test.ts
  pattern) including auth, limits and spoofed input, check:classroom for teacher+kid flows, check:overflow for new
  screens (phone 390x844, iPad portrait + landscape), check:a11y. 44 px targets, src/ui/picker.ts, no native
  select or date input. Migrations named with the real build timestamp (after 20261202180000).
- Astra security review right after B (before C and D add write paths); batched UX reviews after D, G+H, end.

## Today (baseline, checked in code)
- classes.math_skills (<=40) / spell_words (<=60), one list per wing (teacher_set_assignments, class_assignments).
  Kids: "From your teacher" tab; Just Play mixes assigned skills ~1/3 until mastered.
- class_skill_scores per rider+skill: score, best, answered (running max). post_skill_score has a 2 s limit per
  rider; flushSkillScores sends one skill per 2.1 s after a round. teacher_skill_scores limit 5000 rows.
- Worked steps only after a miss (mathSkill.ts), one Hint. Speech only in spelling. No standards, no
  prerequisites. Spelling log is {b, d} per word, no misses, no unsent flag. Time = one lifetime minutes total.
- All generators take rand (types.ts gen). Math.random only in mathFeed.ts and mathJust.ts. Pad already returns
  the given answer (mathAnswer.ts) but mathSkill.ts and meteor.ts drop it.

## Phase A1. See an example first. ~1.5 days
- Single-skill Practice only: shown automatically the first time a rider opens a skill (rec.n === 0) for grades
  2 to 5; 📖 button in the tools row always (Practice and Just Play practice). Not in Meteor Defense.
- Card: example problem at level 0 with its picture/model -> steps appear one per tap ("Next step") -> "Your
  turn": a new problem of the same skill with the first step filled in -> normal practice. Never moves SmartScore,
  no rewards, reduced motion respected.
- After 2 misses in a row on a skill, the "Not yet" card adds "See another example".
- Steps audit: test that every skill x level gives >= 2 steps and the last step shows the answer;
  scripts/dumpSteps.ts writes all steps so Claude reads them for quality and fixes weak ones.
- Checks: vitest; check:flows (first open -> example -> Your turn -> practice).

## Phase B. Goals (assignments with a target and a day). ~2.5 days
Data (migration):
- class_goals: id, class_code, kind slug ^[a-z]{2,12}$ ('math','spell','path','checkin' now; more later),
  items text[] validated per kind (skill ids exist in a server-side list? no: regex + client check, plus kids'
  posts are only accepted for skills in a goal), target smallint (math 70..100 default 80; spell 50..100 % known),
  due date null, badges int[] null, group_id null, created_at, archived. Max 30 active per class.
- class_groups: id, class_code, colour from a fixed list (no typing), badges int[]. Max 6. Teacher-only.
- class_goals_for(code, badge, rider_key): returns whole-class goals and goals naming this badge or its group,
  without badges, group or colour. New kid clients use it and fall back to class_assignments if it is missing.
- Back-compat: classes.math_skills/spell_words mirror ONLY whole-class goals, newest first, truncated to 40/60
  (constraint stays). teacher_set_assignments (old teacher client) upserts one whole-class "legacy" goal.
  A class with an old list and no goals shows it as one goal "Everyone, 100".
- post_skill_scores2(code, badge, key, rows jsonb): batched, max 20 rows per call, one 2 s limit per call;
  each row {skill, score, best, answered, secs}; secs is a running total merged with greatest and clamped to
  +3600 per call; answered clamped to +500 per call. Increments class_week_counts(class_code, week, solved) by the
  clamped answered delta (feeds the class milestone in H). Old post_skill_score stays.
- teacher_goal_scores(code, key, goal_id): rows filtered to that goal's skills and riders (no 5000-row cut-off).
Device:
- SkillRecord gets secs (both declarations: smartScore.ts and store.ts). Active time counted in Practice,
  Meteor, Just Play: pauses after 30 s without input and when the page is hidden.
- Day log on the profile: {day, mode, secs, answered} for typing/math/spelling, kept 60 days (for I and growth).
- Flush scores mid-round too (every 10 answers) through post_skill_scores2, so teacher views are fresh.
- src/game/goals.ts (pure): status per rider per goal: not started / working / reached (best >= target for every
  skill; spelling known/items >= target%). Reached never undoes. Kid order: unreached first, then by day.
Teacher UI (new teacherGoals.ts): New goal sheet (skills or words or a Path, target chips, "For" day chips with
the next 5 school days by name + picker, Who: everyone / group / badges), status board (counts, kid x skill grid
by band, time, last active, muted "was for Fri"), archive, groups editor.
Kid UI: 📌 tab with goal cards, a flag on the SmartScore bar at the target, "For Friday" plain text that simply
disappears after the day, "Goal reached ✓". Just Play mix favours unreached goal skills, earliest day first.
Checks: PGlite (auth, limits, group filter, no group leak, mirror truncation, legacy upsert, clamps),
check:classroom (Blue-group goal at 80 -> Blue kid sees it, other kid doesn't -> reached on teacher board).
Then: Astra security review of B.

## Phase C1. Spelling results for teachers. ~1 day
- Save shape: spelling log gets misses count and unsent flag; rebuild.ts / restoreRider keep working (test).
- class_word_results(rider_id, goal_id, word_index, box 0..5, misses, updated_at). The kid sends an index into
  an active spelling goal; the server stores only that. post_word_results batched like scores.
- "Known" = runeTower rule (right on two different days). Teacher: per goal, each kid known / learning / not
  tried, the 5 most-missed words, tap a word to see whose it is tricky (local names).

## Phase D. Sticky spots and "who needs a hand". ~3 days
- Seeds: every problem built with rand = mulberry32(seed). Story and plain versions must consume rand the same
  way (test across all skills); the teacher's rebuild always uses the plain form, so no dragon names or tribe words.
  Each skill has a generator version gv; the rebuild shows "a question like this" when gv differs or the skill
  is unknown.
- Item kinds: Problem.kind slug (default "L"+level); real kinds for the ~40 skills that mix question types
  (audited list).
- The kid's device computes the facts (pure src/game/stickySpots.ts): per skill+kind misses in 14 days and
  cleared (3 right since); needs-a-hand (3 misses in a row on one skill, score fell 15+ this session, or 3+ hints).
  Posted through one batched RPC post_skill_flags, mid-round on the third miss in a row, plus up to 3 recent miss
  samples per sticky spot {skill, kind, gv, seed, given}. Rate limited per call; old rows pruned at most once
  per rider per day; 60-day retention.
- Teacher (Progress tab only, never Live): Sticky spots ranked by how many kids share them, with rebuilt
  questions, the kid's answer and the worked steps; "Needs a hand" strip, quiet, refresh 30 s.
- A "Projecting" switch on the teacher dashboard hides every per-kid row; Class review turns it on.

## Phase A2. Hear the question. ~1.5 days
- src/ui/speech.ts shared with spelling (canSpeak, speak with cancel() first, voiceschanged, lang en-US, stop on
  page hide, respects settings.sound like spelling.ts).
- speakMath (pure, src/game/mathSpeech.ts) for grades 2 to 5 skills first: ×, ÷, −, =, blanks, fractions,
  decimals, money, times, units. Sweep test: no raw symbols left for every grade 2-5 skill x level x 20 seeds.
  Grades 6+ get the button only where the sweep passes.
- 🔊 tap-to-hear only (no auto-read; off by default everywhere), on Practice, steps card, example card.

## Phase E. Standards (Common Core), teacher-only. ~1 day
- MathSkill.ccss codes for all skills, audited; tests for format, coverage, grade prefix (with listed exceptions).
- Teacher picker toggle "Standards (CCSS)": filter by code, our own one-line paraphrase (not the CCSS text),
  NGA/CCSSO notice. A plain list of codes with how many kids reached the goal. Never on kid or family screens.

## Phase F. Paths and warm-up skills. ~1.5 days
- src/game/mathPaths.ts: ~35 ready-made ordered skill sets (3-5 per grade). Skills get after?: string[]
  prerequisites. Tests: ids exist, no cycles, prerequisites same grade or lower.
- Kid: 3 misses in a row with SmartScore < 40 -> calm "Want a warm-up first?" offering one prerequisite (never
  forced, "Back to <skill>" after 5 right). Paths row on each grade tab.
- Teacher: assign a Path as one goal; kids see it as a path with the next skill lit.

## Phase G. Check-in the teacher can see. ~2 days
- Four areas from strands (Numbers and operations; Fractions and decimals; Shapes and measuring; Algebra and
  data). Area-filtered staircase, 10 questions per area, resumable; falls back to the nearest grade with skills;
  test that every area x grade has >= 2 skills or a mapped fallback. Never touches SmartScore.
- Result shown as a band ("around Grade 3") to teachers; kids see "Start here" only. class_checkins keeps every
  check-in; growth shown only for a change of at least one full grade. New check-in offered after 30 days.
- Teacher grid kids x areas + "Next 3 skills" per kid, one tap turns them into that kid's goal. Just Play warm-up
  reuses the result.

## Phase H. Class review (whole class together). ~2.5 days
- teacher_start_review(code, key, questions jsonb) stores the review; class_review_now(code) returns it.
  Kids act on a broadcast only after class_review_now confirms it (same pattern as classRaceOk); late joiners
  read the RPC. Questions are {skill, level, seed, gv} rebuilt in plain form.
- Kids must be on the wing screen (a "Class review is on" pill shows on the Math home when a review is live, via
  class_review_now on focus). Answers counted once per presence id; projector shows totals only; Projecting mode
  on. Review never moves SmartScore.
- Teacher questions (replaces old Phase J, no stored free text): the teacher can type a question for the
  projector only; it is kept on the teacher's device and shown on the projector; kids answer on the pad or A-D,
  and only {question index, answer} travels.
- Class milestone: kid class screen shows "Our class solved N this week" from class_week_counts. No per-kid
  numbers, quiet weekly reset.

## Phase I. Family weekly summary + printouts. ~1.5 days
- Grown-ups page "This week" per rider on this device from the day log: minutes per mode, skills that climbed,
  words learned, then vs now, one talk prompt (src/content/talkPrompts.ts, ~40, audited). Device only.
- Teacher printouts reuse the existing class sheet print styles: one page per kid (local names) and a class page.
  Note on screen: "To print from a home-screen app, open in Safari". Real-iPad check by David.

## Phase L. Hands-on tools, grades 2 to 5. ~2 days (time-boxed)
- v1: number line (tap to jump) and base-ten blocks (tap to add / break a ten), tap only, no drag, keyboard
  operable, scratch space never graded. Fraction bars and arrays only if v1 lands well.

## Phase C2. Hear it in a sentence. ~1.5 days
- One short kid-safe sentence per built-in word (DeepSeek drafts, Claude audits every line, safety test, word
  appears once). Audio only, never shown (it would show the spelling); button hidden when speech is off.
  No teacher-typed sentences; sound-alikes stay disallowed in teacher lists.

## Phase K. Quest map. ~4.5 days
- Per-grade map, each chapter = a Path with a short story beat starring the kid's dragon (audited). Lights at 80.
  Any chapter playable any time; no shop, timers, energy or paid items; map one tap from questions (test).
- A surprise dragon look on chapter finish, never advertised on the map (test that no map text promises it).
- Gemini suggested cutting this (risk of pulling time off practice); kept because David asked to close every gap,
  built last, and goes to David as a conflict if ChatGPT also says cut.

## Order and size (Claude build days)
A1 1.5 -> B 2.5 (+ Astra security review) -> C1 1 -> D 3 -> A2 1.5 -> E 1 -> F 1.5 -> G 2 -> H 2.5 -> I 1.5 ->
L 2 -> C2 1.5 -> K 4.5. Total about 26 days, plus review rounds (~28-30).

## Risks
- Supabase writes grow (scores mid-round, flags, word results): batching, per-call clamps, per-rider caps.
- Speech voices vary on iPad: hide 🔊 when canSpeak() is false.
- Generator changes change old seeds: gv per skill.
- Unverified: what p_name joinBadge / post_class_activity send (classApi.ts) and presence Member.name
  (classLink.ts). Check in B; new RPCs and broadcasts never carry names.
