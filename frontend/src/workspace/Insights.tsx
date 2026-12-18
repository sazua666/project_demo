import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { dateLabel, daysBetween, readable, today } from '../lib/dates';
import { photo } from '../lib/credits';
import { doctorQuestions, getGuidance, sources, type Card, type Guidance, type Insight, type Meal } from '../lib/guidance';
import { periodStarts } from '../lib/overview';
import { recipeById, recipesFor, type Diet, type Recipe } from '../lib/recipes';
import type { Entry } from '../lib/types';
import { ClinicSample } from './ClinicSample';
import { useWorkspace } from './WorkspaceContext';

const kinds: Record<string, { label: string; icon: IconName }> = {
  cycle: { label: 'Cycle', icon: 'cycle' },
  sleep: { label: 'Sleep', icon: 'moon' },
  stress: { label: 'Stress', icon: 'heart' },
  movement: { label: 'Movement', icon: 'activity' },
  hydration: { label: 'Hydration', icon: 'droplet' },
  skin: { label: 'Skin and hair', icon: 'sparkles' },
  general: { label: 'Wellbeing', icon: 'heart' },
};

const statusIcons: Record<string, IconName> = { urgent: 'alert', soon: 'heart', routine: 'sparkles', insufficient: 'shield' };
const referenceNumbers = new Map(sources.map((source, index) => [source.id, index + 1]));

function References({ ids = [], onOpen }: { ids?: string[]; onOpen: (id: string) => void }) {
  const unique = [...new Set(ids)].filter(id => referenceNumbers.has(id));
  if (!unique.length) return null;
  return (
    <span className="aara-references" aria-label="Supporting sources">
      {unique.map(id => {
        const number = referenceNumbers.get(id);
        return <button key={id} type="button" className="aara-reference-button" aria-label={`Read source ${number}`} onClick={() => onOpen(id)}>{number}</button>;
      })}
    </span>
  );
}

function StatusPanel({ result, date }: { result: Guidance; date: string }) {
  const level = Object.hasOwn(statusIcons, result.level) ? result.level : 'insufficient';
  return (
    <section className={`aara-ins-status aara-ins-status--${level}`} aria-labelledby="aara-ins-status-title" role={level === 'urgent' ? 'alert' : undefined}>
      <span className="aara-ins-status-icon"><Icon name={statusIcons[level]} size={23} /></span>
      <div>
        {date && <p className="aara-ins-status-date">Check-in from {date}</p>}
        <h2 id="aara-ins-status-title">{result.title}</h2>
        <p>{result.description}</p>
      </div>
    </section>
  );
}

function FlagCards({ flags, onOpen }: { flags: Card[]; onOpen: (id: string) => void }) {
  if (!flags.length) return null;
  return (
    <section className="aara-ins-section" aria-labelledby="aara-ins-flags">
      <div className="aara-ins-section-heading"><h2 id="aara-ins-flags">What prompted this guidance</h2></div>
      <div className="aara-ins-flags">{flags.map(flag => (
        <article key={flag.title} className="aara-ins-flag">
          <span className="aara-ins-flag-icon"><Icon name="alert" size={18} /></span>
          <div><h3>{flag.title} <References ids={flag.sourceIds} onOpen={onOpen} /></h3><p>{flag.body}</p></div>
        </article>
      ))}</div>
    </section>
  );
}

function Measurements({ result }: { result: Guidance }) {
  if (result.bmi === null || !Number.isFinite(result.bmi)) return null;
  return (
    <div className="aara-ins-measurements" aria-label="Calculated measurements">
      <article className="aara-ins-measurement">
        <span className="aara-ins-card-icon"><Icon name="activity" size={18} /></span>
        <div><p>BMI from your measurements</p><strong>{result.bmi.toFixed(1)}</strong> <span className="aara-ins-measurement-unit">kg/m²</span></div>
      </article>
    </div>
  );
}

// The last few logged period starts on a line, with the days between them. Never a prediction.
function CycleTimeline({ records }: { records: Entry[] }) {
  const starts = periodStarts(records).filter(start => start <= today()).slice(-3);
  if (!starts.length) return null;
  return (
    <section className="aara-ins-section" aria-labelledby="ins-cycle-title">
      <div className="aara-ins-section-heading"><h2 id="ins-cycle-title">Your cycle so far</h2><p>Days from one period start to the next. PMOSathi does not predict periods.</p></div>
      <ol className="ins-timeline">
        {starts.map((start, index) => (
          <li key={start}>
            {index > 0 && <span className="ins-timeline-gap">{daysBetween(starts[index - 1], start)} days</span>}
            <span className="ins-timeline-dot" aria-hidden="true" />
            <strong>{readable(start)}</strong><small>Period started</small>
          </li>
        ))}
        <li className="is-today">
          <span className="ins-timeline-dot" aria-hidden="true" />
          <strong>Today</strong><small>Day {daysBetween(starts.at(-1)!, today()) + 1}</small>
        </li>
      </ol>
    </section>
  );
}

// Habit advice one topic at a time.
function HabitCards({ insights, onOpen }: { insights: Insight[]; onOpen: (id: string) => void }) {
  const [chosen, setChosen] = useState(0);
  if (!insights.length) return null;
  const index = Math.min(chosen, insights.length - 1);
  const insight = insights[index];
  const kindOf = (item: Insight) => (Object.hasOwn(kinds, item.kind) ? kinds[item.kind] : kinds.general);
  const kind = kindOf(insight);
  return (
    <section className="aara-ins-section" aria-labelledby="aara-ins-lifestyle">
      <div className="aara-ins-section-heading"><h2 id="aara-ins-lifestyle">Everyday next steps</h2><p>One topic at a time. Pick one to start with.</p></div>
      <div className="recipe-filter ins-topics" role="group" aria-label="Choose a topic">
        {insights.map((item, at) => <button key={item.title} type="button" aria-pressed={at === index} className={at === index ? 'is-active' : undefined} onClick={() => setChosen(at)}>{kindOf(item).label}</button>)}
      </div>
      <article className="aara-ins-card" aria-live="polite">
        <div className="aara-ins-card-label"><span className="aara-ins-card-icon"><Icon name={kind.icon} size={18} /></span> {kind.label}</div>
        <h3>{insight.title}</h3>
        <p>{insight.body}</p>
        <References ids={insight.sourceIds} onOpen={onOpen} />
        {insights.length > 1 && <button type="button" className="aara-ins-button aara-ins-button--quiet ins-next" onClick={() => setChosen((index + 1) % insights.length)}>Next topic <Icon name="arrow-right" size={15} /></button>}
      </article>
    </section>
  );
}

function VisitCard({ sample, onDownload }: { sample: boolean; onDownload: (questions: string[]) => void }) {
  const [ticked, setTicked] = useState<string[]>([]);
  return (
    <section className="aara-ins-visit" aria-labelledby="aara-ins-visit-heading">
      <span className="aara-ins-card-icon"><Icon name="heart" size={21} /></span>
      <div>
        <h2 id="aara-ins-visit-heading">Prepare for a clinician visit</h2>
        <p>Bring the dates, symptoms and measurements you’ve logged. Tick the questions you want to ask: they go into the summary you download.</p>
        <fieldset className="ins-questions">
          <legend>Questions for your doctor</legend>
          {doctorQuestions.map(question => (
            <label key={question}><input type="checkbox" checked={ticked.includes(question)}
              onChange={event => setTicked(current => (event.target.checked ? [...current, question] : current.filter(item => item !== question)))} /> {question}</label>
          ))}
        </fieldset>
      </div>
      <button type="button" className="aara-ins-button aara-ins-button--quiet" onClick={() => onDownload(doctorQuestions.filter(question => ticked.includes(question)))}>
        {sample ? 'Download sample summary' : 'Download visit summary'} <Icon name="download" size={15} /></button>
    </section>
  );
}

function EmptyState({ onLog }: { onLog: () => void }) {
  return (
    <section className="aara-ins-empty">
      <span className="aara-ins-empty-icon"><Icon name="sparkles" size={25} /></span>
      <h2>Start with what you know</h2>
      <p>A check-in can be as simple as a symptom or how you slept. Add more details whenever you’re ready.</p>
      <button type="button" className="aara-ins-button" onClick={onLog}><Icon name="plus" size={17} /> Start a check-in</button>
    </section>
  );
}

const dietNames: Record<Diet, string> = { vegan: 'Vegan', vegetarian: 'Vegetarian', eggetarian: 'Contains egg', 'non-vegetarian': 'Non-vegetarian' };
const preferenceNames: Record<Diet, string> = { vegan: 'vegan', vegetarian: 'vegetarian', eggetarian: 'vegetarian + eggs', 'non-vegetarian': 'meat or fish' };
const mealFilters = ['All', 'Breakfast', 'Lunch', 'Dinner'] as const;
const platePhoto = photo('/assets/photos/explore/indian-plate.webp');
// The check-in's food preferences: With eggs adds egg dishes to the vegetarian ones, and Meat or fish shows every recipe.
const dietChoices: [Diet, string][] = [['vegetarian', 'Vegetarian'], ['vegan', 'Vegan'], ['eggetarian', 'With eggs'], ['non-vegetarian', 'Meat or fish']];

function RecipeDialog({ recipe, onClose }: { recipe: Recipe | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const modal = ref.current;
    if (!modal) return;
    if (recipe && !modal.open) modal.showModal();
    if (!recipe && modal.open) modal.close();
  }, [recipe]);
  const credit = recipe ? photo(recipe.image) : null;
  return (
    <dialog ref={ref} className="aara-dialog recipe-dialog" aria-labelledby="recipe-title" onClose={onClose}
      onClick={event => { if (event.target === event.currentTarget) ref.current?.close(); }}>
      {recipe && credit && (
        <>
          <img className="recipe-dialog-photo" src={recipe.image} alt={credit.shows} width={800} height={600} />
          <div className="recipe-dialog-body">
            <div className="dialog-head">
              <div><p className="recipe-kicker">{recipe.meal} · {dietNames[recipe.diet]}</p><h2 id="recipe-title">{recipe.title}</h2></div>
              <button className="icon-button" type="button" aria-label="Close recipe" onClick={() => ref.current?.close()}><Icon name="close" size={21} /></button>
            </div>
            <p className="recipe-facts"><span><Icon name="clock" size={16} /> {recipe.time}</span><span><Icon name="users" size={16} /> Serves {recipe.serves}</span></p>
            <h3>Ingredients</h3>
            <ul className="recipe-ingredients">{recipe.ingredients.map(item => <li key={item}>{item}</li>)}</ul>
            <h3>Method</h3>
            <ol className="recipe-steps">{recipe.steps.map(step => <li key={step}>{step}</li>)}</ol>
            {recipe.contains.length > 0 && <p className="recipe-contains"><strong>Contains:</strong> {recipe.contains.join(', ')}</p>}
            {recipe.tip && <p className="recipe-tip"><Icon name="info" size={15} /> {recipe.tip}</p>}
            <p className="recipe-note">Adapt portions and ingredients to your appetite, allergies and dietary needs. Photo: {credit.creator}, {credit.licence}.</p>
          </div>
        </>
      )}
    </dialog>
  );
}

// warnings: the urgent signs in the latest check-in. While there are any, meal ideas are paused but recipes stay.
function MealPanel({ meals, entry, warnings, onLog }: { meals: Meal[]; entry: Entry | undefined; warnings: string[]; onLog: () => void }) {
  const logged = entry?.diet && Object.hasOwn(dietNames, entry.diet) ? (entry.diet as Diet) : undefined;
  const [showRecipes, setShowRecipes] = useState(false);
  const [filter, setFilter] = useState<(typeof mealFilters)[number]>('All');
  const [dietFilter, setDietFilter] = useState<Diet>(logged ?? 'vegetarian');
  const [open, setOpen] = useState<Recipe | null>(null);
  const collection = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!showRecipes) return;
    collection.current?.focus({ preventScroll: true });
    collection.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [showRecipes]);
  const diet = logged ? preferenceNames[logged] : '';
  const available = recipesFor({ diet: dietFilter, foodPreferences: entry?.foodPreferences });
  const shown = filter === 'All' ? available : available.filter(recipe => recipe.meal === filter);
  return (
    <section className="aara-ins-section" aria-labelledby="aara-ins-food">
      <div className="aara-ins-food-intro">
        <div>
          <h2 id="aara-ins-food">A balanced plate, with familiar food.</h2>
          {warnings.length
            ? <p>Meal ideas are paused while your latest check-in needs care ({warnings.join(', ')}). <Link to="/dashboard/insights">See your insights</Link>. The recipes are still here.</p>
            : <p>{diet ? `These meal ideas follow your food preference: ${diet}.` : 'Showing vegetarian ideas. Add your food preference in a check-in to see egg, meat or fish ideas too.'} Adapt portions and ingredients to your appetite, allergies and dietary needs.</p>}
          <button type="button" className="aara-ins-button" aria-expanded={showRecipes} aria-controls="recipe-collection" onClick={() => setShowRecipes(value => !value)}>
            <Icon name="book" size={17} /> {showRecipes ? 'Hide recipes' : 'View recipes'}
          </button>
        </div>
        <figure className="aara-ins-food-figure">
          <img className="aara-ins-food-photo" src={platePhoto.file} alt="A vegetarian thali with roti, dal and sabzi" width={800} height={600} />
          <figcaption>Photo: {platePhoto.creator}, {platePhoto.licence}.</figcaption>
        </figure>
      </div>
      {warnings.length ? null : meals.length ? (
        <div className="aara-ins-meals">{meals.map(meal => {
          const recipe = recipeById(meal.recipeId);
          return (
            <article key={meal.label} className="aara-ins-card aara-ins-meal">
              {recipe && <img className="aara-ins-meal-photo" src={recipe.image} alt={photo(recipe.image).shows} width={800} height={600} loading="lazy" />}
              <div className="aara-ins-meal-body">
                <div className="aara-ins-card-label"><span className="aara-ins-card-icon"><Icon name="plate" size={17} /></span> {meal.label}</div>
                <h3>{meal.title}</h3><p>{meal.body}</p>
                {recipe && <button type="button" className="aara-ins-button aara-ins-button--quiet" onClick={() => setOpen(recipe)} aria-label={`View recipe: ${recipe.title}`}>View recipe <Icon name="arrow-right" size={15} /></button>}
              </div>
            </article>
          );
        })}</div>
      ) : (
        <div className="aara-ins-empty"><p>Add your food preferences in a check-in to see meal ideas.</p><button type="button" className="aara-ins-button" onClick={onLog}><Icon name="plus" size={17} /> Start a check-in</button></div>
      )}
      {showRecipes && (
        <section id="recipe-collection" className="recipe-collection" aria-labelledby="recipe-collection-title">
          <div className="recipe-collection-head">
            <div>
              <h3 id="recipe-collection-title" ref={collection} tabIndex={-1}>Recipe collection</h3>
              <p>Home-style recipes from across India. Choose a food preference and a meal.</p>
            </div>
            <div className="recipe-filter" role="group" aria-label="Food preference">
              {dietChoices.map(([value, label]) => <button key={value} type="button" aria-pressed={value === dietFilter} className={value === dietFilter ? 'is-active' : undefined} onClick={() => setDietFilter(value)}>{label}</button>)}
            </div>
            <div className="recipe-filter" role="group" aria-label="Show recipes for">
              {mealFilters.map(item => <button key={item} type="button" aria-pressed={item === filter} className={item === filter ? 'is-active' : undefined} onClick={() => setFilter(item)}>{item}</button>)}
            </div>
          </div>
          <ul className="recipe-grid">{shown.map(recipe => (
            <li key={recipe.id}>
              <button type="button" className="recipe-card" onClick={() => setOpen(recipe)}>
                <img src={recipe.image} alt="" width={800} height={600} loading="lazy" />
                <span className="recipe-card-text"><span className="recipe-kicker">{recipe.meal} · {recipe.time}</span><strong>{recipe.title}</strong><span className="recipe-card-diet">{dietNames[recipe.diet]}</span></span>
              </button>
            </li>
          ))}</ul>
        </section>
      )}
      <RecipeDialog recipe={open} onClose={() => setOpen(null)} />
    </section>
  );
}

function LibraryPanel() {
  const diagnosis = sources.findIndex(source => source.id === 'cycles') + 1;
  // A source number on a guidance card opens this page on that source.
  const source = (useLocation().state as { source?: string } | null)?.source;
  useEffect(() => {
    const card = source ? document.querySelector<HTMLElement>(`[data-ins-source-card="${source}"]`) : null;
    card?.focus({ preventScroll: true });
    card?.scrollIntoView({ block: 'center' });
  }, [source]);
  return (
    <section className="aara-ins-section" aria-labelledby="aara-ins-library">
      <div className="aara-ins-section-heading">
        <h2 id="aara-ins-library">PCOS/PMOS research and diagnosis</h2>
        <p>The guidelines and research on PCOS/PMOS behind this app. Source numbers on your guidance cards link here.</p>
      </div>
      <details className="aara-ins-method">
        <summary>How guidance is generated</summary>
        <p>PMOSathi checks your reported symptoms against care rules first. For example, sudden severe pelvic pain triggers emergency guidance. Persistent cycle changes or coarse hair growth with irregular periods can prompt a clinician visit.</p>
        <p>Habit suggestions use the logs you enter, and meal ideas use your food preferences. Period starts are used to calculate past intervals. The rules have not been clinically validated for use as a diagnostic or prediction tool.</p>
      </details>
      <div className="aara-ins-card aara-ins-diagnosis">
        <h3>How PCOS/PMOS is diagnosed <span className="aara-references"><span className="aara-reference-button" aria-label={`Source ${diagnosis}`}>{diagnosis}</span></span></h3>
        <p>In adults, a clinician looks for at least two of these three, after ruling out other causes:</p>
        <ul>
          <li>Irregular or absent ovulation, usually noticed as irregular cycles</li>
          <li>Higher androgen levels, shown by coarse hair growth, acne or hair thinning, or by a blood test</li>
          <li>Polycystic ovaries on ultrasound, or a raised anti-Müllerian hormone (AMH) level</li>
        </ul>
        <p>With both irregular cycles and signs of higher androgens, a scan or AMH test is not needed. Teenagers need both of those, and ultrasound and AMH are not used for them.</p>
        <p>Only a clinician can diagnose PCOS/PMOS. This app does not.</p>
      </div>
      <ClinicSample />
      <ol className="aara-ins-library">{sources.map((source, index) => {
        const details = [source.authors, source.journal, source.year].filter(Boolean).join(' · ');
        const url = /^https:\/\//i.test(source.url) ? source.url : '';
        return (
          <li key={source.id} className="aara-ins-library-card" data-ins-source-card={source.id} tabIndex={-1}>
            <span className="aara-ins-library-number">{index + 1}</span>
            <div><h3>{source.title}</h3>{details && <p className="aara-ins-library-meta">{details}</p>}
              <p>{source.summary}</p>
              {url && <a href={url} target="_blank" rel="noopener noreferrer">Read source <Icon name="arrow-up-right" size={14} /></a>}</div>
          </li>
        );
      })}</ol>
    </section>
  );
}

function downloadVisitSummary(entry: Entry | undefined, entries: Entry[], result: Guidance, sample: boolean, questions: string[]) {
  const labels: Record<string, string> = {
    'hair-fall': 'Hair shedding', hirsutism: 'Coarse or excess hair growth',
    'heavy-bleeding': 'Heavy bleeding', 'heavy-bleeding-with-symptoms': 'Heavy bleeding with dizziness, chest pain or shortness of breath',
    fainting: 'Fainting', 'severe-pelvic-pain': 'Severe pelvic pain', 'fever-pelvic-pain': 'Fever with pelvic pain',
    'possible-pregnancy-with-pain-or-bleeding': 'Possible pregnancy with pain or bleeding', 'rapid-hair-growth': 'Rapid increase in coarse hair growth',
  };
  const readableList = (values?: string[]) => values?.map(value => labels[value] || value.replaceAll('-', ' ')).join(', ');
  const logsByDate = new Map(entries.filter(item => item?.date).map(item => [item.date, item]));
  if (entry?.date) logsByDate.set(entry.date, entry);
  const logs = [...logsByDate.values()].sort((first, second) => second.date.localeCompare(first.date)).slice(0, 7);
  const recordLines = (item: Entry) => [
    dateLabel(item.date),
    item.periodDate && `Latest period start — ${dateLabel(item.periodDate)}`,
    item.previousPeriodDate && `Previous period start — ${dateLabel(item.previousPeriodDate)}`,
    item.cycleRegularity && `Cycle pattern — ${item.cycleRegularity}`,
    Number.isFinite(item.periodLength) && `Bleeding duration — ${item.periodLength} days`,
    item.symptoms?.length && `Symptoms — ${readableList(item.symptoms)}`,
    item.hairAreas?.length && `Hair growth areas — ${readableList(item.hairAreas)}`,
    item.redFlags?.length && `Symptoms relevant to urgency — ${readableList(item.redFlags)}`,
    Number.isFinite(item.sleep) && `Sleep — ${item.sleep} hours`,
    Number.isFinite(item.stress) && `Stress — ${item.stress} out of 5`,
    Number.isFinite(item.weight) && `Weight — ${item.weight} kg`,
    Number.isFinite(item.height) && `Height — ${item.height} cm`,
    item.notes && `Notes — ${item.notes.trim()}`,
  ].filter(Boolean).join('\n');
  const content = [
    `PMOSathi ${sample ? 'sample ' : ''}clinician visit summary`,
    'Self-reported check-in records. Share only the details you are comfortable discussing.',
    `Latest check-in guidance\n${result.title}\n${result.description}`,
    ...result.flags.map(flag => `${flag.title}\n${flag.body}`),
    ...logs.map(recordLines),
    questions.length ? `Questions to ask\n${questions.join('\n')}` : '',
  ].filter(Boolean).join('\n\n');
  const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = sample ? 'pmosathi-sample-visit-summary.txt' : 'pmosathi-visit-summary.txt';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Three pages that share the guidance: Your insights, Food guide and Evidence library.
export function Insights({ page, entryDate }: { page: string; entryDate?: string }) {
  const { records, sample, openCheckin } = useWorkspace();
  const navigate = useNavigate();
  const entry = records.find(record => record.date === entryDate) || records[0];
  const entries = records.filter(record => !entry || record.date <= entry.date);
  const result = getGuidance(entry ?? { date: '', symptoms: [], hairAreas: [], redFlags: [], foodPreferences: [] }, new Date(), entries);
  const date = dateLabel(entry?.date);
  const heading = page === 'food'
    ? { title: 'Food guide', intro: 'Indian meal ideas and home-style recipes that follow your food preference.' }
    : page === 'evidence'
      ? { title: 'Evidence library', intro: 'The guidelines and research behind PMOSathi’s guidance.' }
      : { title: 'Your insights', intro: date ? `Based on your check-in from ${date}.` : 'Guidance for your cycle, habits and symptoms.' };

  function openSource(id: string) {
    navigate('/dashboard/evidence', { state: { source: id, keepFocus: true } });
  }

  return (
    <div className="aara-insights">
      <header className="aara-ins-heading"><h1>{heading.title}</h1><p>{heading.intro}</p></header>
      <div className="aara-ins-panel">
        {page === 'food' && result.level === 'urgent' && <StatusPanel result={result} date={date} />}
        {page === 'food' && <MealPanel meals={result.meals} entry={entry} warnings={result.level === 'urgent' ? result.flags.map(flag => flag.title) : []} onLog={() => openCheckin()} />}
        {page === 'evidence' && <LibraryPanel />}
        {page === 'insights' && (
          result.level === 'insufficient' ? <EmptyState onLog={() => openCheckin()} /> : (
            <>
              <StatusPanel result={result} date={date} />
              <FlagCards flags={result.flags} onOpen={openSource} />
              <CycleTimeline records={entries} />
              <Measurements result={result} />
              <HabitCards insights={result.insights} onOpen={openSource} />
              <VisitCard sample={sample} onDownload={questions => downloadVisitSummary(entry, entries, result, sample, questions)} />
            </>
          )
        )}
      </div>
      <p className="aara-ins-footnote"><Icon name="shield" size={15} /> Educational guidance based on your entries. A clinician can assess symptoms and make a diagnosis.</p>
    </div>
  );
}
