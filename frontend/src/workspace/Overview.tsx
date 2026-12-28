import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { readable, today } from '../lib/dates';
import { getGuidance } from '../lib/guidance';
import {
  GLASS_GUIDE, cycleDay, cycleLengths, dayWindow, deltaVsDaysAgo, firstName, greeting, moodWord, movementUnit, noteFor, periodRange,
  seriesFor, shiftDay, sleepLabel, valueOf, type Metric, type MovementUnit, type Note,
} from '../lib/overview';
import { PREDICTION_NOTE, predictPeriod, type Prediction } from '../lib/prediction';
import { useSession } from '../lib/session';
import { glassCount } from '../lib/takeaway';
import type { Entry } from '../lib/types';
import { TodayCard } from './TodayPlan';
import { METRICS, MetricChart } from './ui/MetricChart';
import { PageHeader } from './ui/PageHeader';
import { Segmented } from './ui/Segmented';
import { usePlan } from './usePlan';
import { useWorkspace } from './WorkspaceContext';

const sign = (value: number) => (value > 0 ? '+' : '−');

// What to do today comes first: the check-in, and when the last one was.
function Banner({ loggedToday, lastDate }: { loggedToday: boolean; lastDate?: string }) {
  const { openCheckin } = useWorkspace();
  return (
    <section className="glass ov-banner" aria-labelledby="ov-banner-title">
      <img className="ov-banner-woman" src="/assets/art/banner-woman-leaves.webp" alt="" width={360} height={230} />
      <img className="ov-banner-flower" src="/assets/art/banner-flower.webp" alt="" width={210} height={228} />
      <div>
        <h2 id="ov-banner-title">Your wellbeing, at your pace</h2>
        <p>Track your cycle, understand your body, and take small steps towards better health.</p>
        <button className="button button-primary" type="button" onClick={() => openCheckin('daily')}>
          {loggedToday ? 'Edit today’s check-in' : 'Start today’s check-in'} <Icon name="arrow-right" size={18} />
        </button>
        {lastDate && <p className="ov-banner-last">{loggedToday ? 'Today’s check-in is saved.' : `Last check-in: ${readable(lastDate, { weekday: 'long', month: 'long', day: 'numeric' })}.`}</p>}
      </div>
    </section>
  );
}

type Stat = {
  tone: Metric; title: string; icon: IconName; section: string; value: string; unit?: string;
  detail: string; change?: number; graphic?: ReactNode; meter?: ReactNode;
};

function Meter({ glasses }: { glasses: number }) {
  return <span className="ov-meter" aria-hidden="true">{Array.from({ length: GLASS_GUIDE }, (_, index) => <i key={index} className={index < glasses ? 'is-full' : undefined} />)}</span>;
}

function Bars({ values }: { values: (number | null)[] }) {
  const peak = Math.max(1, ...values.map(value => value ?? 0));
  const height = (value: number | null) => Math.max(3, ((value ?? 0) / peak) * 34);
  return (
    <svg viewBox="0 0 67 36" className="ov-bars" aria-hidden="true">
      {values.map((value, index) => <rect key={index} x={index * 10} width="6.5" rx="3" y={36 - height(value)} height={height(value)} />)}
    </svg>
  );
}

function buildStats(records: Entry[], entry: Entry | undefined, unit: MovementUnit): Stat[] {
  const week = entry ? Array.from({ length: 7 }, (_, index) => shiftDay(entry.date, index - 6)) : [];
  const [sleep, glasses, stress] = [valueOf(entry, 'sleep'), valueOf(entry, 'water'), valueOf(entry, 'stress')];
  const movement = valueOf(entry, 'movement', unit);
  const sleepChange = Math.round((deltaVsDaysAgo(records, entry, 7, 'sleep') ?? 0) * 60);
  const waterChange = deltaVsDaysAgo(records, entry, 1, 'water') ?? 0;
  const moveChange = deltaVsDaysAgo(records, entry, 7, 'movement', unit) ?? 0;
  const moveUnit = unit === 'minutes' ? 'min' : 'steps';
  return [
    {
      tone: 'sleep', title: 'Sleep', icon: 'moon', section: 'daily', value: sleep === null ? '—' : sleepLabel(sleep), change: sleepChange,
      detail: sleep === null ? 'Log the hours you slept' : sleepChange ? `${sign(sleepChange)}${Math.abs(sleepChange)} min vs last week` : 'Hours slept',
    },
    {
      tone: 'water', title: 'Water', icon: 'droplet', section: 'daily', change: waterChange,
      value: glasses === null ? '—' : `${glasses} / ${GLASS_GUIDE}`, unit: glasses === null ? undefined : 'glasses',
      detail: glasses === null ? 'Log your water' : waterChange ? `${sign(waterChange)}${glassCount(Math.abs(waterChange))} vs yesterday` : 'Glasses of 250 ml',
      meter: <Meter glasses={glasses ?? 0} />,
    },
    {
      tone: 'movement', title: 'Movement', icon: 'walk', section: 'lifestyle', change: moveChange,
      value: movement === null ? '—' : movement.toLocaleString('en-IN'), unit: movement === null ? undefined : moveUnit,
      detail: movement === null ? 'Log your movement' : moveChange ? `${sign(moveChange)}${Math.abs(moveChange).toLocaleString('en-IN')} ${moveUnit} vs last week` : unit === 'minutes' ? 'Minutes of exercise' : 'Steps walked',
      graphic: movement !== null && <Bars values={seriesFor(records, week, 'movement', unit)} />,
    },
    {
      tone: 'stress', title: 'Mood', icon: 'smile', section: 'daily', value: stress === null ? '—' : moodWord(stress),
      detail: stress === null ? 'Log how you feel' : `Stress ${stress} of 5`, graphic: <Icon name="heart" size={34} strokeWidth={1.4} className="ov-heart" />,
    },
  ];
}

function StatCard({ stat }: { stat: Stat }) {
  const { openCheckin } = useWorkspace();
  const value = stat.unit ? `${stat.value} ${stat.unit}` : stat.value;
  return (
    <button className={`glass ov-stat tone-${stat.tone}`} type="button" onClick={() => openCheckin(stat.section)} aria-label={`${stat.title}: ${value === '—' ? 'no entry' : value}. ${stat.detail}. Edit check-in.`}>
      <span className="icon-tile"><Icon name={stat.icon} size={28} /></span>
      <span className="ov-stat-main">
        <span className="ov-stat-title">{stat.title}</span>
        <span className="ov-stat-value">{stat.value}{stat.unit && <small> {stat.unit}</small>}</span>
      </span>
      {stat.graphic}
      <span className="ov-stat-foot">
        <span className="ov-stat-detail">{Boolean(stat.change) && <Icon name={stat.change! > 0 ? 'trend-up' : 'trend-down'} size={15} />}{stat.detail}</span>
        {stat.meter}
      </span>
    </button>
  );
}

const RANGES = [[7, '7 days'], [28, '4 weeks'], [91, '3 months']] as const;

function WeekCard() {
  const { records } = useWorkspace();
  const [metric, setMetric] = useState<Metric>('sleep');
  const [range, setRange] = useState<number>(7);
  return (
    <section className="glass panel" aria-labelledby="ov-week-title">
      <div className="panel-head">
        <h2 id="ov-week-title"><Icon name="bars" size={24} /> Your week at a glance</h2>
        <Segmented label="Choose what the chart shows" options={METRICS} value={metric} onChange={setMetric} />
      </div>
      <div aria-live="polite"><MetricChart metric={metric} days={dayWindow(records, range)} weekly={range === 91} /></div>
      <div className="ov-week-range">
        <span>{range === 91 ? 'Each point is a 7-day average.' : 'Each point is one day.'}</span>
        <Segmented label="Choose how far back the chart goes" options={RANGES} value={range} onChange={setRange} />
      </div>
    </section>
  );
}

const paused = 'Paused because a check-in this cycle mentions a possible pregnancy or an urgent symptom.';

export function NextPeriod({ prediction }: { prediction: Prediction }) {
  if (prediction.status !== 'ready') {
    return <div><dt>Next period</dt><dd><small>{prediction.status === 'paused' ? paused : 'Not enough data yet. Log at least two complete cycles.'}</small></dd></div>;
  }
  const { next, from, to } = prediction;
  const window = from === to ? readable(from) : `${readable(from)} – ${readable(to)}`;
  return to < today()
    ? <div><dt>Next period</dt><dd><small>The estimated window ({window}) has passed. Log a period start to update it.</small></dd></div>
    : <div><dt>Next period, estimated</dt><dd>{next < today() ? `By ${readable(to)}` : `Around ${readable(next)}`}<small>Likely to start {window}</small></dd></div>;
}

function CycleCard({ records }: { records: Entry[] }) {
  const entry = records.find(item => item.periodDate);
  const day = cycleDay(entry);
  const lengths = cycleLengths(records);
  const progress = day && lengths ? Math.min(day / lengths.last, 1) * 100 : 0;
  return (
    <section className="glass panel ov-cycle" aria-labelledby="ov-cycle-title">
      <div className="panel-head">
        <h2 id="ov-cycle-title"><Icon name="calendar" size={24} /> Cycle snapshot</h2>
        <Link className="icon-button" to="/dashboard/cycle" aria-label="Open cycle tracker"><Icon name="arrow-up-right" size={20} /></Link>
      </div>
      <div className="ov-cycle-body">
        <div className="ov-ring">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="52" className="ov-ring-track" />
            {progress > 0 && <circle cx="60" cy="60" r="52" pathLength={100} strokeDasharray={`${progress} 100`} transform="rotate(-90 60 60)" className="ov-ring-fill" />}
          </svg>
          <p className="ov-ring-text"><span>{day ? 'Day' : 'Cycle day'}</span><strong>{day ?? '—'}</strong></p>
        </div>
        <dl className="ov-cycle-facts">
          <div><dt>Last recorded period</dt><dd>{periodRange(entry)}</dd></div>
          <div><dt>Last cycle length</dt><dd>{lengths ? `${lengths.last} days` : '—'}{lengths && lengths.count > 1 && <small>{lengths.low}–{lengths.high} days over {lengths.count} cycles</small>}</dd></div>
          <NextPeriod prediction={predictPeriod(records)} />
        </dl>
      </div>
      <p className="estimate-note"><Icon name="info" size={17} /> {day ? PREDICTION_NOTE : 'Add a period start in the cycle tracker to see your cycle day.'}</p>
    </section>
  );
}

function NoteCard({ note }: { note: Note }) {
  const care = note.tone === 'care';
  return (
    <section className={`glass ov-note${care ? ' tone-danger' : ''}`} aria-labelledby="ov-note-title">
      <span className="icon-tile"><Icon name={care ? 'alert' : 'bulb'} size={24} /></span>
      <div>
        <h2 id="ov-note-title">{note.title}</h2>
        <p>{note.body}</p>
        {care && <Link to="/dashboard/insights" className="text-link">View your insights <Icon name="arrow-right" size={15} /></Link>}
      </div>
      {!care && <span className="ov-note-script" aria-hidden="true">You’ve got this!</span>}
    </section>
  );
}

export function Overview() {
  const { records } = useWorkspace();
  const account = usePlan();
  const name = firstName(useSession().info?.user?.full_name);
  const latest = records[0];
  const guidance = getGuidance(latest || {}, new Date(), records);
  // Anything that needs attention sits right under the check-in; a gentle note waits at the end.
  const note = noteFor(latest, guidance);
  return (
    <div className="ov">
      <PageHeader title={<>{greeting()}{name && `, ${name}`}<Icon name="sparkles" size={30} className="title-sparkle" /></>} intro="A gentle check-in with how you’re feeling today." />
      <Banner loggedToday={latest?.date === today()} lastDate={latest?.date} />
      {note.tone === 'care' && <NoteCard note={note} />}
      <div className="ov-stats">{buildStats(records, latest, movementUnit(latest)).map(stat => <StatCard key={stat.title} stat={stat} />)}</div>
      <TodayCard account={account} />
      <div className="ov-grid">
        <WeekCard />
        <CycleCard records={records} />
      </div>
      {note.tone !== 'care' && <NoteCard note={note} />}
    </div>
  );
}
