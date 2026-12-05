// Math and Spelling in a wing: fetches what the teacher assigned (kept on the device so it
// still shows offline) and sends each practised skill's SmartScore to the wing. Only the skill
// id and the numbers go, under the rider's badge; never the rider's name.

import { cleanSkills, safeWords } from '../game/assignments';
import { classAssignments, classGoalsFor, postCheckin, postSkillFlags, postSkillScore, postSkillScores, postWordResults, type KidGoal, type ScorePost } from '../net/classApi';
import { cleanGoals, goalSkills } from '../game/goals';
import { HAND_MINUTES, stickyRows } from '../game/stickySpots';
import type { Profile } from '../save/store';
import { allRiders, persist } from './app';
import { riderSeat } from './classTrack';

/** Asks the wing for this rider's goals (or, from an older wing server, its lists). Calls back only when something changed. Never blocks play. */
export async function refreshAssignments(p: Profile, changed?: () => void): Promise<void> {
  const seat = riderSeat(p);
  const keep = (mode: 'math' | 'spelling', items: string[], at: string | null, goals?: KidGoal[]): boolean => {
    const st = (p[mode] ??= { log: {}, rounds: 0 });
    const old = st.assigned;
    const sig = (g?: KidGoal[]): string => JSON.stringify(g ?? null);
    if (old && old.code === seat?.code && old.at === at && old.items.join() === items.join() && sig(old.goals) === sig(goals)) return false;
    if (!items.length) {
      if (!old) return false;
      delete st.assigned;
    } else if (seat) st.assigned = goals ? { code: seat.code, items, at, goals } : { code: seat.code, items, at };
    return true;
  };
  if (!seat) {
    // Left the wing: its lists go too.
    if (keep('math', [], null) || keep('spelling', [], null)) (persist(), changed?.());
    return;
  }
  try {
    let m: boolean;
    let s: boolean;
    const fromGoals = await classGoalsFor(seat).catch(() => null);
    if (fromGoals?.status === 'ok') {
      const goals = cleanGoals(fromGoals.goals ?? []);
      const math = goals.filter((g) => g.kind !== 'spell');
      const spell = goals.filter((g) => g.kind === 'spell');
      const at = goals.map((g) => g.at).sort().at(-1) ?? null;
      m = keep('math', [...new Set(math.flatMap((g) => g.items))], at, math);
      s = keep('spelling', [...new Set(spell.flatMap((g) => g.items))], at, spell);
    } else if (fromGoals) {
      // 'none' or 'removed': the lesson outbox drops the seat; nothing to show meanwhile.
      return;
    } else {
      // A wing server from before goals: the old whole-wing lists.
      const a = await classAssignments(seat.code);
      m = keep('math', cleanSkills(a?.math ?? []), a?.at ?? null);
      s = keep('spelling', safeWords(a?.words ?? []), a?.at ?? null);
    }
    if (m || s) {
      persist();
      changed?.();
    }
  } catch {
    // Offline: the lists saved last time still show.
  }
}

/** Skills Just Play mixes in: from unreached goals (soonest day first), or the old list. */
export function assignedTodo(p: Profile): string[] {
  const st = p.math;
  if (!st?.assigned) return [];
  const skills = st.skills ?? {};
  return st.assigned.goals ? goalSkills(st.assigned.goals, { best: (id) => skills[id]?.best }) : st.assigned.items;
}

let flushing = false;
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Sends every changed skill score for riders in a wing, up to 20 at a time. Unsent ones wait for next time. */
export async function flushSkillScores(): Promise<void> {
  if (flushing) return;
  flushing = true;
  try {
    for (const p of allRiders()) {
      const seat = riderSeat(p);
      const skills = p.math?.skills;
      if (!seat || !skills) continue;
      for (let guard = 0; guard < 20; guard++) {
        const batch = Object.entries(skills).filter(([, rec]) => rec.unsent).slice(0, 20);
        if (!batch.length) break;
        const rows: ScorePost[] = batch.map(([skill, rec]) => ({ skill, score: rec.s, best: rec.best, answered: rec.n, secs: Math.round(rec.secs ?? 0) }));
        let status: string;
        try {
          status = await postSkillScores(seat, rows);
        } catch {
          // A wing server from before batches: one at a time, the old way.
          if (!(await flushOneByOne(seat, batch))) return;
          continue;
        }
        if (status === 'slow') {
          await wait(2200);
          continue;
        }
        // 'none' and 'removed' are handled by the lesson outbox, which drops the seat.
        for (const [, rec] of batch) delete rec.unsent;
        persist();
        await wait(2100);
      }
    }
  } finally {
    flushing = false;
  }
}

async function flushOneByOne(seat: NonNullable<ReturnType<typeof riderSeat>>, batch: Array<[string, { s: number; best: number; n: number; unsent?: boolean }]>): Promise<boolean> {
  for (const [id, rec] of batch) {
    let status: string;
    try {
      status = await postSkillScore(seat, id, rec.s, rec.best, rec.n);
    } catch {
      return false;
    }
    if (status === 'slow') {
      await wait(2200);
      continue;
    }
    delete rec.unsent;
    persist();
    await wait(2100);
  }
  return true;
}

let flushingWords = false;

/** Sends spelling-goal words whose results changed, 30 at a time. Unsent ones wait for next time. */
export async function flushWordResults(): Promise<void> {
  if (flushingWords) return;
  flushingWords = true;
  try {
    for (const p of allRiders()) {
      const seat = riderSeat(p);
      const st = p.spelling;
      const words = st?.goalWords;
      if (!seat || !st || !words) continue;
      for (let guard = 0; guard < 10; guard++) {
        const batch = Object.entries(words).filter(([, r]) => r.unsent).slice(0, 30);
        if (!batch.length) break;
        let status: string;
        try {
          status = await postWordResults(seat, batch.map(([w, r]) => ({ w, box: st.log[w]?.b ?? 0, miss: r.m })));
        } catch {
          return;
        }
        if (status === 'slow') {
          await wait(2200);
          continue;
        }
        for (const [, r] of batch) delete r.unsent;
        persist();
        await wait(2100);
      }
    }
  } finally {
    flushingWords = false;
  }
}

let flushingFlags = false;

/**
 * Sends sticky spots that changed and a fresh "needs a hand" moment (seeds and numbers only, no
 * names). A help flag older than 15 minutes is dropped: the teacher only sees it while it matters.
 */
export async function flushSkillFlags(): Promise<void> {
  if (flushingFlags) return;
  flushingFlags = true;
  try {
    for (const p of allRiders()) {
      const seat = riderSeat(p);
      const st = p.math;
      if (!seat || !st) continue;
      for (let guard = 0; guard < 10; guard++) {
        const now = Date.now();
        if (st.help?.unsent && now - st.help.at > HAND_MINUTES * 60e3) delete st.help.unsent;
        const spots = st.sticky ? stickyRows(st.sticky, now) : [];
        const help = st.help?.unsent ? { skill: st.help.skill, why: st.help.why } : null;
        if (!spots.length && !help) break;
        let status: string;
        try {
          status = await postSkillFlags(seat, spots, help);
        } catch {
          return;
        }
        if (status === 'slow') {
          await wait(2200);
          continue;
        }
        if (status !== 'ok') break;
        for (const s of spots) {
          const rec = st.sticky?.[`${s.skill}|${s.kind}`];
          if (rec) delete rec.unsent;
        }
        if (help && st.help) delete st.help.unsent;
        persist();
        await wait(2100);
      }
    }
  } finally {
    flushingFlags = false;
  }
}

/** Sends a finished check-in (four step numbers and up to 3 skill ids) once. */
export async function flushCheckin(): Promise<void> {
  for (const p of allRiders()) {
    const seat = riderSeat(p);
    const last = p.math?.checkin?.last;
    if (!seat || !last?.unsent) continue;
    try {
      const status = await postCheckin(seat, last.areas, last.next);
      if (status === 'ok' || status === 'bad') {
        delete last.unsent;
        persist();
      }
    } catch {
      return;
    }
  }
}
