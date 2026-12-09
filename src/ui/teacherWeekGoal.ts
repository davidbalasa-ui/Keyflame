// The teacher's one control for the whole-class weekly goal: Off, or one of four sizes.

import { WEEK_GOALS, clampWeekGoal, weekGoalProgress, type WeekGoal } from '../game/classGoal';
import { setWeekGoal, teacherWeekGoal, type TeacherClass } from '../net/classApi';
import { button, h } from './dom';

export function weekGoalRow(t: TeacherClass, family: boolean): { el: HTMLElement; refresh: () => void } {
  let goal: WeekGoal | null = null;
  let solved = 0;
  const note = h('span', { class: 'tw-note', role: 'status' });
  const choices: Array<WeekGoal | null> = [null, ...WEEK_GOALS];
  const btns = choices.map((g) => button(g === null ? 'Off' : g.toLocaleString('en-US'), () => void pick(g), 'seg-btn', g === null ? { 'aria-label': 'No goal' } : { 'aria-label': `${g} problems` }));
  const paint = (): void => {
    btns.forEach((b, i) => {
      const on = choices[i] === goal;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    const n = solved.toLocaleString('en-US');
    note.textContent = !goal ? `${n} solved this week` : weekGoalProgress({ solved, goal }).reached ? `🎉 Reached: ${n} solved` : `${n} of ${goal.toLocaleString('en-US')} solved`;
  };
  async function pick(g: WeekGoal | null): Promise<void> {
    const old = goal;
    goal = g;
    paint();
    try {
      goal = clampWeekGoal(await setWeekGoal(t, g));
      paint();
    } catch {
      goal = old;
      paint();
      note.textContent = 'Can’t save right now. Check the Wi-Fi.';
    }
  }
  const el = h(
    'div',
    { class: 'tw-goal', hidden: true },
    h('span', { class: 'tw-label', id: 'tw-goal-label' }, `🐉 ${family ? 'Family' : 'Class'} goal this week`),
    h('div', { class: 'seg tw-seg', role: 'group', 'aria-labelledby': 'tw-goal-label' }, ...btns),
    note,
  );
  const refresh = (): void => {
    teacherWeekGoal(t).then(
      (s) => {
        if (!s) return;
        goal = s.goal;
        solved = s.solved;
        paint();
        el.hidden = false;
      },
      // No Wi-Fi, or a server from before class goals: the row stays away.
      () => undefined,
    );
  };
  refresh();
  return { el, refresh };
}
