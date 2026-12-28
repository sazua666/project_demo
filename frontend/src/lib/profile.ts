// The onboarding answers: what can be chosen, how it reads on the profile page and what is sent to the server.
// The options and rules match Profile, GeneralProfile and PMOSProfile in backend/models.py.
import { readable } from './dates';

export type Track = 'pmos' | 'general';
type Shared = {
  date_of_birth: string; height_cm: number; gender: string;
  diet: string; allergies: string; food_preferences: string[]; activity: string;
};
export type Profile = Shared & (
  | { track: 'general'; goal: string }
  | { track: 'pmos'; diagnosis: string; cycle_pattern: string; last_period: string | null; symptoms: string[] }
);

// The form keeps every question, so switching the track and back loses nothing until it is saved.
export type Answers = {
  track: Track; date_of_birth: string; height_cm: string; gender: string;
  diagnosis: string; cycle_pattern: string; last_period: string; symptoms: string[]; goal: string;
  diet: string; food_preferences: string[]; allergies: string; activity: string;
};

export type Option = readonly [value: string, label: string];
export const OPTIONS = {
  track: [['pmos', 'PCOS/PMOS care'], ['general', 'General wellness']],
  gender: [['female', 'Female'], ['male', 'Male'], ['non-binary', 'Non-binary']],
  diagnosis: [['diagnosed', 'Diagnosed by a doctor'], ['suspected', 'I think I may have it'], ['not-diagnosed', 'Not diagnosed'], ['prefer-not-to-say', 'Prefer not to say']],
  cycle_pattern: [['regular', 'Regular'], ['irregular', 'Irregular'], ['absent', 'No periods'], ['unsure', 'Unsure'], ['prefer-not-to-say', 'Prefer not to say']],
  symptoms: [['acne', 'Acne'], ['hair-changes', 'Hair changes'], ['cramps', 'Cramps'], ['fatigue', 'Fatigue'], ['mood-changes', 'Mood changes'], ['bloating', 'Bloating']],
  goal: [['fat-loss', 'Lose fat'], ['maintain', 'Stay as I am'], ['muscle-gain', 'Build muscle'], ['eat-healthier', 'Eat healthier']],
  diet: [['veg', 'Vegetarian'], ['eggetarian', 'Vegetarian + eggs'], ['non-veg', 'Eat meat or fish']],
  food_preferences: [['vegetables', 'Vegetables'], ['pulses', 'Dal and pulses'], ['grains', 'Grains'], ['dairy', 'Dairy'], ['eggs', 'Eggs'], ['meat', 'Meat or fish']],
  activity: [['mostly-seated', 'Mostly sitting'], ['light', 'Lightly active'], ['moderate', 'Moderately active'], ['very-active', 'Very active']],
} as const satisfies Record<string, readonly Option[]>;

const NOT_IN_DIET: Record<string, string[]> = { veg: ['eggs', 'meat'], eggetarian: ['meat'], 'non-veg': [] };

export function foodOptions(diet: string): Option[] {
  return OPTIONS.food_preferences.filter(([value]) => !(NOT_IN_DIET[diet] ?? []).includes(value));
}

// The PCOS/PMOS track covers periods, so the server does not accept "male" there.
export function genderOptions(track: Track): Option[] {
  return OPTIONS.gender.filter(([value]) => track !== 'pmos' || value !== 'male');
}

export function toAnswers(profile: Profile | null, track: string | null = null): Answers {
  const blank: Answers = {
    track: track === 'general' ? 'general' : 'pmos', date_of_birth: '', height_cm: '', gender: '',
    diagnosis: '', cycle_pattern: '', last_period: '', symptoms: [], goal: '',
    diet: '', food_preferences: [], allergies: '', activity: '',
  };
  if (!profile) return blank;
  const saved = { ...blank, ...profile, height_cm: String(profile.height_cm) };
  return { ...saved, last_period: saved.last_period ?? '' };
}

// One changed answer, with any answer it rules out cleared.
export function change<K extends keyof Answers>(answers: Answers, name: K, value: Answers[K]): Answers {
  const next = { ...answers, [name]: value };
  if (!genderOptions(next.track).some(([option]) => option === next.gender)) next.gender = '';
  const foods = foodOptions(next.diet).map(([option]) => option);
  next.food_preferences = next.food_preferences.filter(food => foods.includes(food));
  return next;
}

// Only the chosen track's questions are sent: the server refuses the other track's.
export function toProfile(answers: Answers): Profile {
  const { track, goal, diagnosis, cycle_pattern, last_period, symptoms, ...shared } = answers;
  const about = { ...shared, height_cm: Number(shared.height_cm), allergies: shared.allergies.trim() };
  return track === 'general'
    ? { ...about, track, goal }
    : { ...about, track, diagnosis, cycle_pattern, last_period: last_period || null, symptoms };
}

function label(name: keyof typeof OPTIONS, value: string): string {
  return (OPTIONS[name] as readonly Option[]).find(([option]) => option === value)?.[1] ?? value;
}

export type Row = [label: string, value: string]; // an empty value reads "Not added"
export type Group = { id: 'about' | 'health' | 'food'; title: string; rows: Row[] };

export function describe(profile: Profile): Group[] {
  const day = (value: string | null) => (value ? readable(value, { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  const list = (name: 'symptoms' | 'food_preferences', values: string[]) => values.map(value => label(name, value)).join(', ');
  return [
    { id: 'about', title: 'About you', rows: [
      ['Track', label('track', profile.track)],
      ['Date of birth', day(profile.date_of_birth)],
      ['Height', `${profile.height_cm} cm`],
      ['Gender', label('gender', profile.gender)],
    ] },
    profile.track === 'pmos'
      ? { id: 'health', title: 'Cycle and health', rows: [
        ['PCOS/PMOS diagnosis', label('diagnosis', profile.diagnosis)],
        ['Cycle pattern', label('cycle_pattern', profile.cycle_pattern)],
        ['Last period started', day(profile.last_period)],
        ['Symptoms', list('symptoms', profile.symptoms)],
      ] }
      : { id: 'health', title: 'Your goal', rows: [['Goal', label('goal', profile.goal)]] },
    { id: 'food', title: 'Food and activity', rows: [
      ['Diet', label('diet', profile.diet)],
      ['Foods you enjoy', list('food_preferences', profile.food_preferences)],
      ['Allergies', profile.allergies],
      ['Activity level', label('activity', profile.activity)],
    ] },
  ];
}
