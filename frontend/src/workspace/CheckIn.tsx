import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Icon, type IconName } from '../components/Icon';
import { calculateBmi, getGuidance } from '../lib/guidance';
import { today as todayKey } from '../lib/dates';
import type { Entry } from '../lib/types';
import { useWorkspace } from './WorkspaceContext';

const steps: { id: string; title: string; detail: string; heading: string; intro: string; icon: IconName }[] = [
  { id: 'daily', title: 'Daily wellbeing', detail: 'Sleep, stress and hydration', heading: 'How are you feeling?', intro: 'Start with what you noticed today. A few details are enough to begin.', icon: 'sun' },
  { id: 'cycle', title: 'Cycle & symptoms', detail: 'Dates and physical changes', heading: 'What have you noticed?', intro: 'Record your cycle and any changes in your body. Choose everything that applies.', icon: 'calendar' },
  { id: 'lifestyle', title: 'Movement & food', detail: 'Activity, BMI and preferences', heading: 'What fits your routine?', intro: 'Tell us what movement and meals look like for you, so your guidance feels practical.', icon: 'leaf' },
];

type Data = Required<Omit<Entry, 'date'>> & { date: string };

const blank: Data = {
  date: '', age: null, stress: null, sleep: null, sleepQuality: null, water: null,
  steps: null, activity: null, exerciseType: '', exerciseMinutes: null, weight: null,
  height: null, cycleRegularity: null, periodDate: null, previousPeriodDate: null,
  periodLength: null, symptoms: [], hairAreas: [], redFlags: [], pregnancy: null,
  diet: null, foodPreferences: [], notes: '',
};

type Option = [string, string, string?];
const symptomOptions: Option[] = [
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

function hasValue(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'string') return value.trim() !== '';
  return value !== null && value !== undefined;
}

type Setter = <K extends keyof Data>(name: K, value: Data[K]) => void;
type FieldProps = {
  data: Data; set: Setter; name: keyof Data; label: string; type?: 'number' | 'date'; unit?: string;
  min?: number | string; max?: number | string; step?: number | string; placeholder?: string; help?: string; readOnly?: boolean;
};

function Field({ data, set, name, label, type = 'number', unit, min, max, step, placeholder, help, readOnly = false }: FieldProps) {
  const describedBy = help ? `field-${name}-help` : undefined;
  const common = {
    id: `field-${name}`, name, 'aria-describedby': describedBy, readOnly, min, max, step, placeholder,
    className: unit ? 'ci-unit-input' : undefined,
  };
  return (
    <div className="ci-field">
      <label htmlFor={`field-${name}`}>{label}</label>
      <div className="ci-field-control">
        {type === 'number' ? (
          // Number inputs keep their own text while typing (for example "7."), and report the parsed value.
          <input {...common} type="number" defaultValue={(data[name] as number | null) ?? ''}
            onChange={event => set(name, (event.target.value === '' ? null : Number(event.target.value)) as never)} />
        ) : (
          <input {...common} type="date" value={(data[name] as string | null) ?? ''}
            onChange={event => set(name, (event.target.value || (blank[name] === null ? null : '')) as never)} />
        )}
        {unit && <span className="ci-unit" aria-hidden="true">{unit}</span>}
      </div>
      {help && <span id={`field-${name}-help`} className="ci-field-help">{help}</span>}
    </div>
  );
}

type ChoicesProps = { data: Data; set: Setter; name: keyof Data; title: string; options: Option[]; multi?: boolean; className?: string; help?: string; numeric?: boolean };

function Choices({ data, set, name, title, options, multi = false, className = '', help = '', numeric = false }: ChoicesProps) {
  const group = useRef<HTMLDivElement>(null);
  const current = data[name];
  return (
    <fieldset className={`ci-choices ${className}`}>
      <legend>{title}</legend>
      {help && <p className="ci-field-help">{help}</p>}
      <div className="ci-chip-list" ref={group}>
        {options.map(([value, label, detail]) => {
          const checked = multi ? (current as string[]).includes(value) : String(current) === value;
          return (
            <label key={value} className="ci-chip">
              <input type={multi ? 'checkbox' : 'radio'} name={name} value={value} checked={checked}
                onChange={event => {
                  if (multi) {
                    const list = current as string[];
                    set(name, (event.target.checked ? [...list, value] : list.filter(item => item !== value)) as never);
                  } else {
                    set(name, (numeric ? Number(value) : value) as never);
                  }
                }} />
              <span className="ci-chip-content">{label}{detail && <small>{detail}</small>}</span>
            </label>
          );
        })}
        {!multi && (
          <button type="button" className="ci-clear-choice" aria-label={`Clear selection for ${title}`} hidden={!hasValue(current)}
            onClick={() => { set(name, blank[name] as never); group.current?.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true }); }}>Clear</button>
        )}
      </div>
    </fieldset>
  );
}

function Panel({ eyebrow, heading, icon, children }: { eyebrow: string; heading: string; icon: IconName; children: React.ReactNode }) {
  return (
    <section className="ci-panel">
      <div className="ci-panel-header">
        <span className="ci-panel-icon" aria-hidden="true"><Icon name={icon} size={19} strokeWidth={1.6} /></span>
        <div><div className="ci-eyebrow">{eyebrow}</div><h3>{heading}</h3></div>
      </div>
      {children}
    </section>
  );
}

function bmiInfo(data: Data): string {
  if (data.age !== null && data.age < 20) return 'For people under 20, clinicians interpret BMI using age- and sex-specific growth charts.';
  const bmi = calculateBmi(data.weight, data.height, data.age);
  if (bmi === null) return 'Enter your height and weight to calculate your adult BMI.';
  return `Estimated BMI ${bmi.toFixed(1)} kg/m². BMI is one measure of body size.`;
}

export function CheckIn({ section = 'daily', date }: { section?: string; date?: string }) {
  const { personalEntries, saveCheckin, go } = useWorkspace();
  const latestDate = todayKey();
  const chosenDate = date || latestDate;
  const lockDate = personalEntries.some(entry => entry.date === chosenDate);
  const { syncActive } = useWorkspace();
  const storageLabel = syncActive ? 'This check-in will be saved to your server database.' : 'Your check-ins are stored in this browser.';

  const [data, setData] = useState<Data>(() => {
    const existing = personalEntries.find(item => item.date === chosenDate);
    let entry: Partial<Entry> = existing ? { ...existing } : { date: chosenDate };
    if (!existing) {
      const previous = [...personalEntries].filter(item => item.date <= chosenDate).sort((a, b) => b.date.localeCompare(a.date))[0];
      if (previous) {
        for (const key of ['age', 'height', 'weight', 'diet', 'foodPreferences', 'cycleRegularity', 'periodDate', 'previousPeriodDate', 'periodLength'] as const) {
          if (previous[key] !== undefined) entry = { ...entry, [key]: previous[key] };
        }
      }
    }
    const merged = { ...blank, ...entry, date: entry.date || latestDate } as Data;
    for (const name of ['symptoms', 'hairAreas', 'redFlags', 'foodPreferences'] as const) {
      merged[name] = Array.isArray(merged[name]) ? [...merged[name]] : [];
    }
    return merged;
  });
  const initialStep = steps.findIndex(step => step.id === section);
  const [active, setActive] = useState(initialStep < 0 ? 0 : initialStep);
  const [urgencyOpen, setUrgencyOpen] = useState(data.redFlags.length > 0);
  const [error, setError] = useState('');
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLDivElement>(null);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (!moved.current) return;
    stepHeading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'start' });
  }, [active]);

  const set: Setter = (name, value) => {
    setData(current => {
      const next = { ...current, [name]: value };
      if (name === 'symptoms' && !(value as string[]).includes('hirsutism')) next.hairAreas = [];
      return next;
    });
  };

  function validate(): boolean {
    const element = form.current;
    if (!element) return false;
    setError('');
    const period = element.elements.namedItem('previousPeriodDate') as HTMLInputElement | null;
    if (period) {
      period.setCustomValidity('');
      if (data.previousPeriodDate && data.periodDate && data.previousPeriodDate >= data.periodDate) {
        period.setCustomValidity('Enter a date before the most recent period start.');
      }
    }
    const dateInput = element.elements.namedItem('date') as HTMLInputElement | null;
    if (dateInput) {
      dateInput.setCustomValidity('');
      if (data.date && [data.periodDate, data.previousPeriodDate].some(value => value && value > data.date)) {
        dateInput.setCustomValidity('Choose a check-in date on or after your recorded period starts.');
      }
    }
    return element.reportValidity();
  }

  function navigate(next: number) {
    if (next === active || !validate()) return;
    moved.current = true;
    setActive(next);
  }

  function save() {
    if (!validate()) return;
    const hasInput = Object.entries(data).some(([name, value]) => name !== 'date' && Object.hasOwn(blank, name) && hasValue(value));
    if (!hasInput) {
      setError('Add at least one detail before saving your check-in.');
      return;
    }
    saveCheckin({ ...data, date: data.date || latestDate, notes: data.notes.trim(), exerciseType: data.exerciseType.trim() });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (active < steps.length - 1) navigate(active + 1);
    else save();
  }

  const guidance = getGuidance(data);
  const current = steps[active];
  const props = { data, set };

  return (
    <article className="ci-page">
      <div className="ci-heading" ref={heading}>
        <button type="button" className="ci-back-link" onClick={() => go('overview')}><Icon name="back" size={15} strokeWidth={1.6} /> Back to overview</button>
        <h1 tabIndex={-1}>Your check-in</h1>
        <p>Log what feels relevant today. Every question is optional.</p>
      </div>
      <div className="ci-layout">
        <aside className="ci-aside">
          <nav className="ci-step-nav" aria-label="Check-in steps">
            {steps.map((step, index) => (
              <button key={step.id} type="button" className={`ci-step-button${active === index ? ' is-active' : ''}`} aria-current={active === index ? 'step' : undefined} onClick={() => navigate(index)}>
                <span className="ci-step-icon"><Icon name={step.icon} size={18} strokeWidth={1.6} /></span>
                <span className="ci-step-label"><strong>{step.title}</strong><small>{step.detail}</small></span>
                {active === index && <span className="ci-step-dot" aria-hidden="true" />}
              </button>
            ))}
          </nav>
          <div className="ci-privacy"><Icon name="lock" size={16} strokeWidth={1.6} /><div><strong>Check-in storage</strong><p>{storageLabel}</p></div></div>
        </aside>
        <form className="ci-form" noValidate ref={form} onSubmit={submit}>
          <details className="ci-urgency" open={urgencyOpen} onToggle={event => setUrgencyOpen((event.target as HTMLDetailsElement).open)}>
            <summary>
              <span className="ci-urgency-icon"><Icon name="warning" size={18} strokeWidth={1.6} /></span>
              <span><strong>Check for symptoms that need medical care</strong><small>See what needs attention, even if you skip the rest.</small></span>
              <span className="ci-chevron" aria-hidden="true">⌄</span>
            </summary>
            <fieldset className="ci-flag-list">
              <legend className="ci-visually-hidden">Symptoms needing medical attention</legend>
              {flags.map(flag => (
                <label key={flag.id} className="ci-flag">
                  <input name="redFlags" type="checkbox" value={flag.id} checked={data.redFlags.includes(flag.id)}
                    onChange={event => set('redFlags', event.target.checked ? [...data.redFlags, flag.id] : data.redFlags.filter(item => item !== flag.id))} />
                  <span><strong>{flag.title}</strong>{flag.detail && <small>{flag.detail}</small>}</span>
                </label>
              ))}
            </fieldset>
          </details>
          <div id="ci-alert" className="ci-live-alert" aria-live="assertive" aria-atomic="true">
            {guidance.level === 'urgent' && (
              <div className="ci-urgent-message"><strong>{guidance.title}</strong><p>{guidance.description}</p>
                <button type="button" onClick={save}>Save & view care guidance</button></div>
            )}
          </div>
          <header className="ci-section-heading">
            <div className="ci-eyebrow">Step {active + 1} of {steps.length}</div>
            <div className="ci-progress" role="progressbar" aria-label="Check-in progress" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={active + 1}>
              {steps.map((step, index) => <span key={step.id} className={index <= active ? 'is-done' : undefined} />)}
            </div>
            <h2 id="ci-step-heading" tabIndex={-1} ref={stepHeading}>{current.heading}</h2>
            <p>{current.intro}</p>
          </header>

          {active === 0 && (
            <Panel eyebrow="Daily wellbeing" heading="Your day at a glance" icon="sun">
              <div className="ci-fields">
                <Field {...props} name="date" label="Check-in date" type="date" max={latestDate} readOnly={lockDate} />
                <Field {...props} name="age" label="Age in years" min={8} max={120} step={1} placeholder="e.g. 28" help="Age helps us interpret cycle patterns and BMI." />
              </div>
              <Choices {...props} name="stress" title="How stressed did you feel?" numeric className="ci-stress"
                options={[['1', '1', 'Very low'], ['2', '2', 'Low'], ['3', '3', 'Moderate'], ['4', '4', 'High'], ['5', '5', 'Very high']]} />
              <div className="ci-fields">
                <Field {...props} name="sleep" label="Sleep last night in hours" unit="hrs" min={0} max={24} step="any" placeholder="e.g. 7.5" />
                <Field {...props} name="water" label="Water today in liters" unit="L" min={0} max={15} step="any" placeholder="e.g. 1.5" help="One standard 250 mL cup equals 0.25 L." />
              </div>
              <Choices {...props} name="sleepQuality" title="How was your sleep?" options={[['poor', 'Poor'], ['fair', 'Fair'], ['good', 'Good'], ['great', 'Great']]} />
              <div className="ci-field">
                <label htmlFor="field-notes">Anything else you’d like to note?</label>
                <textarea id="field-notes" name="notes" rows={3} maxLength={600} placeholder="How you felt, what helped or anything you want to remember"
                  value={data.notes} onChange={event => set('notes', event.target.value)} />
              </div>
            </Panel>
          )}

          {active === 1 && (
            <>
              <Panel eyebrow="Cycle history" heading="Your period" icon="calendar">
                <div className="ci-fields">
                  <Field {...props} name="periodDate" label="Most recent period start" type="date" max={data.date || latestDate} />
                  <Field {...props} name="previousPeriodDate" label="Previous period start" type="date" max={data.date || latestDate} />
                  <Field {...props} name="periodLength" label="Most recent period length in days" unit="days" min={1} max={90} step={1} placeholder="e.g. 5" />
                </div>
                <Choices {...props} name="cycleRegularity" title="Are your cycles usually regular?" options={[['regular', 'Regular'], ['irregular', 'Irregular'], ['unsure', 'Unsure']]} />
                <Choices {...props} name="pregnancy" title="Is there a chance you’re pregnant?" options={[['no', 'No'], ['yes', 'Yes or positive test'], ['unsure', 'Unsure']]} />
              </Panel>
              <Panel eyebrow="Symptoms" heading="Changes you’ve noticed" icon="sun">
                <Choices {...props} name="symptoms" title="Symptoms to log" options={symptomOptions} multi className="ci-symptoms" />
                <div id="ci-hair-areas" hidden={!data.symptoms.includes('hirsutism')}>
                  <Choices {...props} name="hairAreas" title="Where have you noticed coarse or excess hair?" multi
                    help="These areas can help you describe possible hirsutism to a clinician."
                    options={[['face', 'Face or upper lip'], ['chin', 'Chin'], ['lower-belly', 'Lower belly'], ['chest', 'Chest'], ['back', 'Back'], ['other', 'Other area']]} />
                </div>
              </Panel>
            </>
          )}

          {active === 2 && (
            <>
              <Panel eyebrow="Movement" heading="Your activity" icon="sun">
                <Choices {...props} name="activity" title="How active were you today?" options={[['low', 'Mostly sitting'], ['moderate', 'Some movement'], ['high', 'Very active']]} />
                <div className="ci-fields">
                  <Field {...props} name="steps" label="Steps today" min={0} max={150000} step={1} placeholder="e.g. 6000" />
                  <Field {...props} name="exerciseMinutes" label="Exercise time in minutes" unit="min" min={0} max={1440} step={1} placeholder="e.g. 25" />
                  <div className="ci-field">
                    <label htmlFor="field-exerciseType">Exercise type</label>
                    <input id="field-exerciseType" name="exerciseType" type="text" list="ci-exercise-types" maxLength={80} value={data.exerciseType}
                      placeholder="e.g. Walking, yoga, strength" onChange={event => set('exerciseType', event.target.value)} />
                    <datalist id="ci-exercise-types">{['Walking', 'Yoga', 'Running', 'Cycling', 'Strength training', 'Swimming', 'Dance', 'Other'].map(item => <option key={item}>{item}</option>)}</datalist>
                  </div>
                </div>
              </Panel>
              <Panel eyebrow="Body measurements" heading="Height and weight" icon="sun">
                <div className="ci-fields">
                  <Field {...props} name="height" label="Height in centimeters" unit="cm" min={70} max={265} step="any" placeholder="e.g. 164" />
                  <Field {...props} name="weight" label="Weight in kilograms" unit="kg" min={15} max={500} step="any" placeholder="e.g. 58" />
                </div>
                <p className="ci-bmi" id="ci-bmi" aria-live="polite">{bmiInfo(data)}</p>
              </Panel>
              <Panel eyebrow="Food preferences" heading="Meals you enjoy" icon="leaf">
                <Choices {...props} name="diet" title="What do you usually eat?" options={[['vegetarian', 'Vegetarian'], ['vegan', 'Vegan'], ['eggetarian', 'Vegetarian + eggs'], ['non-vegetarian', 'Eat meat or fish']]} />
                <Choices {...props} name="foodPreferences" title="What would make meal ideas work better for you?" multi options={[
                  ['high-protein', 'Higher protein'], ['quick-meals', 'Quick to make'], ['budget-friendly', 'Budget friendly'],
                  ['north-indian', 'North Indian'], ['south-indian', 'South Indian'], ['dairy-free', 'Dairy free'], ['gluten-free', 'Gluten free'],
                ]} />
              </Panel>
            </>
          )}

          <p className="ci-error" id="ci-error" role="alert" hidden={!error}>{error}</p>
          <div className="ci-actions">
            {active === 0
              ? <button className="ci-button ci-button-quiet" type="button" onClick={() => go('overview')}>Cancel</button>
              : <button className="ci-button ci-button-quiet" type="button" onClick={() => navigate(active - 1)}><Icon name="back" size={16} strokeWidth={1.6} /> Previous</button>}
            <div className="ci-actions-right">
              {active < steps.length - 1 && <button className="ci-button ci-button-quiet" type="button" onClick={save}>Save & view guidance</button>}
              <button className="ci-button ci-button-primary" type="submit">{active < steps.length - 1 ? 'Continue' : 'Save & view guidance'} <Icon name="arrow-right" size={16} strokeWidth={1.6} /></button>
            </div>
          </div>
        </form>
      </div>
    </article>
  );
}
