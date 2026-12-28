import { describe, expect, it } from 'vitest';
import { photo, photoCredits } from './credits';
import { getGuidance } from './guidance';
import {
  axesFor, cycleDay, dayWindow, deltaVsDaysAgo, firstName, greeting, moodWord, noteFor, periodRange,
  cycleLengths, periodEnd, periodStart, seriesFor, shiftDay, sleepLabel, valueOf,
} from './overview';
import { recipeById, recipes, recipesFor } from './recipes';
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
    expect(cycleLengths(records)).toEqual({ last: 29, low: 29, high: 30, count: 2 });
    expect(cycleLengths([records[0]])).toEqual({ last: 29, low: 29, high: 29, count: 1 });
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

describe('recipes and photos', () => {
  const meals = (entry: Partial<Entry>) => getGuidance({ date: '2026-12-17', sleep: 8, ...entry }, new Date('2026-12-17T10:00:00')).meals;

  it('has a recipe for every meal idea the food guide can suggest', () => {
    const diets = ['vegan', 'vegetarian', 'eggetarian', 'non-vegetarian'];
    const preferences = [[], ['quick-meals'], ['south-indian'], ['north-indian'], ['high-protein'], ['high-protein', 'budget-friendly'], ['high-protein', 'dairy-free'], ['gluten-free']];
    for (const diet of diets) {
      for (const foodPreferences of preferences) {
        for (const meal of meals({ diet, foodPreferences })) {
          expect(recipeById(meal.recipeId), `${diet} ${foodPreferences.join(',')} ${meal.title}`).toBeDefined();
          expect(recipeById(meal.recipeId)!.title.toLowerCase()).toBe(meal.title.toLowerCase().replace(', and', ' and'));
        }
      }
    }
  });

  it('only lists recipes that fit the logged diet', () => {
    expect(recipesFor({ diet: 'vegetarian' }).map(recipe => recipe.diet)).not.toContain('non-vegetarian');
    expect(recipesFor({ diet: 'vegetarian' }).map(recipe => recipe.diet)).not.toContain('eggetarian');
    expect(recipesFor({ diet: 'vegan' }).every(recipe => recipe.diet === 'vegan' && !recipe.contains.includes('Dairy'))).toBe(true);
    expect(recipesFor({ diet: 'non-vegetarian', foodPreferences: ['dairy-free'] }).some(recipe => recipe.contains.includes('Dairy'))).toBe(false);
    const diets = (diet?: string) => new Set(recipesFor(diet ? { diet } : undefined).map(recipe => recipe.diet));
    expect([...diets('eggetarian')].sort()).toEqual(['eggetarian', 'vegan', 'vegetarian']);
    expect(diets('non-vegetarian').size).toBe(4);
    expect([...diets()].sort()).toEqual(['vegan', 'vegetarian']);
    expect(recipes.filter(recipe => recipe.diet === 'eggetarian' || recipe.diet === 'non-vegetarian')).toHaveLength(8);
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
