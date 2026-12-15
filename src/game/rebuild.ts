// Bringing a rider back from their wing's history. A wing keeps every lesson, race and
// typing check a rider finished (numbers only: no names, no dragons). When a browser
// clears a device, a grown-up can replay that history into a rider on this device: the
// same reward rules run again, so lesson stars, embers and eggs come back as earned.
// Dragons hatched along the way hatch again with fresh looks; the last ready egg is left
// in the nest for the kid to tap open.

import type { ActivityRow } from '../net/classApi';
import { LESSONS, buildLessonText } from '../content/lessons';
import { today, type Profile } from '../save/store';
import { applyPlacement, eggProgress, hatchNest, randomDragonName, recordLesson, recordPractice, recordRace } from './progress';
import type { SessionSummary } from '../engine/typing';

/** About how many keys a solo race asks for; the wing keeps speeds, not key counts. */
export const RACE_KEYS_EST = 120;

export interface RebuildResult {
  lessons: number;
  races: number;
  embers: number;
  hatched: number;
}

/** The wing seat a rebuild came from, so the same history is never added twice. */
export const seatTag = (code: string, badge: number): string => `${code}-${badge}`;

export function alreadyRestored(p: Profile, code: string, badge: number): boolean {
  return (p.restoredSeats ?? []).includes(seatTag(code, badge));
}

function summary(correct: number, wpm: number | null, accuracy: number): SessionSummary {
  const acc = Math.min(1, Math.max(0.01, accuracy));
  const speed = wpm && wpm > 0 ? wpm : 10;
  return {
    wpm: wpm ?? 0,
    accuracy: acc,
    correct,
    errors: Math.round((correct * (1 - acc)) / acc),
    durationMs: (correct / 5 / speed) * 60000,
    keyStats: {},
  };
}

/**
 * Replays a wing's history (any order; oldest goes first) into `p`. Today's counters,
 * streak and season log are left as they were: the history happened on other days.
 */
export function rebuildFromHistory(p: Profile, rows: ActivityRow[], code: string, badge: number, rand: () => number = Math.random): RebuildResult {
  const out: RebuildResult = { lessons: 0, races: 0, embers: 0, hatched: 0 };
  if (alreadyRestored(p, code, badge)) return out;
  const keep = { daily: { ...p.daily }, streak: p.streak ? { ...p.streak } : undefined, seasonLog: p.seasonLog ? JSON.parse(JSON.stringify(p.seasonLog)) : undefined };
  const embersBefore = p.embers;
  const days = new Set<string>();
  // Days this device already counted: a restored race on one of them is not a new day played.
  const known = new Set([...p.races.map((r) => r.at), ...(p.lessonLog ?? []).map((l) => l.at)].filter((at) => Number.isFinite(at)).map((at) => today(new Date(at))));
  if (p.daily?.date && (p.daily.races || p.daily.lessons)) known.add(p.daily.date);
  const sorted = [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at));
  sorted.forEach((row, i) => {
    const at = Date.parse(row.created_at) || Date.now();
    if (!known.has(today(new Date(at)))) days.add(today(new Date(at)));
    // Each row counts as its own day's play, so today's daily counters never fill up.
    p.daily = { date: today(), races: 1, lessons: 0 };
    if (row.kind === 'lesson') {
      const lesson = LESSONS.find((l) => l.id === row.lesson);
      if (!lesson) return;
      const keys = buildLessonText(lesson, [], rand).length;
      const s = summary(Math.round(keys * row.accuracy), row.wpm, row.accuracy);
      recordLesson(p, lesson, s, row.stars ?? 0, row.wpm === null);
      if (p.lessonLog?.[0]) p.lessonLog[0].at = at;
      out.lessons++;
    } else if (row.kind === 'race' || row.kind === 'class') {
      const s = summary(Math.round(RACE_KEYS_EST * row.accuracy), row.wpm, row.accuracy);
      recordRace(p, s, row.place ?? 3, { input: row.touch ? 'touch' : 'keyboard', courseId: 'volcano', beatRival: false });
      if (p.races[0]) p.races[0].at = at;
      out.races++;
    } else if (row.kind === 'placement') {
      const wpm = row.wpm ?? 0;
      recordPractice(p, summary(Math.round(wpm * 5), wpm, row.accuracy));
      applyPlacement(p, wpm, row.accuracy);
    }
    // Eggs that warmed up along the way hatch as they would have; the last ready one waits
    // in the nest so the kid gets to open it.
    const last = i === sorted.length - 1;
    while (eggProgress(p) >= 1 && !last) {
      if (!hatchNest(p, randomDragonName(rand), rand)) break;
      out.hatched++;
    }
  });
  p.daily = keep.daily;
  p.streak = keep.streak;
  p.seasonLog = keep.seasonLog;
  p.totals.playDays += days.size;
  p.races.sort((a, b) => b.at - a.at);
  p.lessonLog?.sort((a, b) => b.at - a.at);
  p.restoredSeats = [...(p.restoredSeats ?? []), seatTag(code, badge)];
  out.embers = p.embers - embersBefore;
  return out;
}
