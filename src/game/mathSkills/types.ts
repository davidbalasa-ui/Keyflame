// Shared shapes for the Math skill catalog: a problem, its answer, and the picture beside it.

export type Rand = () => number;

/** How the rider answers: typed on the number pad, or a tap on one of a few choices. */
export type Answer =
  | { kind: 'num'; value: number; /** Keys the pad shows beyond 0-9. */ keys?: Array<'-' | '.' | '/'>; /** Fractions must be in lowest terms. */ simplest?: boolean }
  | { kind: 'frac'; n: number; d: number; simplest?: boolean; keys?: Array<'-' | '.' | '/'> }
  | { kind: 'pair'; a: number; b: number; keys?: Array<'-' | '.' | '/'> }
  | { kind: 'choice'; options: string[]; correct: number };

/** A small picture drawn next to the problem. Every field is a plain number or label. */
export type Visual =
  | { kind: 'clock'; h: number; m: number }
  | { kind: 'fracBar'; parts: number; shaded: number }
  | { kind: 'numberLine'; min: number; max: number; step: number; mark?: number; labels?: boolean }
  | { kind: 'rect'; w: number; h: number; unit?: string; grid?: boolean }
  | { kind: 'angle'; deg: number }
  | { kind: 'triangle'; a: string; b: string; c: string }
  | { kind: 'rightTri'; a: string; b: string; c: string }
  | { kind: 'grid'; points: Array<{ x: number; y: number; label?: string }>; size: number; /** Axes cross in the middle: x and y run from −size to size. */ centered?: boolean }
  | { kind: 'bars'; labels: string[]; values: number[]; step: number }
  | { kind: 'dots'; rows: number; cols: number }
  | { kind: 'blocks'; hundreds: number; tens: number; ones: number }
  | { kind: 'prism'; l: number; w: number; h: number }
  | { kind: 'circle'; r: number; show: 'r' | 'd' }
  | { kind: 'parallel'; deg: number; ask: 'corresponding' | 'alternate' | 'same-side' | 'vertical' };

export interface Problem {
  /** The question, short. Lines split on \n. */
  text: string;
  /** Big math line under the question, like "345 + 278". */
  big?: string;
  visual?: Visual;
  answer: Answer;
  /** The worked steps shown after a wrong answer: short lines, the last one is the answer. */
  steps: string[];
}

export type Strand =
  | 'Add and subtract'
  | 'Multiply and divide'
  | 'Place value'
  | 'Fractions'
  | 'Decimals'
  | 'Time and money'
  | 'Measurement'
  | 'Geometry'
  | 'Data'
  | 'Ratios and percents'
  | 'Integers'
  | 'Expressions'
  | 'Equations'
  | 'Functions'
  | 'Exponents and roots'
  | 'Probability'
  | 'Patterns';

export type GradeId = '2' | '3' | '4' | '5' | '6' | '7' | '8' | 'alg1' | 'geo';

export interface MathSkill {
  id: string;
  grade: GradeId;
  strand: Strand;
  title: string;
  /** A short sample shown on the skill tile, like "345 + 278". */
  sample: string;
  /** Builds a problem. Level 0 is the start, 1 the middle, 2 the challenge zone (SmartScore 80+). */
  gen: (rand: Rand, level: 0 | 1 | 2) => Problem;
}
