// What to eat and how to move today, picked from the check-in. The Overview shows a short version.
import { useState } from 'react';
import { Link } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { today } from '../lib/dates';
import { DOCTOR_LINE, weekMinutes, type Activity, type DayPlan } from '../lib/plan';
import type { Recipe } from '../lib/recipes';
import { RecipeCard, RecipeDialog } from './ui/Recipe';
import { ErrorState, LoadingState } from './ui/States';
import type { Plan } from './usePlan';
import { useWorkspace } from './WorkspaceContext';

const WEEKLY_GUIDE = 150; // minutes, for anyone without a weekly plan
const icons: Record<string, IconName> = { stretching: 'leaf', breathing: 'moon', strength: 'activity' };

const amount = (item: Activity) => (item.minutes ? `${item.minutes} min · ${item.effort}` : item.effort);

export function MealIdeas({ plan, allergies }: { plan: DayPlan; allergies?: string }) {
  const [open, setOpen] = useState<Recipe | null>(null);
  return (
    <>
      <div className="plan-meals">{plan.meals.map(({ recipe, why, swap }) => <RecipeCard key={recipe.id} recipe={recipe} label={recipe.meal} why={why} note={swap} onOpen={setOpen} />)}</div>
      {allergies && <p className="plan-allergy"><Icon name="info" size={17} /> You listed an allergy: {allergies}. Check every ingredient, including spice mixes and optional sides such as dahi or ghee.</p>}
      <RecipeDialog recipe={open} onClose={() => setOpen(null)} />
    </>
  );
}

function MovementCard({ plan, goal }: { plan: DayPlan; goal: number }) {
  const { records } = useWorkspace();
  const { movement } = plan;
  const minutes = weekMinutes(records, today());
  return (
    <section className="glass panel plan-move" aria-labelledby="plan-move-title">
      <div className="panel-head">
        <h3 id="plan-move-title"><Icon name="walk" size={22} /> Movement</h3>
        {plan.adult && !movement.paused && (
          <p className="plan-progress">
            <span><strong>{minutes}</strong> of {goal} minutes this week</span>
            <progress max={goal} value={Math.min(minutes, goal)} aria-label={`${minutes} of ${goal} minutes this week`} />
          </p>
        )}
      </div>
      <p>{movement.why}</p>
      {!movement.paused && (
        <>
          <ul className="plan-activities">{movement.activities.map(item => (
            <li key={item.id}>
              <span className="icon-tile tone-movement"><Icon name={icons[item.id] ?? 'walk'} size={21} /></span>
              <div><h4>{item.title}</h4><p className="plan-amount">{amount(item)}</p><p>{item.how}</p></div>
            </li>
          ))}</ul>
          <p className="estimate-note"><Icon name="info" size={17} /> {DOCTOR_LINE} Stop if anything hurts.</p>
        </>
      )}
    </section>
  );
}

export function TodayPlan({ account }: { account: Plan }) {
  const { openCheckin } = useWorkspace();
  const { plan, ready, error, retry, me, week } = account;
  if (!plan) return null;
  return (
    <section className="aara-ins-section" aria-labelledby="plan-today-title">
      <div className="plan-head">
        <div>
          <h2 id="plan-today-title" className="section-title">Your plan for today</h2>
          <p className="section-intro">{plan.checkedIn ? 'Food and movement picked from today’s check-in.' : 'Check in to fit this to how you feel today. Until then it follows your usual answers.'}</p>
        </div>
        {!plan.checkedIn && <button type="button" className="button button-primary" onClick={() => openCheckin()}>Check in <Icon name="arrow-right" size={16} /></button>}
      </div>
      {ready ? (
        <>
          <MealIdeas plan={plan} allergies={me?.profile?.allergies} />
          <MovementCard plan={plan} goal={week?.status === 'ok' ? week.exercise.target_minutes : WEEKLY_GUIDE} />
        </>
      ) : <div className="glass">{error ? <ErrorState message={error} onRetry={retry} /> : <LoadingState label="Working out your plan…" />}</div>}
    </section>
  );
}

export function TodayCard({ account }: { account: Plan }) {
  const { plan, ready, error, retry } = account;
  if (!plan) return null;
  return (
    <section className="glass panel" aria-labelledby="ov-plan-title">
      <div className="panel-head">
        <h2 id="ov-plan-title"><Icon name="plate" size={24} /> Today’s plan</h2>
        <Link className="text-link" to="/dashboard/insights">See the full plan <Icon name="arrow-right" size={15} /></Link>
      </div>
      {ready ? (
        <ul className="ov-plan">
          {plan.meals.map(({ recipe }) => (
            <li key={recipe.id}><img src={recipe.image} alt="" width={800} height={600} loading="lazy" /><span><small>{recipe.meal}</small><strong>{recipe.title}</strong></span></li>
          ))}
          <li>
            <span className="icon-tile tone-movement"><Icon name="walk" size={24} /></span>
            <span><small>Movement</small>{plan.movement.paused ? plan.movement.why : plan.movement.activities.map(item => <strong key={item.id}>{item.title}{item.minutes && `, ${item.minutes} min`}</strong>)}</span>
          </li>
        </ul>
      ) : error ? <ErrorState message={error} onRetry={retry} /> : <LoadingState label="Working out your plan…" />}
    </section>
  );
}
