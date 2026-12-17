import type { Entry } from './types';

const DAY_MS = 86_400_000;

export type Source = { id: string; title: string; authors: string; year: number; journal: string; url: string; summary: string };
export type Card = { title: string; body: string; sourceIds: string[] };
export type Insight = Card & { kind: string };
export type Meal = Card & { label: string; recipeId: string };
export type Level = 'urgent' | 'soon' | 'routine' | 'insufficient';
export type Guidance = {
  level: Level; urgency: string | null; title: string; description: string;
  bmi: number | null; cycleDays: number | null; flags: Card[]; insights: Insight[]; meals: Meal[];
};
type CycleFacts = { interval: number | null; daysSince: number | null; recentIrregular: boolean };

export const sources: Source[] = [
  {
    id: 'cycles',
    title: 'International evidence-based guideline for polycystic ovary syndrome',
    authors: 'Teede et al.',
    year: 2023,
    journal: 'The Journal of Clinical Endocrinology & Metabolism',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10505534/',
    summary: 'Sets out how PCOS/PMOS is diagnosed in adults and teenagers, which cycle patterns need evaluation, and supports lifestyle choices suited to each person.',
  },
  {
    id: 'pmos-name',
    title: 'Polyendocrine metabolic ovarian syndrome, the new name for polycystic ovary syndrome: a multistep global consensus process',
    authors: 'Teede et al.',
    year: 2026,
    journal: 'The Lancet',
    url: 'https://pubmed.ncbi.nlm.nih.gov/42119588/',
    summary: 'Explains why PCOS was renamed PMOS: the old name wrongly suggests ovarian cysts and misses the hormonal and metabolic features.',
  },
];

// Questions to take to a clinician visit: listed on the home page, ticked and downloaded in Your insights.
export const doctorQuestions = [
  'Do my symptoms fit PMOS, and what else could explain them?',
  'Which tests would help, and what do the results mean for me?',
  'What can I do about irregular periods, skin or hair changes?',
  'How often should my blood pressure, blood sugar and cholesterol be checked?',
  'Who else could help me, such as a dietitian or a counsellor?',
  'What should I know before planning a pregnancy?',
];

const guidanceByLevel: Record<string, { level: Level; urgency: string | null; title: string; description: string }> = {
  emergency: {
    level: 'urgent',
    urgency: 'emergency',
    title: 'Seek emergency care now',
    description: 'Call your local emergency number or go to the nearest emergency department. If you feel faint, have someone else take you.',
  },
  'same-day': {
    level: 'urgent',
    urgency: 'same-day',
    title: 'Get medical care today',
    description: 'Contact an urgent care service or clinician now for same-day assessment. If you become faint or develop sudden, severe pain, seek emergency care immediately.',
  },
  soon: {
    level: 'soon',
    urgency: null,
    title: 'Book a clinician visit',
    description: 'Some details are worth discussing with a primary care clinician or gynecologist. Bring your cycle dates and notes to the visit.',
  },
  routine: {
    level: 'routine',
    urgency: null,
    title: 'Your check-in guidance',
    description: 'Explore practical next steps based on what you logged. Keep noting changes so you can spot patterns over time.',
  },
  insufficient: {
    level: 'insufficient',
    urgency: null,
    title: 'Start with a check-in',
    description: 'Log a cycle date, symptom, or daily habit to see guidance based on what you share.',
  },
};

const urgentSigns = [
  {
    id: 'heavy-bleeding-with-symptoms',
    emergency: true,
    title: 'Heavy bleeding with other symptoms',
    body: 'Bleeding through a pad or tampon every hour with dizziness, chest pain, or trouble breathing needs emergency assessment.',
    sourceIds: [],
  },
  {
    id: 'fainting',
    emergency: true,
    title: 'Fainting or feeling about to faint',
    body: 'Fainting or near-fainting alongside current bleeding or pelvic symptoms needs emergency assessment.',
    sourceIds: [],
  },
  {
    id: 'severe-pelvic-pain',
    emergency: true,
    title: 'Sudden, severe pelvic pain',
    body: 'Sudden, severe pain in the lower belly or pelvis needs emergency assessment, especially if pregnancy is possible.',
    sourceIds: [],
  },
  {
    id: 'possible-pregnancy-with-pain-or-bleeding',
    emergency: false,
    title: 'Possible pregnancy with pain or bleeding',
    body: 'Pelvic pain or bleeding when pregnancy is possible needs prompt assessment, even before a positive pregnancy test.',
    sourceIds: [],
  },
  {
    id: 'heavy-bleeding',
    emergency: false,
    title: 'Heavy bleeding for two or more hours',
    body: 'Soaking a pad or tampon every hour for at least two hours warrants same-day care. Seek emergency care if you also feel faint, have chest pain, or have trouble breathing.',
    sourceIds: [],
  },
  {
    id: 'fever-pelvic-pain',
    emergency: false,
    title: 'Fever with pelvic pain',
    body: 'Pelvic pain with fever warrants same-day assessment. Seek emergency care if the pain is severe, you develop a very high fever, or you feel very unwell.',
    sourceIds: [],
  },
];

function finiteInput(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !value.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function calculateBmi(weight: unknown, height: unknown, age: unknown = null): number | null {
  const kilograms = finiteInput(weight);
  const centimeters = finiteInput(height);
  const years = finiteInput(age);
  if (kilograms === null || centimeters === null || !(kilograms > 0 && centimeters > 0) || (years !== null && years < 20)) {
    return null;
  }
  const bmi = kilograms / (centimeters / 100) ** 2;
  return Number.isFinite(bmi) ? Math.round(bmi * 10) / 10 : null;
}

function calendarDay(value: unknown): number | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const timestamp = Date.parse(value + 'T00:00:00Z');
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) {
    return null;
  }
  return timestamp / DAY_MS;
}

function localCalendarDay(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS;
}

function findUrgentSigns(redFlags: string[], symptoms: Set<string>, pregnancy: unknown) {
  const selected = new Set(redFlags);
  if ((pregnancy === 'yes' || pregnancy === 'unsure') && (symptoms.has('spotting') || symptoms.has('cramps') || symptoms.has('painful-periods'))) {
    selected.add('possible-pregnancy-with-pain-or-bleeding');
  }

  return urgentSigns.filter((sign) => selected.has(sign.id));
}

function historyOfDates(history: Entry[], currentDay: number): Entry[] {
  return history
    .filter((entry) => {
      const day = calendarDay(entry?.date);
      return day !== null && day < currentDay;
    })
    .sort((first, second) => second.date.localeCompare(first.date));
}

function cycleDetails(entry: Entry, history: Entry[], today: number): CycleFacts {
  const checkInDay = calendarDay(entry.date);
  const asOf = checkInDay !== null && checkInDay <= today ? checkInDay : today;
  const reportedLatest = calendarDay(entry.periodDate);
  const latest = reportedLatest !== null && reportedLatest <= asOf ? reportedLatest : null;

  if (latest === null) return { interval: null, daysSince: null, recentIrregular: false };
  const explicitPrior = calendarDay(entry.previousPeriodDate);
  const pastDates = historyOfDates(history, asOf)
    .flatMap((past) => [calendarDay(past.periodDate), calendarDay(past.previousPeriodDate)])
    .filter((day): day is number => day !== null)
    .sort((first, second) => second - first);
  const previous = explicitPrior !== null && explicitPrior < latest
    ? explicitPrior
    : pastDates.find((day) => day < latest);
  const secondPrevious = previous === undefined ? undefined : pastDates.find((day) => day < previous);
  const interval = previous === undefined ? null : latest - previous;
  const priorInterval = previous === undefined || secondPrevious === undefined ? null : previous - secondPrevious;
  const recentIrregular = [interval, priorInterval].every((days) => days !== null && (days < 21 || days > 35));

  return { interval, daysSince: asOf - latest, recentIrregular };
}

function appointmentFlags(entry: Entry, symptoms: Set<string>, hair: boolean, cycle: CycleFacts): Card[] {
  const result: Card[] = [];
  const age = finiteInput(entry.age);
  const daysOfBleeding = finiteInput(entry.periodLength);

  if (entry.redFlags?.includes('rapid-hair-growth')) {
    result.push({
      title: 'Rapid change in coarse hair growth',
      body: 'Contact a clinician promptly if new coarse hair appeared quickly, is spreading rapidly, or came with changes such as a deeper voice.',
      sourceIds: ['cycles'],
    });
  }
  if ((cycle.daysSince ?? 0) > 90 && entry.pregnancy !== 'yes') {
    result.push({
      title: 'More than 90 days since your last period',
      body: 'Arrange a visit to review the gap and any contraception or medicines you use. Take a pregnancy test if pregnancy is possible.',
      sourceIds: ['cycles'],
    });
  } else if ((entry.cycleRegularity === 'irregular' || cycle.recentIrregular) && (age === null || age >= 18)) {
    result.push({
      title: 'Irregular cycle pattern',
      body: 'Bring recent period start dates and any changes in bleeding or skin and hair to a clinician. These details help them decide which checks are appropriate.',
      sourceIds: ['cycles'],
    });
  }

  if ((daysOfBleeding ?? 0) > 7 || symptoms.has('spotting')) {
    result.push({
      title: 'Bleeding pattern to discuss',
      body: (daysOfBleeding ?? 0) > 7
        ? 'You logged bleeding that lasted more than seven days. Share the duration and flow with your clinician.'
        : 'If spotting is new, unexplained, recurring, or happens after sex, share its timing with your clinician.',
      sourceIds: [],
    });
  }
  if (symptoms.has('painful-periods')) {
    result.push({
      title: 'Period pain that disrupts daily life',
      body: 'Talk with a clinician about pain that regularly keeps you from normal activities. Write down when it starts and what makes it better or worse.',
      sourceIds: [],
    });
  }
  if (hair && !entry.redFlags?.includes('rapid-hair-growth') && (entry.cycleRegularity === 'irregular' || (cycle.daysSince ?? 0) > 90 || symptoms.has('hair-fall'))) {
    result.push({
      title: 'Coarse hair growth with other changes',
      body: 'Mention the timing and location of new coarse hair, along with cycle changes or scalp hair thinning. A clinician can decide whether hormone or other checks would help.',
      sourceIds: ['cycles'],
    });
  }

  return result;
}

function buildInsights(entry: Entry, symptoms: Set<string>, hair: boolean, cycle: CycleFacts): Insight[] {
  const insights: Insight[] = [];
  const add = (kind: string, title: string, body: string, sourceIds: string[]) => insights.push({ kind, title, body, sourceIds });
  const age = finiteInput(entry.age);
  const adult = age === null || age >= 18;
  const adultSleep = age === null || age > 18;
  const sleep = finiteInput(entry.sleep);
  const stress = finiteInput(entry.stress);
  const water = finiteInput(entry.water);
  const steps = finiteInput(entry.steps);
  const exerciseMinutes = finiteInput(entry.exerciseMinutes);

  if (cycle.interval !== null) {
    const body = adult
      ? 'Count from the first day of one period to the first day of the next. Log additional start dates to see your usual range.'
      : 'Count from the first day of one period to the first day of the next. Patterns often change in the first few years after periods begin.';
    add('cycle', `${cycle.interval}-day cycle interval`, body, ['cycles']);
  } else if (entry.periodDate || entry.cycleRegularity) {
    add('cycle', 'Track the first day of bleeding', 'Record two period start dates to calculate an interval. Note any spotting separately from your period flow.', ['cycles']);
  }
  if (hair || symptoms.has('hair-fall') || symptoms.has('acne')) {
    add('skin', 'Track skin and hair changes', 'Log where changes appear, when they started, and whether they are progressing. Mention new coarse facial or body hair or persistent scalp thinning at a clinician visit.', ['cycles']);
  }
  if (sleep !== null || entry.sleepQuality) {
    const title = adultSleep && sleep !== null && sleep < 7 ? 'Make room for more sleep' : 'Keep a steady sleep routine';
    const body = adultSleep
      ? 'Most adults benefit from at least seven hours of regular sleep. Try a consistent wake time and track how rested you feel.'
      : 'Try a consistent bedtime and wake time. If you often feel tired or struggle to sleep, talk with a trusted adult or clinician.';
    add('sleep', title, body, []);
  }
  if (stress !== null) {
    const title = stress >= 4 ? 'Try a short reset' : 'Notice what helps you unwind';
    add('stress', title, 'Set aside five minutes for gentle, paced breathing if it feels comfortable. Note whether it helps you feel calmer.', []);
  }
  if (entry.activity || steps !== null || entry.exerciseType || exerciseMinutes !== null) {
    const title = entry.activity === 'low' || steps === 0 ? 'Start with a few minutes of movement' : 'Build on activity you enjoy';
    const body = adult
      ? 'Try a walk, cycling, or a home workout at a comfortable pace. If you are able, build gradually toward 150 minutes of moderate activity per week.'
      : 'Choose an activity you enjoy and build up gradually at a comfortable pace.';
    add('movement', title, body, []);
  }
  if (water !== null) {
    add('hydration', 'Space drinks across the day', 'Drink regularly and adjust for heat, sweating, and activity. If your clinician has given you a fluid target, follow it.', []);
  }
  if (symptoms.has('cramps') || symptoms.has('breast-tenderness') || symptoms.has('bloating') || symptoms.has('headache') || symptoms.has('fatigue') || symptoms.has('mood-changes') || symptoms.has('oily-skin') || symptoms.has('dry-skin') || symptoms.has('oily-hair') || symptoms.has('dry-hair')) {
    add('general', 'Notice when symptoms change', 'Make a brief note of when symptoms start, how long they last, and how much they affect your day. Bring recurring or worsening changes to a clinician.', ['cycles']);
  }
  return insights;
}

function buildMeals(entry: Entry): Meal[] {
  const preferences = new Set(entry.foodPreferences ?? []);
  const dairyFree = entry.diet === 'vegan' || preferences.has('dairy-free');
  const glutenFree = preferences.has('gluten-free');
  const protein = preferences.has('high-protein');
  const budget = preferences.has('budget-friendly');
  const sleep = finiteInput(entry.sleep);
  const lowSleep = sleep !== null && sleep < 7;
  const quick = preferences.has('quick-meals') || (finiteInput(entry.stress) ?? 0) >= 4 || lowSleep;
  const southIndian = preferences.has('south-indian');
  const northIndian = preferences.has('north-indian');
  const hasEggs = entry.diet === 'eggetarian' || entry.diet === 'non-vegetarian';
  const hasMeat = entry.diet === 'non-vegetarian';
  const curd = dairyFree ? 'unsweetened fortified soy yogurt' : 'plain dahi';
  const millet = glutenFree ? 'jowar roti' : 'whole-wheat roti';

  const breakfast = quick
    ? {
        recipeId: 'poha-chana',
        title: 'Vegetable poha with roasted chana',
        body: 'Cook poha with peas and vegetables. Add roasted chana for a quick, fibre-rich side.',
      }
    : southIndian && !northIndian
      ? {
          recipeId: 'idli-sambar',
          title: 'Idli with vegetable sambar',
          body: 'Pair steamed rice-and-urad idli with a generous bowl of toor-dal sambar and vegetables.',
        }
      : {
          recipeId: hasEggs ? 'besan-chilla-bhurji' : 'moong-chilla',
          title: hasEggs ? 'Besan chilla with egg bhurji' : 'Moong dal chilla',
          body: hasEggs
            ? 'Fill besan chilla with cooked egg bhurji, tomato, and spinach for a savoury breakfast.'
            : `Fold cooked vegetables into moong dal chilla and serve with ${curd} or coriander chutney.`,
        };

  const lunch = hasMeat && !budget
    ? {
        recipeId: southIndian ? 'fish-curry-poriyal' : 'chicken-tikka-bowl',
        title: southIndian ? 'Fish curry with beans poriyal' : 'Chicken tikka bowl',
        body: southIndian
          ? 'Serve cooked fish curry with brown rice and beans poriyal. Add lemon or fresh herbs to taste.'
          : 'Combine cooked chicken, brown rice, kachumber, and sautéed greens in a bowl.',
      }
    : {
        recipeId: southIndian ? 'poriyal-dal-rice' : 'dal-sabzi-roti',
        title: southIndian ? 'Beans poriyal and dal rice' : 'Dal, seasonal sabzi, and roti',
        body: southIndian
          ? 'Serve beans and carrot poriyal alongside moong dal and brown rice. Use frozen vegetables when convenient.'
          : `Pair masoor dal and seasonal sabzi with ${millet}. Add cucumber or a squeeze of lemon.`,
      };

  let dinner = {
    recipeId: 'moong-khichdi',
    title: 'Moong dal and vegetable khichdi',
    body: `Simmer moong dal, rice, and vegetables in one pot. Add ${curd} or a side of cooked greens.`,
  };
  if (protein) {
    const filling = budget ? 'chana' : hasMeat ? 'chicken' : hasEggs ? 'egg' : dairyFree ? 'tofu' : 'paneer';
    dinner = {
      recipeId: `${filling}-curry-bowl`,
      title: `Vegetable and ${filling} curry bowl`,
      body: `Cook ${filling} with a tomato-based gravy and vegetables. Serve with brown rice or ${millet}.`,
    };
  }

  const plates: [string, { recipeId: string; title: string; body: string }][] = [['Breakfast', breakfast], ['Lunch', lunch], ['Dinner', dinner]];
  return plates.map(([label, meal]) => ({
    label,
    ...meal,
    sourceIds: [],
  }));
}

export function getGuidance(input: Partial<Entry> | null | undefined = {}, now = new Date(), history: Entry[] = []): Guidance {
  const entry = (input ?? {}) as Entry;
  const redFlags = Array.isArray(entry.redFlags) ? entry.redFlags : [];
  const symptoms = new Set(Array.isArray(entry.symptoms) ? entry.symptoms : []);
  const hair = symptoms.has('hirsutism') || Boolean(entry.hairAreas?.length);
  const cycle = cycleDetails(entry, Array.isArray(history) ? history : [], localCalendarDay(now));
  const metrics = {
    bmi: calculateBmi(entry.weight, entry.height, entry.age),
    cycleDays: cycle.interval,
  };

  const urgent = findUrgentSigns(redFlags, symptoms, entry.pregnancy);
  if (urgent.length) {
    const emergency = urgent.some((sign) => sign.emergency);
    const flags = urgent.map(({ title, body, sourceIds }) => ({ title, body, sourceIds }));
    return { ...guidanceByLevel[emergency ? 'emergency' : 'same-day'], ...metrics, flags, insights: [], meals: [] };
  }

  const flags = appointmentFlags({ ...entry, redFlags }, symptoms, hair, cycle);
  const insights = buildInsights(entry, symptoms, hair, cycle);
  const hasDetails = Boolean(insights.length || symptoms.size || metrics.bmi !== null || finiteInput(entry.periodLength) !== null);
  const level = flags.length ? 'soon' : hasDetails ? 'routine' : 'insufficient';
  const meals = hasDetails || flags.length || entry.diet || entry.foodPreferences?.length
    ? buildMeals(entry)
    : [];

  return { ...guidanceByLevel[level], ...metrics, flags, insights, meals };
}
