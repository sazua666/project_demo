// Today's plan: which recipes and which movement to suggest. Fixed rules in pure functions, so it also works without an account.
// The rules are written down in docs/plan_rules.md.
import type { PlannedSession } from './api';
import { daysBetween } from './dates';
import { getGuidance } from './guidance';
import { maybePregnant, shiftDay } from './overview';
import type { Profile } from './profile';
import { MEALS, fitsDiet, foodType, isDiet, isVegDiet, recipes, type Diet, type Recipe } from './recipes';
import type { Entry } from './types';

export const DOCTOR_LINE = 'Check with a doctor before starting if you have a heart or joint condition.';
const PREGNANCY_LINE = 'Exercise ideas are paused because you may be pregnant. Ask your doctor or midwife which movement and food are right for you now.';
const SHORT_NIGHT = 6; // hours
const HIGH_STRESS = 4; // of 5
const SHORTEST = 10; // minutes: less than this left of a session counts as done

export const dietNames: Record<Diet, string> = { vegan: 'vegan', vegetarian: 'vegetarian', eggetarian: 'vegetarian + eggs', 'non-vegetarian': 'meat or fish' };
const profileDiets: Record<string, Diet> = { veg: 'vegetarian', eggetarian: 'eggetarian', 'non-veg': 'non-vegetarian' };
const preferenceNames: Record<string, string> = {
  'high-protein': 'higher protein', 'quick-meals': 'quick to make', 'budget-friendly': 'budget friendly',
  'north-indian': 'North Indian', 'south-indian': 'South Indian',
};
// What a recipe's "Contains" list means in the server's allergen names (backend/services/food_filters.py).
const allergenOf: Record<string, string> = { Dairy: 'milk', 'Gluten (wheat roti)': 'wheat', Soy: 'soy', Egg: 'egg', Fish: 'fish', Coconut: 'coconut' };

export type MealIdea = { recipe: Recipe; why: string; swap?: string };
export type Activity = { id: string; title: string; how: string; effort: 'Gentle' | 'Moderate' | 'Vigorous'; minutes: number | null };
export type Movement = { paused: boolean; easy: boolean; why: string; activities: Activity[] };
export type DayPlan = { checkedIn: boolean; diet: Diet | null; adult: boolean; meals: MealIdea[]; movement: Movement };
export type PlanInput = {
  records: Entry[]; // newest first
  profile?: Profile | null;
  allergens?: string[];
  sessions?: PlannedSession[] | null; // today's sessions in the weekly plan; null when there is no weekly plan
  day: string;
};

// The newest answer to a question that does not change daily.
const newest = <K extends keyof Entry>(records: Entry[], name: K) => records.find(entry => entry[name] != null)?.[name];

export function dietOf(records: Entry[], profile?: Profile | null): Diet | null {
  const logged = newest(records, 'diet');
  if (isDiet(logged)) return logged;
  return profileDiets[profile?.diet ?? ''] ?? null;
}

// Meals ---------------------------------------------------------------------------------------

function choose(day: string, diet: Diet | null, preferences: string[], avoid: Set<string>, hard: string[]): MealIdea[] {
  const fits = recipes.filter(recipe => fitsDiet(recipe, diet ?? 'vegetarian'));
  const without = (allergens: Set<string>) => fits.filter(recipe => !recipe.contains.some(item => allergens.has(allergenOf[item])));
  const region = preferences.filter(item => item.endsWith('-indian'));
  // Preferences it suits, minus one for the other region's food when only one region was chosen.
  const score = (recipe: Recipe) => recipe.tags.filter(tag => preferences.includes(tag)).length
    - (region.length === 1 && recipe.tags.some(tag => tag.endsWith('-indian') && tag !== region[0]) ? 1 : 0);
  const turn = Math.floor(Date.parse(day) / 86_400_000);

  return MEALS.flatMap(meal => {
    let options = without(avoid).filter(recipe => recipe.meal === meal);
    let swap: string | undefined;
    if (!options.length && avoid.has('wheat')) {
      // Both dishes with wheat roti list jowar flour as the other choice.
      options = without(new Set([...avoid].filter(item => item !== 'wheat'))).filter(recipe => recipe.meal === meal);
      swap = 'Make the rotis with jowar flour, not wheat.';
    }
    const quick = hard.length ? options.filter(recipe => recipe.tags.includes('quick-meals')) : [];
    const ranked = (quick.length ? quick : options).sort((first, second) => score(second) - score(first));
    // Take turns among the best matches, and always between at least two, so the days differ.
    const pool = ranked.filter((recipe, index) => index < 2 || score(recipe) >= score(ranked[0]) - 1);
    if (!pool.length) return [];
    const recipe = pool[turn % pool.length];
    const matches = recipe.tags.filter(tag => preferences.includes(tag)).map(tag => preferenceNames[tag]);
    const why = quick.length ? `Quick to make after ${list.format(hard)}.`
      : matches.length ? `Matches what you like: ${matches.join(', ')}.`
        : diet && (isVegDiet(diet) || foodType(recipe) !== 'Veg') ? `Fits your food preference: ${dietNames[diet]}.` : 'A vegetarian idea.';
    return [{ recipe, why, swap }];
  });
}

// Movement ------------------------------------------------------------------------------------

const guides: Record<string, { title: string; how: string }> = {
  walking: { title: 'Brisk walk', how: 'Walk fast enough that you can talk, but not sing.' },
  cycling: { title: 'Cycling', how: 'Ride outdoors or on an exercise bike at a steady pace. No bike? Walk briskly instead.' },
  dance: { title: 'Dancing', how: 'Play songs you like, start slowly and keep moving until you feel warm.' },
  swimming: { title: 'Swimming', how: 'Swim easy laps and rest at the wall when you need to. No pool? Walk briskly instead.' },
  strength: { title: 'Strength at home', how: 'Do 10 chair squats, 10 wall push-ups, 10 glute bridges and 10 rows with a filled bottle. Rest for a minute, then repeat.' },
  'easy-walk': { title: 'Easy walk', how: 'Stroll at a pace that feels restful, indoors or out. Stop whenever you like.' },
  stretching: { title: 'Stretching', how: 'Stretch your neck, shoulders, back, hips and calves. Hold each for 20 to 30 seconds, without pain.' },
  breathing: { title: 'Slow breathing', how: 'Sit or lie down. Breathe in for a count of 4 and out for a count of 6.' },
};

const activity = (id: string, minutes: number, effort: Activity['effort'] = 'Gentle'): Activity => ({ id, minutes, effort, ...guides[id] });

// Monday to Sunday, for anyone without a weekly plan. It has the plan's shape: four active days, two strength days, one day of rest.
const session = (name: string, minutes: number): PlannedSession[] => [{ kind: name === 'strength' ? 'strength' : 'aerobic', activity: name, minutes, intensity: 'moderate' }];
const simpleWeek = [session('walking', 30), session('strength', 15), session('cycling', 30), session('dance', 30), session('strength', 15), session('walking', 30), []];

export function mondayOf(day: string): string {
  return shiftDay(day, -((new Date(`${day}T12:00:00`).getDay() + 6) % 7));
}

const list = new Intl.ListFormat('en-GB');
const given = (reasons: (string | false)[]) => reasons.filter(reason => reason !== false);

// Today's answers that call for quick cooking.
function hardDay(entry: Entry | undefined): string[] {
  return given([
    entry?.sleep != null && entry.sleep < SHORT_NIGHT && 'a short night',
    (entry?.stress ?? 0) >= HIGH_STRESS && 'a stressful day',
  ]);
}

// The same, plus the body signs that call for gentler movement.
function needsRest(entry: Entry | undefined): string[] {
  const symptoms = entry?.symptoms ?? [];
  return [...hardDay(entry), ...given([
    entry?.flow === 'heavy' && 'heavy flow',
    (symptoms.includes('cramps') || symptoms.includes('painful-periods')) && 'cramps or period pain',
    symptoms.includes('fatigue') && 'fatigue',
  ])];
}

function move(entry: Entry | undefined, sessions: PlannedSession[] | null, day: string): Omit<Movement, 'paused'> {
  const planned = sessions ?? simpleWeek[daysBetween(mondayOf(day), day)];
  const logged = entry?.exerciseMinutes ?? 0;
  const loggedStrength = logged > 0 && /strength|weight|gym/i.test(entry?.exerciseType ?? '');
  const reasons = needsRest(entry);
  if (reasons.length) {
    const gentle = [activity('stretching', 10), activity('breathing', 5)];
    return { easy: true, why: `Gentler today, because you logged ${list.format(reasons)}.`, activities: logged ? gentle : [activity('easy-walk', 15), ...gentle] };
  }
  // What is left once the exercise already logged today is taken off.
  const left = planned.flatMap(item => {
    if (item.kind === 'strength') return loggedStrength ? [] : [item];
    const minutes = loggedStrength ? item.minutes : item.minutes - logged;
    return minutes < SHORTEST ? [] : [{ ...item, minutes: Math.ceil(minutes / 5) * 5 }];
  });
  const activities = left.map(item => activity(item.activity, item.minutes, item.intensity === 'vigorous' ? 'Vigorous' : 'Moderate'));
  const stretch = activity('stretching', 10);
  const soFar = `You have logged ${logged} minutes today.`;
  if (activities.length) {
    return { easy: false, activities: [...activities, stretch], why: logged ? `${soFar} This is what is left.` : sessions ? 'From your plan for this week.' : 'Part of a simple week of active, strength and rest days.' };
  }
  if (logged) return { easy: false, activities: [stretch], why: `${soFar} That covers today, so stretch and rest.` };
  return { easy: false, activities: [activity('easy-walk', 15), stretch], why: 'A rest day. Move gently if you feel like it.' };
}

// The plan ------------------------------------------------------------------------------------

function ageOn(day: string, records: Entry[], profile?: Profile | null): number | null {
  if (!profile) return newest(records, 'age') ?? null;
  const born = profile.date_of_birth;
  return Number(day.slice(0, 4)) - Number(born.slice(0, 4)) - (day.slice(5) < born.slice(5) ? 1 : 0);
}

// Null while the newest check-in has an urgent sign: getting care comes first.
export function dayPlan({ records, profile, allergens = [], sessions = null, day }: PlanInput): DayPlan | null {
  if (records[0] && getGuidance(records[0]).level === 'urgent') return null;
  const entry = records.find(item => item.date === day);
  const diet = dietOf(records, profile);
  const preferences = records.find(item => item.diet || item.foodPreferences?.length)?.foodPreferences ?? [];
  const avoid = new Set(allergens);
  if (preferences.includes('dairy-free')) avoid.add('milk');
  if (preferences.includes('gluten-free')) avoid.add('wheat');

  const adult = (ageOn(day, records, profile) ?? 18) >= 18;
  const paused = maybePregnant(records);
  const movement = paused ? { easy: false, why: PREGNANCY_LINE, activities: [] } : move(entry, sessions, day);
  const activities = adult ? movement.activities : movement.activities.map(item => ({ ...item, minutes: null }));
  return {
    checkedIn: Boolean(entry), diet, adult,
    meals: choose(day, diet, preferences, avoid, hardDay(entry)),
    movement: { ...movement, paused, activities },
  };
}

// Exercise minutes logged from Monday up to and including the day.
export function weekMinutes(records: Entry[], day: string): number {
  const monday = mondayOf(day);
  return records.reduce((sum, entry) => (entry.date >= monday && entry.date <= day ? sum + (entry.exerciseMinutes ?? 0) : sum), 0);
}
