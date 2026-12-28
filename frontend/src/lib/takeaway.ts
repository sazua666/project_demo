// How each metric is written, and the one-line summary above its chart. Everything is worked out from the logs.
import { mean } from './chart';
import { readable } from './dates';
import { GLASS_GUIDE, GLASS_LITRES, SLEEP_GUIDE, moodWord, sleepLabel, type Metric, type MovementUnit } from './overview';

const round = (value: number) => Number(value.toFixed(1));

export const glassCount = (count: number) => `${round(count)} ${round(count) === 1 ? 'glass' : 'glasses'}`;

export function formatMetric(metric: Metric, unit: MovementUnit, value: number): string {
  if (metric === 'sleep') return sleepLabel(value);
  if (metric === 'water') return `${glassCount(value)} (${Number((value * GLASS_LITRES).toFixed(2))} L)`;
  if (metric === 'stress') return `Stress ${round(value)} of 5 · ${moodWord(value)}`;
  return `${Math.round(value).toLocaleString('en-IN')} ${unit === 'minutes' ? 'min' : 'steps'}`;
}

export function axisLabel(metric: Metric, unit: MovementUnit, value: number): string {
  if (metric === 'sleep') return `${value}h`;
  return metric === 'movement' && unit === 'steps' && value ? `${value / 1000}k` : `${value}`;
}

export function takeaway(metric: Metric, unit: MovementUnit, days: string[], values: (number | null)[]): string {
  const logged = values.flatMap((value, index) => (value === null ? [] : [{ value, day: days[index] }]));
  if (!logged.length) return '';
  if (logged.length === 1) return `One day logged so far: ${formatMetric(metric, unit, logged[0].value)}. Log another to see a line.`;
  const average = mean(logged.map(item => item.value));
  const reached = (goal: number) => `${logged.filter(item => item.value >= goal).length} of ${logged.length}`;
  if (metric === 'sleep') return `You slept ${sleepLabel(average)} a night on average, with ${SLEEP_GUIDE} hours or more on ${reached(SLEEP_GUIDE)} nights.`;
  if (metric === 'water') return `You drank ${glassCount(average)} a day on average, and reached ${GLASS_GUIDE} glasses on ${reached(GLASS_GUIDE)} days.`;
  if (metric === 'stress') {
    const peak = logged.reduce((highest, item) => (item.value >= highest.value ? item : highest));
    if (logged.every(item => item.value === peak.value)) return `Stress stayed at ${peak.value} of 5 on all ${logged.length} days you logged.`;
    return `Stress averaged ${round(average)} of 5. It was highest, at ${peak.value}, on ${readable(peak.day, { weekday: 'short', month: 'short', day: 'numeric' })}.`;
  }
  if (unit === 'steps') return `You walked ${formatMetric(metric, unit, average)} a day on average.`;
  return `You moved for ${formatMetric(metric, unit, average * logged.length)} in all, about ${Math.round(average)} a day.`;
}
