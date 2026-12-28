import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Icon } from '../components/Icon';
import { daysBetween } from '../lib/dates';
import { GLASS_LITRES, periodEnd, periodStart, sleepLabel } from '../lib/overview';
import { PREDICTION_NOTE, predictPeriod } from '../lib/prediction';
import { glassCount } from '../lib/takeaway';
import type { Entry } from '../lib/types';
import { PageHeader } from './ui/PageHeader';
import { EmptyState } from './ui/States';
import { useWorkspace } from './WorkspaceContext';

const HISTORY_PAGE = 10;
const FLOWS = ['light', 'medium', 'heavy']; // one to three drops

const dayFormatter = new Intl.DateTimeFormat('en-IN', { dateStyle: 'full', timeZone: 'UTC' });
const monthFormatter = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const shortFormatter = new Intl.DateTimeFormat('en-IN', { month: 'short', day: 'numeric', timeZone: 'UTC' });

const symptomLabels: Record<string, string> = {
  spotting: 'Spotting', cramps: 'Cramps', 'breast-tenderness': 'Breast tenderness', acne: 'Acne', bloating: 'Bloating',
  headache: 'Headache', fatigue: 'Fatigue', 'mood-changes': 'Mood changes', 'oily-skin': 'Oily skin', 'dry-skin': 'Dry skin',
  'oily-hair': 'Oily hair', 'dry-hair': 'Dry hair', 'hair-fall': 'Hair fall', hirsutism: 'Excess facial or body hair',
  'painful-periods': 'Painful periods',
};

const dateKey = (date: Date) => date.toISOString().slice(0, 10);

function parseDate(value: string | null | undefined): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && dateKey(date) === value ? date : null;
}

function todayKey(): string {
  const now = new Date();
  return dateKey(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}

const addDays = (date: Date, days: number) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + days));

function recordedPeriods(entries: Entry[], today: string): Map<string, number> {
  const starts = new Map<string, number | null>();
  for (const entry of entries) {
    if (parseDate(entry.previousPeriodDate) && !starts.has(entry.previousPeriodDate!)) starts.set(entry.previousPeriodDate!, null);
    if (parseDate(entry.periodDate) && starts.get(entry.periodDate!) == null) {
      const length = Number(entry.periodLength);
      starts.set(entry.periodDate!, Number.isInteger(length) && length > 0 ? Math.min(length, 90) : null);
    }
  }
  const periodDates = new Map<string, number>();
  for (const [start, length] of starts) {
    for (let offset = 0; offset < (length || 1); offset++) {
      const date = dateKey(addDays(parseDate(start)!, offset));
      if (date > today) break;
      if (!periodDates.has(date) || offset === 0) periodDates.set(date, offset + 1);
    }
  }
  // A day with a logged flow is a period day, whether or not the period's length is known yet.
  const known = [...starts.keys()].sort();
  for (const { date, flow } of entries) {
    if (!flow || periodDates.has(date)) continue;
    const start = known.findLast(day => day <= date);
    const day = start ? daysBetween(start, date) + 1 : 0;
    periodDates.set(date, day <= 15 ? day : 0); // 0: its start was not logged
  }
  return periodDates;
}

const symptomsFor = (entry: Entry) => (entry.symptoms || []).map(id => symptomLabels[id]).filter(Boolean);

function markerSummary(entry: Entry): string[] {
  return [
    entry.sleep != null && `${sleepLabel(entry.sleep)} sleep`,
    entry.stress != null && `Stress ${entry.stress}/5`,
    entry.steps != null && `${new Intl.NumberFormat('en-IN').format(entry.steps)} steps`,
    entry.water != null && `${glassCount(entry.water / GLASS_LITRES)} of water`,
  ].filter((item): item is string => Boolean(item));
}

export function CycleTracker() {
  const { records: entries, openCheckin, saveCheckin } = useWorkspace();
  const today = todayKey();
  const records = useMemo(() => entries.filter(entry => parseDate(entry.date)).sort((a, b) => b.date.localeCompare(a.date)), [entries]);
  const entryByDate = useMemo(() => new Map(records.map(entry => [entry.date, entry])), [records]);
  const periods = useMemo(() => recordedPeriods(records, today), [records, today]);
  const prediction = useMemo(() => predictPeriod(entries), [entries]);
  const [historyLength, setHistoryLength] = useState(HISTORY_PAGE);
  const [selected, setSelected] = useState(today);
  const [visible, setVisible] = useState(() => parseDate(today)!);
  const root = useRef<HTMLDivElement>(null);
  const focusTarget = useRef<string | null>(null);
  const layout = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusTarget.current) {
      root.current?.querySelector<HTMLElement>(focusTarget.current)?.focus({ preventScroll: true });
      focusTarget.current = null;
    }
  });

  function select(date: string, focus?: string) {
    setSelected(date);
    setVisible(parseDate(date)!);
    focusTarget.current = focus ?? null;
  }

  function moveMonth(offset: number) {
    const nextMonth = new Date(Date.UTC(visible.getUTCFullYear(), visible.getUTCMonth() + offset, 1));
    const todayDate = parseDate(today)!;
    const isCurrentMonth = nextMonth.getUTCFullYear() === todayDate.getUTCFullYear() && nextMonth.getUTCMonth() === todayDate.getUTCMonth();
    select(isCurrentMonth ? today : dateKey(nextMonth), `[data-cycle-month="${offset}"]`);
  }

  function onDayKey(event: KeyboardEvent<HTMLButtonElement>, date: string) {
    const step = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 } as Record<string, number>)[event.key];
    if (!step) return;
    event.preventDefault();
    const next = dateKey(addDays(parseDate(date)!, step));
    select(next, `[data-cycle-date="${next}"]`);
  }

  const monthStart = new Date(Date.UTC(visible.getUTCFullYear(), visible.getUTCMonth(), 1));
  const monthEnd = new Date(Date.UTC(visible.getUTCFullYear(), visible.getUTCMonth() + 1, 0));
  const leading = (monthStart.getUTCDay() + 6) % 7;
  const count = Math.ceil((leading + monthEnd.getUTCDate()) / 7) * 7;

  const entry = entryByDate.get(selected);
  const markers = entry ? markerSummary(entry) : [];
  const symptoms = entry ? symptomsFor(entry) : [];
  const recordedDay = periods.get(selected);
  const selectedDate = parseDate(selected)!;
  const canLog = selected <= today;
  const when = selected === today ? 'today' : shortFormatter.format(selectedDate);
  const ended = canLog ? periodEnd(entries, selected) : null;
  // Only days still to come: a window that has passed is no longer an estimate.
  const estimated = (date: string) => prediction.status === 'ready' && date >= today && date >= prediction.from && date <= prediction.to && !periods.has(date);

  function estimateText(): string {
    if (prediction.status === 'few') return 'There isn’t enough data yet to estimate your next period. Log at least two complete cycles.';
    if (prediction.status === 'paused') return 'The next-period estimate is paused because a check-in this cycle mentions a possible pregnancy or an urgent symptom.';
    const [from, to] = [prediction.from, prediction.to].map(date => shortFormatter.format(parseDate(date)!));
    if (prediction.to < today) return `Your estimated window (${from} – ${to}) has passed. Log a period start to update it.`;
    return `Your next period may start ${from === to ? `around ${from}` : prediction.from < today ? `by ${to}` : `between ${from} and ${to}`}. ${PREDICTION_NOTE}`;
  }

  return (
    <div className="cycle-page" ref={root}>
      <PageHeader title="Cycle journal" intro="Tap a day to see or add its check-in. Record a period with one tap.">
        {canLog && (
          <div className="cycle-period-actions">
            <button type="button" className="button button-primary" onClick={() => saveCheckin(periodStart(entries, selected), `Period start saved for ${when}.`)}>
              <Icon name="drop" size={17} strokeWidth={1.7} /> Period started {when}</button>
            {ended && <button type="button" className="button button-outline" onClick={() => saveCheckin(ended, `Period end saved for ${when}.`)}>Period ended {when}</button>}
          </div>
        )}
      </PageHeader>
      <div className="cycle-layout" ref={layout}>
        <section className="glass panel" aria-labelledby="cycle-month">
          <header className="panel-head">
            <h2 id="cycle-month" aria-live="polite">{monthFormatter.format(visible)}</h2>
            <div className="cycle-calendar-controls">
              <button type="button" className="icon-button" aria-label="Previous month" data-cycle-month="-1" onClick={() => moveMonth(-1)}><Icon name="chevron-left" size={16} strokeWidth={1.7} /></button>
              <button type="button" className="icon-button" aria-label="Next month" data-cycle-month="1" onClick={() => moveMonth(1)}><Icon name="chevron-right" size={16} strokeWidth={1.7} /></button>
            </div>
          </header>
          <div className="cycle-grid">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => <span key={day} className="cycle-weekday">{day}</span>)}
            {Array.from({ length: count }, (_, index) => {
              const day = index - leading + 1;
              if (day <= 0 || day > monthEnd.getUTCDate()) return <span key={`blank-${index}`} className="cycle-cell-blank" />;
              const date = addDays(monthStart, day - 1);
              const key = dateKey(date);
              const logged = entryByDate.has(key);
              const period = periods.has(key);
              const flow = period ? FLOWS.indexOf(entryByDate.get(key)?.flow ?? '') + 1 : 0;
              const estimate = estimated(key);
              const classes = ['cycle-day', logged && 'cycle-day--logged', period && 'cycle-day--period', estimate && 'cycle-day--estimate', key === today && 'cycle-day--today'].filter(Boolean).join(' ');
              const label = [dayFormatter.format(date), period && 'Period recorded', flow && `${FLOWS[flow - 1]} flow`, estimate && 'Estimated period start', logged && 'Check-in logged'].filter(Boolean).join(', ');
              return (
                <button key={key} type="button" className={classes} data-cycle-date={key} aria-label={label} aria-pressed={key === selected} aria-current={key === today ? 'date' : undefined}
                  onClick={() => select(key, `[data-cycle-date="${key}"]`)} onKeyDown={event => onDayKey(event, key)}>
                  {flow > 0 && <span className="cycle-flow" aria-hidden="true">{FLOWS.slice(0, flow).map(name => <i key={name} />)}</span>}
                  <span>{day}</span><span className="cycle-day-dot" aria-hidden="true" />
                </button>
              );
            })}
          </div>
          <div className="cycle-legend">
            <span><i className="cycle-legend-period" /> Period recorded</span>
            <span><span className="cycle-flow"><i /><i /><i /></span> Flow, light to heavy</span>
            {prediction.status === 'ready' && prediction.to >= today && <span><i className="cycle-legend-estimate" /> Estimated start</span>}
            <span><i className="cycle-legend-log" /> Check-in</span>
            <button type="button" className="text-link cycle-today-link" data-cycle-today onClick={() => select(today, '[data-cycle-today]')}>Today</button>
          </div>
          <p className="estimate-note"><Icon name="info" size={17} /> {estimateText()}</p>
        </section>
        <section className="glass panel cycle-detail" aria-labelledby="cycle-selected-title">
          <span className="icon-tile"><Icon name="calendar-plain" size={22} /></span>
          <h2 id="cycle-selected-title">{selected === today ? 'Today' : shortFormatter.format(selectedDate)}</h2>
          <p className="cycle-selected-date">{dayFormatter.format(selectedDate)}</p>
          {recordedDay !== undefined && <div className="cycle-period-callout"><Icon name="drop" size={15} strokeWidth={1.7} /> {recordedDay === 1 ? 'Period start recorded' : recordedDay ? `Recorded period · Day ${recordedDay}` : 'Period day recorded'}{entry?.flow && ` · ${entry.flow} flow`}</div>}
          {estimated(selected) && <div className="cycle-period-callout is-estimate"><Icon name="drop" size={15} strokeWidth={1.7} /> Your next period may start around this day</div>}
          <div className="cycle-detail-body" aria-live="polite">
            {entry ? (
              <>
                {symptoms.length ? <><h3>Symptoms logged</h3><div className="cycle-tags">{symptoms.map(symptom => <span key={symptom}>{symptom}</span>)}</div></> : <p className="cycle-muted">No symptoms logged on this check-in.</p>}
                {markers.length > 0 && <><h3>Daily markers</h3><ul className="cycle-marker-list">{markers.map(marker => <li key={marker}>{marker}</li>)}</ul></>}
                {entry.notes && <><h3>Notes</h3><p className="cycle-note">{entry.notes}</p></>}
                <button type="button" className="button button-outline" onClick={() => openCheckin('daily', entry.date)}><Icon name="edit" size={16} strokeWidth={1.7} /> Edit check-in</button>
              </>
            ) : (
              <>
                <p className="cycle-muted">{canLog ? 'No check-in for this day yet.' : 'You can log a check-in when this day arrives.'}</p>
                {canLog && <button type="button" className="button button-outline" onClick={() => openCheckin('cycle', selected)}><Icon name="plus" size={17} strokeWidth={1.7} /> Add check-in</button>}
              </>
            )}
          </div>
        </section>
      </div>
      <section className="glass panel cycle-history" aria-labelledby="cycle-history-title">
        <div className="panel-head"><h2 id="cycle-history-title">Check-in history</h2>{records.length > 0 && <span className="cycle-muted">{records.length} {records.length === 1 ? 'entry' : 'entries'}</span>}</div>
        <div>
          {records.length ? records.slice(0, historyLength).map(item => {
            const line = [...symptomsFor(item), ...markerSummary(item)].slice(0, 4).join(' · ') || 'Check-in saved';
            return (
              <button key={item.date} className="cycle-history-row" type="button" onClick={() => { select(item.date, `[data-cycle-date="${item.date}"]`); layout.current?.scrollIntoView({ block: 'nearest' }); }}>
                <span className="icon-tile"><Icon name="journal" size={18} strokeWidth={1.7} /></span>
                <span className="cycle-row-text"><strong>{dayFormatter.format(parseDate(item.date)!)}</strong><span>{line}</span></span>
                <Icon name="chevron-right" size={18} strokeWidth={1.7} />
              </button>
            );
          }) : (
            <EmptyState icon="journal" title="Your check-ins will appear here" action="Start a check-in" onAction={() => openCheckin()}>Add your first entry to start building a record.</EmptyState>
          )}
        </div>
        {records.length > historyLength && <button type="button" className="button button-outline" onClick={() => setHistoryLength(length => length + HISTORY_PAGE * 2)}>Show older check-ins</button>}
      </section>
    </div>
  );
}
