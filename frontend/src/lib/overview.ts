// Pure helpers behind the dashboard Overview: greeting, the week window, comparisons and cycle facts.
import { mean } from './chart';
import { daysBetween, readable, today } from './dates';
import type { Guidance } from './guidance';
import type { Entry } from './types';

export const GLASS_LITRES = 0.25;
export const GLASS_GUIDE = 8;
export const SLEEP_GUIDE = 7; // hours
const ACTIVE_MINUTES = 30; // a day

export const SYMPTOMS: [string, string][] = [
  ['spotting', 'Spotting between periods'], ['cramps', 'Cramps'], ['painful-periods', 'Pain that disrupts my day'],
  ['breast-tenderness', 'Breast tenderness'], ['acne', 'Acne'], ['bloating', 'Bloating'], ['headache', 'Headache'],
  ['fatigue', 'Fatigue'], ['mood-changes', 'Mood changes'], ['oily-skin', 'Oily skin'], ['dry-skin', 'Dry skin'],
  ['oily-hair', 'Oily hair'], ['dry-hair', 'Dry hair'], ['hair-fall', 'Hair fall'], ['hirsutism', 'Coarse or excess hair'],
];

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

// The days a chart shows: the ones ending today, or ending on the newest log if nothing was logged in that time.
export function dayWindow(records: Entry[], length = 7, end: string = today()): string[] {
  const newest = records.reduce<string>((latest, entry) => (entry.date > latest ? entry.date : latest), '');
  const last = newest && newest < shiftDay(end, 1 - length) ? newest : end;
  return Array.from({ length }, (_, index) => shiftDay(last, index - length + 1));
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
  if (metric === 'water') {
    const step = peak > 12 ? 4 : 2;
    return Array.from({ length: Math.max(4, Math.ceil(peak / step)) + 1 }, (_, index) => index * step);
  }
  const [base, round] = unit === 'minutes' ? [20, 10] : [4000, 1000];
  const step = Math.max(base, Math.ceil(peak / 3 / round) * round);
  return Array.from({ length: 4 }, (_, index) => index * step);
}

export type HabitSummary = {
  average: number; change: number | null; logged: number; onGoal: number | null;
  high: { day: string; value: number }; low: { day: string; value: number };
};

const reachedGoal = (metric: Metric, value: number) =>
  ({ sleep: value >= SLEEP_GUIDE, water: value >= GLASS_GUIDE, movement: value >= ACTIVE_MINUTES, stress: value <= 3 })[metric];

// One metric over some days: the average, the change from the same number of days before, and the days that stand out.
// Steps have no goal, so onGoal is null for them. Null when nothing was logged.
export function habitSummary(records: Entry[], days: string[], metric: Metric, unit: MovementUnit = 'minutes'): HabitSummary | null {
  const known = (span: string[]) => seriesFor(records, span, metric, unit).flatMap((value, index) => (value === null ? [] : [{ day: span[index], value }]));
  const logged = known(days);
  if (!logged.length) return null;
  const before = known(days.map(day => shiftDay(day, -days.length)));
  const average = mean(logged.map(item => item.value));
  return {
    average, logged: logged.length,
    change: before.length ? average - mean(before.map(item => item.value)) : null,
    onGoal: metric === 'movement' && unit === 'steps' ? null : logged.filter(item => reachedGoal(metric, item.value)).length,
    high: logged.reduce((best, item) => (item.value > best.value ? item : best)),
    low: logged.reduce((best, item) => (item.value < best.value ? item : best)),
  };
}

// The newest weight in the last 28 days and the change since the first one in that time.
export function weightChange(records: Entry[], end: string = today()): { latest: number; day: string; change: number | null; since: string } | null {
  const from = shiftDay(end, -27);
  const logged = records.filter(entry => entry.weight && entry.date >= from && entry.date <= end).sort((a, b) => a.date.localeCompare(b.date));
  const [first, last] = [logged[0], logged.at(-1)];
  if (!first || !last) return null;
  return { latest: last.weight!, day: last.date, change: logged.length > 1 ? last.weight! - first.weight! : null, since: first.date };
}

// How many of the last 28 days each symptom was logged on, most frequent first.
export function symptomDays(records: Entry[], end: string = today()): { symptom: string; days: number }[] {
  const from = shiftDay(end, -27);
  const counts = new Map<string, number>();
  for (const entry of records) {
    if (entry.date < from || entry.date > end) continue;
    for (const symptom of entry.symptoms ?? []) counts.set(symptom, (counts.get(symptom) ?? 0) + 1);
  }
  return [...counts].map(([symptom, days]) => ({ symptom, days })).sort((a, b) => b.days - a.days);
}

// The latest value minus the one logged a number of days before it; null when either is missing.
export function deltaVsDaysAgo(records: Entry[], entry: Entry | undefined, days: number, metric: Metric, unit: MovementUnit = 'minutes'): number | null {
  const current = valueOf(entry, metric, unit);
  if (!entry || current === null) return null;
  const previous = valueOf(records.find(item => item.date === shiftDay(entry.date, -days)), metric, unit);
  return previous === null ? null : current - previous;
}

const moods = ['Very calm', 'Calm', 'Okay', 'Tense', 'Very stressed'];
export function moodWord(stress: number | null | undefined): string {
  return typeof stress === 'number' && stress >= 1 && stress <= 5 ? moods[Math.round(stress) - 1] : '';
}

export function sleepLabel(hours: number): string {
  const minutes = Math.round(hours * 60);
  const rest = minutes % 60;
  if (minutes < 60 && rest) return `${rest}m`;
  return rest ? `${Math.floor(minutes / 60)}h ${rest}m` : `${Math.floor(minutes / 60)}h`;
}

// "Jul 27 – Aug 1" from a start date and a bleeding length, or just the start date.
export function periodRange(entry: Entry | undefined): string {
  if (!entry?.periodDate) return '—';
  const length = finite(entry.periodLength);
  if (length === null || length < 1) return readable(entry.periodDate);
  return `${readable(entry.periodDate)} – ${readable(shiftDay(entry.periodDate, Math.round(length) - 1))}`;
}

// Logged period starts, oldest first (each entry carries its latest and previous start).
export function periodStarts(records: Entry[]): string[] {
  const starts = new Set<string>();
  for (const entry of records) {
    if (entry.periodDate) starts.add(entry.periodDate);
    if (entry.previousPeriodDate) starts.add(entry.previousPeriodDate);
  }
  return [...starts].sort();
}

// The newest answer about pregnancy is yes or unsure, and no period has started since.
export function maybePregnant(records: Entry[]): boolean {
  const answered = records.filter(entry => entry.pregnancy).sort((a, b) => b.date.localeCompare(a.date))[0];
  return Boolean(answered) && answered.pregnancy !== 'no' && answered.date >= (periodStarts(records).at(-1) ?? '');
}

// Days between logged period starts, oldest first.
export function cycleIntervals(records: Entry[]): number[] {
  const sorted = periodStarts(records);
  return sorted.slice(1).map((day, index) => daysBetween(sorted[index], day)).filter(days => days >= 10 && days <= 120);
}

// The latest cycle, the average of the last three (as the period estimate uses) and the range of all logged cycles.
export function cycleLengths(records: Entry[]): { last: number; average: number; low: number; high: number; count: number } | null {
  const intervals = cycleIntervals(records);
  if (!intervals.length) return null;
  return {
    last: intervals.at(-1)!, average: Math.round(mean(intervals.slice(-3))),
    low: Math.min(...intervals), high: Math.max(...intervals), count: intervals.length,
  };
}

// The average number of bleeding days, counting each logged period once with its newest answer.
export function bleedingDays(records: Entry[]): { average: number; count: number } | null {
  const lengths = new Map<string, number>();
  for (const entry of [...records].sort((a, b) => a.date.localeCompare(b.date))) {
    if (entry.periodDate && entry.periodLength) lengths.set(entry.periodDate, entry.periodLength);
  }
  return lengths.size ? { average: Math.round(mean([...lengths.values()])), count: lengths.size } : null;
}

// The check-in a one-tap "Period started" or "Period ended" saves for a day: that day's check-in, or a new
// one that keeps the slow-changing answers of the latest earlier check-in.
function checkInFor(records: Entry[], day: string): Entry {
  const existing = records.find(entry => entry.date === day);
  if (existing) return { ...existing };
  const earlier = records.filter(entry => entry.date < day).sort((a, b) => b.date.localeCompare(a.date))[0];
  const { age, height, weight, diet, foodPreferences = [], cycleRegularity } = earlier ?? ({} as Partial<Entry>);
  return { date: day, age, height, weight, diet, foodPreferences, cycleRegularity, symptoms: [], hairAreas: [], redFlags: [] };
}

export function periodStart(records: Entry[], day: string): Entry {
  const previous = periodStarts(records).filter(start => start < day).at(-1) ?? null;
  return { ...checkInFor(records, day), periodDate: day, previousPeriodDate: previous, periodLength: null };
}

// Ends the period that started on or before the day, if that was within the last 14 days.
export function periodEnd(records: Entry[], day: string): Entry | null {
  const starts = periodStarts(records).filter(start => start <= day);
  const start = starts.at(-1);
  if (!start || daysBetween(start, day) >= 14) return null;
  return { ...checkInFor(records, day), periodDate: start, previousPeriodDate: starts.at(-2) ?? null, periodLength: daysBetween(start, day) + 1 };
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
