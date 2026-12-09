// The teacher's own list on this device: badge number -> name, retired badge numbers, and reading
// a backup file. Kept apart from the teacher dashboard so the kid-side classroom screen can use it
// without loading the whole dashboard.

const ROSTER_KEY = 'keyflame-teacher-roster';
export const MAX_NAME = 40;

/** Badge number -> the teacher's name for that student. */
export type Roster = Record<number, string>;

export function readRoster(): Roster {
  try {
    const raw = JSON.parse(localStorage.getItem(ROSTER_KEY) ?? '{}') as unknown;
    if (!raw || typeof raw !== 'object') return {};
    const out: Roster = {};
    for (const [k, v] of Object.entries(raw)) if (Number(k) >= 1 && Number(k) <= 99 && typeof v === 'string') out[Number(k)] = v;
    return out;
  } catch {
    return {};
  }
}

export function writeRoster(r: Roster): void {
  try {
    localStorage.setItem(ROSTER_KEY, JSON.stringify(r));
  } catch {
    // Private browsing: names last until the page closes.
  }
}

const RETIRED_KEY = 'keyflame-teacher-retired';

/** Badge numbers of deleted students. They are never handed out again, so old results and sheets can't mix up. */
export function readRetired(): number[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RETIRED_KEY) ?? '[]') as unknown;
    return Array.isArray(raw) ? raw.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= 99) : [];
  } catch {
    return [];
  }
}

export function writeRetired(list: number[]): void {
  try {
    localStorage.setItem(RETIRED_KEY, JSON.stringify([...new Set(list)].sort((a, b) => a - b)));
  } catch {
    // Private browsing.
  }
}

interface BackupShape {
  keyflame: 'teacher-backup';
  code: string;
  key: string;
  roster: Roster;
  retired?: number[];
}

export function readBackupFile(text: string): { code: string; key: string; roster: Roster; retired: number[] } | null {
  try {
    const b = JSON.parse(text) as Partial<BackupShape>;
    if (b.keyflame !== 'teacher-backup' || typeof b.code !== 'string' || !/^[A-Z]{6}$/.test(b.code) || typeof b.key !== 'string') return null;
    const roster: Roster = {};
    for (const [k, v] of Object.entries(b.roster ?? {})) if (Number(k) >= 1 && Number(k) <= 99 && typeof v === 'string') roster[Number(k)] = v.slice(0, MAX_NAME);
    const retired = Array.isArray(b.retired) ? b.retired.filter((n) => Number.isInteger(n) && n >= 1 && n <= 99) : [];
    return { code: b.code, key: b.key, roster, retired };
  } catch {
    return null;
  }
}
