import { describe, expect, it } from 'vitest';
import { photo, photoCredits } from './credits';
import { getGuidance } from './guidance';
import {
  axesFor, cycleDay, dayWindow, deltaVsDaysAgo, firstName, greeting, moodWord, noteFor, periodRange,
  bleedingDays, cycleLengths, habitSummary, periodEnd, periodStart, seriesFor, shiftDay, sleepLabel, symptomDays, valueOf, weightChange,
} from './overview';
import { foodType, recipes } from './recipes';
import type { Entry } from './types';

const day = (date: string, extra: Partial<Entry> = {}): Entry => ({ date, ...extra });

describe('overview helpers', () => {
  it('greets by the time of day and uses the first name only', () => {
    expect(greeting(new Date('2026-12-17T08:00:00'))).toBe('Good morning');
    expect(greeting(new Date('2026-12-17T14:00:00'))).toBe('Good afternoon');
    expect(greeting(new Date('2026-12-17T21:30:00'))).toBe('Good evening');
    expect(firstName('  Aanya Sharma ')).toBe('Aanya');
    expect(firstName(undefined)).toBe('');
  });

  it('shows the week ending today, or ending on the newest log when this week is empty', () => {
    expect(dayWindow([day('2026-12-16')], 7, '2026-12-17')).toEqual(
      ['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17']);
    expect(dayWindow([day('2026-12-01'), day('2026-12-03')], 7, '2026-12-17').at(-1)).toBe('2026-12-03');
    expect(dayWindow([day('2026-12-03')], 28, '2026-12-17')).toHaveLength(28);
    expect(dayWindow([day('2026-12-03')], 28, '2026-12-17').at(-1)).toBe('2026-12-17');
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('reads water as 250 ml glasses and movement in minutes or steps', () => {
    const entry = day('2026-12-17', { water: 1.5, exerciseMinutes: 32, steps: 6000 });
    expect(valueOf(entry, 'water')).toBe(6);
    expect(valueOf(entry, 'movement', 'minutes')).toBe(32);
    expect(valueOf(entry, 'movement', 'steps')).toBe(6000);
    expect(seriesFor([entry], ['2026-12-16', '2026-12-17'], 'water')).toEqual([null, 6]);
  });

  it('compares with the same day last week and with yesterday', () => {
    const records = [day('2026-12-17', { sleep: 8, water: 1.5 }), day('2026-12-16', { sleep: 7, water: 1.25 }), day('2026-12-10', { sleep: 7.25 })];
    expect(deltaVsDaysAgo(records, records[0], 7, 'sleep')).toBeCloseTo(0.75);
    expect(deltaVsDaysAgo(records, records[0], 1, 'water')).toBe(1);
    expect(deltaVsDaysAgo([records[0]], records[0], 7, 'sleep')).toBeNull();
  });

  it('labels sleep, mood and chart axes', () => {
    expect(sleepLabel(7 + 20 / 60)).toBe('7h 20m');
    expect(sleepLabel(8)).toBe('8h');
    expect(moodWord(2)).toBe('Calm');
    expect(moodWord(null)).toBe('');
    expect(axesFor('water', 'minutes', [5, 6])).toEqual([0, 2, 4, 6, 8]);
    expect(axesFor('water', 'minutes', [9])).toEqual([0, 2, 4, 6, 8, 10]);
    expect(axesFor('movement', 'minutes', [90])).toEqual([0, 30, 60, 90]);
    expect(axesFor('sleep', 'minutes', [5.5, 11])).toEqual([4, 6, 8, 10, 12]);
  });

  it('works out cycle facts from logged period starts', () => {
    const records = [
      day('2026-12-17', { periodDate: '2026-12-06', previousPeriodDate: '2026-11-07', periodLength: 5 }),
      day('2026-11-20', { periodDate: '2026-11-07', previousPeriodDate: '2026-10-08' }),
    ];
    expect(cycleDay(records[0], '2026-12-17')).toBe(12);
    expect(periodRange(records[0])).toBe('6 Dec – 10 Dec');
    expect(cycleLengths(records)).toEqual({ last: 29, average: 30, low: 29, high: 30, count: 2 });
    expect(cycleLengths([records[0]])).toEqual({ last: 29, average: 29, low: 29, high: 29, count: 1 });
    expect(cycleLengths([day('2026-12-17')])).toBeNull();
  });

  it('saves a one-tap period start or end as an ordinary check-in', () => {
    const records = [
      day('2026-12-17', { periodDate: '2026-12-06', previousPeriodDate: '2026-11-07', diet: 'vegan', height: 160, sleep: 7 }),
    ];
    expect(periodStart(records, '2026-12-18')).toEqual({
      date: '2026-12-18', periodDate: '2026-12-18', previousPeriodDate: '2026-12-06', periodLength: null,
      age: undefined, height: 160, weight: undefined, diet: 'vegan', foodPreferences: [], cycleRegularity: undefined,
      symptoms: [], hairAreas: [], redFlags: [],
    });
    expect(periodStart(records, '2026-12-17')).toMatchObject({ sleep: 7, periodDate: '2026-12-17', previousPeriodDate: '2026-12-06' });
    expect(periodEnd(records, '2026-12-10')).toMatchObject({ date: '2026-12-10', periodDate: '2026-12-06', previousPeriodDate: '2026-11-07', periodLength: 5 });
    expect(periodEnd(records, '2026-12-25')).toBeNull();
    expect(periodEnd([], '2026-12-10')).toBeNull();
  });

  it('writes a gentle note, or passes on a care flag', () => {
    const calm = noteFor(day('2026-12-17', { sleep: 6 }), getGuidance({ date: '2026-12-17', sleep: 6 }, new Date('2026-12-17T10:00:00')));
    expect(calm.tone).toBe('calm');
    expect(calm.body).toMatch(/Sleep was a little short/);
    const care = noteFor(day('2026-12-17'), getGuidance({ date: '2026-12-17', redFlags: ['severe-pelvic-pain'] }, new Date('2026-12-17T10:00:00')));
    expect(care.tone).toBe('care');
  });
});

describe('insight details', () => {
  const records = [
    day('2026-12-29', { sleep: 8, water: 2, stress: 2, exerciseMinutes: 40, weight: 69, symptoms: ['acne'], periodDate: '2026-12-14', periodLength: 5 }),
    day('2026-12-27', { sleep: 6, stress: 4, symptoms: ['acne', 'cramps'], weight: 69.4 }),
    day('2026-12-21', { sleep: 6, weight: 70, periodDate: '2026-12-14', periodLength: 4 }),
    day('2026-11-16', { weight: 75, symptoms: ['bloating'], periodDate: '2026-11-15', periodLength: 6 }),
  ];
  const days = dayWindow(records, 7, '2026-12-29');

  it('sums up a week and compares it with the one before', () => {
    expect(habitSummary(records, days, 'sleep')).toEqual({
      average: 7, change: 1, logged: 2, onGoal: 1, high: { day: '2026-12-29', value: 8 }, low: { day: '2026-12-27', value: 6 },
    });
    expect(habitSummary(records, days, 'stress')).toMatchObject({ average: 3, change: null, onGoal: 1 });
    expect(habitSummary(records, days, 'water')).toMatchObject({ average: 8, onGoal: 1, logged: 1 });
    expect(habitSummary(records, days, 'movement', 'steps')).toBeNull();
    expect(habitSummary([day('2026-12-29', { steps: 9000 })], days, 'movement', 'steps')?.onGoal).toBeNull();
  });

  it('takes weight and symptoms from the last 28 days only', () => {
    expect(weightChange(records, '2026-12-29')).toEqual({ latest: 69, day: '2026-12-29', change: -1, since: '2026-12-21' });
    expect(weightChange([records[0]], '2026-12-29')?.change).toBeNull();
    expect(weightChange(records, '2027-03-01')).toBeNull();
    expect(symptomDays(records, '2026-12-29')).toEqual([{ symptom: 'acne', days: 2 }, { symptom: 'cramps', days: 1 }]);
  });

  it('counts each period once, with its newest length', () => {
    expect(bleedingDays(records)).toEqual({ average: 6, count: 2 }); // 5 and 6 days
    expect(bleedingDays([day('2026-12-29')])).toBeNull();
  });
});

describe('recipes and photos', () => {
  const ofType = (type: string) => recipes.filter(recipe => foodType(recipe) === type);

  it('puts every recipe in exactly one of the Veg, Egg and Non-veg tabs', () => {
    expect(new Set(ofType('Veg').map(recipe => recipe.diet))).toEqual(new Set(['vegan', 'vegetarian']));
    expect(ofType('Egg').every(recipe => recipe.contains.includes('Egg'))).toBe(true);
    expect([...ofType('Veg'), ...ofType('Non-veg')].some(recipe => recipe.contains.includes('Egg'))).toBe(false);
    expect([ofType('Veg').length, ofType('Egg').length, ofType('Non-veg').length]).toEqual([9, 3, 5]);
    expect(recipes).toHaveLength(17);
  });

  it('gives every recipe nutrition that adds up', () => {
    for (const { id, nutrition: { kcal, protein, carbs, fat }, tags } of recipes) {
      expect(Math.abs(kcal - (4 * protein + 4 * carbs + 9 * fat)), id).toBeLessThanOrEqual(10);
      expect(tags.includes('high-protein'), id).toBe(protein >= 18);
    }
  });

  it('keeps recipes free of health claims', () => {
    const text = JSON.stringify(recipes).toLowerCase();
    for (const banned of ['pcos', 'pmos', 'cure', 'insulin', 'hormone', 'weight loss', 'detox']) expect(text).not.toContain(banned);
  });

  it('credits every photo it shows, with a licence that allows reuse', () => {
    for (const recipe of recipes) expect(() => photo(recipe.image)).not.toThrow();
    expect(new Set(photoCredits.map(item => item.file)).size).toBe(photoCredits.length);
    for (const item of photoCredits) {
      expect(item.licence).toMatch(/^(CC BY(-SA)? \d\.\d|CC0 1\.0)$/);
      expect(item.link).toMatch(/^https:\/\//);
    }
  });
});
