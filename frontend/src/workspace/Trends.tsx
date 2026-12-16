// Trends: line, bar and donut charts drawn as native SVG from the check-ins in the active storage mode.
// Days with nothing logged stay as gaps, never zero.
import { useEffect, useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import * as api from '../lib/api';
import { readable, today } from '../lib/dates';
import { useWorkspace } from './WorkspaceContext';

const RANGES = [14, 28, 90];
const W = 583;
const H = 170;
const LEFT = 49;
const RIGHT = 569;
const TOP = 12;
const BASE = 138;
const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });

// Categorical slots, validated for colour-vision separation on the card surface. Each slice also has a
// written label and value in its legend, so colour is never the only signal.
const SLOTS = ['#8e5f99', '#d9743f', '#2f74b8', '#4f8f3a', '#b8486c', '#a8820f'];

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

type Point = { key: string; title: string; value: number | null; short?: string };
type Select = (chart: string, key: string) => void;

const shortDay = (day: string) => readable(day);

function sleepLabel(value: number): string {
  const minutes = Math.round(value * 60);
  return minutes % 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes / 60}h`;
}

function ticks(low: number, high: number): number[] {
  const rough = (high - low) / 4 || 1;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = power * [1, 2, 5, 10].find(factor => factor * power >= rough)!;
  const first = Math.floor(low / step) * step;
  const count = Math.ceil((high - first) / step - 1e-9);
  return Array.from({ length: count + 1 }, (_, index) => Number((first + index * step).toFixed(4)));
}

function Table({ caption, headings, rows }: { caption: string; headings: string[]; rows: string[][] }) {
  return (
    <table className="sr-only"><caption>{caption}</caption>
      <thead><tr>{headings.map(heading => <th key={heading} scope="col">{heading}</th>)}</tr></thead>
      <tbody>{rows.map(([name, ...values]) => <tr key={name}><th scope="row">{name}</th>{values.map((value, index) => <td key={index}>{value}</td>)}</tr>)}</tbody>
    </table>
  );
}

function Empty({ message }: { message: string }) {
  const { openCheckin } = useWorkspace();
  return <div className="chart-empty"><Icon name="chart" size={29} /><p>{message}</p><button type="button" className="text-link" onClick={() => openCheckin()}>Add a check-in <Icon name="arrow-right" size={14} /></button></div>;
}

function AxisFrame({ marks, y, format }: { marks: number[]; y: (value: number) => number; format: (value: number) => string }) {
  return <>{marks.map(mark => <g key={mark}><line x1={LEFT - 3} y1={y(mark)} x2={RIGHT} y2={y(mark)} className="chart-grid" /><text x="0" y={y(mark) + 4} className="chart-axis">{format(mark)}</text></g>)}</>;
}

// Roughly six date labels, counted back from the most recent day so today is always labelled.
function DayTicks({ days, x }: { days: string[]; x: (index: number) => number }) {
  const every = Math.max(1, Math.ceil(days.length / 6));
  const labels: ReactNode[] = [];
  for (let index = days.length - 1; index >= 0; index -= every) {
    const anchor = index === days.length - 1 ? 'end' : index === 0 ? 'start' : 'middle';
    labels.push(<text key={days[index]} x={x(index)} y={H - 6} textAnchor={anchor} className="chart-axis">{shortDay(days[index])}</text>);
  }
  return <>{labels}</>;
}

function Caption({ label, selected, format }: { label: string; selected?: Point; format: (value: number) => string }) {
  return <div className="chart-caption"><span><i />{label}</span>{selected && selected.value !== null && <span><strong>{format(selected.value)}</strong> · {selected.title}</span>}</div>;
}

function Mark({ id, point, format, isSelected, onSelect, children }: { id: string; point: Point; format: (value: number) => string; isSelected: boolean; onSelect: Select; children: ReactNode }) {
  const label = `${point.title}, ${format(point.value!)}`;
  return (
    <g className={`chart-mark${isSelected ? ' is-selected' : ''}`} tabIndex={0} role="button" aria-pressed={isSelected} aria-label={label}
      onClick={() => onSelect(id, point.key)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(id, point.key); } }}>
      <title>{`${point.title} · ${format(point.value!)}`}</title>{children}
    </g>
  );
}

type LineOptions = { format: (value: number) => string; axis: (value: number) => string; domain: (values: number[]) => [number, number]; reference?: number };

function LineChart({ id, label, points, options, selectedKey, onSelect }: { id: string; label: string; points: Point[]; options: LineOptions; selectedKey?: string; onSelect: Select }) {
  const { format, axis, domain, reference } = options;
  const values = points.filter(point => point.value !== null && Number.isFinite(point.value));
  const [low, high] = domain(values.map(point => point.value!));
  const marks = ticks(low, high);
  const [bottom, top] = [marks[0], marks.at(-1)!];
  const y = (value: number) => TOP + (BASE - TOP) * (1 - (value - bottom) / (top - bottom));
  const x = (index: number) => LEFT + 4 + (RIGHT - LEFT - 8) * index / Math.max(points.length - 1, 1);
  type Plotted = Point & { cx: number; cy: number };
  const chunks: Plotted[][] = [];
  points.forEach((point, index) => {
    if (point.value === null || !Number.isFinite(point.value)) return;
    const mark = { ...point, cx: x(index), cy: y(point.value) };
    const previous = points[index - 1];
    if (index && previous.value !== null && Number.isFinite(previous.value)) chunks.at(-1)!.push(mark);
    else chunks.push([mark]);
  });
  const selected = values.find(point => point.key === selectedKey) || values.at(-1);
  return (
    <>
      <div className="chart-main">
        <svg className="trend-chart tr-chart" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={label}>
          <defs><linearGradient id={`tr-gradient-${id}`} x1="0" x2="0" y1="0" y2="1"><stop stopColor="#dbc7e2" stopOpacity=".68" /><stop offset="1" stopColor="#f6edf6" stopOpacity=".16" /></linearGradient></defs>
          <AxisFrame marks={marks} y={y} format={axis} />
          {reference !== undefined && <line className="tr-reference" x1={LEFT} x2={RIGHT} y1={y(reference)} y2={y(reference)} />}
          {chunks.map((chunk, index) => {
            if (chunk.length < 2) return null;
            const path = chunk.map((point, at) => `${at ? 'L' : 'M'} ${point.cx.toFixed(1)} ${point.cy.toFixed(1)}`).join(' ');
            return <g key={index}><path className="tr-area" fill={`url(#tr-gradient-${id})`} d={`${path} L ${chunk.at(-1)!.cx.toFixed(1)} ${BASE} L ${chunk[0].cx.toFixed(1)} ${BASE} Z`} /><path className="chart-line" d={path} /></g>;
          })}
          {chunks.flat().map(point => (
            <Mark key={point.key} id={id} point={point} format={format} isSelected={point.key === selected?.key} onSelect={onSelect}>
              <circle cx={point.cx} cy={point.cy} r="11" fill="transparent" /><circle className="chart-point" cx={point.cx} cy={point.cy} r="4.3" />
            </Mark>
          ))}
          <DayTicks days={points.map(point => point.key)} x={x} />
        </svg>
      </div>
      <Caption label={label} selected={selected} format={format} />
    </>
  );
}

type BarOptions = { format: (value: number) => string; axis: (value: number) => string; reference?: number; dayLabels?: boolean };

function BarChart({ id, label, bars, options, selectedKey, onSelect }: { id: string; label: string; bars: Point[]; options: BarOptions; selectedKey?: string; onSelect: Select }) {
  const { format, axis, reference, dayLabels } = options;
  const values = bars.filter(bar => bar.value !== null && Number.isFinite(bar.value));
  const marks = ticks(0, Math.max(reference || 0, ...values.map(bar => bar.value!)) * 1.08 || 1);
  const top = marks.at(-1)!;
  const y = (value: number) => TOP + (BASE - TOP) * (1 - value / top);
  const slot = (RIGHT - LEFT) / bars.length;
  const width = Math.max(Math.min(slot - 2, slot * 0.72, 38), 1.5);
  const x = (index: number) => LEFT + slot * (index + 0.5);
  const selected = values.find(bar => bar.key === selectedKey) || values.at(-1);
  return (
    <>
      <div className="chart-main">
        <svg className="trend-chart tr-chart" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={label}>
          <AxisFrame marks={marks} y={y} format={axis} />
          {bars.map((bar, index) => {
            if (bar.value === null || !Number.isFinite(bar.value) || bar.value <= 0) return null;
            const left = x(index) - width / 2;
            const head = y(bar.value);
            const round = Math.min(4, width / 2, BASE - head);
            const d = `M${left} ${BASE}V${head + round}q0 ${-round} ${round} ${-round}h${width - 2 * round}q${round} 0 ${round} ${round}V${BASE}Z`;
            return (
              <Mark key={bar.key} id={id} point={bar} format={format} isSelected={bar.key === selected?.key} onSelect={onSelect}>
                <rect x={x(index) - slot / 2} y={TOP} width={slot} height={BASE - TOP} fill="transparent" /><path className="tr-bar" d={d} />
              </Mark>
            );
          })}
          {reference !== undefined && <line className="tr-reference" x1={LEFT} x2={RIGHT} y1={y(reference)} y2={y(reference)} />}
          {dayLabels
            ? <DayTicks days={bars.map(bar => bar.key)} x={x} />
            : bars.map((bar, index) => <text key={bar.key} x={x(index)} y={H - 6} textAnchor="middle" className="chart-axis">{bar.short}</text>)}
        </svg>
      </div>
      <Caption label={label} selected={selected} format={format} />
    </>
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
      <ul className="tr-legend">{slices.map(slice => (
        <li key={slice.label}>
          <span className="tr-swatch" aria-hidden="true"><svg viewBox="0 0 10 10" width="10" height="10"><rect width="10" height="10" rx="3" fill={slice.color} /></svg></span>
          <span>{slice.label}{slice.note && <small>{slice.note}</small>}</span><strong>{total ? Math.round(slice.value / total * 100) : 0}%</strong>
        </li>
      ))}</ul>
    </div>
  );
}

function ChartCard({ id, title, summary, note, wide = false, children }: { id: string; title: string; summary: string; note?: string; wide?: boolean; children: ReactNode }) {
  return (
    <section className={`surface trend-card tr-card${wide ? ' tr-wide' : ''}`} id={`tr-${id}`} aria-labelledby={`tr-${id}-title`}>
      <div className="trend-top"><div><h2 id={`tr-${id}-title`}>{title}</h2>{summary && <p>{summary}</p>}</div></div>
      <div className="tr-body">{children}</div>
      {note && <p className="tr-note">{note}</p>}
    </section>
  );
}

function weekBlocks(days: string[]): string[][] {
  const blocks: string[][] = [];
  for (let stop = days.length; stop > 0; stop -= 7) blocks.unshift(days.slice(Math.max(0, stop - 7), stop));
  return blocks;
}

export function Trends() {
  const { records: entries, sample, syncActive } = useWorkspace();
  const [range, setRange] = useState(28);
  const [selection, setSelection] = useState<Record<string, string>>({});
  const [account, setAccount] = useState<{ state: 'off' | 'loading' | 'none' | 'ready'; data?: api.AccountTrends }>({ state: 'off' });
  const loadAccount = syncActive && !sample;
  const byDate = new Map(entries.map(entry => [entry.date, entry]));
  const days = Array.from({ length: range }, (_, index) => today(index - range + 1));
  const onSelect: Select = (chart, key) => setSelection(current => ({ ...current, [chart]: key }));

  // Meal logs live in the account database, so the energy split needs a signed-in account.
  useEffect(() => {
    if (!loadAccount) {
      setAccount({ state: 'off' });
      return;
    }
    let live = true;
    setAccount({ state: 'loading' });
    api.accountTrends(today(), range)
      .then(data => { if (live) setAccount({ state: data.meal_days > 0 ? 'ready' : 'none', data }); })
      .catch(() => { if (live) setAccount({ state: 'none' }); });
    return () => { live = false; };
  }, [loadAccount, range]);

  function series(key: 'sleep' | 'weight' | 'water'): Point[] {
    return days.map(day => {
      const value = byDate.get(day)?.[key];
      return { key: day, title: readable(day, { weekday: 'short', month: 'short', day: 'numeric' }), value: typeof value === 'number' && Number.isFinite(value) ? value : null };
    });
  }

  function sleepCard() {
    const points = series('sleep');
    const logged = points.filter(point => point.value !== null);
    if (logged.length < 2) return <ChartCard id="sleep" title="Sleep" summary=""><Empty message="Log your sleep on two different days to see a line here." /></ChartCard>;
    const average = logged.reduce((sum, point) => sum + point.value!, 0) / logged.length;
    const short = logged.filter(point => point.value! < 7).length;
    const summary = `Average ${sleepLabel(average)} over ${logged.length} nights, ${short} under 7 hours. Dashed line: 7 hours.`;
    return (
      <ChartCard id="sleep" title="Sleep" summary={summary}>
        <LineChart id="sleep" label="Sleep" points={points} selectedKey={selection.sleep} onSelect={onSelect} options={{
          format: sleepLabel, axis: value => `${value}h`, reference: 7,
          domain: values => [Math.max(0, Math.floor(Math.min(7, ...values)) - 1), Math.min(24, Math.ceil(Math.max(7, ...values)) + 1)],
        }} />
        <Table caption="Sleep by day" headings={['Day', 'Hours']} rows={points.map(point => [point.title, point.value === null ? 'No entry' : number.format(point.value)])} />
      </ChartCard>
    );
  }

  function weightCard() {
    const points = series('weight');
    const logged = points.filter(point => point.value !== null);
    if (logged.length < 2) return <ChartCard id="weight" title="Weight" summary=""><Empty message="Add your weight in a check-in on two different days to see a line here." /></ChartCard>;
    const [first, last] = [logged[0], logged.at(-1)!];
    const summary = `${number.format(first.value!)} kg on ${readable(first.key)} and ${number.format(last.value!)} kg on ${readable(last.key)}, logged on ${logged.length} of ${range} days.`;
    return (
      <ChartCard id="weight" title="Weight" summary={summary}>
        <LineChart id="weight" label="Weight" points={points} selectedKey={selection.weight} onSelect={onSelect} options={{
          format: value => `${number.format(value)} kg`, axis: value => `${value}`,
          domain: values => [Math.min(...values) - 0.5, Math.max(...values) + 0.5],
        }} />
        <Table caption="Weight by day" headings={['Day', 'Kilograms']} rows={points.map(point => [point.title, point.value === null ? 'No entry' : number.format(point.value)])} />
      </ChartCard>
    );
  }

  function waterCard() {
    const points = series('water');
    const logged = points.filter(point => point.value !== null);
    if (logged.length < 2) return <ChartCard id="water" title="Water" summary=""><Empty message="Log water on two different days to see your daily intake here." /></ChartCard>;
    const average = logged.reduce((sum, point) => sum + point.value!, 0) / logged.length;
    const summary = `Average ${number.format(average)} L a day on the ${logged.length} days you logged water.`;
    return (
      <ChartCard id="water" title="Water" summary={summary}>
        <BarChart id="water" label="Water" bars={points} selectedKey={selection.water} onSelect={onSelect} options={{ format: value => `${number.format(value)} L`, axis: value => `${value} L`, dayLabels: true }} />
        <Table caption="Water by day" headings={['Day', 'Litres']} rows={points.map(point => [point.title, point.value === null ? 'No entry' : number.format(point.value)])} />
      </ChartCard>
    );
  }

  function exerciseCard() {
    const target = 150;
    const weeks: Point[] = weekBlocks(days).map(block => {
      const minutes = block.map(day => byDate.get(day)?.exerciseMinutes).filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
      return { key: block[0], short: readable(block[0]), title: `${readable(block[0])} to ${readable(block.at(-1))}`, value: minutes.length ? minutes.reduce((sum, value) => sum + value, 0) : null };
    });
    const active = weeks.filter(week => week.value !== null);
    if (!active.length) return <ChartCard id="exercise" title="Weekly exercise" summary=""><Empty message="Log exercise minutes in a check-in to compare your weeks here." /></ChartCard>;
    const summary = `${active.filter(week => week.value! >= target).length} of ${weeks.length} weeks reached ${target} minutes. Dashed line: ${target}-minute weekly guide.`;
    return (
      <ChartCard id="exercise" title="Weekly exercise" summary={summary} note="Each bar is 7 days, labelled by its first day. WHO guidance suggests at least 150 minutes of moderate activity a week for adults.">
        <BarChart id="exercise" label="Exercise minutes" bars={weeks} selectedKey={selection.exercise} onSelect={onSelect} options={{ format: value => `${number.format(value)} min`, axis: value => `${value}`, reference: target }} />
        <Table caption="Exercise minutes by week" headings={['Week', 'Minutes']} rows={weeks.map(week => [week.title, week.value === null ? 'No entry' : number.format(week.value)])} />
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
    if (!loggedDays) return <ChartCard id="symptoms" title="Symptoms you logged" summary=""><Empty message="Log symptoms in a check-in to see which kinds come up most often." /></ChartCard>;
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
    if (account.state === 'off' || account.state === 'none') return null;
    if (account.state === 'loading') return <ChartCard id="energy" title="Where your energy came from" summary=""><p className="tr-loading" role="status">Loading your meal logs…</p></ChartCard>;
    const data = account.data!;
    const share = data.macro_split;
    const summary = `Carbs ${share.carbs}%, protein ${share.protein}% and fat ${share.fat}% of the energy in meals logged on ${data.meal_days} ${data.meal_days === 1 ? 'day' : 'days'}.`;
    const slices = MACROS.map(([key, label], index) => ({ label, value: share[key], color: SLOTS[index] }));
    return (
      <ChartCard id="energy" title="Where your energy came from" summary={summary} note="From the meals saved in your account.">
        <Donut label={`Share of energy. ${summary}`} slices={slices} centre={[String(data.meal_days), data.meal_days === 1 ? 'meal day' : 'meal days']} />
        <Table caption="Share of energy" headings={['Nutrient', 'Percent']} rows={slices.map(slice => [slice.label, `${slice.value}%`])} />
      </ChartCard>
    );
  }

  return (
    <>
      <header className="page-heading tr-heading">
        <div><h1>Trends</h1><p>See how your sleep, body, habits and symptoms change across the days you log.</p></div>
        <label className="range-select"><span className="sr-only">Date range</span>
          <select value={range} onChange={event => { setRange(Number(event.target.value)); setSelection({}); }}>
            {RANGES.map(value => <option key={value} value={value}>Last {value} days</option>)}
          </select><Icon name="chevron-down" size={13} />
        </label>
      </header>
      {sample && <div className="page-sample-notice"><span /> You’re viewing example data. Add a check-in to start your own trends.</div>}
      <div className="tr-grid">
        {sleepCard()}{weightCard()}{waterCard()}{exerciseCard()}{symptomsCard()}{energyCard()}
      </div>
      <p className="page-footnote"><Icon name="shield" size={15} /> Trends are for self-reflection, not a diagnosis. Talk to a doctor about anything that worries you.</p>
    </>
  );
}
