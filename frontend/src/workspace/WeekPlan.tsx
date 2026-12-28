// The account's plan for the whole week, one day at a time. The server works it out (docs/plan_rules.md).
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Icon } from '../components/Icon';
import type { PlannedSession } from '../lib/api';
import { readable, today } from '../lib/dates';
import { signInLink } from '../community/shared';
import { Segmented } from './ui/Segmented';
import { EmptyState } from './ui/States';
import type { Plan } from './usePlan';
import { useWorkspace } from './WorkspaceContext';

const MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snack', 'Snack']] as const;
const sessionNames: Record<string, string> = { walking: 'Brisk walk', cycling: 'Cycling', dance: 'Dancing', swimming: 'Swimming', strength: 'Strength at home' };
const sessionText = ({ activity, minutes, intensity }: PlannedSession) => `${sessionNames[activity] ?? activity}, ${minutes} min, ${intensity}`;
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

function WeekDays({ account, onOther }: { account: Plan; onOther: () => void }) {
  const { week, plan, me, error } = account;
  const [chosen, setChosen] = useState(today());
  if (week?.status !== 'ok') return null;
  const day = week.exercise.days.find(item => item.date === chosen) ?? week.exercise.days[0];
  const food = week.meals.find(item => item.date === day.date);
  const easier = day.date === today() && plan?.movement.easy;
  return (
    <div className="glass panel">
      <div className="panel-head">
        <Segmented label="Choose a day" options={week.exercise.days.map(item => [item.date, readable(item.date, { weekday: 'short', day: 'numeric' })] as const)} value={day.date} onChange={setChosen} />
        <p className="week-aim">Daily aim: about <strong>{number.format(week.targets.kcal)} kcal</strong></p>
      </div>
      {food && (
        <>
          <div className="week-meals" aria-live="polite">{MEALS.map(([key, name]) => (
            <section key={key} className="week-meal" aria-label={name}>
              <h3>{name}</h3>
              <ul>{food.meals[key].map(item => <li key={item.food_id}><span>{item.name}</span><small>{item.grams} g · {item.kcal} kcal</small></li>)}</ul>
            </section>
          ))}</div>
          <p className="week-totals"><strong>Day’s total: {number.format(food.totals.kcal)} kcal</strong>
            <span>Protein {number.format(food.totals.protein_g)} g</span><span>Carbs {number.format(food.totals.carbs_g)} g</span><span>Fat {number.format(food.totals.fat_g)} g</span></p>
        </>
      )}
      <div className="week-move">
        <h3><Icon name="walk" size={20} /> Exercise</h3>
        <p>{day.sessions.length ? `${day.sessions.map(sessionText).join('; ')}.` : 'Rest day. An easy walk or some stretching is enough.'}{easier && ' Today is swapped for the gentler movement above, because of your check-in.'}</p>
      </div>
      <div className="week-foot">
        {food && <button type="button" className="button button-outline" onClick={onOther}><Icon name="cycle" size={17} /> Show other meals</button>}
        <p>These meals come from a different food list than the recipes, so you can swap one for the other.{me?.profile?.allergies && ' Check the ingredients against your allergies.'}</p>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <details className="week-why">
        <summary>Why this plan</summary>
        <ul>{[...week.why, ...week.warnings].map(line => <li key={line}>{line}</li>)}</ul>
      </details>
    </div>
  );
}

// The plan, or the one thing that is missing before there can be one.
function Body({ account, onOther }: { account: Plan; onOther: () => void }) {
  const { go, openCheckin } = useWorkspace();
  const navigate = useNavigate();
  const { signedIn, week, plan } = account;
  if (!signedIn) return <div className="glass"><EmptyState icon="calendar" title="A plan for the whole week" action="Sign in" onAction={() => navigate(signInLink('/dashboard/insights'))}>Sign in to get seven days of meals and exercise worked out from your profile.</EmptyState></div>;
  if (plan?.movement.paused) return <div className="glass"><EmptyState icon="heart" title="Paused for now">Calorie and exercise targets are not worked out for pregnancy. Your doctor or midwife can tell you what is right for you.</EmptyState></div>;
  if (!week) return <div className="glass"><EmptyState icon="user" title="Complete your profile first" action="Complete your profile" onAction={() => go('onboarding')}>Your height, diet and activity level are needed to work out the week.</EmptyState></div>;
  if (week.status === 'needs_weight') return <div className="glass"><EmptyState icon="activity" title="Add your weight to see your week" action="Log your weight" onAction={() => openCheckin('lifestyle')}>It is used to work out how much food and exercise to plan. Any recent weight is fine.</EmptyState></div>;
  if (week.status === 'adults_only') return <div className="glass"><EmptyState icon="heart" title="Weekly plans are for adults">{week.message}</EmptyState></div>;
  return <WeekDays account={account} onOther={onOther} />;
}

export function WeekPlan({ account, onOther }: { account: Plan; onOther: () => void }) {
  if (!account.plan || !account.ready) return null;
  return (
    <section className="aara-ins-section" aria-labelledby="plan-week-title">
      <div><h2 id="plan-week-title" className="section-title">Your week</h2><p className="section-intro">Meals and exercise for each day, from your profile and latest weight.</p></div>
      <Body account={account} onOther={onOther} />
    </section>
  );
}
