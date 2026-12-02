// Every math skill, by grade. Kids pick any grade and any skill; teachers can assign skills by id.

import { ALGEBRA1 } from './algebra';
import { GEOMETRY } from './geometry';
import { GRADE2 } from './grade2';
import { GRADE3 } from './grade3';
import { GRADE4 } from './grade4';
import { GRADE5 } from './grade5';
import { GRADE6 } from './grade6';
import { GRADE7 } from './grade7';
import { GRADE8 } from './grade8';
import type { GradeId, MathSkill } from './types';

export const GRADES: Array<{ id: GradeId; label: string; short: string }> = [
  { id: '2', label: 'Grade 2', short: '2' },
  { id: '3', label: 'Grade 3', short: '3' },
  { id: '4', label: 'Grade 4', short: '4' },
  { id: '5', label: 'Grade 5', short: '5' },
  { id: '6', label: 'Grade 6', short: '6' },
  { id: '7', label: 'Grade 7', short: '7' },
  { id: '8', label: 'Grade 8', short: '8' },
  { id: 'alg1', label: 'Algebra 1', short: 'Alg' },
  { id: 'geo', label: 'Geometry', short: 'Geo' },
];

export const SKILLS: MathSkill[] = [...GRADE2, ...GRADE3, ...GRADE4, ...GRADE5, ...GRADE6, ...GRADE7, ...GRADE8, ...ALGEBRA1, ...GEOMETRY];

const byId = new Map(SKILLS.map((s) => [s.id, s]));
export const skillById = (id: string): MathSkill | null => byId.get(id) ?? null;
export const skillsIn = (grade: GradeId): MathSkill[] => SKILLS.filter((s) => s.grade === grade);
export const gradeLabel = (g: GradeId): string => GRADES.find((x) => x.id === g)?.label ?? g;
