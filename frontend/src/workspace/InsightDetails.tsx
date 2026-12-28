// The Overview's numbers in more detail: the last 7 days, the cycle, weight and symptoms. Everything comes from the logs.
import type { ReactNode } from 'react';
import { Icon, type IconName } from '../components/Icon';
import { monotonePath, runs, type XY } from '../lib/chart';
import { daysBetween, readable, today } from '../lib/dates';
import { calculateBmi } from '../lib/guidance';
import {
  SYMPTOMS, bleedingDays, cycleDay, cycleLengths, dayWindow, habitSummary, movementUnit, periodStarts, seriesFor, sleepLabel,
  symptomDays, weightChange, type Metric, type MovementUnit,
} from '../lib/overview';
import { PREDICTION_NOTE, predictPeriod } from '../lib/prediction';
import { formatMetric, glassCount } from '../lib/takeaway';
import type { Entry } from '../lib/types';
import { NextPeriod } from './Overview';

const HABITS: { metric: Metric; title: string; icon: IconName; goal: string; high: string; low: string }[] = [
  { metric: 'sleep', title: 'Sleep', icon: 'moon', goal: '7 hours or more', high: 'Longest night', low: 'Shortest night' },
  { metric: 'water', title: 'Water', icon: 'droplet', goal: '8 glasses or more', high: 'Most in a day', low: 'Least in a day' },
  { metric: 'movement', title: 'Movement', icon: 'walk', goal: '30 minutes or more', high: 'Most in a day', low: 'Least in a day' },
  { metric: 'stress', title: 'Stress', icon: 'stress', goal: '3 of 5 or lower', high: 'Highest', low: 'Lowest' },
];

const round = (value: number) => Number(value.toFixed(1));

function amount(metric: Metric, unit: MovementUnit, value: number): string {
  if (metric === 'sleep') return sleepLabel(value);
  if (metric === 'water') return glassCount(value);
  return metric === 'stress' ? `${round(value)} of 5` : formatMetric(metric, unit, value);
}

function Line({ values }: { values: (number | null)[] }) {
  const known = values.filter(value => value !== null);
  const [low, high] = [Math.min(...known), Math.max(...known)];
  const point = (index: number, value: number): XY => [4 + index * 19, high === low ? 18 : 32 - (value - low) / (high - low) * 28];
  return (
    <svg className="detail-line" viewBox="0 0 122 36" aria-hidden="true">
      {runs(values.map(value => ({ value }))).map(run => run.length > 1
        ? <path key={run[0].index} d={monotonePath(run.map(item => point(item.index, item.value)))} />
        : <circle key={run[0].index} cx={point(run[0].index, run[0].value)[0]} cy={point(run[0].index, run[0].value)[1]} r="2.6" />)}
    </svg>
  );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return <div><dt>{name}</dt><dd>{children}</dd></div>;
}

function HabitCard({ habit, records, days, unit }: { habit: (typeof HABITS)[number]; records: Entry[]; days: string[]; unit: MovementUnit }) {
  const { metric, title, icon } = habit;
  const summary = habitSummary(records, days, metric, unit);
  const on = (day: string) => readable(day, { weekday: 'short', day: 'numeric' });
  const show = (value: number) => amount(metric, unit, value);
  return (
    <article className={`glass panel detail-card tone-${metric}`}>
      <h3><span className="icon-tile"><Icon name={icon} size={21} /></span> {title}</h3>
      {summary ? (
        <>
          <div className="detail-average"><p><strong>{show(summary.average)}</strong><small>average a day</small></p><Line values={seriesFor(records, days, metric, unit)} /></div>
          <p className="detail-change">{summary.change === null ? 'Nothing logged the week before to compare with.'
            : show(Math.abs(summary.change)) === show(0) ? 'About the same as the week before.'
              : <><Icon name={summary.change > 0 ? 'trend-up' : 'trend-down'} size={16} /> {show(Math.abs(summary.change)).replace(' of 5', '')} {summary.change > 0 ? 'more' : 'less'} than the week before</>}</p>
          <dl className="detail-facts">
            {summary.onGoal !== null && <Fact name={habit.goal}>{summary.onGoal} of {summary.logged} days</Fact>}
            <Fact name={habit.high}>{show(summary.high.value)}, {on(summary.high.day)}</Fact>
            <Fact name={habit.low}>{show(summary.low.value)}, {on(summary.low.day)}</Fact>
          </dl>
        </>
      ) : <p className="detail-empty">Nothing logged in these 7 days.</p>}
    </article>
  );
}

export function HabitDetails({ records }: { records: Entry[] }) {
  const days = dayWindow(records);
  const unit = movementUnit(records[0]);
  if (HABITS.every(({ metric }) => !habitSummary(records, days, metric, unit))) return null;
  return (
    <section className="aara-ins-section" aria-labelledby="ins-habits-title">
      <div><h2 id="ins-habits-title" className="section-title">Your last 7 days</h2><p className="section-intro">{readable(days[0])} to {readable(days.at(-1))}, compared with the 7 days before.</p></div>
      <div className="detail-grid">{HABITS.map(habit => <HabitCard key={habit.metric} habit={habit} records={records} days={days} unit={unit} />)}</div>
    </section>
  );
}

// Cycle facts, and the last few logged period starts on a line with the days between them.
export function CycleDetails({ records }: { records: Entry[] }) {
  const starts = periodStarts(records).filter(start => start <= today());
  if (!starts.length) return null;
  const shown = starts.slice(-3);
  const lengths = cycleLengths(records);
  const bleeding = bleedingDays(records);
  return (
    <section className="aara-ins-section" aria-labelledby="ins-cycle-title">
      <div><h2 id="ins-cycle-title" className="section-title">Your cycle so far</h2><p className="section-intro">Days from one period start to the next, as you logged them.</p></div>
      <div className="glass panel">
        <dl className="ov-cycle-facts cycle-facts">
          <Fact name="Cycle day">{cycleDay({ date: today(), periodDate: starts.at(-1) })}</Fact>
          <Fact name="Usual cycle length">{lengths ? `${lengths.average} days` : '—'}<small>{!lengths ? 'Log two period starts to see it' : lengths.count > 1 ? `${lengths.low}–${lengths.high} days over ${lengths.count} cycles` : 'From one cycle so far'}</small></Fact>
          <Fact name="Usual period length">{bleeding ? `${bleeding.average} ${bleeding.average === 1 ? 'day' : 'days'}` : '—'}<small>{bleeding ? `From ${bleeding.count} ${bleeding.count === 1 ? 'period' : 'periods'}` : 'Log how long a period lasts to see it'}</small></Fact>
          <NextPeriod prediction={predictPeriod(records)} />
        </dl>
        <ol className="ins-timeline">
          {shown.map((start, index) => (
            <li key={start}>
              {index > 0 && <span className="ins-timeline-gap">{daysBetween(shown[index - 1], start)} days</span>}
              <span className="ins-timeline-dot" aria-hidden="true" />
              <strong>{readable(start)}</strong><small>Period started</small>
            </li>
          ))}
          <li className="is-today"><span className="ins-timeline-dot" aria-hidden="true" /><strong>Today</strong><small>Day {daysBetween(shown.at(-1)!, today()) + 1}</small></li>
        </ol>
        <p className="estimate-note"><Icon name="info" size={17} /> {PREDICTION_NOTE}</p>
      </div>
    </section>
  );
}

export function BodyDetails({ records }: { records: Entry[] }) {
  const weight = weightChange(records);
  const height = records.find(entry => entry.height)?.height;
  const bmi = calculateBmi(weight?.latest, height, records.find(entry => entry.age)?.age);
  const symptoms = symptomDays(records).slice(0, 5);
  if (!weight && !symptoms.length) return null;
  return (
    <section className="aara-ins-section" aria-labelledby="ins-body-title">
      <div><h2 id="ins-body-title" className="section-title">Body and symptoms</h2><p className="section-intro">From the last 28 days.</p></div>
      <div className="detail-grid detail-grid--two">
        {weight && (
          <article className="glass panel detail-card tone-weight">
            <h3><span className="icon-tile"><Icon name="activity" size={21} /></span> Weight</h3>
            <div className="detail-average"><p><strong>{round(weight.latest)} kg</strong><small>logged on {readable(weight.day)}</small></p></div>
            <dl className="detail-facts">
              <Fact name="Change">{weight.change === null ? 'Log it on another day to compare' : `${weight.change === 0 ? 'No change' : `${round(Math.abs(weight.change))} kg ${weight.change > 0 ? 'more' : 'less'}`} since ${readable(weight.since)}`}</Fact>
              {bmi !== null && <Fact name="BMI">{bmi.toFixed(1)} kg/m²</Fact>}
            </dl>
          </article>
        )}
        <article className="glass panel detail-card">
          <h3><span className="icon-tile"><Icon name="heart" size={21} /></span> Most frequent symptoms</h3>
          {symptoms.length ? (
            <ul className="detail-symptoms">{symptoms.map(({ symptom, days }) => (
              <li key={symptom}><span>{SYMPTOMS.find(([id]) => id === symptom)?.[1] ?? symptom}</span><strong>{days} {days === 1 ? 'day' : 'days'}</strong>
                <svg viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="6" /><rect className="is-count" width={days / symptoms[0].days * 100} height="6" /></svg></li>
            ))}</ul>
          ) : <p className="detail-empty">No symptoms logged.</p>}
        </article>
      </div>
    </section>
  );
}
