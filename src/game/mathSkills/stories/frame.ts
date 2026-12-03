// For skills whose numbers are tangled up in their generator (statistics, algebra), a story
// keeps the generator's problem and sets it in the dragon's world with an opening line.

import type { MathSkill, Problem } from '../types';
import type { Story, StoryCtx } from './world';

export function framed(skill: () => MathSkill, intro: (c: StoryCtx, p: Problem) => string): Story {
  return (r, lv, c) => {
    const p = skill().gen(r, lv);
    return { ...p, text: `${intro(c, p)}\n${p.text}` };
  };
}
