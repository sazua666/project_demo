// The Food guide: today's three ideas, then every recipe by food type and meal.
import { useState } from 'react';
import { Link } from 'react-router';
import { Icon } from '../components/Icon';
import { photo } from '../lib/credits';
import { getGuidance } from '../lib/guidance';
import { dateLabel } from '../lib/dates';
import { dietNames, dietOf } from '../lib/plan';
import { MEALS, foodType, isVegDiet, recipes, type FoodType, type Recipe } from '../lib/recipes';
import { StatusPanel } from './Insights';
import { MealIdeas } from './TodayPlan';
import { PageHeader } from './ui/PageHeader';
import { RecipeCard, RecipeDialog } from './ui/Recipe';
import { Segmented } from './ui/Segmented';
import { ErrorState, LoadingState } from './ui/States';
import { usePlan } from './usePlan';
import { useWorkspace } from './WorkspaceContext';

type Tab = 'All' | FoodType;
const TABS: Tab[] = ['All', 'Veg', 'Egg', 'Non-veg'];
const inTab = (tab: Tab) => recipes.filter(recipe => tab === 'All' || foodType(recipe) === tab);
const tabOptions = TABS.map(tab => [tab, `${tab} (${inTab(tab).length})`] as const);
const platePhoto = photo('/assets/photos/explore/indian-plate.webp');

function Collection({ start }: { start: Tab }) {
  const [chosen, setChosen] = useState<Tab | null>(null);
  const [open, setOpen] = useState<Recipe | null>(null);
  const tab = chosen ?? start;
  return (
    <section className="glass panel" aria-labelledby="recipe-collection-title">
      <div className="panel-head">
        <div><h2 id="recipe-collection-title">Recipe collection</h2><p>Home-style recipes from across India. Nutrition is estimated per serving. GI is the glycemic index: how quickly the carbs in a dish raise blood sugar.</p></div>
        <Segmented label="Food type" options={tabOptions} value={tab} onChange={setChosen} />
      </div>
      {MEALS.map(meal => {
        const shown = inTab(tab).filter(recipe => recipe.meal === meal);
        return shown.length > 0 && (
          <section key={meal} className="recipe-group" aria-labelledby={`recipe-${meal}`}>
            <h3 id={`recipe-${meal}`}>{meal}</h3>
            <ul className="recipe-grid">{shown.map(recipe => <li key={recipe.id}><RecipeCard recipe={recipe} onOpen={setOpen} /></li>)}</ul>
          </section>
        );
      })}
      <RecipeDialog recipe={open} onClose={() => setOpen(null)} />
    </section>
  );
}

export function FoodGuide() {
  const { records } = useWorkspace();
  const { plan, ready, error, retry, me } = usePlan();
  const guidance = getGuidance(records[0], new Date(), records);
  const diet = dietOf(records, me?.profile);
  return (
    <div className="aara-insights">
      <PageHeader title="Food guide" intro="Indian meal ideas and home-style recipes that follow your food preference." />
      <div className="aara-ins-panel">
        {!plan && <StatusPanel result={guidance} date={dateLabel(records[0]?.date)} />}
        <section className="aara-ins-section" aria-labelledby="aara-ins-food">
          <div className="glass food-intro">
            <div>
              <h2 id="aara-ins-food" className="section-title">A balanced plate, with familiar food.</h2>
              {plan
                ? <p>{diet ? `Today’s ideas follow your food preference: ${dietNames[diet]}.` : 'Today’s ideas are vegetarian. Add your food preference in a check-in to see egg, meat or fish ideas too.'} <Link to="/dashboard/insights">See your full plan for today</Link>.</p>
                : <p>Meal ideas are paused while your latest check-in needs care. The recipes are still here.</p>}
            </div>
            <figure>
              <img src={platePhoto.file} alt="A vegetarian thali with roti, dal and sabzi" width={800} height={600} />
              <figcaption>Photo: {platePhoto.creator}, {platePhoto.licence}.</figcaption>
            </figure>
          </div>
          {plan && (ready ? <MealIdeas plan={plan} allergies={me?.profile?.allergies} />
            : <div className="glass">{error ? <ErrorState message={error} onRetry={retry} /> : <LoadingState label="Finding ideas for today…" />}</div>)}
        </section>
        {(ready || error) && <Collection start={isVegDiet(diet) ? 'Veg' : 'All'} />}
      </div>
      <p className="page-footnote"><Icon name="shield" size={16} /> Educational guidance based on your entries. A clinician can assess symptoms and make a diagnosis.</p>
    </div>
  );
}
