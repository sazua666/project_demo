// An estimate of the next period start from the last few logged cycles. Never ovulation or fertility.
import { mean } from './chart';
import { daysBetween } from './dates';
import { getGuidance } from './guidance';
import { shiftDay } from './overview';
import type { Entry } from './types';

export type Prediction =
  | { status: 'ready'; next: string; from: string; to: string }
  | { status: 'few' } // fewer than two complete cycles
  | { status: 'paused' }; // a possible pregnancy or an urgent warning makes an estimate unsuitable

export const PREDICTION_NOTE = 'Estimate. PCOS/PMOS cycles can be irregular. Not medical advice or contraception.';

// Logged period starts, oldest first. Two within 10 days are one period with a corrected date: the newest check-in's date wins.
function distinctStarts(records: Entry[]): string[] {
  const loggedOn = new Map<string, string>();
  for (const { date, periodDate, previousPeriodDate } of records) {
    for (const start of [periodDate, previousPeriodDate]) {
      if (start && (loggedOn.get(start) ?? '') < date) loggedOn.set(start, date);
    }
  }
  const starts: string[] = [];
  for (const start of [...loggedOn.keys()].sort()) {
    const last = starts.at(-1);
    if (!last || daysBetween(last, start) >= 10) starts.push(start);
    else if (loggedOn.get(start)! >= loggedOn.get(last)!) starts[starts.length - 1] = start;
  }
  return starts;
}

export function predictPeriod(records: Entry[]): Prediction {
  const starts = distinctStarts(records);
  const last = starts.at(-1);
  if (!last) return { status: 'few' };
  const answered = records.filter(entry => entry.pregnancy).sort((a, b) => b.date.localeCompare(a.date))[0];
  const urgent = records.some(entry => entry.date >= last && getGuidance(entry).level === 'urgent');
  if (urgent || (answered && answered.pregnancy !== 'no' && answered.date >= last)) return { status: 'paused' };
  // A gap of more than 120 days is a missed log rather than one cycle.
  const lengths = starts.slice(1).map((start, index) => daysBetween(starts[index], start)).filter(days => days <= 120).slice(-3);
  if (lengths.length < 2) return { status: 'few' };
  return {
    status: 'ready',
    next: shiftDay(last, Math.round(mean(lengths))),
    from: shiftDay(last, Math.min(...lengths)),
    to: shiftDay(last, Math.max(...lengths)),
  };
}
