// Paths: short ready-made runs of skills that build on each other (3 to 5, in order), and the
// warm-up skill(s) under each skill. Kids see a Path's next skill lit; a teacher can give a whole
// Path as one goal. Warm-ups are only ever offered, never forced.

import { skillById } from './mathSkills/catalog';
import type { GradeId, MathSkill } from './mathSkills/types';
import { MASTERED, type SkillRecord } from './smartScore';

export interface MathPath {
  id: string;
  grade: GradeId;
  title: string;
  skills: string[];
}

export const PATHS: MathPath[] = [
  { id: 'p2-add', grade: '2', title: 'Adding up', skills: ['g2-add-1d', 'g2-add-2d', 'g2-add3', 'g2-add-3d'] },
  { id: 'p2-sub', grade: '2', title: 'Taking away', skills: ['g2-sub-2d', 'g2-sub-3d', 'g2-word', 'g2-length'] },
  { id: 'p2-numbers', grade: '2', title: 'Numbers to 1000', skills: ['g2-pv', 'g2-compare', 'g2-skip', 'g2-evenodd'] },
  { id: 'p2-world', grade: '2', title: 'Time, coins and graphs', skills: ['g2-time', 'g2-coins', 'g2-arrays', 'g2-graph'] },
  { id: 'p3-times', grade: '3', title: 'Times and share', skills: ['g3-mult', 'g3-x10', 'g3-div', 'g3-missing', 'g3-word'] },
  { id: 'p3-frac', grade: '3', title: 'First fractions', skills: ['g3-frac-name', 'g3-frac-line', 'g3-frac-equiv', 'g3-frac-compare'] },
  { id: 'p3-big', grade: '3', title: 'Bigger numbers', skills: ['g3-round', 'g3-addsub', 'g3-twostep'] },
  { id: 'p3-measure', grade: '3', title: 'Shapes, time and graphs', skills: ['g3-area', 'g3-perim', 'g3-time', 'g3-graph'] },
  { id: 'p4-multdiv', grade: '4', title: 'Multiply and divide', skills: ['g4-mult-1d', 'g4-mult-2d', 'g4-div', 'g4-rem'] },
  { id: 'p4-factors', grade: '4', title: 'Factors and patterns', skills: ['g4-factors', 'g4-prime', 'g4-pattern'] },
  { id: 'p4-pv', grade: '4', title: 'Place value and decimals', skills: ['g4-round-big', 'g4-addsub-big', 'g4-dec-frac', 'g4-dec-compare'] },
  { id: 'p4-frac', grade: '4', title: 'Fractions', skills: ['g4-frac-equiv', 'g4-frac-compare', 'g4-frac-add', 'g4-mixed', 'g4-frac-whole'] },
  { id: 'p4-measure', grade: '4', title: 'Angles and measures', skills: ['g4-units', 'g4-area-missing', 'g4-angle-kind', 'g4-angle-add'] },
  { id: 'p5-whole', grade: '5', title: 'Big multiply and divide', skills: ['g5-mult', 'g5-div2', 'g5-order', 'g5-pow10'] },
  { id: 'p5-dec', grade: '5', title: 'Decimals', skills: ['g5-dec-round', 'g5-dec-add', 'g5-dec-mult', 'g5-dec-div'] },
  { id: 'p5-frac', grade: '5', title: 'Fractions', skills: ['g5-frac-add', 'g5-frac-mult', 'g5-frac-div'] },
  { id: 'p5-measure', grade: '5', title: 'Measure and grids', skills: ['g5-units', 'g5-volume', 'g5-coord'] },
  { id: 'p6-ratio', grade: '6', title: 'Ratios and percents', skills: ['g6-ratio', 'g6-rate', 'g6-percent'] },
  { id: 'p6-numbers', grade: '6', title: 'Number sense', skills: ['g6-gcf', 'g6-frac-div', 'g6-numline', 'g6-int-compare', 'g6-abs'] },
  { id: 'p6-expr', grade: '6', title: 'Expressions and equations', skills: ['g6-exp', 'g6-eval', 'g6-equiv-expr', 'g6-onestep'] },
  { id: 'p6-geo', grade: '6', title: 'Area and data', skills: ['g6-area-tri', 'g6-stats'] },
  { id: 'p7-int', grade: '7', title: 'Integers and rationals', skills: ['g7-int-add', 'g7-int-mult', 'g7-rational'] },
  { id: 'p7-prop', grade: '7', title: 'Proportions', skills: ['g7-proportion', 'g7-const', 'g7-pct-change', 'g7-scale'] },
  { id: 'p7-eq', grade: '7', title: 'Equations', skills: ['g7-like-terms', 'g7-twostep', 'g7-ineq'] },
  { id: 'p7-geo', grade: '7', title: 'Angles, circles and chance', skills: ['g7-angles', 'g7-circle', 'g7-prob'] },
  { id: 'p8-exp', grade: '8', title: 'Powers and roots', skills: ['g8-exp-rules', 'g8-neg-exp', 'g8-sci', 'g8-roots', 'g8-rational'] },
  { id: 'p8-lines', grade: '8', title: 'Lines and functions', skills: ['g8-multistep', 'g8-slope', 'g8-linear', 'g8-func', 'g8-system'] },
  { id: 'p8-geo', grade: '8', title: 'Shapes in space', skills: ['g8-pythag', 'g8-volume', 'g8-transform'] },
  { id: 'pa-eq', grade: 'alg1', title: 'Solving', skills: ['a1-solve', 'a1-literal', 'a1-ineq', 'a1-abs-eq'] },
  { id: 'pa-lines', grade: 'alg1', title: 'Lines and systems', skills: ['a1-domain', 'a1-graph', 'a1-line-2pts', 'a1-system'] },
  { id: 'pa-poly', grade: 'alg1', title: 'Polynomials and quadratics', skills: ['a1-poly-add', 'a1-foil', 'a1-factor', 'a1-quad-solve', 'a1-sqrt-solve'] },
  { id: 'pa-seq', grade: 'alg1', title: 'Patterns that grow', skills: ['a1-arith-seq', 'a1-exp-growth'] },
  { id: 'pg-angles', grade: 'geo', title: 'Angles and triangles', skills: ['geo-parallel', 'geo-tri-sum', 'geo-polygon', 'geo-similar', 'geo-special-tri'] },
  { id: 'pg-measure', grade: 'geo', title: 'Measure and coordinates', skills: ['geo-distance', 'geo-midpoint', 'geo-arc', 'geo-surface', 'geo-volume'] },
];

/** The skill(s) just under each skill: what a warm-up offers. Same grade or lower. */
export const WARM_UP: Record<string, string[]> = {
  'g2-add-2d': ['g2-add-1d'], 'g2-add3': ['g2-add-1d'], 'g2-add-3d': ['g2-add-2d'], 'g2-sub-3d': ['g2-sub-2d'],
  'g2-word': ['g2-add-2d', 'g2-sub-2d'], 'g2-length': ['g2-sub-2d'], 'g2-compare': ['g2-pv'], 'g2-arrays': ['g2-skip'], 'g2-coins': ['g2-skip'],
  'g3-mult': ['g2-arrays', 'g2-skip'], 'g3-x10': ['g3-mult'], 'g3-div': ['g3-mult'], 'g3-missing': ['g3-mult', 'g3-div'], 'g3-word': ['g3-mult', 'g3-div'],
  'g3-round': ['g2-pv'], 'g3-addsub': ['g2-add-3d', 'g2-sub-3d'], 'g3-twostep': ['g3-word', 'g3-addsub'], 'g3-frac-line': ['g3-frac-name'],
  'g3-frac-equiv': ['g3-frac-name'], 'g3-frac-compare': ['g3-frac-name'], 'g3-area': ['g3-mult'], 'g3-perim': ['g2-add3'], 'g3-time': ['g2-time'], 'g3-graph': ['g2-graph'],
  'g4-addsub-big': ['g3-addsub'], 'g4-mult-1d': ['g3-mult', 'g3-x10'], 'g4-mult-2d': ['g4-mult-1d'], 'g4-div': ['g3-div'], 'g4-rem': ['g4-div'],
  'g4-factors': ['g3-mult'], 'g4-prime': ['g4-factors'], 'g4-round-big': ['g3-round'], 'g4-frac-equiv': ['g3-frac-equiv'], 'g4-frac-compare': ['g3-frac-compare', 'g4-frac-equiv'],
  'g4-frac-add': ['g3-frac-name'], 'g4-mixed': ['g4-frac-add'], 'g4-frac-whole': ['g4-frac-add'], 'g4-dec-frac': ['g3-frac-name'], 'g4-dec-compare': ['g4-dec-frac'],
  'g4-angle-add': ['g4-angle-kind'], 'g4-area-missing': ['g3-area', 'g3-perim'], 'g4-units': ['g4-mult-1d'], 'g4-pattern': ['g3-addsub'],
  'g5-mult': ['g4-mult-2d'], 'g5-div2': ['g4-div'], 'g5-order': ['g4-mult-1d'], 'g5-pow10': ['g4-dec-frac'], 'g5-dec-add': ['g4-dec-compare'], 'g5-dec-mult': ['g5-pow10'],
  'g5-dec-div': ['g4-div'], 'g5-dec-round': ['g4-dec-compare'], 'g5-frac-add': ['g4-frac-equiv', 'g4-frac-add'], 'g5-frac-mult': ['g4-frac-whole'], 'g5-frac-div': ['g4-frac-whole'],
  'g5-volume': ['g3-area'], 'g5-units': ['g4-units', 'g5-pow10'],
  'g6-ratio': ['g4-frac-equiv'], 'g6-rate': ['g5-div2'], 'g6-percent': ['g6-ratio'], 'g6-frac-div': ['g5-frac-div', 'g5-frac-mult'], 'g6-gcf': ['g4-factors'],
  'g6-int-compare': ['g6-numline'], 'g6-abs': ['g6-numline'], 'g6-exp': ['g3-mult'], 'g6-eval': ['g5-order'], 'g6-equiv-expr': ['g6-eval'], 'g6-onestep': ['g3-missing'],
  'g6-area-tri': ['g3-area'], 'g6-stats': ['g4-div'],
  'g7-int-add': ['g6-numline'], 'g7-int-mult': ['g7-int-add'], 'g7-rational': ['g7-int-add', 'g5-dec-add'], 'g7-proportion': ['g6-ratio'], 'g7-const': ['g6-rate'],
  'g7-pct-change': ['g6-percent'], 'g7-like-terms': ['g6-equiv-expr'], 'g7-twostep': ['g6-onestep'], 'g7-ineq': ['g7-twostep'], 'g7-circle': ['g5-dec-mult'],
  'g7-angles': ['g4-angle-add'], 'g7-prob': ['g4-frac-equiv'], 'g7-scale': ['g7-proportion'],
  'g8-exp-rules': ['g6-exp'], 'g8-neg-exp': ['g8-exp-rules'], 'g8-sci': ['g5-pow10', 'g8-exp-rules'], 'g8-roots': ['g6-exp'], 'g8-rational': ['g8-roots'], 'g8-pythag': ['g8-roots'],
  'g8-slope': ['g7-int-add'], 'g8-multistep': ['g7-twostep'], 'g8-system': ['g8-multistep'], 'g8-func': ['g6-eval'], 'g8-linear': ['g8-slope'], 'g8-volume': ['g7-circle'], 'g8-transform': ['g5-coord'],
  'a1-solve': ['g8-multistep'], 'a1-literal': ['a1-solve'], 'a1-ineq': ['g7-ineq'], 'a1-line-2pts': ['g8-slope', 'g8-linear'], 'a1-graph': ['g8-linear'], 'a1-system': ['g8-system'],
  'a1-poly-add': ['g7-like-terms'], 'a1-foil': ['a1-poly-add'], 'a1-factor': ['a1-foil'], 'a1-quad-solve': ['a1-factor'], 'a1-sqrt-solve': ['g8-roots'], 'a1-arith-seq': ['g4-pattern'],
  'a1-exp-growth': ['g6-exp'], 'a1-abs-eq': ['g6-abs', 'g7-twostep'], 'a1-domain': ['g8-func'],
  'geo-parallel': ['g7-angles'], 'geo-tri-sum': ['g7-angles'], 'geo-polygon': ['geo-tri-sum'], 'geo-similar': ['g7-proportion'], 'geo-surface': ['g5-volume'],
  'geo-distance': ['g8-pythag'], 'geo-midpoint': ['g5-coord'], 'geo-special-tri': ['g8-pythag'], 'geo-arc': ['g7-circle'], 'geo-volume': ['g8-volume'],
};

/** When a warm-up is offered: this many misses in a row with the SmartScore under WARM_BELOW. */
export const WARM_MISSES = 3;
export const WARM_BELOW = 40;
/** Right answers in the warm-up before "Back to …" shows. */
export const WARM_BACK_AFTER = 5;

const mastered = (r: SkillRecord | undefined): boolean => !!r && (!!r.mastered || r.best >= MASTERED);

/** The warm-up to offer now, or null: the first one under this skill that isn't mastered yet. */
export function warmUpFor(skillId: string, missRow: number, score: number, skills: Record<string, SkillRecord>): MathSkill | null {
  if (missRow < WARM_MISSES || score >= WARM_BELOW) return null;
  const id = (WARM_UP[skillId] ?? []).find((x) => !mastered(skills[x]));
  return id ? skillById(id) : null;
}

export const pathsIn = (grade: GradeId): MathPath[] => PATHS.filter((p) => p.grade === grade);
export const pathById = (id: string): MathPath | null => PATHS.find((p) => p.id === id) ?? null;

/** A path's next skill (first not at the target), or null when every skill is there. */
export function pathNext(skills: readonly string[], recs: Record<string, SkillRecord>, target = MASTERED): string | null {
  return skills.find((id) => (recs[id]?.best ?? 0) < target && !(target >= MASTERED && mastered(recs[id]))) ?? null;
}
