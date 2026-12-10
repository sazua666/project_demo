const DAY_MS = 86_400_000;

export const sources = [
  {
    id: 'cycles',
    title: 'International evidence-based guideline for polycystic ovary syndrome',
    authors: 'Teede et al.',
    year: 2023,
    journal: 'The Journal of Clinical Endocrinology & Metabolism',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10505534/',
    summary: 'Defines age-sensitive cycle patterns that warrant evaluation and supports sustainable lifestyle choices tailored to individual preferences.',
  },
  {
    id: 'hirsutism',
    title: 'Evaluation and treatment of hirsutism in premenopausal women',
    authors: 'Martin et al.',
    year: 2018,
    journal: 'The Journal of Clinical Endocrinology & Metabolism',
    url: 'https://www.endocrine.org/clinical-practice-guidelines/hirsutism',
    summary: 'Explains when excess coarse hair growth, accompanying menstrual changes, or rapid progression warrants clinical evaluation.',
  },
  {
    id: 'bleeding',
    title: 'Abnormal uterine bleeding',
    authors: 'American College of Obstetricians and Gynecologists',
    year: 2021,
    journal: 'ACOG patient guidance',
    url: 'https://www.acog.org/womens-health/faqs/abnormal-uterine-bleeding',
    summary: 'Describes heavy or prolonged bleeding, between-period bleeding, and when to seek emergency help.',
  },
  {
    id: 'acute-bleeding',
    title: 'Management of acute abnormal uterine bleeding',
    authors: 'American College of Obstetricians and Gynecologists',
    year: 2013,
    journal: 'Obstetrics & Gynecology',
    url: 'https://www.acog.org/clinical/guidance/committee-opinion/2013/04/management-of-acute-abnormal-uterine-bleeding-in-nonpregnant-reproductive-aged-women/',
    summary: 'Recommends prompt assessment for signs of heavy blood loss when bleeding is acute.',
  },
  {
    id: 'pregnancy',
    title: 'Ectopic pregnancy',
    authors: 'American College of Obstetricians and Gynecologists',
    year: 2020,
    journal: 'ACOG patient guidance',
    url: 'https://www.acog.org/womens-health/faqs/ectopic-pregnancy',
    summary: 'Describes the importance of evaluating pelvic pain or bleeding when pregnancy is possible.',
  },
  {
    id: 'acute-pregnancy',
    title: 'Tubal ectopic pregnancy',
    authors: 'American College of Obstetricians and Gynecologists',
    year: 2018,
    journal: 'Obstetrics & Gynecology',
    url: 'https://www.acog.org/clinical/guidance/practice-bulletin/2018/03/tubal-ectopic-pregnancy/',
    summary: 'Outlines the evaluation of suspected ectopic pregnancy and the need for rapid care when signs of rupture are present.',
  },
  {
    id: 'pelvic-pain',
    title: 'Pelvic inflammatory disease',
    authors: 'National Health Service',
    year: 2025,
    journal: 'NHS patient guidance',
    url: 'https://www.nhs.uk/conditions/pelvic-inflammatory-disease-pid/',
    summary: 'Describes when pelvic pain and fever or feeling faint require prompt assessment.',
  },
  {
    id: 'period-pain',
    title: 'Dysmenorrhea: Painful periods',
    authors: 'American College of Obstetricians and Gynecologists',
    year: 2020,
    journal: 'ACOG patient guidance',
    url: 'https://www.acog.org/womens-health/faqs/dysmenorrhea-painful-periods',
    summary: 'Describes period pain that interferes with normal activities and the role of clinical assessment.',
  },
  {
    id: 'youth-sleep',
    title: 'Recommended amount of sleep for pediatric populations',
    authors: 'Paruthi et al.',
    year: 2016,
    journal: 'Journal of Clinical Sleep Medicine',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4877308/',
    summary: 'Recommends age-specific sleep durations, including eight to ten hours for healthy teens aged 13 to 18.',
  },
  {
    id: 'sleep',
    title: 'Recommended amount of sleep for a healthy adult',
    authors: 'Watson et al.',
    year: 2015,
    journal: 'Sleep',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4434546/',
    summary: 'Recommends at least seven hours of sleep regularly for most healthy adults.',
  },
  {
    id: 'stress',
    title: 'Brief structured respiration practices enhance mood and reduce physiological arousal',
    authors: 'Balban et al.',
    year: 2023,
    journal: 'Cell Reports Medicine',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9873947/',
    summary: 'A randomized study evaluated brief daily breathing exercises for mood and stress-related outcomes.',
  },
  {
    id: 'movement',
    title: 'WHO guidelines on physical activity and sedentary behaviour',
    authors: 'Bull et al.',
    year: 2020,
    journal: 'British Journal of Sports Medicine',
    url: 'https://bjsm.bmj.com/content/54/24/1451',
    summary: 'Summarizes adult activity recommendations and the benefit of gradually moving more at any starting level.',
  },
  {
    id: 'hydration',
    title: 'Water, drinks and hydration',
    authors: 'National Health Service',
    year: 2022,
    journal: 'NHS patient guidance',
    url: 'https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/water-drinks-nutrition/',
    summary: 'Explains everyday hydration cues and how needs can change with activity, weather, and illness.',
  },
  {
    id: 'indian-diet',
    title: 'Dietary Guidelines for Indians',
    authors: 'ICMR–National Institute of Nutrition',
    year: 2024,
    journal: 'National dietary guidelines',
    url: 'https://www.nin.res.in/downloads/DietaryGuidelinesforNINwebsite.pdf',
    summary: 'Applies principles of dietary variety and balance to Indian foods, including vegetables, pulses, grains, and protein-rich foods.',
  },
  {
    id: 'fibre',
    title: 'Carbohydrate quality and human health',
    authors: 'Reynolds et al.',
    year: 2019,
    journal: 'The Lancet',
    url: 'https://doi.org/10.1016/S0140-6736(18)31809-9',
    summary: 'Systematic reviews and meta-analyses support fibre-rich foods and whole grains as part of a healthy diet.',
  },
];

const guidanceByLevel = {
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
    sourceIds: ['bleeding', 'acute-bleeding'],
  },
  {
    id: 'fainting',
    emergency: true,
    title: 'Fainting or feeling about to faint',
    body: 'Fainting or near-fainting alongside current bleeding or pelvic symptoms needs emergency assessment.',
    sourceIds: ['bleeding', 'pregnancy', 'pelvic-pain'],
  },
  {
    id: 'severe-pelvic-pain',
    emergency: true,
    title: 'Sudden, severe pelvic pain',
    body: 'Sudden, severe pain in the lower belly or pelvis needs emergency assessment, especially if pregnancy is possible.',
    sourceIds: ['pregnancy', 'pelvic-pain'],
  },
  {
    id: 'possible-pregnancy-with-pain-or-bleeding',
    emergency: false,
    title: 'Possible pregnancy with pain or bleeding',
    body: 'Pelvic pain or bleeding when pregnancy is possible needs prompt assessment, even before a positive pregnancy test.',
    sourceIds: ['pregnancy', 'acute-pregnancy'],
  },
  {
    id: 'heavy-bleeding',
    emergency: false,
    title: 'Heavy bleeding for two or more hours',
    body: 'Soaking a pad or tampon every hour for at least two hours warrants same-day care. Seek emergency care if you also feel faint, have chest pain, or have trouble breathing.',
    sourceIds: ['bleeding', 'acute-bleeding'],
  },
  {
    id: 'fever-pelvic-pain',
    emergency: false,
    title: 'Fever with pelvic pain',
    body: 'Pelvic pain with fever warrants same-day assessment. Seek emergency care if the pain is severe, you develop a very high fever, or you feel very unwell.',
    sourceIds: ['pelvic-pain'],
  },
];

function finiteInput(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !value.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function calculateBmi(weight, height, age = null) {
  const kilograms = finiteInput(weight);
  const centimeters = finiteInput(height);
  const years = finiteInput(age);
  if (!(kilograms > 0 && centimeters > 0) || (years !== null && years < 20)) {
    return null;
  }
  const bmi = kilograms / (centimeters / 100) ** 2;
  return Number.isFinite(bmi) ? Math.round(bmi * 10) / 10 : null;
}

function calendarDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const timestamp = Date.parse(value + 'T00:00:00Z');
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value) {
    return null;
  }
  return timestamp / DAY_MS;
}

function localCalendarDay(date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS;
}

export function cycleInterval(periodDate, previousPeriodDate, now = new Date()) {
  const latest = calendarDay(periodDate);
  const previous = calendarDay(previousPeriodDate);
  if (latest === null || previous === null || latest <= previous || latest > localCalendarDay(now)) {
    return null;
  }
  return latest - previous;
}

function findUrgentSigns(redFlags, symptoms, pregnancy) {
  const selected = new Set(redFlags);
  if ((pregnancy === 'yes' || pregnancy === 'unsure') && (symptoms.has('spotting') || symptoms.has('cramps') || symptoms.has('painful-periods'))) {
    selected.add('possible-pregnancy-with-pain-or-bleeding');
  }

  return urgentSigns.filter((sign) => selected.has(sign.id));
}

function historyOfDates(history, currentDay) {
  return history
    .filter((entry) => {
      const day = calendarDay(entry?.date);
      return day !== null && day < currentDay;
    })
    .sort((first, second) => second.date.localeCompare(first.date));
}

function cycleDetails(entry, history, today) {
  const checkInDay = calendarDay(entry.date);
  const asOf = checkInDay !== null && checkInDay <= today ? checkInDay : today;
  const reportedLatest = calendarDay(entry.periodDate);
  const latest = reportedLatest !== null && reportedLatest <= asOf ? reportedLatest : null;

  if (latest === null) return { interval: null, daysSince: null, recentIrregular: false };
  const explicitPrior = calendarDay(entry.previousPeriodDate);
  const pastDates = historyOfDates(history, asOf)
    .flatMap((past) => [calendarDay(past.periodDate), calendarDay(past.previousPeriodDate)])
    .filter((day) => day !== null)
    .sort((first, second) => second - first);
  const previous = explicitPrior !== null && explicitPrior < latest
    ? explicitPrior
    : pastDates.find((day) => day < latest);
  const secondPrevious = pastDates.find((day) => day < previous);
  const interval = previous === undefined ? null : latest - previous;
  const priorInterval = secondPrevious === undefined ? null : previous - secondPrevious;
  const recentIrregular = [interval, priorInterval].every((days) => days !== null && (days < 21 || days > 35));

  return { interval, daysSince: asOf - latest, recentIrregular };
}

function appointmentFlags(entry, symptoms, hair, cycle) {
  const result = [];
  const age = finiteInput(entry.age);
  const daysOfBleeding = finiteInput(entry.periodLength);

  if (entry.redFlags?.includes('rapid-hair-growth')) {
    result.push({
      title: 'Rapid change in coarse hair growth',
      body: 'Contact a clinician promptly if new coarse hair appeared quickly, is spreading rapidly, or came with changes such as a deeper voice.',
      sourceIds: ['hirsutism'],
    });
  }
  if (cycle.daysSince > 90 && entry.pregnancy !== 'yes') {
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

  if (daysOfBleeding > 7 || symptoms.has('spotting')) {
    result.push({
      title: 'Bleeding pattern to discuss',
      body: daysOfBleeding > 7
        ? 'You logged bleeding that lasted more than seven days. Share the duration and flow with your clinician.'
        : 'If spotting is new, unexplained, recurring, or happens after sex, share its timing with your clinician.',
      sourceIds: ['bleeding'],
    });
  }
  if (symptoms.has('painful-periods')) {
    result.push({
      title: 'Period pain that disrupts daily life',
      body: 'Talk with a clinician about pain that regularly keeps you from normal activities. Write down when it starts and what makes it better or worse.',
      sourceIds: ['period-pain'],
    });
  }
  if (hair && !entry.redFlags?.includes('rapid-hair-growth') && (entry.cycleRegularity === 'irregular' || cycle.daysSince > 90 || symptoms.has('hair-fall'))) {
    result.push({
      title: 'Coarse hair growth with other changes',
      body: 'Mention the timing and location of new coarse hair, along with cycle changes or scalp hair thinning. A clinician can decide whether hormone or other checks would help.',
      sourceIds: ['hirsutism', 'cycles'],
    });
  }

  return result;
}

function buildInsights(entry, symptoms, hair, cycle) {
  const insights = [];
  const add = (kind, title, body, sourceIds) => insights.push({ kind, title, body, sourceIds });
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
    add('cycle', 'Track the first day of bleeding', 'Record two period start dates to calculate an interval. Note any spotting separately from your period flow.', ['cycles', 'bleeding']);
  }
  if (hair || symptoms.has('hair-fall') || symptoms.has('acne')) {
    add('skin', 'Track skin and hair changes', 'Log where changes appear, when they started, and whether they are progressing. Mention new coarse facial or body hair or persistent scalp thinning at a clinician visit.', ['hirsutism', 'cycles']);
  }
  if (sleep !== null || entry.sleepQuality) {
    const title = adultSleep && sleep !== null && sleep < 7 ? 'Make room for more sleep' : 'Keep a steady sleep routine';
    const body = adultSleep
      ? 'Most adults benefit from at least seven hours of regular sleep. Try a consistent wake time and track how rested you feel.'
      : 'Try a consistent bedtime and wake time. If you often feel tired or struggle to sleep, talk with a trusted adult or clinician.';
    add('sleep', title, body, [adultSleep ? 'sleep' : 'youth-sleep']);
  }
  if (stress !== null) {
    const title = stress >= 4 ? 'Try a short reset' : 'Notice what helps you unwind';
    add('stress', title, 'Set aside five minutes for gentle, paced breathing if it feels comfortable. Note whether it helps you feel calmer.', ['stress']);
  }
  if (entry.activity || steps !== null || entry.exerciseType || exerciseMinutes !== null) {
    const title = entry.activity === 'low' || steps === 0 ? 'Start with a few minutes of movement' : 'Build on activity you enjoy';
    const body = adult
      ? 'Try a walk, cycling, or a home workout at a comfortable pace. If you are able, build gradually toward 150 minutes of moderate activity per week.'
      : 'Choose an activity you enjoy and build up gradually at a comfortable pace.';
    add('movement', title, body, ['movement']);
  }
  if (water !== null) {
    add('hydration', 'Space drinks across the day', 'Drink regularly and adjust for heat, sweating, and activity. If your clinician has given you a fluid target, follow it.', ['hydration']);
  }
  if (symptoms.has('cramps') || symptoms.has('breast-tenderness') || symptoms.has('bloating') || symptoms.has('headache') || symptoms.has('fatigue') || symptoms.has('mood-changes') || symptoms.has('oily-skin') || symptoms.has('dry-skin') || symptoms.has('oily-hair') || symptoms.has('dry-hair')) {
    add('general', 'Notice when symptoms change', 'Make a brief note of when symptoms start, how long they last, and how much they affect your day. Bring recurring or worsening changes to a clinician.', ['cycles']);
  }
  return insights;
}

function buildMeals(entry) {
  const preferences = new Set(entry.foodPreferences ?? []);
  const dairyFree = entry.diet === 'vegan' || preferences.has('dairy-free');
  const glutenFree = preferences.has('gluten-free');
  const protein = preferences.has('high-protein');
  const budget = preferences.has('budget-friendly');
  const lowSleep = finiteInput(entry.sleep) !== null && finiteInput(entry.sleep) < 7;
  const quick = preferences.has('quick-meals') || finiteInput(entry.stress) >= 4 || lowSleep;
  const southIndian = preferences.has('south-indian');
  const northIndian = preferences.has('north-indian');
  const hasEggs = entry.diet === 'eggetarian' || entry.diet === 'non-vegetarian';
  const hasMeat = entry.diet === 'non-vegetarian';
  const curd = dairyFree ? 'unsweetened fortified soy yogurt' : 'plain dahi';
  const millet = glutenFree ? 'jowar roti' : 'whole-wheat roti';

  const breakfast = quick
    ? {
        title: 'Vegetable poha with roasted chana',
        body: 'Cook poha with peas and vegetables. Add roasted chana for a quick, fibre-rich side.',
      }
    : southIndian && !northIndian
      ? {
          title: 'Idli with vegetable sambar',
          body: 'Pair steamed rice-and-urad idli with a generous bowl of toor-dal sambar and vegetables.',
        }
      : {
          title: hasEggs ? 'Besan chilla with egg bhurji' : 'Moong dal chilla',
          body: hasEggs
            ? 'Fill besan chilla with cooked egg bhurji, tomato, and spinach for a savoury breakfast.'
            : `Fold cooked vegetables into moong dal chilla and serve with ${curd} or coriander chutney.`,
        };

  const lunch = hasMeat && !budget
    ? {
        title: southIndian ? 'Fish curry with beans poriyal' : 'Chicken tikka bowl',
        body: southIndian
          ? 'Serve cooked fish curry with brown rice and beans poriyal. Add lemon or fresh herbs to taste.'
          : 'Combine cooked chicken, brown rice, kachumber, and sautéed greens in a bowl.',
      }
    : {
        title: southIndian ? 'Beans poriyal and dal rice' : 'Dal, seasonal sabzi, and roti',
        body: southIndian
          ? 'Serve beans and carrot poriyal alongside moong dal and brown rice. Use frozen vegetables when convenient.'
          : `Pair masoor dal and seasonal sabzi with ${millet}. Add cucumber or a squeeze of lemon.`,
      };

  let dinner = {
    title: 'Moong dal and vegetable khichdi',
    body: `Simmer moong dal, rice, and vegetables in one pot. Add ${curd} or a side of cooked greens.`,
  };
  if (protein) {
    const filling = budget ? 'chana' : hasMeat ? 'chicken' : hasEggs ? 'egg' : dairyFree ? 'tofu' : 'paneer';
    dinner = {
      title: `Vegetable and ${filling} curry bowl`,
      body: `Cook ${filling} with a tomato-based gravy and vegetables. Serve with brown rice or ${millet}.`,
    };
  }

  return [['Breakfast', breakfast], ['Lunch', lunch], ['Dinner', dinner]].map(([label, meal]) => ({
    label,
    ...meal,
    sourceIds: ['indian-diet', 'fibre'],
  }));
}

export function getGuidance(entry = {}, now = new Date(), history = []) {
  entry ??= {};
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
