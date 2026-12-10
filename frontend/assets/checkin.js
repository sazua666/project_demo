import { calculateBmi, getGuidance } from './guidance.js';

const steps = [
  { id: 'daily', title: 'Daily wellbeing', detail: 'Sleep, stress and hydration', heading: 'How are you feeling?', intro: 'Start with what you noticed today. A few details are enough to begin.', icon: 'sun' },
  { id: 'cycle', title: 'Cycle & symptoms', detail: 'Dates and physical changes', heading: 'What have you noticed?', intro: 'Record your cycle and any changes in your body. Choose everything that applies.', icon: 'calendar' },
  { id: 'lifestyle', title: 'Movement & food', detail: 'Activity, BMI and preferences', heading: 'What fits your routine?', intro: 'Tell us what movement and meals look like for you, so your guidance feels practical.', icon: 'leaf' },
];

const blank = {
  date: '', age: null, stress: null, sleep: null, sleepQuality: null, water: null,
  steps: null, activity: null, exerciseType: '', exerciseMinutes: null, weight: null,
  height: null, cycleRegularity: null, periodDate: null, previousPeriodDate: null,
  periodLength: null, symptoms: [], hairAreas: [], redFlags: [], pregnancy: null,
  diet: null, foodPreferences: [], notes: '',
};

const symptoms = [
  ['spotting', 'Spotting between periods'], ['cramps', 'Cramps'], ['painful-periods', 'Pain that disrupts my day'],
  ['breast-tenderness', 'Breast tenderness'], ['acne', 'Acne'], ['bloating', 'Bloating'], ['headache', 'Headache'],
  ['fatigue', 'Fatigue'], ['mood-changes', 'Mood changes'], ['oily-skin', 'Oily skin'], ['dry-skin', 'Dry skin'],
  ['oily-hair', 'Oily hair'], ['dry-hair', 'Dry hair'], ['hair-fall', 'Hair fall'], ['hirsutism', 'Coarse or excess hair'],
];

const flags = [
  { id: 'heavy-bleeding', title: 'Very heavy vaginal bleeding', detail: 'Soaking a pad or tampon about every hour for two hours or more.' },
  { id: 'heavy-bleeding-with-symptoms', title: 'Heavy bleeding with dizziness, chest pain or breathlessness', detail: 'Soaking a pad or tampon about every hour for two hours or more, with dizziness, lightheadedness, chest pain or shortness of breath.' },
  { id: 'fainting', title: 'Fainting or nearly fainting', detail: 'Especially with pelvic pain, bleeding or a possible pregnancy.' },
  { id: 'severe-pelvic-pain', title: 'Sudden, severe pelvic pain', detail: '' },
  { id: 'fever-pelvic-pain', title: 'Fever with pelvic pain', detail: '' },
  { id: 'possible-pregnancy-with-pain-or-bleeding', title: 'Pelvic pain or bleeding with possible pregnancy', detail: 'Includes a positive pregnancy test or a chance you may be pregnant.' },
  { id: 'rapid-hair-growth', title: 'New, rapidly increasing coarse hair growth', detail: 'For example, quickly developing facial or body hair.' },
];

const iconPaths = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-13 5h2m4 0h2"/>',
  leaf: '<path d="M20 4c-7 0-14 3.5-14 10a4 4 0 0 0 4 4c6.5 0 10-7 10-14ZM4 20l10-10"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  back: '<path d="M19 12H5m6 6-6-6 6-6"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4m-4 4v2"/>',
  warning: '<path d="M12 9v4m0 4h.01M10.3 4.7l-8 14A1.5 1.5 0 0 0 3.7 21h16.6a1.5 1.5 0 0 0 1.3-2.3l-8-14a1.9 1.9 0 0 0-3.3 0Z"/>',
};

function icon(name, size = 18) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${iconPaths[name]}</svg>`;
}

function escape(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function today() {
  const date = new Date();
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function hasValue(value) {
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'string') return value.trim() !== '';
  return value !== null && value !== undefined;
}

function field(data, { name, label, type = 'number', unit = '', min, max, step, placeholder, help, readOnly = false }) {
  const describedBy = help ? ` aria-describedby="field-${name}-help"` : '';
  return `<div class="ci-field">
    <label for="field-${name}">${label}</label>
    <div class="ci-field-control">
      <input id="field-${name}" name="${name}" type="${type}" value="${escape(data[name])}"${describedBy}
        ${readOnly ? 'readonly' : ''}
        ${min !== undefined ? ` min="${min}"` : ''}${max !== undefined ? ` max="${max}"` : ''}
        ${step !== undefined ? ` step="${step}"` : ''}${placeholder ? ` placeholder="${placeholder}"` : ''}
        ${unit ? ' class="ci-unit-input"' : ''}>
      ${unit ? `<span class="ci-unit" aria-hidden="true">${unit}</span>` : ''}
    </div>
    ${help ? `<span id="field-${name}-help" class="ci-field-help">${help}</span>` : ''}
  </div>`;
}

function choices(data, name, title, options, { multi = false, className = '', help = '' } = {}) {
  return `<fieldset class="ci-choices ${className}">
    <legend>${title}</legend>
    ${help ? `<p class="ci-field-help">${help}</p>` : ''}
    <div class="ci-chip-list">${options.map(([value, label, detail]) => {
      const checked = multi ? data[name].includes(value) : String(data[name]) === value;
      return `<label class="ci-chip">
        <input type="${multi ? 'checkbox' : 'radio'}" name="${name}" value="${value}"${checked ? ' checked' : ''}>
        <span class="ci-chip-content">${label}${detail ? `<small>${detail}</small>` : ''}</span>
      </label>`;
    }).join('')}
    ${multi ? '' : `<button type="button" class="ci-clear-choice" data-ci-clear="${name}" aria-label="Clear selection for ${escape(title)}"${hasValue(data[name]) ? '' : ' hidden'}>Clear</button>`}</div>
  </fieldset>`;
}

function panel({ eyebrow, heading, body, iconName }) {
  return `<section class="ci-panel">
    <div class="ci-panel-header">
      <span class="ci-panel-icon" aria-hidden="true">${icon(iconName, 19)}</span>
      <div><div class="ci-eyebrow">${eyebrow}</div><h3>${heading}</h3></div>
    </div>
    ${body}
  </section>`;
}

function daily(data, latestDate, lockDate) {
  return panel({
    eyebrow: 'DAILY WELLBEING',
    heading: 'Your day at a glance',
    iconName: 'sun',
    body: `<div class="ci-fields">${field(data, { name: 'date', label: 'Check-in date', type: 'date', max: latestDate, readOnly: lockDate })}
    ${field(data, { name: 'age', label: 'Age in years', min: 8, max: 120, step: 1, placeholder: 'e.g. 28', help: 'Age helps us interpret cycle patterns and BMI.' })}</div>
    ${choices(data, 'stress', 'How stressed did you feel?', [['1', '1', 'Very low'], ['2', '2', 'Low'], ['3', '3', 'Moderate'], ['4', '4', 'High'], ['5', '5', 'Very high']], { className: 'ci-stress' })}
    <div class="ci-fields">
      ${field(data, { name: 'sleep', label: 'Sleep last night in hours', unit: 'hrs', min: 0, max: 24, step: 'any', placeholder: 'e.g. 7.5' })}
      ${field(data, { name: 'water', label: 'Water today in liters', unit: 'L', min: 0, max: 15, step: 'any', placeholder: 'e.g. 1.5', help: 'One standard 250 mL cup equals 0.25 L.' })}
    </div>
    ${choices(data, 'sleepQuality', 'How was your sleep?', [['poor', 'Poor'], ['fair', 'Fair'], ['good', 'Good'], ['great', 'Great']])}
    <div class="ci-field">
      <label for="field-notes">Anything else you’d like to note?</label>
      <textarea id="field-notes" name="notes" rows="3" maxlength="600" placeholder="How you felt, what helped or anything you want to remember">${escape(data.notes)}</textarea>
    </div>`,
  });
}

function datePair(data) {
  const chosenDate = data.date || today();
  return `<div class="ci-fields">
    ${field(data, { name: 'periodDate', label: 'Most recent period start', type: 'date', max: chosenDate })}
    ${field(data, { name: 'previousPeriodDate', label: 'Previous period start', type: 'date', max: chosenDate })}
    ${field(data, { name: 'periodLength', label: 'Most recent period length in days', unit: 'days', min: 1, max: 90, step: 1, placeholder: 'e.g. 5' })}
  </div>`;
}

function cycle(data) {
  return panel({
    eyebrow: 'CYCLE HISTORY',
    heading: 'Your period',
    iconName: 'calendar',
    body: `${datePair(data)}
    ${choices(data, 'cycleRegularity', 'Are your cycles usually regular?', [['regular', 'Regular'], ['irregular', 'Irregular'], ['unsure', 'Unsure']])}
    ${choices(data, 'pregnancy', 'Is there a chance you’re pregnant?', [['no', 'No'], ['yes', 'Yes or positive test'], ['unsure', 'Unsure']])}`,
  }) + panel({
    eyebrow: 'SYMPTOMS',
    heading: 'Changes you’ve noticed',
    iconName: 'sun',
    body: `${choices(data, 'symptoms', 'Symptoms to log', symptoms, { multi: true, className: 'ci-symptoms' })}
    <div id="ci-hair-areas"${data.symptoms.includes('hirsutism') ? '' : ' hidden'}>
      ${choices(data, 'hairAreas', 'Where have you noticed coarse or excess hair?', [
        ['face', 'Face or upper lip'], ['chin', 'Chin'], ['lower-belly', 'Lower belly'], ['chest', 'Chest'], ['back', 'Back'], ['other', 'Other area'],
      ], { multi: true, help: 'These areas can help you describe possible hirsutism to a clinician.' })}
    </div>`,
  });
}

function bmiInfo(data) {
  if (data.age !== null && data.age < 20) {
    return 'For people under 20, clinicians interpret BMI using age- and sex-specific growth charts.';
  }
  const bmi = calculateBmi(data.weight, data.height, data.age);
  if (bmi === null) return 'Enter your height and weight to calculate your adult BMI.';
  return `Estimated BMI ${bmi.toFixed(1)} kg/m². BMI is one measure of body size.`;
}

function lifestyle(data) {
  return panel({
    eyebrow: 'MOVEMENT',
    heading: 'Your activity',
    iconName: 'sun',
    body: `${choices(data, 'activity', 'How active were you today?', [['low', 'Mostly sitting'], ['moderate', 'Some movement'], ['high', 'Very active']])}
    <div class="ci-fields">
      ${field(data, { name: 'steps', label: 'Steps today', min: 0, max: 150000, step: 1, placeholder: 'e.g. 6000' })}
      ${field(data, { name: 'exerciseMinutes', label: 'Exercise time in minutes', unit: 'min', min: 0, max: 1440, step: 1, placeholder: 'e.g. 25' })}
      <div class="ci-field">
        <label for="field-exerciseType">Exercise type</label>
        <input id="field-exerciseType" name="exerciseType" type="text" list="ci-exercise-types" maxlength="80" value="${escape(data.exerciseType)}" placeholder="e.g. Walking, yoga, strength">
        <datalist id="ci-exercise-types"><option>Walking</option><option>Yoga</option><option>Running</option><option>Cycling</option><option>Strength training</option><option>Swimming</option><option>Dance</option><option>Other</option></datalist>
      </div>
    </div>`,
  }) + panel({
    eyebrow: 'BODY MEASUREMENTS',
    heading: 'Height and weight',
    iconName: 'sun',
    body: `<div class="ci-fields">
      ${field(data, { name: 'height', label: 'Height in centimeters', unit: 'cm', min: 70, max: 265, step: 'any', placeholder: 'e.g. 164' })}
      ${field(data, { name: 'weight', label: 'Weight in kilograms', unit: 'kg', min: 15, max: 500, step: 'any', placeholder: 'e.g. 58' })}
    </div>
    <p class="ci-bmi" id="ci-bmi" aria-live="polite">${bmiInfo(data)}</p>`,
  }) + panel({
    eyebrow: 'FOOD PREFERENCES',
    heading: 'Meals you enjoy',
    iconName: 'leaf',
    body: `${choices(data, 'diet', 'What do you usually eat?', [['vegetarian', 'Vegetarian'], ['vegan', 'Vegan'], ['eggetarian', 'Vegetarian + eggs'], ['non-vegetarian', 'Eat meat or fish']])}
    ${choices(data, 'foodPreferences', 'What would make meal ideas work better for you?', [
      ['high-protein', 'Higher protein'], ['quick-meals', 'Quick to make'], ['budget-friendly', 'Budget friendly'],
      ['north-indian', 'North Indian'], ['south-indian', 'South Indian'], ['dairy-free', 'Dairy free'], ['gluten-free', 'Gluten free'],
    ], { multi: true })}`,
  });
}

function alertMessage(data) {
  const result = getGuidance(data);
  if (result.level !== 'urgent') return '';
  return `<div class="ci-urgent-message"><strong>${escape(result.title)}</strong><p>${escape(result.description)}</p>
    <button type="button" data-ci-action="save">Save & view care guidance</button></div>`;
}

function urgencyPanel(data, open) {
  return `<details class="ci-urgency"${open || data.redFlags.length ? ' open' : ''}>
    <summary>
      <span class="ci-urgency-icon">${icon('warning', 18)}</span>
      <span><strong>Check for symptoms that need medical care</strong><small>See what needs attention, even if you skip the rest.</small></span>
      <span class="ci-chevron" aria-hidden="true">⌄</span>
    </summary>
    <fieldset class="ci-flag-list">
      <legend class="ci-visually-hidden">Symptoms needing medical attention</legend>
      ${flags.map(flag => `<label class="ci-flag">
        <input name="redFlags" type="checkbox" value="${flag.id}"${data.redFlags.includes(flag.id) ? ' checked' : ''}>
        <span><strong>${flag.title}</strong>${flag.detail ? `<small>${flag.detail}</small>` : ''}</span>
      </label>`).join('')}
    </fieldset>
  </details>`;
}

function stepNav(active) {
  return `<nav class="ci-step-nav" aria-label="Check-in steps">${steps.map((step, index) => `<button type="button" class="ci-step-button${active === index ? ' is-active' : ''}" data-ci-step="${index}"${active === index ? ' aria-current="step"' : ''}>
    <span class="ci-step-icon">${icon(step.icon, 18)}</span>
    <span class="ci-step-label"><strong>${step.title}</strong><small>${step.detail}</small></span>
    ${active === index ? '<span class="ci-step-dot" aria-hidden="true"></span>' : ''}
  </button>`).join('')}</nav>`;
}

export function mountCheckin(root, { entry, onSave, onCancel, section = 'daily', lockDate = false, storageLabel = 'Your check-ins are stored in this browser.' }) {
  const latestDate = today();
  const data = { ...blank, ...entry, date: entry?.date || latestDate };
  for (const name of ['symptoms', 'hairAreas', 'redFlags', 'foodPreferences']) {
    data[name] = Array.isArray(data[name]) ? [...data[name]] : [];
  }
  const initialStep = steps.findIndex(step => step.id === section);
  let active = initialStep < 0 ? 0 : initialStep;
  let urgencyOpen = false;

  function render(focus = false) {
    const current = steps[active];
    const content = [daily, cycle, lifestyle][active](data, latestDate, lockDate);
    root.innerHTML = `<article class="ci-page">
      <div class="ci-heading">
        <button type="button" class="ci-back-link" data-ci-action="cancel">${icon('back', 15)} Back to overview</button>
        <h1 tabindex="-1">Your check-in</h1>
        <p>Log what feels relevant today. Every question is optional.</p>
      </div>
      <div class="ci-layout">
        <aside class="ci-aside">
          ${stepNav(active)}
          <div class="ci-privacy">${icon('lock', 16)}<div><strong>Check-in storage</strong><p>${escape(storageLabel)}</p></div></div>
        </aside>
        <form class="ci-form" novalidate>
          ${urgencyPanel(data, urgencyOpen)}
          <div id="ci-alert" class="ci-live-alert" aria-live="assertive" aria-atomic="true">${alertMessage(data)}</div>
          <header class="ci-section-heading">
            <div class="ci-eyebrow">STEP ${active + 1} OF ${steps.length}</div>
            <h2 id="ci-step-heading" tabindex="-1">${current.heading}</h2>
            <p>${current.intro}</p>
          </header>
          ${content}
          <p class="ci-error" id="ci-error" role="alert" hidden></p>
          <div class="ci-actions">
            ${active === 0 ? '<button class="ci-button ci-button-quiet" type="button" data-ci-action="cancel">Cancel</button>' : `<button class="ci-button ci-button-quiet" type="button" data-ci-action="previous">${icon('back', 16)} Previous</button>`}
            <div class="ci-actions-right">
              ${active < steps.length - 1 ? '<button class="ci-button ci-button-quiet" type="button" data-ci-action="save">Save & view guidance</button>' : ''}
              <button class="ci-button ci-button-primary" type="submit">${active < steps.length - 1 ? 'Continue' : 'Save & view guidance'} ${icon('arrow', 16)}</button>
            </div>
          </div>
        </form>
      </div>
    </article>`;

    const form = root.querySelector('.ci-form');
    form.addEventListener('input', event => update(event.target, form));
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (active < steps.length - 1) navigate(active + 1);
      else save();
    });

    root.querySelector('.ci-page').addEventListener('click', event => {
      const button = event.target.closest('[data-ci-action], [data-ci-step], [data-ci-clear]');
      if (!button) return;
      const { ciAction: action, ciStep: selectedStep, ciClear: groupName } = button.dataset;
      if (action === 'cancel') onCancel();
      if (action === 'previous') navigate(active - 1);
      if (action === 'save') save();
      if (selectedStep !== undefined) navigate(Number(selectedStep));
      if (groupName) {
        data[groupName] = blank[groupName];
        const group = form.querySelectorAll(`input[name="${groupName}"]`);
        group.forEach(input => { input.checked = false; });
        button.hidden = true;
        group[0]?.focus({ preventScroll: true });
        if (groupName === 'pregnancy') updateAlert(form);
      }
    });
    if (focus) root.querySelector('#ci-step-heading').focus({ preventScroll: true });
  }

  function update(control, form) {
    const { name, value, type } = control;
    if (!(name in blank)) return;
    if (type === 'checkbox') {
      data[name] = Array.from(form.querySelectorAll(`input[name="${name}"]:checked`), input => input.value);
    } else if (type === 'number' || name === 'stress') {
      data[name] = value === '' ? null : Number(value);
    } else {
      data[name] = value || (blank[name] === null ? null : '');
    }
    if (name === 'symptoms') {
      const show = data.symptoms.includes('hirsutism');
      const areaGroup = form.querySelector('#ci-hair-areas');
      areaGroup.hidden = !show;
      if (!show) {
        data.hairAreas = [];
        areaGroup.querySelectorAll(':checked').forEach(input => { input.checked = false; });
      }
    }
    if (type === 'radio') form.querySelector(`[data-ci-clear="${name}"]`).hidden = false;
    if (['redFlags', 'symptoms', 'pregnancy'].includes(name)) updateAlert(form);
    const bmi = form.querySelector('#ci-bmi');
    if (bmi && ['height', 'weight'].includes(name)) bmi.textContent = bmiInfo(data);
  }

  function updateAlert(form) {
    const alert = form.querySelector('#ci-alert');
    const message = alertMessage(data);
    if (alert.dataset.message !== message) {
      alert.innerHTML = message;
      alert.dataset.message = message;
    }
  }

  function validate() {
    const form = root.querySelector('.ci-form');
    const currentError = form.querySelector('#ci-error');
    currentError.hidden = true;
    const period = form.elements.namedItem('previousPeriodDate');
    if (period) period.setCustomValidity('');
    if (period && data.previousPeriodDate && data.periodDate && data.previousPeriodDate >= data.periodDate) {
      period.setCustomValidity('Enter a date before the most recent period start.');
    }
    const date = form.elements.namedItem('date');
    if (date) {
      date.setCustomValidity('');
      if (data.date && [data.periodDate, data.previousPeriodDate].some(value => value && value > data.date)) {
        date.setCustomValidity('Choose a check-in date on or after your recorded period starts.');
      }
    }
    return form.reportValidity();
  }

  function navigate(next) {
    if (next === active || !validate()) return;
    urgencyOpen = root.querySelector('.ci-urgency').open;
    active = next;
    render(true);
    root.querySelector('.ci-heading').scrollIntoView({ block: 'start' });
  }

  function save() {
    if (!validate()) return;
    const hasInput = Object.entries(data).some(([name, value]) =>
      name !== 'date' && Object.hasOwn(blank, name) && hasValue(value)
    );
    if (!hasInput) {
      const error = root.querySelector('#ci-error');
      error.textContent = 'Add at least one detail before saving your check-in.';
      error.hidden = false;
      return;
    }
    onSave({ ...data, date: data.date || latestDate, notes: data.notes.trim(), exerciseType: data.exerciseType.trim() });
  }

  render();
}
