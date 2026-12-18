import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Icon } from '../components/Icon';
import { periodEnd, periodStart } from '../lib/overview';
import type { Entry } from '../lib/types';
import { useWorkspace } from './WorkspaceContext';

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
  return periodDates;
}

const symptomsFor = (entry: Entry) => (entry.symptoms || []).map(id => symptomLabels[id]).filter(Boolean);

function markerSummary(entry: Entry): string[] {
  return [
    entry.sleep != null && `${Number(entry.sleep.toFixed(1))} h sleep`,
    entry.stress != null && `Stress ${entry.stress}/5`,
    entry.steps != null && `${new Intl.NumberFormat('en-IN').format(entry.steps)} steps`,
    entry.water != null && `${entry.water} L water`,
  ].filter((item): item is string => Boolean(item));
}

export function CycleTracker() {
  const { records: entries, personalEntries, sample, openCheckin, saveCheckin } = useWorkspace();
  const today = todayKey();
  const records = useMemo(() => entries.filter(entry => parseDate(entry.date)).sort((a, b) => b.date.localeCompare(a.date)), [entries]);
  const entryByDate = useMemo(() => new Map(records.map(entry => [entry.date, entry])), [records]);
  const periods = useMemo(() => recordedPeriods(records, today), [records, today]);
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
  const ended = canLog ? periodEnd(personalEntries, selected) : null;

  return (
    <div className="cycle-page" ref={root}>
      <header className="cycle-page-header">
        <div><h1>Cycle journal</h1><p>Tap a day to see or add its check-in. Record a period with one tap.</p></div>
        {canLog && (
          <div className="cycle-period-actions">
            <button type="button" className="cycle-primary-button" onClick={() => saveCheckin(periodStart(personalEntries, selected), `Period start saved for ${when}.`)}>
              <Icon name="drop" size={17} strokeWidth={1.7} /> Period started {when}</button>
            {ended && <button type="button" className="cycle-secondary-button" onClick={() => saveCheckin(ended, `Period end saved for ${when}.`)}>Period ended {when}</button>}
          </div>
        )}
      </header>
      {sample && <div className="cycle-sample-notice"><span /> You’re viewing example data. Add a check-in to start your own journal.</div>}
      <div className="cycle-layout" ref={layout}>
        <section className="cycle-card cycle-calendar" aria-labelledby="cycle-month">
          <header className="cycle-card-header">
            <h2 id="cycle-month" aria-live="polite">{monthFormatter.format(visible)}</h2>
            <div className="cycle-calendar-controls">
              <button type="button" className="cycle-icon-button" aria-label="Previous month" data-cycle-month="-1" onClick={() => moveMonth(-1)}><Icon name="chevron-left" size={16} strokeWidth={1.7} /></button>
              <button type="button" className="cycle-icon-button" aria-label="Next month" data-cycle-month="1" onClick={() => moveMonth(1)}><Icon name="chevron-right" size={16} strokeWidth={1.7} /></button>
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
              const classes = ['cycle-day', logged && 'cycle-day--logged', period && 'cycle-day--period', key === today && 'cycle-day--today'].filter(Boolean).join(' ');
              const label = [dayFormatter.format(date), period && 'Period recorded', logged && 'Check-in logged'].filter(Boolean).join(', ');
              return (
                <button key={key} type="button" className={classes} data-cycle-date={key} aria-label={label} aria-pressed={key === selected} aria-current={key === today ? 'date' : undefined}
                  onClick={() => select(key, `[data-cycle-date="${key}"]`)} onKeyDown={event => onDayKey(event, key)}>
                  <span>{day}</span><span className="cycle-day-dot" aria-hidden="true" />
                </button>
              );
            })}
          </div>
          <div className="cycle-legend">
            <span><i className="cycle-legend-period" /> Period recorded</span>
            <span><i className="cycle-legend-log" /> Check-in</span>
            <button type="button" className="cycle-today-link" data-cycle-today onClick={() => select(today, '[data-cycle-today]')}>Today</button>
          </div>
        </section>
        <section className="cycle-card cycle-detail" aria-labelledby="cycle-selected-title">
          <div className="cycle-detail-icon"><Icon name="calendar-plain" strokeWidth={1.7} /></div>
          <h2 id="cycle-selected-title">{selected === today ? 'Today' : shortFormatter.format(selectedDate)}</h2>
          <p className="cycle-selected-date">{dayFormatter.format(selectedDate)}</p>
          {recordedDay && <div className="cycle-period-callout"><Icon name="drop" size={15} strokeWidth={1.7} /> {recordedDay === 1 ? 'Period start recorded' : `Recorded period · Day ${recordedDay}`}</div>}
          <div className="cycle-detail-body" aria-live="polite">
            {entry ? (
              <>
                {symptoms.length ? <><h3>Symptoms logged</h3><div className="cycle-tags">{symptoms.map(symptom => <span key={symptom}>{symptom}</span>)}</div></> : <p className="cycle-muted">No symptoms logged on this check-in.</p>}
                {markers.length > 0 && <><h3>Daily markers</h3><ul className="cycle-marker-list">{markers.map(marker => <li key={marker}>{marker}</li>)}</ul></>}
                {entry.notes && <><h3>Notes</h3><p className="cycle-note">{entry.notes}</p></>}
                {!sample && <button type="button" className="cycle-secondary-button" onClick={() => openCheckin('daily', entry.date)}><Icon name="edit" size={16} strokeWidth={1.7} /> Edit check-in</button>}
              </>
            ) : (
              <>
                <p className="cycle-muted">{canLog ? 'No check-in for this day yet.' : 'You can log a check-in when this day arrives.'}</p>
                {canLog && <button type="button" className="cycle-secondary-button" onClick={() => openCheckin('cycle', selected)}><Icon name="plus" size={17} strokeWidth={1.7} /> Add check-in</button>}
              </>
            )}
          </div>
        </section>
      </div>
      <section className="cycle-card cycle-history" aria-labelledby="cycle-history-title">
        <div className="cycle-card-header"><h2 id="cycle-history-title">Check-in history</h2>{records.length > 0 && <span className="cycle-record-count">{records.length} {records.length === 1 ? 'entry' : 'entries'}</span>}</div>
        <div className="cycle-history-rows">
          {records.length ? records.map(item => {
            const line = [...symptomsFor(item), ...markerSummary(item)].slice(0, 4).join(' · ') || 'Check-in saved';
            return (
              <button key={item.date} className="cycle-history-row" type="button" onClick={() => { select(item.date, `[data-cycle-date="${item.date}"]`); layout.current?.scrollIntoView({ block: 'nearest' }); }}>
                <span className="cycle-row-icon"><Icon name="journal" size={17} strokeWidth={1.7} /></span>
                <span className="cycle-row-text"><strong>{dayFormatter.format(parseDate(item.date)!)}</strong><span>{line}</span></span>
                <Icon name="chevron-right" size={18} strokeWidth={1.7} />
              </button>
            );
          }) : (
            <div className="cycle-empty-history"><span className="cycle-row-icon"><Icon name="journal" size={19} strokeWidth={1.7} /></span><div><strong>Your check-ins will appear here</strong><p>Add your first entry to start building a record.</p></div></div>
          )}
        </div>
      </section>
    </div>
  );
}
