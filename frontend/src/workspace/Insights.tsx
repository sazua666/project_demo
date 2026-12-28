import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { dateLabel } from '../lib/dates';
import { doctorQuestions, getGuidance, sources, type Card, type Guidance, type Insight } from '../lib/guidance';
import type { Entry } from '../lib/types';
import { ClinicSample } from './ClinicSample';
import { BodyDetails, CycleDetails, HabitDetails } from './InsightDetails';
import { TodayPlan } from './TodayPlan';
import { Trends } from './Trends';
import { PageHeader } from './ui/PageHeader';
import { Segmented } from './ui/Segmented';
import { usePlan } from './usePlan';
import { WeekPlan } from './WeekPlan';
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

export function StatusPanel({ result, date }: { result: Guidance; date?: string }) {
  const level = Object.hasOwn(statusIcons, result.level) ? result.level : 'insufficient';
  return (
    <section className={`glass aara-ins-status aara-ins-status--${level}`} aria-labelledby="aara-ins-status-title" role={level === 'urgent' ? 'alert' : undefined}>
      <span className="icon-tile"><Icon name={statusIcons[level]} size={24} /></span>
      <div>
        {date && <p className="aara-ins-status-date">Check-in from {date}</p>}
        <h2 id="aara-ins-status-title" className="section-title">{result.title}</h2>
        <p>{result.description}</p>
      </div>
    </section>
  );
}

function FlagCards({ flags, onOpen }: { flags: Card[]; onOpen: (id: string) => void }) {
  if (!flags.length) return null;
  return (
    <section className="aara-ins-section" aria-labelledby="aara-ins-flags">
      <div><h2 id="aara-ins-flags" className="section-title">What prompted this guidance</h2></div>
      <div className="aara-ins-flags">{flags.map(flag => (
        <article key={flag.title} className="glass aara-ins-flag tone-danger">
          <span className="icon-tile"><Icon name="alert" size={18} /></span>
          <div><h3>{flag.title} <References ids={flag.sourceIds} onOpen={onOpen} /></h3><p>{flag.body}</p></div>
        </article>
      ))}</div>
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
      <div><h2 id="aara-ins-lifestyle" className="section-title">Everyday next steps</h2><p className="section-intro">One topic at a time. Pick one to start with.</p></div>
      <div><Segmented label="Choose a topic" options={insights.map((item, at) => [at, kindOf(item).label] as const)} value={index} onChange={setChosen} /></div>
      <article className="glass aara-ins-card" aria-live="polite">
        <div className="aara-ins-card-label"><span className="icon-tile"><Icon name={kind.icon} size={18} /></span> {kind.label}</div>
        <h3>{insight.title}</h3>
        <p>{insight.body}</p>
        <References ids={insight.sourceIds} onOpen={onOpen} />
        {insights.length > 1 && <button type="button" className="button button-outline" onClick={() => setChosen((index + 1) % insights.length)}>Next topic <Icon name="arrow-right" size={15} /></button>}
      </article>
    </section>
  );
}

function VisitCard({ onDownload }: { onDownload: (questions: string[]) => void }) {
  const [ticked, setTicked] = useState<string[]>([]);
  return (
    <section className="glass aara-ins-visit" aria-labelledby="aara-ins-visit-heading">
      <span className="icon-tile"><Icon name="heart" size={21} /></span>
      <div>
        <h2 id="aara-ins-visit-heading" className="section-title">Prepare for a clinician visit</h2>
        <p>Bring the dates, symptoms and measurements you’ve logged. Tick the questions you want to ask: they go into the summary you download.</p>
        <fieldset className="ins-questions">
          <legend>Questions for your doctor</legend>
          {doctorQuestions.map(question => (
            <label key={question}><input type="checkbox" checked={ticked.includes(question)}
              onChange={event => setTicked(current => (event.target.checked ? [...current, question] : current.filter(item => item !== question)))} /> {question}</label>
          ))}
        </fieldset>
      </div>
      <button type="button" className="button button-outline" onClick={() => onDownload(doctorQuestions.filter(question => ticked.includes(question)))}>
        Download visit summary <Icon name="download" size={15} /></button>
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
      <div>
        <h2 id="aara-ins-library" className="section-title">PCOS/PMOS research and diagnosis</h2>
        <p className="section-intro">The guidelines and research on PCOS/PMOS behind this app. Source numbers on your guidance cards link here.</p>
      </div>
      <details className="glass aara-ins-method">
        <summary>How guidance is generated</summary>
        <p>PMOSathi checks your reported symptoms against care rules first. For example, sudden severe pelvic pain triggers emergency guidance. Persistent cycle changes or coarse hair growth with irregular periods can prompt a clinician visit.</p>
        <p>Habit suggestions use the logs you enter. Today’s food and movement follow your diet, allergies and preferences, and how you slept and felt. Period starts are used to calculate past intervals, and the average of your last three cycles gives the estimated next start. The rules have not been clinically validated for use as a diagnostic or prediction tool.</p>
      </details>
      <div className="glass aara-ins-card aara-ins-diagnosis">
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
          <li key={source.id} className="glass aara-ins-library-card" data-ins-source-card={source.id} tabIndex={-1}>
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

function downloadVisitSummary(entry: Entry | undefined, entries: Entry[], result: Guidance, questions: string[]) {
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
    item.flow && `Flow — ${item.flow}`,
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
    'PMOSathi clinician visit summary',
    'Self-reported check-in records. Share only the details you are comfortable discussing.',
    `Latest check-in guidance\n${result.title}\n${result.description}`,
    ...result.flags.map(flag => `${flag.title}\n${flag.body}`),
    ...logs.map(recordLines),
    questions.length ? `Questions to ask\n${questions.join('\n')}` : '',
  ].filter(Boolean).join('\n\n');
  const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'pmosathi-visit-summary.txt';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type View = 'insights' | 'trends';
const VIEWS = [['insights', 'Insights'], ['trends', 'Trends']] as const satisfies [View, string][];

// The Insights tab: guidance, today's plan, the week, then the logs in more detail.
function InsightsPanel({ entryDate }: { entryDate?: string }) {
  const { records } = useWorkspace();
  const navigate = useNavigate();
  const [variant, setVariant] = useState(0);
  const account = usePlan(variant);
  const entry = records.find(record => record.date === entryDate) || records[0];
  const entries = records.filter(record => !entry || record.date <= entry.date);
  const result = getGuidance(entry, new Date(), entries);
  const openSource = (id: string) => navigate('/dashboard/evidence', { state: { source: id, keepFocus: true } });
  return (
    <div className="aara-ins-panel">
      {(result.level === 'urgent' || result.level === 'soon') && <StatusPanel result={result} date={dateLabel(entry?.date)} />}
      <FlagCards flags={result.flags} onOpen={openSource} />
      {result.level !== 'urgent' && (
        <>
          <TodayPlan account={account} />
          <WeekPlan account={account} onOther={() => setVariant(count => count + 1)} />
        </>
      )}
      {records.length > 0 && (
        <>
          <HabitDetails records={records} />
          <CycleDetails records={records} />
          <BodyDetails records={records} />
          <HabitCards insights={result.insights} onOpen={openSource} />
          <VisitCard onDownload={questions => downloadVisitSummary(entry, entries, result, questions)} />
        </>
      )}
    </div>
  );
}

export function Insights({ view, entryDate }: { view: View; entryDate?: string }) {
  const navigate = useNavigate();
  return (
    <div className="aara-insights">
      <PageHeader title="Your insights" intro="What to eat and how to move today, and what your check-ins show over time.">
        <Segmented label="Insights or trends" options={VIEWS} value={view} onChange={next => navigate(`/dashboard/insights${next === 'trends' ? '?view=trends' : ''}`, { state: { keepFocus: true } })} />
      </PageHeader>
      {view === 'trends' ? <Trends /> : <InsightsPanel entryDate={entryDate} />}
      <p className="page-footnote"><Icon name="shield" size={16} /> Educational guidance based on your entries, not a diagnosis. Talk to a doctor about anything that worries you.</p>
    </div>
  );
}

export function EvidenceLibrary() {
  return (
    <div className="aara-insights">
      <PageHeader title="Evidence library" intro="The guidelines and research behind PMOSathi’s guidance." />
      <LibraryPanel />
      <p className="page-footnote"><Icon name="shield" size={16} /> Educational guidance based on your entries. A clinician can assess symptoms and make a diagnosis.</p>
    </div>
  );
}
