// What a wing's teacher (or grown-up) assigns in Math and Spelling, cleaned the same way on
// the teacher's device and the kid's: real skill ids only, and spelling words that the letter
// pad can type and the safety filter allows.

import { isSafeText } from '../content/safety';
import { skillById } from './mathSkills/catalog';

export const MAX_ASSIGNED_SKILLS = 40;
export const MAX_ASSIGNED_WORDS = 60;
const WORD = /^[a-z]{2,16}$/;

/** Known skill ids, each once, in order. */
export function cleanSkills(ids: readonly string[]): string[] {
  return [...new Set(ids)].filter((id) => skillById(id)).slice(0, MAX_ASSIGNED_SKILLS);
}

/**
 * Words from whatever the teacher typed or pasted: one per line, or split by spaces and commas.
 * Returns the words kept and the ones left out (with capitals and spaces trimmed) so the teacher
 * can see why.
 */
export function cleanWords(text: string): { words: string[]; left: string[] } {
  const words: string[] = [];
  const left: string[] = [];
  for (const raw of text.split(/[\s,;]+/)) {
    const w = raw.trim().toLowerCase();
    if (!w) continue;
    if (!WORD.test(w) || !isSafeText(w)) left.push(raw.trim());
    else if (!words.includes(w)) words.push(w);
  }
  return { words: words.slice(0, MAX_ASSIGNED_WORDS), left: [...left, ...words.slice(MAX_ASSIGNED_WORDS)] };
}

/** Words that came back from the server, checked again before a kid sees them. */
export const safeWords = (list: readonly string[]): string[] => list.filter((w) => WORD.test(w) && isSafeText(w)).slice(0, MAX_ASSIGNED_WORDS);
