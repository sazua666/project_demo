import { describe as suite, expect, it } from 'vitest';
import { onboardingLink } from './navigation';
import { change, describe, foodOptions, genderOptions, toAnswers, toProfile, type Profile } from './profile';

const pmos: Profile = {
  track: 'pmos', date_of_birth: '1995-06-15', height_cm: 165.5, gender: 'female', diet: 'non-veg', allergies: 'Peanuts',
  food_preferences: ['pulses', 'eggs', 'meat'], activity: 'light', diagnosis: 'suspected', cycle_pattern: 'absent',
  last_period: '2026-01-10', symptoms: ['acne', 'hair-changes'],
};
const general: Profile = {
  track: 'general', date_of_birth: '1990-01-02', height_cm: 180, gender: 'male', diet: 'veg', allergies: '',
  food_preferences: [], activity: 'very-active', goal: 'muscle-gain',
};

suite('profile answers', () => {
  it('survive a round trip through the form', () => {
    for (const profile of [pmos, general, { ...pmos, last_period: null, symptoms: [] }]) {
      expect(toProfile(toAnswers(profile))).toEqual(profile);
    }
  });

  it('start blank on the account\'s track, or PCOS/PMOS when there is none', () => {
    expect(toAnswers(null).track).toBe('pmos');
    expect(toAnswers(null, 'general')).toMatchObject({ track: 'general', diet: '', food_preferences: [] });
  });

  it('drop foods that do not fit a new diet', () => {
    const answers = toAnswers(pmos);
    expect(change(answers, 'diet', 'eggetarian').food_preferences).toEqual(['pulses', 'eggs']);
    expect(change(answers, 'diet', 'veg').food_preferences).toEqual(['pulses']);
    expect(foodOptions('veg').map(([value]) => value)).toEqual(['vegetables', 'pulses', 'grains', 'dairy']);
  });

  it('send only the chosen track\'s questions', () => {
    const switched = toProfile({ ...change(toAnswers(pmos), 'track', 'general'), goal: 'maintain' });
    expect(switched).toMatchObject({ track: 'general', goal: 'maintain' });
    for (const name of ['diagnosis', 'cycle_pattern', 'last_period', 'symptoms']) expect(switched).not.toHaveProperty(name);
    expect(toProfile(toAnswers(pmos))).not.toHaveProperty('goal');
  });

  it('ask for the gender again when the track does not offer it', () => {
    expect(change(toAnswers(general), 'track', 'pmos').gender).toBe('');
    expect(change(toAnswers(pmos), 'track', 'general').gender).toBe('female');
    expect(genderOptions('pmos').map(([value]) => value)).toEqual(['female', 'non-binary']);
  });
});

suite('profile page', () => {
  it('shows every answer in words', () => {
    const rows = Object.fromEntries(describe(pmos).flatMap(group => group.rows));
    expect(rows).toEqual({
      Track: 'PCOS/PMOS care', 'Date of birth': '15 June 1995', Height: '165.5 cm', Gender: 'Female',
      'PCOS/PMOS diagnosis': 'I think I may have it', 'Cycle pattern': 'No periods', 'Last period started': '10 January 2026',
      Symptoms: 'Acne, Hair changes', Diet: 'Eat meat or fish', 'Foods you enjoy': 'Dal and pulses, Eggs, Meat or fish',
      Allergies: 'Peanuts', 'Activity level': 'Lightly active',
    });
  });

  it('shows the goal on the general track and leaves blanks empty', () => {
    const groups = describe(general);
    expect(groups[1]).toEqual({ id: 'health', title: 'Your goal', rows: [['Goal', 'Build muscle']] });
    expect(groups[2].rows).toContainEqual(['Allergies', '']);
  });
});

suite('onboarding link', () => {
  it('keeps the page the person was heading for', () => {
    expect(onboardingLink('/dashboard/overview')).toBe('/dashboard/onboarding');
    expect(onboardingLink('/dashboard/onboarding')).toBe('/dashboard/onboarding');
    expect(onboardingLink('/dashboard/bloom-circle/4')).toBe('/dashboard/onboarding?next=%2Fdashboard%2Fbloom-circle%2F4');
  });
});
