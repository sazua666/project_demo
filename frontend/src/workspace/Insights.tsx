import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { dateLabel } from '../lib/dates';
import { photo } from '../lib/credits';
import { getGuidance, sources, type Card, type Guidance, type Insight, type Meal } from '../lib/guidance';
import { recipeById, recipesFor, type Diet, type Recipe } from '../lib/recipes';
import type { Entry } from '../lib/types';
import { useWorkspace } from './WorkspaceContext';

type Tab = 'overview' | 'food' | 'sources';
const tabs: { id: Tab; label: string; icon: IconName; page: string }[] = [
  { id: 'overview', label: 'Your guidance', icon: 'sparkles', page: 'insights' },
  { id: 'food', label: 'Indian food ideas', icon: 'plate', page: 'food' },
  { id: 'sources', label: 'Research library', icon: 'book', page: 'evidence' },
];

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
  const stats: { icon: IconName; label: string; value: string | number; unit: string }[] = [];
  if (result.cycleDays !== null && Number.isFinite(result.cycleDays)) stats.push({ icon: 'cycle', label: 'Time between period starts', value: result.cycleDays, unit: 'days' });
  if (result.bmi !== null && Number.isFinite(result.bmi)) stats.push({ icon: 'activity', label: 'BMI from your measurements', value: result.bmi.toFixed(1), unit: 'kg/m²' });
  if (!stats.length) return null;
  return (
    <div className="aara-ins-measurements" aria-label="Calculated measurements">{stats.map(stat => (
      <article key={stat.label} className="aara-ins-measurement">
        <span className="aara-ins-card-icon"><Icon name={stat.icon} size={18} /></span>
        <div><p>{stat.label}</p><strong>{stat.value}</strong> <span className="aara-ins-measurement-unit">{stat.unit}</span></div>
      </article>
    ))}</div>
  );
}

function GuidanceCards({ insights, onOpen }: { insights: Insight[]; onOpen: (id: string) => void }) {
  if (!insights.length) return null;
  return (
    <section className="aara-ins-section" aria-labelledby="aara-ins-lifestyle">
      <div className="aara-ins-section-heading"><h2 id="aara-ins-lifestyle">Everyday next steps</h2></div>
      <div className="aara-ins-cards">{insights.map(insight => {
        const kind = Object.hasOwn(kinds, insight.kind) ? kinds[insight.kind] : kinds.general;
        return (
          <article key={insight.title} className="aara-ins-card">
            <div className="aara-ins-card-label"><span className="aara-ins-card-icon"><Icon name={kind.icon} size={18} /></span> {kind.label}</div>
            <h3>{insight.title}</h3>
            <p>{insight.body}</p>
            <References ids={insight.sourceIds} onOpen={onOpen} />
          </article>
        );
      })}</div>
    </section>
  );
}

function VisitCard({ sample, onDownload }: { sample: boolean; onDownload: () => void }) {
  return (
    <section className="aara-ins-visit" aria-labelledby="aara-ins-visit-heading">
      <span className="aara-ins-card-icon"><Icon name="heart" size={21} /></span>
      <div>
        <h2 id="aara-ins-visit-heading">Prepare for a clinician visit</h2>
        <p>Bring the dates, symptoms and measurements you’ve logged. A short record can help you explain what has changed.</p>
        <details><summary>Questions you could ask</summary><ul>
          <li>Which of these changes should I track more closely?</li>
          <li>What could explain this pattern, and would any tests help?</li>
          <li>Which symptoms should prompt an earlier visit?</li>
        </ul></details>
      </div>
      <button type="button" className="aara-ins-button aara-ins-button--quiet" onClick={onDownload}>{sample ? 'Download sample summary' : 'Download visit summary'} <Icon name="download" size={15} /></button>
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
const mealFilters = ['All', 'Breakfast', 'Lunch', 'Dinner'] as const;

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
    <dialog ref={ref} className="aara-dialog recipe-dialog" aria-labelledby="recipe-title" onClose={onClose}>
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
            <p className="recipe-note">Adapt portions and ingredients to your appetite, allergies and dietary needs. Photo: {credit.creator}, {credit.licence} (<Link to="/credits">photo credits</Link>).</p>
          </div>
        </>
      )}
    </dialog>
  );
}

function MealPanel({ meals, entry, urgent, onLog }: { meals: Meal[]; entry: Entry | undefined; urgent: boolean; onLog: () => void }) {
  const [showRecipes, setShowRecipes] = useState(false);
  const [filter, setFilter] = useState<(typeof mealFilters)[number]>('All');
  const [open, setOpen] = useState<Recipe | null>(null);
  const collection = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!showRecipes) return;
    collection.current?.focus({ preventScroll: true });
    collection.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [showRecipes]);
  if (urgent) {
    return (
      <section className="aara-ins-section" aria-labelledby="aara-ins-food">
        <div className="aara-ins-section-heading"><h2 id="aara-ins-food">Indian food ideas</h2><p>Follow the care guidance above first.</p></div>
      </section>
    );
  }
  const diet = entry?.diet && Object.hasOwn(dietNames, entry.diet) ? entry.diet : '';
  const available = recipesFor(entry);
  const shown = filter === 'All' ? available : available.filter(recipe => recipe.meal === filter);
  return (
    <section className="aara-ins-section" aria-labelledby="aara-ins-food">
      <div className="aara-ins-food-intro">
        <div>
          <h2 id="aara-ins-food">A balanced plate, with familiar food.</h2>
          <p>{diet ? `These meal ideas reflect your ${diet} preference.` : 'Explore familiar meals and flexible ways to build a balanced plate.'} Adapt portions and ingredients to your appetite, allergies and dietary needs.</p>
          <button type="button" className="aara-ins-button" aria-expanded={showRecipes} aria-controls="recipe-collection" onClick={() => setShowRecipes(value => !value)}>
            <Icon name="book" size={17} /> {showRecipes ? 'Hide recipes' : 'View recipes'}
          </button>
        </div>
        <img className="aara-ins-food-photo" src="/assets/photos/explore/indian-plate.webp" alt="A vegetarian thali with roti, dal and sabzi" width={800} height={600} />
      </div>
      {meals.length ? (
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
              <p>{diet ? `Home-style Indian recipes that fit your ${diet} preference.` : 'Home-style recipes from across India.'}</p>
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

function downloadVisitSummary(entry: Entry | undefined, entries: Entry[], result: Guidance, sample: boolean) {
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
    'Questions to ask\nWhich changes should I track more closely?\nWhat could explain this pattern, and would any tests help?\nWhich symptoms should prompt an earlier visit?',
  ].join('\n\n');
  const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = sample ? 'pmosathi-sample-visit-summary.txt' : 'pmosathi-visit-summary.txt';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Insights({ page, entryDate }: { page: string; entryDate?: string }) {
  const { records, sample, openCheckin } = useWorkspace();
  const navigate = useNavigate();
  const panel = useRef<HTMLDivElement>(null);
  const tabList = useRef<HTMLDivElement>(null);
  const section: Tab = page === 'food' ? 'food' : page === 'evidence' ? 'sources' : 'overview';
  const entry = records.find(record => record.date === entryDate) || records[0];
  const entries = records.filter(record => !entry || record.date <= entry.date);
  const result = getGuidance(entry ?? { date: '', symptoms: [], hairAreas: [], redFlags: [], foodPreferences: [] }, new Date(), entries);
  const date = dateLabel(entry?.date);
  const isActionable = result.level === 'urgent' || result.level === 'soon';
  const description = date && !isActionable ? `Based on your check-in from ${date}.` : 'Guidance for your cycle, habits and symptoms.';

  // What to focus once the new tab has rendered (navigation renders as a transition).
  const pending = useRef<{ tab?: Tab; source?: string } | null>(null);
  useEffect(() => {
    const target = pending.current;
    if (!target) return;
    if (target.tab === section) {
      tabList.current?.querySelector<HTMLElement>(`#aara-ins-tab-${section}`)?.focus();
      pending.current = null;
    } else if (target.source && section === 'sources') {
      const card = panel.current?.querySelector<HTMLElement>(`[data-ins-source-card="${target.source}"]`);
      card?.focus({ preventScroll: true });
      card?.scrollIntoView({ block: 'center' });
      pending.current = null;
    }
  }, [section]);

  function show(next: Tab, focus = false) {
    const destination = tabs.find(tab => tab.id === next)!.page;
    if (focus) pending.current = { tab: next };
    navigate(`/dashboard/${destination}`, { replace: true, state: { entryDate: entry?.date, keepFocus: true } });
  }

  function openSource(id: string) {
    pending.current = { source: id };
    navigate('/dashboard/evidence', { replace: true, state: { entryDate: entry?.date, keepFocus: true } });
  }

  function onTabKey(event: KeyboardEvent<HTMLDivElement>) {
    const current = tabs.findIndex(tab => tab.id === section);
    let next: number | undefined;
    if (event.key === 'ArrowRight') next = (current + 1) % tabs.length;
    if (event.key === 'ArrowLeft') next = (current - 1 + tabs.length) % tabs.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = tabs.length - 1;
    if (next === undefined) return;
    event.preventDefault();
    show(tabs[next].id, true);
  }

  return (
    <div className="aara-insights">
      <header className="aara-ins-heading"><h1>Your insights</h1><p>{description}</p></header>
      {isActionable && <StatusPanel result={result} date={date} />}
      <div className="aara-ins-tabs" role="tablist" aria-label="Explore your insights" ref={tabList} onKeyDown={onTabKey}>
        {tabs.map(tab => (
          <button key={tab.id} type="button" role="tab" id={`aara-ins-tab-${tab.id}`} aria-controls="aara-ins-panel" aria-selected={tab.id === section}
            tabIndex={tab.id === section ? 0 : -1} onClick={() => show(tab.id)}>
            <Icon name={tab.icon} size={18} /> {tab.label}
          </button>
        ))}
      </div>
      <div className="aara-ins-panel" id="aara-ins-panel" role="tabpanel" tabIndex={0} aria-labelledby={`aara-ins-tab-${section}`} ref={panel}>
        {section === 'food' && <MealPanel meals={result.meals} entry={entry} urgent={result.level === 'urgent'} onLog={() => openCheckin()} />}
        {section === 'sources' && <LibraryPanel />}
        {section === 'overview' && (
          <>
            <FlagCards flags={result.flags} onOpen={openSource} />
            {entry && <Measurements result={result} />}
            {result.level === 'insufficient' && <EmptyState onLog={() => openCheckin()} />}
            <GuidanceCards insights={result.insights} onOpen={openSource} />
            {entry && result.level !== 'insufficient' && <VisitCard sample={sample} onDownload={() => downloadVisitSummary(entry, entries, result, sample)} />}
          </>
        )}
      </div>
      <p className="aara-ins-footnote"><Icon name="shield" size={15} /> Educational guidance based on your entries. A clinician can assess symptoms and make a diagnosis.</p>
    </div>
  );
}
