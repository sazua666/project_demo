import { useState } from 'react';
import { Link } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { daysBetween, readable, today } from '../lib/dates';
import { getGuidance } from '../lib/guidance';
import type { Entry } from '../lib/types';
import { useWorkspace } from './WorkspaceContext';

export function sleepLabel(value: number): string {
  const minutes = Math.round(value * 60);
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
}

function waterLabel(value: number): string {
  return `${Number((value / 0.25).toFixed(1))} cups`;
}

const moods = ['Very low', 'Low', 'Moderate', 'High', 'Very high'];
const qualities: Record<string, string> = { poor: 'Poor sleep', fair: 'Fair sleep', good: 'Good sleep', great: 'Great sleep' };
const activities: Record<string, string> = { low: 'Low activity', moderate: 'Moderate activity', high: 'High activity' };

type Tile = { title: string; name: IconName; tone: string; value: string; detail: string; section?: string; data: boolean };

function MetricTile({ tile }: { tile: Tile }) {
  const { openCheckin } = useWorkspace();
  return (
    <button className="metric-tile" type="button" onClick={() => openCheckin(tile.section || 'daily')} aria-label={`${tile.title}, ${tile.data ? tile.value : 'no entry'}. Edit check-in.`}>
      <span className="metric-top"><span className={`metric-icon ${tile.tone}`}><Icon name={tile.name} size={18} /></span><span className="metric-arrow"><Icon name="arrow-up-right" size={15} /></span></span>
      <span className="metric-label">{tile.title}</span><strong className="metric-value">{tile.value}</strong><span className="metric-detail">{tile.detail}</span>
    </button>
  );
}

function dashboardMetrics(entry: Entry | undefined): Tile[] {
  const present = (key: keyof Entry) => Number.isFinite(entry?.[key] as number);
  return [
    { title: 'Sleep', name: 'moon', tone: 'lavender', data: present('sleep'), value: present('sleep') ? sleepLabel(entry!.sleep!) : '—', detail: qualities[entry?.sleepQuality ?? ''] || (present('sleep') ? 'Hours logged' : 'Log hours slept') },
    { title: 'Stress', name: 'stress', tone: 'peach', data: present('stress'), value: present('stress') ? `${entry!.stress} / 5` : '—', detail: moods[(entry?.stress || 0) - 1] || 'Log how you feel' },
    { title: 'Water intake', name: 'droplet', tone: 'blue', data: present('water'), value: present('water') ? waterLabel(entry!.water!) : '—', detail: present('water') ? `${Number(entry!.water!.toFixed(2))} L logged` : 'Log water in litres' },
    { title: 'Steps', name: 'steps', tone: 'sage', section: 'lifestyle', data: present('steps'), value: present('steps') ? entry!.steps!.toLocaleString('en-IN') : '—', detail: activities[entry?.activity ?? ''] || (present('steps') ? 'Steps logged' : 'Log your movement') },
  ];
}

function CycleSnapshot({ entry }: { entry: Entry | undefined }) {
  const elapsed = entry?.periodDate ? daysBetween(entry.periodDate) + 1 : null;
  const known = elapsed !== null && Number.isFinite(elapsed) && elapsed > 0;
  const previousLength = entry?.previousPeriodDate && entry.periodDate ? daysBetween(entry.previousPeriodDate, entry.periodDate) : null;
  const validInterval = previousLength !== null && Number.isFinite(previousLength) && previousLength > 0;
  const arc = known && validInterval ? Math.min(elapsed / previousLength, 1) * 100 : 0;
  return (
    <section className="surface cycle-snapshot" aria-labelledby="cycle-snapshot-title">
      <div className="cycle-card-header"><div><h2 id="cycle-snapshot-title">Cycle at a glance</h2><p>Based on dates you log</p></div><Link className="icon-button cycle-link" to="/dashboard/cycle" aria-label="Open cycle tracker"><Icon name="arrow-up-right" size={18} /></Link></div>
      <div className="cycle-wheel">
        <svg viewBox="0 0 156 156" aria-hidden="true">
          <circle cx="78" cy="78" r="65" className="wheel-track" />
          <circle cx="78" cy="78" r="53" className="wheel-inner" />
          {arc > 0 && <circle cx="78" cy="78" r="65" pathLength={100} strokeDasharray={`${arc} 100`} transform="rotate(-90 78 78)" className="wheel-progress" />}
          {arc > 0 && <circle cx="78" cy="13" r="4" className="wheel-origin" />}
        </svg>
        <div className="cycle-wheel-text"><span>CYCLE DAY</span><strong>{known ? elapsed : '—'}</strong></div>
      </div>
      <div className="cycle-key"><span className="legend-dot" />{known ? 'Day 1 is your period start' : 'Add a start date to see your cycle day'}</div>
      <dl className="cycle-facts"><div><dt>Last period start</dt><dd>{readable(entry?.periodDate)}</dd></div><div><dt>Last logged cycle</dt><dd>{validInterval ? `${previousLength} days` : '—'}</dd></div></dl>
      <Link to="/dashboard/cycle" className="button button-outline cycle-cta">Open cycle tracker <Icon name="arrow-right" size={16} /></Link>
    </section>
  );
}

function InsightPreview({ entry, records }: { entry: Entry | undefined; records: Entry[] }) {
  const guidance = getGuidance(entry || {}, new Date(), records);
  const isFlag = guidance.level === 'urgent' || guidance.level === 'soon';
  const related = isFlag ? guidance.flags[0] : guidance.insights.find(insight => insight.kind !== 'cycle') || guidance.insights[0];
  return (
    <section className={`focus-card${isFlag ? ' focus-flag' : ''}`}>
      <div className="focus-icon"><Icon name={isFlag ? 'alert' : 'sparkles'} size={20} /></div>
      <div>
        <h2>{isFlag ? guidance.title : 'From your check-in'}</h2>
        <p>{related?.title || 'Log how you feel to get guidance based on your check-in.'}</p>
        <Link to="/dashboard/insights" className="text-link">View your insights <Icon name="arrow-right" size={14} /></Link>
      </div>
    </section>
  );
}

type Metric = 'sleep' | 'stress' | 'water' | 'steps';
const chartConfig: Record<Metric, { label: string; axes: number[]; suffix: string; format: (value: number) => string }> = {
  sleep: { label: 'Sleep', axes: [4, 6, 8, 10], suffix: 'h', format: sleepLabel },
  stress: { label: 'Stress', axes: [1, 2, 3, 4, 5], suffix: '', format: value => `${value} / 5` },
  water: { label: 'Water', axes: [0, 1, 2, 3], suffix: ' L', format: waterLabel },
  steps: { label: 'Steps', axes: [0, 4000, 8000, 12000], suffix: '', format: value => `${value.toLocaleString('en-IN')} steps` },
};

function TrendCard({ records }: { records: Entry[] }) {
  const { openCheckin } = useWorkspace();
  const [metric, setMetric] = useState<Metric>('sleep');
  const [range, setRange] = useState(7);
  const [day, setDay] = useState<string | null>(null);
  const { label, axes, suffix, format } = chartConfig[metric];
  const dates = Array.from({ length: range }, (_, index) => today(index - range + 1));
  const values = dates.map(date => {
    const value = records.find(item => item.date === date)?.[metric];
    return typeof value === 'number' ? value : null;
  });
  const finite = values.filter((value): value is number => value !== null && Number.isFinite(value));
  const peak = Math.max(...finite, 0);
  const low = Math.min(axes[0], ...finite);
  const high = Math.max(axes.at(-1)!, peak);
  const x = (index: number) => 49 + (index / (dates.length - 1)) * 518;
  const y = (value: number) => 113 - ((value - low) / (high - low)) * 99;
  type Point = { x: number; y: number; value: number; day: string };
  const chunks: Point[][] = [];
  values.forEach((value, index) => {
    if (value === null || !Number.isFinite(value)) return;
    const point = { x: x(index), y: y(value), value, day: dates[index] };
    const previous = values[index - 1];
    if (chunks.length && previous !== null && previous !== undefined && Number.isFinite(previous)) chunks.at(-1)!.push(point);
    else chunks.push([point]);
  });
  const marks = chunks.flat();
  const selected = marks.find(mark => mark.day === day) || marks.at(-1);
  const tickSet = range === 14 ? new Set([0, 2, 4, 6, 8, 10, 13]) : new Set(dates.map((_, index) => index));

  return (
    <section className="surface trend-card" aria-labelledby="trend-title">
      <div className="trend-top"><div><h2 id="trend-title">Wellness trends</h2><p>See your day-to-day changes</p></div>
        <label className="range-select"><span className="sr-only">Date range</span>
          <select value={range} onChange={event => { setRange(Number(event.target.value)); setDay(null); }}>
            <option value={7}>Last 7 days</option><option value={14}>Last 14 days</option>
          </select><Icon name="chevron-down" size={13} />
        </label>
      </div>
      <div className="chart-controls" aria-label="Trend metric">
        {(Object.keys(chartConfig) as Metric[]).map(key => (
          <button key={key} type="button" className={`chart-chip${key === metric ? ' selected' : ''}`} aria-pressed={key === metric} onClick={() => { setMetric(key); setDay(null); }}>{chartConfig[key].label}</button>
        ))}
      </div>
      {marks.length && selected ? (
        <>
          <div className="chart-main">
            <svg className="trend-chart" viewBox="0 0 583 146" role="group" aria-label={`${label} logged in the last ${range} days`}>
              <defs><linearGradient id="chart-gradient" x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="#dbc7e2" stopOpacity=".68" /><stop offset="1" stopColor="#f6edf6" stopOpacity=".16" /></linearGradient></defs>
              {axes.map(axis => (
                <g key={axis}><line x1="46" y1={y(axis)} x2="569" y2={y(axis)} className="chart-grid" /><text x="0" y={y(axis) + 4} className="chart-axis">{axis >= 1000 ? `${axis / 1000}k` : `${axis}${suffix}`}</text></g>
              ))}
              {chunks.map((chunk, index) => {
                if (chunk.length < 2) return null;
                const path = chunk.map((point, at) => `${at ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
                return <g key={index}><path className="chart-area" d={`${path} L ${chunk.at(-1)!.x} 114 L ${chunk[0].x} 114 Z`} /><path className="chart-line" d={path} /></g>;
              })}
              {marks.map(mark => {
                const isSelected = mark.day === selected.day;
                const choose = () => setDay(mark.day);
                return (
                  <g key={mark.day} className={`chart-mark${isSelected ? ' is-selected' : ''}`} tabIndex={0} role="button" aria-pressed={isSelected} aria-label={`${readable(mark.day)}, ${format(mark.value)}`}
                    onClick={choose} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(); } }}>
                    <title>{`${readable(mark.day)} · ${format(mark.value)}`}</title><circle cx={mark.x} cy={mark.y} r="13" fill="transparent" /><circle className="chart-point" cx={mark.x} cy={mark.y} r="4.3" />
                  </g>
                );
              })}
              {dates.map((date, index) => tickSet.has(index) ? <text key={date} x={x(index)} y="141" textAnchor="middle" className="chart-axis">{readable(date, range === 7 ? { weekday: 'short' } : { day: 'numeric' })}</text> : null)}
            </svg>
          </div>
          <div className="chart-caption"><span><i />{label}</span><span><strong>{format(selected.value)}</strong> · {readable(selected.day)}</span></div>
        </>
      ) : (
        <div className="chart-empty"><Icon name="chart" size={29} /><p>No {label.toLowerCase()} logged in this range</p><button type="button" className="text-link" onClick={() => openCheckin('daily')}>Add a check-in <Icon name="arrow-right" size={14} /></button></div>
      )}
    </section>
  );
}

export function Overview() {
  const { records, sample, openCheckin } = useWorkspace();
  const latest = records[0];
  const current = latest?.date === today();
  const realToday = !sample && current;
  return (
    <>
      <header className="page-heading dashboard-heading">
        <h1>Wellness overview</h1>
        <p>Track your cycle, notice patterns, and find guidance for how you feel.</p>
      </header>
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-art" aria-hidden="true" />
        <div className="hero-content">
          <span className="hero-kicker"><Icon name="sparkles" size={14} /> DAILY CHECK-IN</span>
          <h2 id="hero-title">Get to know <em>your rhythm.</em></h2>
          <p>Log your sleep, stress, and symptoms to see how they change over time.</p>
          <button className="button hero-button" type="button" onClick={() => openCheckin('daily')}><Icon name={realToday ? 'check' : 'plus'} size={18} /> {realToday ? 'Edit today’s check-in' : 'Start my check-in'}</button>
        </div>
      </section>
      <div className="dashboard-grid">
        <div className="dashboard-primary">
          <section aria-labelledby="snapshot-title">
            <div className="section-heading"><h2 id="snapshot-title">{current || !latest ? 'Today’s snapshot' : 'Latest snapshot'}</h2>{latest && <time dateTime={latest.date}>{readable(latest.date, { weekday: 'short', month: 'short', day: 'numeric' })}</time>}</div>
            <div className="metric-grid">{dashboardMetrics(latest).map(tile => <MetricTile key={tile.title} tile={tile} />)}</div>
          </section>
          <div className="trend-slot"><TrendCard records={records} /></div>
        </div>
        <aside className="dashboard-rail" aria-label="Cycle and insights">
          <CycleSnapshot entry={latest} />
          <InsightPreview entry={latest} records={records} />
        </aside>
      </div>
    </>
  );
}
