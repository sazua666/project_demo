import { describe, expect, it } from 'vitest';
import type { PlannedSession } from './api';
import { shiftDay } from './overview';
import { dayPlan, mondayOf, weekMinutes, type PlanInput } from './plan';
import type { Profile } from './profile';
import { fitsDiet, foodType, type Diet } from './recipes';
import type { Entry } from './types';

const DAY = '2026-12-29'; // a Tuesday
const plan = (today: Partial<Entry> | null = {}, more: Partial<PlanInput> = {}) =>
  dayPlan({ records: today ? [{ date: more.day ?? DAY, ...today }] : [], day: DAY, ...more })!;
const ids = (today: Partial<Entry> | null, more?: Partial<PlanInput>) => plan(today, more).meals.map(meal => meal.recipe.id);
const moves = (today: Partial<Entry> | null, more?: Partial<PlanInput>) => plan(today, more).movement.activities.map(item => [item.id, item.minutes]);
const walk: PlannedSession[] = [{ kind: 'aerobic', activity: 'walking', minutes: 45, intensity: 'moderate' }];
const strength: PlannedSession[] = [{ kind: 'strength', activity: 'strength', minutes: 20, intensity: 'moderate' }];
const profile = (changes: Partial<Profile> = {}) => ({ track: 'general', date_of_birth: '1999-04-12', diet: 'veg', ...changes }) as Profile;

function subsets<T>(items: T[]): T[][] {
  return items.reduce<T[][]>((all, item) => [...all, ...all.map(set => [...set, item])], [[]]);
}

describe('food for today', () => {
  it('gives a breakfast, lunch and dinner that fit every diet, allergy and preference', () => {
    const allergenOf: Record<string, string> = { Dairy: 'milk', Soy: 'soy', Egg: 'egg', Fish: 'fish', Coconut: 'coconut' };
    const preferences = subsets(['high-protein', 'quick-meals', 'budget-friendly', 'north-indian', 'south-indian', 'dairy-free', 'gluten-free']);
    for (const diet of ['vegan', 'vegetarian', 'eggetarian', 'non-vegetarian'] as Diet[]) {
      for (const allergens of subsets(['milk', 'wheat', 'soy', 'egg', 'fish', 'coconut', 'peanut'])) {
        for (const foodPreferences of preferences) {
          for (const sleep of [8, 4]) {
            const { meals } = plan({ diet, foodPreferences, sleep }, { allergens });
            expect(meals.map(meal => meal.recipe.meal)).toEqual(['Breakfast', 'Lunch', 'Dinner']);
            for (const { recipe, swap } of meals) {
              expect(fitsDiet(recipe, diet)).toBe(true);
              const contains = recipe.contains.map(item => allergenOf[item] ?? 'wheat');
              if (foodPreferences.includes('dairy-free')) expect(contains).not.toContain('milk');
              for (const allergen of contains) expect(allergens.includes(allergen) && allergen !== 'wheat', recipe.id).toBe(false);
              const noWheat = allergens.includes('wheat') || foodPreferences.includes('gluten-free');
              expect(Boolean(swap), recipe.id).toBe(noWheat && contains.includes('wheat'));
              if (swap) expect(recipe.ingredients.join()).toContain('jowar flour');
            }
          }
        }
      }
    }
  });

  it('changes from day to day', () => {
    for (const diet of ['vegan', 'vegetarian', 'eggetarian', 'non-vegetarian']) {
      const today = ids({ diet });
      const tomorrow = ids({ diet }, { day: shiftDay(DAY, 1) });
      today.forEach((id, index) => expect(tomorrow[index]).not.toBe(id));
      expect(ids({ diet })).toEqual(today);
    }
  });

  it('follows food preferences, and picks quick dishes after a short night or on a stressful day', () => {
    const week = Array.from({ length: 7 }, (_, index) => plan({ diet: 'vegetarian', foodPreferences: ['south-indian', 'budget-friendly'] }, { day: shiftDay(DAY, index) }).meals[1]);
    expect(week.some(meal => meal.why === 'Matches what you like: South Indian, budget friendly.')).toBe(true);
    for (const today of [{ sleep: 5 }, { stress: 4 }]) {
      const [breakfast, , dinner] = plan({ diet: 'non-vegetarian', ...today }).meals;
      for (const meal of [breakfast, dinner]) expect(meal.recipe.tags).toContain('quick-meals');
      expect(breakfast.why).toBe(today.sleep ? 'Quick to make after a short night.' : 'Quick to make after a stressful day.');
    }
  });

  it('calls a dish without egg, meat or fish vegetarian', () => {
    const week = Array.from({ length: 7 }, (_, index) => plan({ diet: 'non-vegetarian' }, { day: shiftDay(DAY, index) }).meals).flat();
    for (const { recipe, why } of week) expect(why).toBe(foodType(recipe) === 'Veg' ? 'A vegetarian idea.' : 'Fits your food preference: meat or fish.');
  });

  it('uses the check-in diet first, then the profile, then vegetarian', () => {
    expect(plan({ diet: 'non-vegetarian' }, { profile: profile() }).diet).toBe('non-vegetarian');
    expect(plan(null, { profile: profile({ diet: 'eggetarian' }) }).diet).toBe('eggetarian');
    const unknown = plan(null);
    expect(unknown.diet).toBeNull();
    expect(unknown.meals.every(meal => fitsDiet(meal.recipe, 'vegetarian'))).toBe(true);
  });
});

describe('movement for today', () => {
  it('starts from the weekly plan and takes off what is already logged', () => {
    expect(moves({ sleep: 8 }, { sessions: walk })).toEqual([['walking', 45], ['stretching', 10]]);
    expect(moves({ exerciseMinutes: 32 }, { sessions: walk })).toEqual([['walking', 15], ['stretching', 10]]);
    expect(moves({ exerciseMinutes: 40 }, { sessions: walk })).toEqual([['stretching', 10]]);
    expect(moves({ exerciseMinutes: 32, exerciseType: 'Walking' }, { sessions: strength })).toEqual([['strength', 20], ['stretching', 10]]);
    expect(moves({ exerciseMinutes: 20, exerciseType: 'Strength training' }, { sessions: [...walk, ...strength] })).toEqual([['walking', 45], ['stretching', 10]]);
    expect(moves({}, { sessions: [] })).toEqual([['easy-walk', 15], ['stretching', 10]]);
  });

  it('has a simple week for anyone without a plan', () => {
    const week = Array.from({ length: 7 }, (_, index) => plan(null, { day: shiftDay(mondayOf(DAY), index) }).movement.activities[0].id);
    expect(week).toEqual(['walking', 'strength', 'cycling', 'dance', 'strength', 'walking', 'easy-walk']);
  });

  it('turns gentle after a short night, high stress, heavy flow, cramps or fatigue', () => {
    const hard: Partial<Entry>[] = [{ sleep: 5.5 }, { stress: 4 }, { flow: 'heavy' }, { symptoms: ['cramps'] }, { symptoms: ['painful-periods'] }, { symptoms: ['fatigue'] }];
    for (const today of hard) {
      const { movement } = plan(today, { sessions: walk });
      expect(movement.easy).toBe(true);
      expect(movement.activities.every(item => item.effort === 'Gentle')).toBe(true);
      expect(movement.activities.map(item => item.id)).toEqual(['easy-walk', 'stretching', 'breathing']);
    }
    expect(plan({ sleep: 5, symptoms: ['cramps'] }).movement.why).toBe('Gentler today, because you logged a short night and cramps or period pain.');
    expect(plan({ sleep: 6, stress: 3, flow: 'medium', symptoms: ['acne'] }).movement.easy).toBe(false);
  });

  it('names every reason for a gentler day', () => {
    expect(plan({ sleep: 5, stress: 5, symptoms: ['cramps'] }).movement.why).toBe('Gentler today, because you logged a short night, a stressful day and cramps or period pain.');
  });

  it('ignores sleep, stress and symptoms from an earlier day', () => {
    const old = plan(null, { records: [{ date: shiftDay(DAY, -1), sleep: 4, stress: 5, symptoms: ['cramps'], exerciseMinutes: 60, diet: 'vegan' }], sessions: walk });
    expect(old).toMatchObject({ checkedIn: false, diet: 'vegan', movement: { easy: false } });
    expect(old.movement.activities[0].minutes).toBe(45);
  });
});

describe('safety', () => {
  it('stops for an urgent sign', () => {
    expect(plan({ redFlags: ['severe-pelvic-pain'] })).toBeNull();
    expect(plan({ pregnancy: 'unsure', symptoms: ['cramps'] })).toBeNull();
  });

  it('pauses movement for a possible pregnancy until a period starts', () => {
    for (const pregnancy of ['yes', 'unsure']) {
      const { movement } = plan({ pregnancy }, { sessions: walk });
      expect([movement.paused, movement.activities]).toEqual([true, []]);
      expect(movement.why).toMatch(/doctor or midwife/);
    }
    const earlier = { date: '2026-12-01', pregnancy: 'unsure' };
    expect(plan(null, { records: [{ date: DAY }, earlier] }).movement.paused).toBe(true);
    expect(plan(null, { records: [{ date: DAY, periodDate: '2026-12-20' }, earlier] }).movement.paused).toBe(false);
    expect(plan(null, { records: [{ date: DAY, pregnancy: 'no' }, earlier] }).movement.paused).toBe(false);
  });

  it('gives no minutes to anyone under 18', () => {
    for (const minor of [plan({ age: 16 }), plan({}, { profile: profile({ date_of_birth: '2008-12-30' }) })]) {
      expect(minor.adult).toBe(false);
      expect(minor.movement.activities.every(item => item.minutes === null)).toBe(true);
    }
    expect(plan({}, { profile: profile({ date_of_birth: '2008-12-29' }) }).adult).toBe(true);
  });
});

it('adds up exercise from Monday to today', () => {
  expect([mondayOf('2026-12-28'), mondayOf(DAY), mondayOf('2027-01-03')]).toEqual(['2026-12-28', '2026-12-28', '2026-12-28']);
  const records: Entry[] = [{ date: '2026-12-30', exerciseMinutes: 90 }, { date: DAY, exerciseMinutes: 32 }, { date: '2026-12-28', exerciseMinutes: 28 }, { date: '2026-12-27', exerciseMinutes: 50 }];
  expect(weekMinutes(records, DAY)).toBe(60);
});
