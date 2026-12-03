// Checking a spelling try. The Rune Tower's rules live in runeTower.ts.

/** Compares a try with the word, letter by letter, for the "here's how it's spelled" card. */
export function letterMarks(word: string, typed: string): boolean[] {
  return word.split('').map((ch, i) => typed[i] === ch);
}

export const spelledRight = (word: string, typed: string): boolean => typed.trim().toLowerCase() === word;
