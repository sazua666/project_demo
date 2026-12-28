// The onboarding questions, shared by Onboarding (one group per step) and the profile page (all of them).
import type { ReactNode } from 'react';
import { today } from '../lib/dates';
import { OPTIONS, change, foodOptions, genderOptions, type Answers, type Option } from '../lib/profile';

type Props = { answers: Answers; onChange: (answers: Answers) => void };
type ChipName = keyof typeof OPTIONS;

function Chips({ answers, onChange, name, title, options, help }: Props & { name: ChipName; title: string; options: readonly Option[]; help?: string }) {
  const current = answers[name];
  const multi = Array.isArray(current);
  function pick(value: string, checked: boolean) {
    const next = multi ? (checked ? [...current, value] : current.filter(item => item !== value)) : value;
    onChange(change(answers, name, next as Answers[typeof name]));
  }
  return (
    <fieldset className="ci-choices" aria-describedby={help ? `profile-${name}-help` : undefined}>
      <legend>{title}</legend>
      {help && <p className="ci-field-help" id={`profile-${name}-help`}>{help}</p>}
      <div className="ci-chip-list">
        {options.map(([value, label]) => (
          <label key={value} className="chip">
            <input className="sr-only" type={multi ? 'checkbox' : 'radio'} name={name} value={value} required={!multi}
              checked={multi ? current.includes(value) : current === value} onChange={event => pick(value, event.target.checked)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Field({ name, label, help, children }: { name: string; label: string; help?: string; children: ReactNode }) {
  return (
    <div className="ci-field">
      <label htmlFor={`profile-${name}`}>{label}</label>
      <div className="ci-field-control">{children}</div>
      {help && <span className="ci-field-help" id={`profile-${name}-help`}>{help}</span>}
    </div>
  );
}

export function AboutFields(props: Props) {
  const { answers, onChange } = props;
  const day = today();
  return (
    <>
      <Chips {...props} name="track" title="What would you like support with?" options={OPTIONS.track}
        help="This decides which questions we ask and what Ask Petal covers. You can change it later." />
      <div className="ci-fields">
        <Field name="date_of_birth" label="Date of birth">
          <input id="profile-date_of_birth" name="date_of_birth" type="date" autoComplete="bday" required min={`${Number(day.slice(0, 4)) - 120}${day.slice(4)}`} max={day}
            value={answers.date_of_birth} onChange={event => onChange(change(answers, 'date_of_birth', event.target.value))} />
        </Field>
        <Field name="height_cm" label="Height in centimeters">
          <input id="profile-height_cm" name="height_cm" className="ci-unit-input" type="number" inputMode="decimal" required min={50} max={275} step="any" placeholder="e.g. 164"
            value={answers.height_cm} onChange={event => onChange(change(answers, 'height_cm', event.target.value))} />
          <span className="ci-unit" aria-hidden="true">cm</span>
        </Field>
      </div>
      <Chips {...props} name="gender" title="Gender" options={genderOptions(answers.track)} />
    </>
  );
}

export function HealthFields(props: Props) {
  const { answers, onChange } = props;
  if (answers.track === 'general') return <Chips {...props} name="goal" title="What is your main goal?" options={OPTIONS.goal} />;
  return (
    <>
      <Chips {...props} name="diagnosis" title="Have you been diagnosed with PCOS/PMOS?" options={OPTIONS.diagnosis} />
      <Chips {...props} name="cycle_pattern" title="How are your cycles usually?" options={OPTIONS.cycle_pattern} />
      <div className="ci-fields">
        <Field name="last_period" label="Last period start (optional)">
          <input id="profile-last_period" name="last_period" type="date" min={answers.date_of_birth || undefined} max={today()}
            value={answers.last_period} onChange={event => onChange(change(answers, 'last_period', event.target.value))} />
        </Field>
      </div>
      <Chips {...props} name="symptoms" title="Symptoms you often notice (optional)" options={OPTIONS.symptoms} help="Choose everything that applies." />
    </>
  );
}

export function FoodFields(props: Props) {
  const { answers, onChange } = props;
  return (
    <>
      <Chips {...props} name="diet" title="What do you usually eat?" options={OPTIONS.diet} />
      {answers.diet && <Chips {...props} name="food_preferences" title="Foods you enjoy (optional)" options={foodOptions(answers.diet)} help="Choose everything that applies." />}
      <Field name="allergies" label="Food allergies (optional)" help="For example: peanuts, milk. Leave this blank if you have none.">
        <input id="profile-allergies" name="allergies" type="text" maxLength={240} aria-describedby="profile-allergies-help"
          value={answers.allergies} onChange={event => onChange(change(answers, 'allergies', event.target.value))} />
      </Field>
      <Chips {...props} name="activity" title="How active are you on most days?" options={OPTIONS.activity} />
    </>
  );
}
