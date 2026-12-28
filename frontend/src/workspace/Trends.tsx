// Trends: line and donut charts of the check-ins over 14, 28 or 90 days. Days with nothing logged stay as gaps, never zero.
import { useEffect, useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import * as api from '../lib/api';
import { ticks, weekBlocks } from '../lib/chart';
import { readable, today } from '../lib/dates';
import { useWorkspace } from './WorkspaceContext';
import { LineChart, type ChartPoint } from './ui/LineChart';
import { MetricChart } from './ui/MetricChart';
import { PageHeader } from './ui/PageHeader';
import { Segmented } from './ui/Segmented';
import { EmptyState, LoadingState } from './ui/States';

const RANGES = [[14, '14 days'], [28, '28 days'], [90, '90 days']] as const;
const WEEKLY_GUIDE = 150; // minutes
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });

// Categorical slots (colours in styles/theme.css and dark.css), validated for colour-vision separation on the card surface. Each slice also has a
// written label and value in its legend, so colour is never the only signal.
const SLOTS = ['var(--slot-1)', 'var(--slot-2)', 'var(--slot-3)', 'var(--slot-4)', 'var(--slot-5)', 'var(--slot-6)'];

// Symptoms are grouped so each group keeps one fixed colour, whatever the counts are.
const SYMPTOM_GROUPS = [
  { id: 'pain', label: 'Pain and cramps', symptoms: ['cramps', 'painful-periods', 'headache', 'breast-tenderness'] },
  { id: 'skin', label: 'Skin', symptoms: ['acne', 'oily-skin', 'dry-skin'] },
  { id: 'hair', label: 'Hair', symptoms: ['hair-fall', 'hirsutism', 'oily-hair', 'dry-hair'] },
  { id: 'energy', label: 'Energy and mood', symptoms: ['fatigue', 'mood-changes'] },
  { id: 'digestion', label: 'Bloating', symptoms: ['bloating'] },
  { id: 'bleeding', label: 'Spotting', symptoms: ['spotting'] },
];
const MACROS: [keyof api.AccountTrends['macro_split'], string][] = [['carbs', 'Carbs'], ['protein', 'Protein'], ['fat', 'Fat']];

function Table({ caption, headings, rows }: { caption: string; headings: string[]; rows: string[][] }) {
  return (
    <div className="sr-only"><table><caption>{caption}</caption>
      <thead><tr>{headings.map(heading => <th key={heading} scope="col">{heading}</th>)}</tr></thead>
      <tbody>{rows.map(([name, ...values]) => <tr key={name}><th scope="row">{name}</th>{values.map((value, index) => <td key={index}>{value}</td>)}</tr>)}</tbody>
    </table></div>
  );
}

type Slice = { label: string; value: number; color: string; detail?: string; note?: string };

function Donut({ label, slices, centre }: { label: string; slices: Slice[]; centre: [string, string] }) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  const shown = slices.filter(slice => slice.value > 0);
  const gap = shown.length > 1 ? 0.7 : 0;
  let start = 0;
  const arcs = shown.map(slice => {
    const share = slice.value / total * 100;
    const length = Math.max(share - gap, 0.3);
    const arc = (
      <circle key={slice.label} className="tr-slice" cx="60" cy="60" r="48" pathLength={100} stroke={slice.color} strokeDasharray={`${length} ${100 - length}`} strokeDashoffset={-(start + gap / 2)}>
        <title>{`${slice.label}: ${Math.round(share)}%${slice.detail ? `, ${slice.detail}` : ''}`}</title>
      </circle>
    );
    start += share;
    return arc;
  });
  return (
    <div className="tr-donut-wrap">
      <div className="tr-donut">
        <svg viewBox="0 0 120 120" role="img" aria-label={label}><g transform="rotate(-90 60 60)"><circle className="tr-donut-track" cx="60" cy="60" r="48" />{arcs}</g></svg>
        <div className="tr-donut-centre" aria-hidden="true"><strong>{centre[0]}</strong><span>{centre[1]}</span></div>
      </div>
      <ul className="tr-legend">{shown.map(slice => (
        <li key={slice.label}>
          <span className="tr-swatch" aria-hidden="true"><svg viewBox="0 0 10 10" width="10" height="10"><rect width="10" height="10" rx="3" fill={slice.color} /></svg></span>
          <span>{slice.label}{slice.note && <small>{slice.note}</small>}</span><strong>{total ? Math.round(slice.value / total * 100) : 0}%</strong>
        </li>
      ))}</ul>
    </div>
  );
}

function ChartCard({ id, title, summary, note, children }: { id: string; title: string; summary?: string; note?: string; children: ReactNode }) {
  return (
    <section className="glass panel tr-card" aria-labelledby={`tr-${id}-title`}>
      <h2 id={`tr-${id}-title`}>{title}</h2>
      {summary && <p className="chart-takeaway">{summary}</p>}
      {children}
      {note && <p className="tr-note">{note}</p>}
    </section>
  );
}

export function Trends() {
  const { records: entries, syncActive, openCheckin } = useWorkspace();
  const [range, setRange] = useState<number>(28);
  const [meals, setMeals] = useState<api.AccountTrends | 'loading' | null>(null);
  const byDate = new Map(entries.map(entry => [entry.date, entry]));
  const days = Array.from({ length: range }, (_, index) => today(index - range + 1));

  // Meal logs live in the account database, so the energy split needs a signed-in account.
  useEffect(() => {
    if (!syncActive) return;
    let live = true;
    setMeals('loading');
    api.accountTrends(today(), range)
      .then(data => { if (live) setMeals(data.meal_days > 0 ? data : null); })
      .catch(() => { if (live) setMeals(null); });
    return () => { live = false; };
  }, [syncActive, range]);

  const empty = (message: string) => <EmptyState title="Nothing to show yet" action="Add a check-in" onAction={() => openCheckin()}>{message}</EmptyState>;

  function weightCard() {
    const points: ChartPoint[] = days.map(day => ({ key: day, label: readable(day), title: readable(day, { weekday: 'long', month: 'short', day: 'numeric' }), value: byDate.get(day)?.weight ?? null }));
    const logged = points.filter(point => point.value !== null);
    if (logged.length < 2) return <ChartCard id="weight" title="Weight">{empty('Add your weight in a check-in on two different days to see a line here.')}</ChartCard>;
    const [first, last] = [logged[0], logged.at(-1)!];
    const values = logged.map(point => point.value!);
    return (
      <ChartCard id="weight" title="Weight" summary={`${number.format(first.value!)} kg on ${first.label} and ${number.format(last.value!)} kg on ${last.label}, logged on ${logged.length} of ${range} days.`}>
        <LineChart name="Weight" tone="weight" measure="Kilograms" points={points} axes={ticks(Math.min(...values) - 0.5, Math.max(...values) + 0.5)} format={value => `${number.format(value)} kg`} axis={value => `${value}`} />
      </ChartCard>
    );
  }

  function exerciseCard() {
    const weeks: ChartPoint[] = weekBlocks(days).filter(block => block.length === 7).map(block => {
      const minutes = block.map(day => byDate.get(day)?.exerciseMinutes).filter(value => typeof value === 'number');
      return { key: block[0], label: readable(block[0]), title: `${readable(block[0])} – ${readable(block[6])}`, value: minutes.length ? minutes.reduce((sum, value) => sum + value, 0) : null };
    });
    const active = weeks.filter(week => week.value !== null);
    if (!active.length) return <ChartCard id="exercise" title="Weekly exercise">{empty('Log exercise minutes in a check-in to compare your weeks here.')}</ChartCard>;
    return (
      <ChartCard id="exercise" title="Weekly exercise" summary={`${active.filter(week => week.value! >= WEEKLY_GUIDE).length} of ${weeks.length} full weeks reached ${WEEKLY_GUIDE} minutes.`}
        note="Each point is 7 days, labelled by its first day. WHO guidance suggests at least 150 minutes of moderate activity a week for adults.">
        <LineChart name="Weekly exercise" tone="movement" measure="Minutes a week" points={weeks} axes={ticks(0, Math.max(WEEKLY_GUIDE, ...active.map(week => week.value!)) * 1.05)}
          format={value => `${number.format(value)} min`} axis={value => `${value}`} guide={{ value: WEEKLY_GUIDE, label: `Guide ${WEEKLY_GUIDE} min` }} />
      </ChartCard>
    );
  }

  function symptomsCard() {
    const counts = new Map(SYMPTOM_GROUPS.map(group => [group.id, 0]));
    let loggedDays = 0;
    for (const day of days) {
      const symptoms = byDate.get(day)?.symptoms || [];
      if (symptoms.length) loggedDays += 1;
      for (const group of SYMPTOM_GROUPS) {
        if (group.symptoms.some(symptom => symptoms.includes(symptom))) counts.set(group.id, counts.get(group.id)! + 1);
      }
    }
    if (!loggedDays) return <ChartCard id="symptoms" title="Symptoms you logged">{empty('Log symptoms in a check-in to see which kinds come up most often.')}</ChartCard>;
    const slices: Slice[] = SYMPTOM_GROUPS.map((group, index) => {
      const count = counts.get(group.id)!;
      return { label: group.label, value: count, color: SLOTS[index], detail: `${count} days`, note: `${count} ${count === 1 ? 'day' : 'days'}` };
    });
    const top = [...slices].sort((a, b) => b.value - a.value)[0];
    const summary = `Symptoms on ${loggedDays} of ${range} days. ${top.label} came up most, on ${top.value} ${top.value === 1 ? 'day' : 'days'}.`;
    return (
      <ChartCard id="symptoms" title="Symptoms you logged" summary={summary} note="A day counts once for each kind of symptom logged on it.">
        <Donut label={`Share of symptom days by kind. ${summary}`} slices={slices} centre={[String(loggedDays), loggedDays === 1 ? 'day' : 'days']} />
        <Table caption="Days each kind of symptom was logged" headings={['Kind', 'Days']} rows={slices.map(slice => [slice.label, String(slice.value)])} />
      </ChartCard>
    );
  }

  function energyCard() {
    if (!syncActive || !meals) return null;
    if (meals === 'loading') return <ChartCard id="energy" title="Where your energy came from"><LoadingState label="Loading your meal logs…" /></ChartCard>;
    const share = meals.macro_split;
    const summary = `Carbs ${share.carbs}%, protein ${share.protein}% and fat ${share.fat}% of the energy in meals logged on ${meals.meal_days} ${meals.meal_days === 1 ? 'day' : 'days'}.`;
    const slices = MACROS.map(([key, label], index) => ({ label, value: share[key], color: SLOTS[index] }));
    return (
      <ChartCard id="energy" title="Where your energy came from" summary={summary} note="From the meals saved in your account.">
        <Donut label={`Share of energy. ${summary}`} slices={slices} centre={[String(meals.meal_days), meals.meal_days === 1 ? 'meal day' : 'meal days']} />
        <Table caption="Share of energy" headings={['Nutrient', 'Percent']} rows={slices.map(slice => [slice.label, `${slice.value}%`])} />
      </ChartCard>
    );
  }

  return (
    <>
      <PageHeader title="Trends" intro="See how your sleep, body, habits and symptoms change across the days you log." back={{ to: '/dashboard/insights', label: 'Your insights' }}>
        <Segmented label="Date range" options={RANGES} value={range} onChange={setRange} />
      </PageHeader>
      <div className="tr-grid">
        <ChartCard id="sleep" title="Sleep"><MetricChart metric="sleep" days={days} /></ChartCard>
        <ChartCard id="water" title="Water"><MetricChart metric="water" days={days} /></ChartCard>
        <ChartCard id="stress" title="Stress"><MetricChart metric="stress" days={days} /></ChartCard>
        {exerciseCard()}{weightCard()}{symptomsCard()}{energyCard()}
      </div>
      <p className="page-footnote"><Icon name="shield" size={16} /> Trends are for self-reflection, not a diagnosis. Talk to a doctor about anything that worries you.</p>
    </>
  );
}
