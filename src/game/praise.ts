// Finish-card praise that names what the kid DID, never what they ARE (Mueller & Dweck 1998:
// process praise builds persistence; "you're so smart" makes kids pick easier work).
// One short, true line per round, chosen from what actually happened.

export interface RoundTally {
  answered: number;
  right: number;
  /** Longest run of right answers in a row. */
  bestRun: number;
  /** Right answers that came straight after a miss. */
  comebacks: number;
  /** Right answers on the "try one like it" problem after seeing the steps. */
  usedSteps: number;
}

export const newTally = (): RoundTally => ({ answered: 0, right: 0, bestRun: 0, comebacks: 0, usedSteps: 0 });

/** Counts one answer. `afterSteps` is true when the kid just saw "Here's how". */
export function tallyAnswer(t: RoundTally, ok: boolean, afterSteps: boolean, run: { now: number; lastMiss: boolean }): void {
  t.answered++;
  if (ok) {
    t.right++;
    run.now++;
    t.bestRun = Math.max(t.bestRun, run.now);
    if (run.lastMiss) t.comebacks++;
    if (afterSteps) t.usedSteps++;
  } else run.now = 0;
  run.lastMiss = !ok;
}

/** The one line for the finish card, or null when the round was too short to say anything true. */
export function praiseLine(t: RoundTally, climb?: { from: number; to: number }, help: 'steps' | 'word' = 'steps'): string | null {
  if (t.answered === 0) return null;
  // Spelling's help is a look at the word, then the same word again.
  if (help === 'word' && t.usedSteps >= 2) return `You studied the word and got it ${t.usedSteps} times.`;
  if (help === 'word' && t.usedSteps === 1) return 'You studied the word and then spelled it.';
  if (t.usedSteps >= 2) return `You used the steps and got ${t.usedSteps} right after them.`;
  if (t.usedSteps === 1) return 'You used the steps and got the next one right.';
  if (t.comebacks >= 2) return `You bounced back after a miss ${t.comebacks} times.`;
  if (climb && climb.to - climb.from >= 10) return `You climbed ${climb.to - climb.from} points by sticking with it.`;
  if (t.bestRun >= 5) return `${t.bestRun} right in a row. Your practice is paying off.`;
  if (t.comebacks === 1) return 'You bounced back after a miss.';
  if (t.answered >= 5 && t.right < t.answered / 2) return 'Tricky ones grow your brain most. Keep at it.';
  if (t.right > 0) return 'Every answer you work out makes the next one easier.';
  return 'Tricky ones grow your brain most. Keep at it.';
}
