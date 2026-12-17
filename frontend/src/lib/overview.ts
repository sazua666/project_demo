// Pure helpers behind the dashboard Overview: greeting, the week window, comparisons and cycle facts.
import { daysBetween, readable, today } from './dates';
import type { Guidance } from './guidance';
import type { Entry } from './types';

export const GLASS_LITRES = 0.25;
export const GLASS_GUIDE = 8;

export function greeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function firstName(fullName: string | null | undefined): string {
  return (fullName ?? '').trim().split(/\s+/)[0]?.slice(0, 24) ?? '';
}

export function shiftDay(day: string, offset: number): string {
  const [year, month, date] = day.split('-').map(Number);
  const moved = new Date(year, month - 1, date + offset);
  return `${moved.getFullYear()}-${String(moved.getMonth() + 1).padStart(2, '0')}-${String(moved.getDate()).padStart(2, '0')}`;
}

// The seven days shown: the week ending today, or ending on the newest log if nothing was logged this week.
export function weekWindow(records: Entry[], end: string = today()): string[] {
  const newest = records.reduce<string>((latest, entry) => (entry.date > latest ? entry.date : latest), '');
  const last = newest && newest < shiftDay(end, -6) ? newest : end;
  return Array.from({ length: 7 }, (_, index) => shiftDay(last, index - 6));
}

export type Metric = 'sleep' | 'water' | 'stress' | 'movement';
export type MovementUnit = 'minutes' | 'steps';

const finite = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);

// Movement is shown in exercise minutes when the newest entry has them, otherwise in steps.
export function movementUnit(entry: Entry | undefined): MovementUnit {
  return finite(entry?.exerciseMinutes) !== null ? 'minutes' : 'steps';
}

export function valueOf(entry: Entry | undefined, metric: Metric, unit: MovementUnit = 'minutes'): number | null {
  if (!entry) return null;
  if (metric === 'water') {
    const litres = finite(entry.water);
    return litres === null ? null : Math.round(litres / GLASS_LITRES);
  }
  if (metric === 'movement') return finite(unit === 'minutes' ? entry.exerciseMinutes : entry.steps);
  return finite(entry[metric]);
}

export function seriesFor(records: Entry[], days: string[], metric: Metric, unit: MovementUnit = 'minutes'): (number | null)[] {
  const byDate = new Map(records.map(entry => [entry.date, entry]));
  return days.map(day => valueOf(byDate.get(day), metric, unit));
}

// Grid lines for the week chart: a fixed range per metric, stretched to fit larger values.
export function axesFor(metric: Metric, unit: MovementUnit, values: (number | null)[]): number[] {
  const peak = Math.max(0, ...values.filter((value): value is number => value !== null));
  if (metric === 'stress') return [1, 2, 3, 4, 5];
  if (metric === 'sleep') {
    const low = Math.min(4, ...values.filter((value): value is number => value !== null).map(value => Math.floor(value / 2) * 2));
    const high = Math.max(10, Math.ceil(peak / 2) * 2);
    return Array.from({ length: (high - low) / 2 + 1 }, (_, index) => low + index * 2);
  }
  const [base, round] = metric === 'water' ? [2, 2] : unit === 'minutes' ? [20, 10] : [4000, 1000];
  const step = Math.max(base, Math.ceil(peak / (metric === 'water' ? 4 : 3) / round) * round);
  return Array.from({ length: metric === 'water' ? 5 : 4 }, (_, index) => index * step);
}

// The latest value minus the average of the seven days before it; null without earlier data.
export function deltaVsAverage(records: Entry[], entry: Entry | undefined, metric: Metric, unit: MovementUnit = 'minutes'): number | null {
  const current = valueOf(entry, metric, unit);
  if (!entry || current === null) return null;
  const before = Array.from({ length: 7 }, (_, index) => shiftDay(entry.date, index - 7));
  const earlier = seriesFor(records, before, metric, unit).filter((value): value is number => value !== null);
  if (!earlier.length) return null;
  return current - earlier.reduce((sum, value) => sum + value, 0) / earlier.length;
}

export function deltaVsYesterday(records: Entry[], entry: Entry | undefined, metric: Metric): number | null {
  const current = valueOf(entry, metric);
  if (!entry || current === null) return null;
  const previous = valueOf(records.find(item => item.date === shiftDay(entry.date, -1)), metric);
  return previous === null ? null : current - previous;
}

const moods = ['Very calm', 'Calm', 'Okay', 'Tense', 'Very stressed'];
export function moodWord(stress: number | null | undefined): string {
  return typeof stress === 'number' && stress >= 1 && stress <= 5 ? moods[Math.round(stress) - 1] : '';
}

export function sleepLabel(hours: number): string {
  const minutes = Math.round(hours * 60);
  const rest = minutes % 60;
  return rest ? `${Math.floor(minutes / 60)}h ${rest}m` : `${Math.floor(minutes / 60)}h`;
}

// "Jul 27 – Aug 1" from a start date and a bleeding length, or just the start date.
export function periodRange(entry: Entry | undefined): string {
  if (!entry?.periodDate) return '—';
  const length = finite(entry.periodLength);
  if (length === null || length < 1) return readable(entry.periodDate);
  return `${readable(entry.periodDate)} – ${readable(shiftDay(entry.periodDate, Math.round(length) - 1))}`;
}

// Intervals between logged period starts (each entry carries its latest and previous start).
export function cycleIntervals(records: Entry[]): number[] {
  const starts = new Set<string>();
  for (const entry of records) {
    if (entry.periodDate) starts.add(entry.periodDate);
    if (entry.previousPeriodDate) starts.add(entry.previousPeriodDate);
  }
  const sorted = [...starts].sort();
  return sorted.slice(1).map((day, index) => daysBetween(sorted[index], day)).filter(days => days >= 10 && days <= 120);
}

export function usualCycleLength(records: Entry[]): { days: number; usual: boolean } | null {
  const intervals = cycleIntervals(records).sort((first, second) => first - second);
  if (!intervals.length) return null;
  const middle = Math.floor(intervals.length / 2);
  const median = intervals.length % 2 ? intervals[middle] : Math.round((intervals[middle - 1] + intervals[middle]) / 2);
  return { days: median, usual: intervals.length > 1 };
}

export function cycleDay(entry: Entry | undefined, now: string = today()): number | null {
  if (!entry?.periodDate) return null;
  const day = daysBetween(entry.periodDate, now) + 1;
  return Number.isFinite(day) && day > 0 ? day : null;
}

export type Note = { tone: 'calm' | 'care'; title: string; body: string };

// A gentle note for the day, or the care message when guidance raised a flag.
export function noteFor(entry: Entry | undefined, guidance: Guidance): Note {
  if (guidance.level === 'urgent' || guidance.level === 'soon') {
    return { tone: 'care', title: guidance.title, body: guidance.flags[0]?.title || guidance.description };
  }
  const title = 'A little note for today';
  const glasses = valueOf(entry, 'water');
  const sleep = finite(entry?.sleep);
  const stress = finite(entry?.stress);
  if (!entry) return { tone: 'calm', title, body: 'Start with a one-minute check-in. Small notes add up to a clearer picture.' };
  if (stress !== null && stress >= 4) return { tone: 'calm', title, body: 'It sounds like a heavy day. A short walk, slow breathing or an early night can help. Be kind to yourself.' };
  if (sleep !== null && sleep < 7) return { tone: 'calm', title, body: 'Sleep was a little short. Try winding down a bit earlier tonight, and keep water close by.' };
  if (glasses !== null && glasses < 6) return { tone: 'calm', title, body: 'Keep a glass of water nearby today. Small sips through the day are easier than catching up later.' };
  return { tone: 'calm', title, body: 'You’re doing great! Remember to drink water, get some rest, and be kind to yourself.' };
}
