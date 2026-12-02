// Math and Spelling in a wing: fetches what the teacher assigned (kept on the device so it
// still shows offline) and sends each practised skill's SmartScore to the wing. Only the skill
// id and the numbers go, under the rider's badge; never the rider's name.

import { cleanSkills, safeWords } from '../game/assignments';
import { classAssignments, postSkillScore } from '../net/classApi';
import type { Profile } from '../save/store';
import { allRiders, persist } from './app';
import { riderSeat } from './classTrack';

/** Asks the wing for its lists. Calls back only when something changed. Never blocks play. */
export async function refreshAssignments(p: Profile, changed?: () => void): Promise<void> {
  const seat = riderSeat(p);
  const keep = (mode: 'math' | 'spelling', items: string[], at: string | null): boolean => {
    const st = (p[mode] ??= { log: {}, rounds: 0 });
    const old = st.assigned;
    if (old && old.code === seat?.code && old.at === at && old.items.join() === items.join()) return false;
    if (!items.length) {
      if (!old) return false;
      delete st.assigned;
    } else if (seat) st.assigned = { code: seat.code, items, at };
    return true;
  };
  if (!seat) {
    // Left the wing: its lists go too.
    if (keep('math', [], null) || keep('spelling', [], null)) (persist(), changed?.());
    return;
  }
  try {
    const a = await classAssignments(seat.code);
    const m = keep('math', cleanSkills(a?.math ?? []), a?.at ?? null);
    const s = keep('spelling', safeWords(a?.words ?? []), a?.at ?? null);
    if (m || s) {
      persist();
      changed?.();
    }
  } catch {
    // Offline: the lists saved last time still show.
  }
}

let flushing = false;
const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Sends every changed skill score for riders in a wing. Unsent ones wait for next time. */
export async function flushSkillScores(): Promise<void> {
  if (flushing) return;
  flushing = true;
  try {
    for (const p of allRiders()) {
      const seat = riderSeat(p);
      const skills = p.math?.skills;
      if (!seat || !skills) continue;
      for (const [id, rec] of Object.entries(skills)) {
        if (!rec.unsent) continue;
        let status: string;
        try {
          status = await postSkillScore(seat, id, rec.s, rec.best, rec.n);
        } catch {
          return;
        }
        if (status === 'slow') {
          await wait(2200);
          continue;
        }
        // 'none' and 'removed' are handled by the lesson outbox, which drops the seat.
        delete rec.unsent;
        persist();
        await wait(2100);
      }
    }
  } finally {
    flushing = false;
  }
}
