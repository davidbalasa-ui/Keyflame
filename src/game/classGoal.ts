// The whole-class goal for the week: one shared number, never per kid. The teacher picks a
// size; the server keeps the same four sizes (supabase/migrations/20261209100000_class_week_goal.sql).

export const WEEK_GOALS = [100, 250, 500, 1000] as const;
export type WeekGoal = (typeof WEEK_GOALS)[number];

/** Any number becomes one of the four sizes (the next one up); nothing or 0 and below is "off". */
export function clampWeekGoal(n: unknown): WeekGoal | null {
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return null;
  return WEEK_GOALS.find((g) => n <= g) ?? 1000;
}

export interface WeekGoalState {
  solved: number;
  goal: WeekGoal | null;
  /** The Monday (UTC) this count started, as the server gives it. */
  week: string;
}

/** What arrives from the server, checked like anything else from outside. */
export function cleanWeekGoal(row: unknown): WeekGoalState | null {
  if (!row || typeof row !== 'object') return null;
  const r = row as Record<string, unknown>;
  const solved = typeof r.solved === 'number' && Number.isFinite(r.solved) ? Math.max(0, Math.floor(r.solved)) : 0;
  const week = typeof r.week === 'string' && /^\d{4}-\d{2}-\d{2}/.test(r.week) ? r.week.slice(0, 10) : '';
  return { solved, goal: clampWeekGoal(r.goal), week };
}

/** How full the bar is (0 to 1) and whether the class is there. */
export function weekGoalProgress(s: Pick<WeekGoalState, 'solved' | 'goal'>): { part: number; reached: boolean } {
  if (!s.goal) return { part: 0, reached: false };
  return { part: Math.min(1, Math.max(0, s.solved / s.goal)), reached: s.solved >= s.goal };
}

/** One cheer per wing, week and goal size. */
export function cheerKey(code: string, s: WeekGoalState): string {
  return `${code}:${s.week}:${s.goal ?? 0}`;
}

/** True the first time a rider opens the game after the class got there. */
export function shouldCheer(code: string, s: WeekGoalState, cheered: string | null | undefined): boolean {
  return weekGoalProgress(s).reached && !!s.week && cheered !== cheerKey(code, s);
}
