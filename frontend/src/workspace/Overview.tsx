import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { Sprig } from '../components/Sprig';
import { readable, today } from '../lib/dates';
import { getGuidance } from '../lib/guidance';
import {
  GLASS_GUIDE, axesFor, cycleDay, cycleLengths, deltaVsAverage, deltaVsYesterday, moodWord, movementUnit, noteFor, periodRange,
  seriesFor, shiftDay, sleepLabel, valueOf, weekWindow, type Metric, type MovementUnit, type Note,
} from '../lib/overview';
import type { Entry } from '../lib/types';
import { useWorkspace } from './WorkspaceContext';

const glassCount = (count: number) => `${count} ${count === 1 ? 'glass' : 'glasses'}`;
const sign = (value: number) => (value > 0 ? '+' : value < 0 ? '−' : '');

// What to do today comes first: the check-in, and when the last one was.
function Banner({ loggedToday, lastDate }: { loggedToday: boolean; lastDate?: string }) {
  const { openCheckin } = useWorkspace();
  return (
    <section className="ov-banner" aria-labelledby="ov-banner-title">
      <img className="ov-banner-woman" src="/assets/art/banner-woman-leaves.webp" alt="" width={360} height={230} />
      <img className="ov-banner-flower" src="/assets/art/banner-flower.webp" alt="" width={210} height={228} />
      <div className="ov-banner-text">
        <h2 id="ov-banner-title">Your wellbeing, at your pace</h2>
        <p>Track your cycle, understand your body, and take small steps towards better health.</p>
        <button className="ov-button" type="button" onClick={() => openCheckin('daily')}>
          {loggedToday ? 'Edit today’s check-in' : 'Start today’s check-in'} <Icon name="arrow-right" size={17} />
        </button>
        {lastDate && <p className="ov-banner-last">{loggedToday ? 'Today’s check-in is saved.' : `Last check-in: ${readable(lastDate, { weekday: 'long', month: 'long', day: 'numeric' })}.`}</p>}
      </div>
    </section>
  );
}

type Stat = {
  id: string; title: string; icon: IconName; section: string;
  value: string; unit?: string; detail: string; trend?: 'up' | 'down'; graphic: ReactNode;
};

function Sparkline({ values }: { values: (number | null)[] }) {
  const known = values.map((value, index) => ({ value, index })).filter((point): point is { value: number; index: number } => point.value !== null);
  if (known.length < 2) return null;
  const low = Math.min(...known.map(point => point.value));
  const high = Math.max(...known.map(point => point.value));
  const y = (value: number) => 22 - ((value - low) / (high - low || 1)) * 18;
  const path = known.map((point, at) => `${at ? 'L' : 'M'} ${(point.index / 6) * 60 + 2} ${y(point.value).toFixed(1)}`).join(' ');
  return <svg viewBox="0 0 64 26" className="ov-spark"><path d={path} /></svg>;
}

function Meter({ glasses }: { glasses: number }) {
  return <span className="ov-meter">{Array.from({ length: GLASS_GUIDE }, (_, index) => <i key={index} className={index < glasses ? 'is-full' : undefined} />)}</span>;
}

function Bars({ values }: { values: (number | null)[] }) {
  const peak = Math.max(1, ...values.map(value => value ?? 0));
  return (
    <svg viewBox="0 0 64 30" className="ov-bars">
      {values.map((value, index) => <rect key={index} x={index * 9 + 1} width="6" rx="2" y={28 - Math.max(2, ((value ?? 0) / peak) * 26)} height={Math.max(2, ((value ?? 0) / peak) * 26)} className={value === null ? 'is-empty' : undefined} />)}
    </svg>
  );
}

function buildStats(records: Entry[], entry: Entry | undefined, unit: MovementUnit): Stat[] {
  const days = entry ? Array.from({ length: 7 }, (_, index) => shiftDay(entry.date, index - 6)) : [];
  const sleep = valueOf(entry, 'sleep');
  const sleepChange = deltaVsAverage(records, entry, 'sleep');
  const sleepMinutes = sleepChange === null ? 0 : Math.round(sleepChange * 60);
  const glasses = valueOf(entry, 'water');
  const waterChange = deltaVsYesterday(records, entry, 'water');
  const movement = valueOf(entry, 'movement', unit);
  const moveChange = deltaVsAverage(records, entry, 'movement', unit);
  const moveRounded = moveChange === null ? 0 : unit === 'minutes' ? Math.round(moveChange) : Math.round(moveChange / 10) * 10;
  const stress = valueOf(entry, 'stress');
  const trend = (value: number) => (value > 0 ? 'up' : value < 0 ? 'down' : undefined);
  return [
    {
      id: 'sleep', title: 'Sleep', icon: 'moon', section: 'daily',
      value: sleep === null ? '—' : sleepLabel(sleep),
      detail: sleep === null ? 'Log the hours you slept' : sleepChange === null || !sleepMinutes ? 'Hours slept' : `${sign(sleepMinutes)}${Math.abs(sleepMinutes)} min vs last week`,
      trend: sleepChange === null ? undefined : trend(sleepMinutes),
      graphic: <Sparkline values={seriesFor(records, days, 'sleep')} />,
    },
    {
      id: 'water', title: 'Water', icon: 'droplet', section: 'daily',
      value: glasses === null ? '—' : `${glasses} / ${GLASS_GUIDE}`, unit: glasses === null ? undefined : 'glasses',
      detail: glasses === null ? 'Log your water' : waterChange === null || !waterChange ? 'Glasses of 250 ml' : `${sign(waterChange)}${glassCount(Math.abs(waterChange))} vs yesterday`,
      trend: waterChange === null ? undefined : trend(waterChange),
      graphic: <Meter glasses={glasses ?? 0} />,
    },
    {
      id: 'movement', title: 'Movement', icon: 'walk', section: 'lifestyle',
      value: movement === null ? '—' : unit === 'minutes' ? `${movement}` : movement.toLocaleString('en-IN'), unit: movement === null ? undefined : unit === 'minutes' ? 'min' : 'steps',
      detail: movement === null ? 'Log your movement' : moveChange === null || !moveRounded ? (unit === 'minutes' ? 'Minutes of exercise' : 'Steps walked') : `${sign(moveRounded)}${Math.abs(moveRounded).toLocaleString('en-IN')} ${unit === 'minutes' ? 'min' : 'steps'} vs last week`,
      trend: moveChange === null ? undefined : trend(moveRounded),
      graphic: <Bars values={seriesFor(records, days, 'movement', unit)} />,
    },
    {
      id: 'mood', title: 'Mood', icon: 'smile', section: 'daily',
      value: stress === null ? '—' : moodWord(stress),
      detail: stress === null ? 'Log how you feel' : `Stress ${stress} of 5`,
      graphic: <Icon name="heart" size={30} strokeWidth={1.4} />,
    },
  ];
}

function StatCard({ stat }: { stat: Stat }) {
  const { openCheckin } = useWorkspace();
  const value = stat.unit ? `${stat.value} ${stat.unit}` : stat.value;
  return (
    <button className={`ov-stat ov-stat-${stat.id}`} type="button" onClick={() => openCheckin(stat.section)} aria-label={`${stat.title}: ${value === '—' ? 'no entry' : value}. ${stat.detail}. Edit check-in.`}>
      <span className="ov-stat-icon"><Icon name={stat.icon} size={24} /></span>
      <span className="ov-stat-main">
        <span className="ov-stat-title">{stat.title}</span>
        <strong className="ov-stat-value">{stat.value}{stat.unit && <small> {stat.unit}</small>}</strong>
      </span>
      <span className="ov-stat-graphic" aria-hidden="true">{stat.graphic}</span>
      <span className="ov-stat-detail">{stat.trend && <Icon name={stat.trend === 'up' ? 'trend-up' : 'trend-down'} size={14} />}{stat.detail}</span>
    </button>
  );
}

const metrics: { id: Metric; label: string }[] = [
  { id: 'sleep', label: 'Sleep' }, { id: 'water', label: 'Water' }, { id: 'stress', label: 'Stress' }, { id: 'movement', label: 'Movement' },
];

function formatter(metric: Metric, unit: MovementUnit): { format: (value: number) => string; axis: (value: number) => string } {
  if (metric === 'sleep') return { format: sleepLabel, axis: value => `${value}h` };
  if (metric === 'water') return { format: glassCount, axis: value => `${value}` };
  if (metric === 'stress') return { format: value => `Stress ${value} of 5 · ${moodWord(value)}`, axis: value => `${value}` };
  if (unit === 'minutes') return { format: value => `${value} min of movement`, axis: value => `${value}m` };
  return { format: value => `${value.toLocaleString('en-IN')} steps`, axis: value => (value >= 1000 ? `${value / 1000}k` : `${value}`) };
}

function WeekCard({ records, unit }: { records: Entry[]; unit: MovementUnit }) {
  const { openCheckin } = useWorkspace();
  const [metric, setMetric] = useState<Metric>('sleep');
  const [day, setDay] = useState<string | null>(null);
  const days = weekWindow(records);
  const values = seriesFor(records, days, metric, unit);
  const axes = axesFor(metric, unit, values);
  const { format, axis } = formatter(metric, unit);
  const low = axes[0];
  const high = axes.at(-1)!;
  const x = (index: number) => 58 + (index / 6) * 556;
  const y = (value: number) => 168 - ((value - low) / (high - low)) * 150;
  type Point = { x: number; y: number; value: number; day: string };
  const chunks: Point[][] = [];
  values.forEach((value, index) => {
    if (value === null) return;
    const point = { x: x(index), y: y(value), value, day: days[index] };
    if (chunks.length && values[index - 1] !== null && index > 0) chunks.at(-1)!.push(point);
    else chunks.push([point]);
  });
  const marks = chunks.flat();
  const selected = marks.find(mark => mark.day === day) || marks.at(-1);
  const label = metrics.find(item => item.id === metric)!.label;

  return (
    <section className="ov-card ov-week" aria-labelledby="ov-week-title">
      <div className="ov-card-head">
        <h2 id="ov-week-title"><Icon name="bars" size={22} /> Your week at a glance</h2>
        <div className="ov-tabs" role="group" aria-label="Choose what the chart shows">
          {metrics.map(item => (
            <button key={item.id} type="button" aria-pressed={item.id === metric} className={item.id === metric ? 'is-active' : undefined} onClick={() => { setMetric(item.id); setDay(null); }}>{item.label}</button>
          ))}
        </div>
      </div>
      {marks.length && selected ? (
        <>
          <svg className="ov-chart" viewBox="0 0 640 222" role="group" aria-label={`${label}, ${readable(days[0])} to ${readable(days[6])}`}>
            <defs><linearGradient id="ov-area" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#c9a9d6" stopOpacity=".55" /><stop offset="1" stopColor="#f3eaf5" stopOpacity=".08" /></linearGradient></defs>
            {axes.map(value => (
              <g key={value}><line x1="50" x2="622" y1={y(value)} y2={y(value)} className="ov-gridline" /><text x="40" y={y(value) + 4} textAnchor="end" className="ov-axis">{axis(value)}</text></g>
            ))}
            {days.map((date, index) => <line key={date} x1={x(index)} x2={x(index)} y1={18} y2={168} className="ov-gridline ov-gridline-v" />)}
            {chunks.map((chunk, index) => {
              if (chunk.length < 2) return null;
              const path = chunk.map((point, at) => `${at ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
              return <g key={index}><path className="ov-area" d={`${path} L ${chunk.at(-1)!.x} 168 L ${chunk[0].x} 168 Z`} /><path className="ov-line" d={path} /></g>;
            })}
            {marks.map(mark => {
              const isSelected = mark.day === selected.day;
              const choose = () => setDay(mark.day);
              return (
                <g key={mark.day} className={`ov-mark${isSelected ? ' is-selected' : ''}`} tabIndex={0} role="button" aria-pressed={isSelected} aria-label={`${readable(mark.day, { weekday: 'long', month: 'short', day: 'numeric' })}, ${format(mark.value)}`}
                  onClick={choose} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(); } }}>
                  <title>{`${readable(mark.day)} · ${format(mark.value)}`}</title>
                  <circle cx={mark.x} cy={mark.y} r="16" fill="transparent" /><circle className="ov-point" cx={mark.x} cy={mark.y} r="5" />
                </g>
              );
            })}
            {days.map((date, index) => (
              <text key={date} x={x(index)} y="194" textAnchor="middle" className="ov-axis ov-axis-day">
                <tspan>{readable(date, { weekday: 'short' })}</tspan><tspan x={x(index)} dy="17" className="ov-axis-date">{readable(date)}</tspan>
              </text>
            ))}
          </svg>
          <p className="ov-week-caption" aria-live="polite"><strong>{format(selected.value)}</strong> · {readable(selected.day, { weekday: 'long', month: 'short', day: 'numeric' })}</p>
        </>
      ) : (
        <div className="ov-empty"><Icon name="chart" size={28} /><p>No {label.toLowerCase()} logged this week.</p>
          <button type="button" className="text-link" onClick={() => openCheckin('daily')}>Add a check-in <Icon name="arrow-right" size={14} /></button></div>
      )}
    </section>
  );
}

function CycleCard({ records }: { records: Entry[] }) {
  const entry = records.find(item => item.periodDate);
  const day = cycleDay(entry);
  const lengths = cycleLengths(records);
  const progress = day && lengths ? Math.min(day / lengths.last, 1) * 100 : 0;
  return (
    <section className="ov-card ov-cycle" aria-labelledby="ov-cycle-title">
      <div className="ov-card-head">
        <h2 id="ov-cycle-title"><Icon name="calendar" size={22} /> Cycle snapshot</h2>
        <Link className="ov-icon-link" to="/dashboard/cycle" aria-label="Open cycle tracker"><Icon name="arrow-up-right" size={18} /></Link>
      </div>
      <div className="ov-cycle-body">
        <div className="ov-ring">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="50" className="ov-ring-track" />
            {progress > 0 && <circle cx="60" cy="60" r="50" pathLength={100} strokeDasharray={`${progress} 100`} transform="rotate(-90 60 60)" className="ov-ring-fill" />}
          </svg>
          <p className="ov-ring-text"><span>{day ? 'Day' : 'Cycle day'}</span><strong>{day ?? '—'}</strong></p>
        </div>
        <dl className="ov-cycle-facts">
          <div><dt>Last recorded period</dt><dd>{periodRange(entry)}</dd></div>
          <div><dt>Last cycle length</dt><dd>{lengths ? `${lengths.last} days` : '—'}</dd></div>
          {lengths && lengths.count > 1 && <div><dt>Your logged cycles</dt><dd>{lengths.low}–{lengths.high} days</dd></div>}
        </dl>
      </div>
      <p className="ov-notice"><Icon name="info" size={16} /> {day ? 'No period prediction available (for now)' : 'Add a period start in the cycle tracker to see your cycle day'}</p>
    </section>
  );
}

function NoteCard({ note }: { note: Note }) {
  const care = note.tone === 'care';
  return (
    <section className={`ov-note${care ? ' is-care' : ''}`} aria-labelledby="ov-note-title">
      <span className="ov-note-icon"><Icon name={care ? 'alert' : 'bulb'} size={30} strokeWidth={1.4} /></span>
      <div className="ov-note-text">
        <h2 id="ov-note-title">{note.title}</h2>
        <p>{note.body}</p>
        {care && <Link to="/dashboard/insights" className="text-link">View your insights <Icon name="arrow-right" size={14} /></Link>}
      </div>
      {!care && <div className="ov-note-art" aria-hidden="true"><Sprig className="ov-note-sprig" /><span className="ov-note-script">You’ve got this!</span></div>}
    </section>
  );
}

export function Overview() {
  const { records, sample } = useWorkspace();
  const latest = records[0];
  const unit = movementUnit(latest);
  // Anything that needs attention sits right under the check-in; a gentle note waits at the end.
  const note = noteFor(latest, getGuidance(latest || {}, new Date(), records));
  return (
    <div className="ov">
      <Banner loggedToday={!sample && latest?.date === today()} lastDate={sample ? undefined : latest?.date} />
      {note.tone === 'care' && <NoteCard note={note} />}
      <div className="ov-stats">{buildStats(records, latest, unit).map(stat => <StatCard key={stat.id} stat={stat} />)}</div>
      <div className="ov-grid">
        <WeekCard records={records} unit={unit} />
        <CycleCard records={records} />
      </div>
      {note.tone !== 'care' && <NoteCard note={note} />}
    </div>
  );
}
