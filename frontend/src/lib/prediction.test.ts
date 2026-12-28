import { describe, expect, it } from 'vitest';
import { predictPeriod } from './prediction';
import { shiftDay } from './overview';
import type { Entry } from './types';

// One check-in on the first day of each period, as the app saves them.
function logged(...starts: string[]): Entry[] {
  return starts.map((start, index) => ({ date: start, periodDate: start, previousPeriodDate: starts[index - 1] ?? null }));
}

describe('period estimate', () => {
  it('adds the average of the last three cycles, with a window from the shortest to the longest', () => {
    const starts = [104, 75, 44, 15].map(ago => shiftDay('2026-12-28', -ago)); // the demo account: 29, 31 and 29 days
    expect(predictPeriod(logged(...starts))).toEqual({ status: 'ready', next: '2027-01-12', from: '2027-01-11', to: '2027-01-13' });
  });

  it('uses only the last three cycles, across a leap day', () => {
    const records = logged('2023-10-01', '2023-12-10', '2024-01-08', '2024-02-07', '2024-03-08'); // 70, 29, 30, 30
    expect(predictPeriod(records)).toEqual({ status: 'ready', next: '2024-04-07', from: '2024-04-06', to: '2024-04-07' });
  });

  it('needs two complete cycles', () => {
    expect(predictPeriod([])).toEqual({ status: 'few' });
    expect(predictPeriod(logged('2026-11-01'))).toEqual({ status: 'few' });
    expect(predictPeriod(logged('2026-11-01', '2026-12-01'))).toEqual({ status: 'few' });
    expect(predictPeriod(logged('2026-10-02', '2026-11-01', '2026-12-01')).status).toBe('ready');
    // The first gap is a missed log, not a cycle.
    expect(predictPeriod(logged('2026-01-01', '2026-11-01', '2026-12-01'))).toEqual({ status: 'few' });
  });

  it('counts a corrected start date once', () => {
    const records = logged('2026-10-01', '2026-10-31', '2026-11-30');
    const corrected = [...records, { date: '2026-12-02', periodDate: '2026-12-02', previousPeriodDate: '2026-11-30' }];
    expect(predictPeriod(corrected)).toEqual({ status: 'ready', next: '2027-01-02', from: '2027-01-01', to: '2027-01-03' });
  });

  it('pauses for a possible pregnancy or an urgent warning', () => {
    const records = logged('2026-10-01', '2026-10-31', '2026-11-30');
    const answer = (pregnancy: string, date = '2026-12-05') => [...records, { date, periodDate: '2026-11-30', pregnancy }];
    expect(predictPeriod(answer('yes'))).toEqual({ status: 'paused' });
    expect(predictPeriod(answer('unsure'))).toEqual({ status: 'paused' });
    expect(predictPeriod(answer('no')).status).toBe('ready');
    // An urgent sign pauses it until the next period, even when later check-ins are fine.
    const urgent = { date: '2026-12-05', redFlags: ['severe-pelvic-pain'] };
    expect(predictPeriod([...records, urgent, { date: '2026-12-06', water: 2 }])).toEqual({ status: 'paused' });
    expect(predictPeriod([...records, { ...urgent, date: '2026-11-20' }]).status).toBe('ready');
    // A period logged after the answer settles it.
    expect(predictPeriod([...records, { date: '2026-11-10', pregnancy: 'unsure' }]).status).toBe('ready');
  });
});
