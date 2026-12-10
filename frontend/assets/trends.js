// Trends: line, bar and donut charts drawn as native SVG from the check-ins in the active storage mode.
// Days with nothing logged stay as gaps, never zero.
import { icon } from './icons.js';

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
const MACROS = [['carbs', 'Carbs'], ['protein', 'Protein'], ['fat', 'Fat']];

function today(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function readable(day, options = { month: 'short', day: 'numeric' }) {
  return new Date(`${day}T12:00:00`).toLocaleDateString('en-IN', options);
}

function escape(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function sleepLabel(value) {
  const minutes = Math.round(value * 60);
  return minutes % 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes / 60}h`;
}

function ticks(low, high) {
  const rough = (high - low) / 4 || 1;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = power * [1, 2, 5, 10].find(factor => factor * power >= rough);
  const first = Math.floor(low / step) * step;
  const count = Math.ceil((high - first) / step - 1e-9);
  return Array.from({ length: count + 1 }, (_, index) => Number((first + index * step).toFixed(4)));
}

function table(caption, headings, rows) {
  return `<table class="sr-only"><caption>${escape(caption)}</caption><thead><tr>${headings.map(heading => `<th scope="col">${escape(heading)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(([name, ...values]) => `<tr><th scope="row">${escape(name)}</th>${values.map(value => `<td>${escape(value)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function empty(message) {
  return `<div class="chart-empty">${icon('chart', 29)}<p>${escape(message)}</p><button type="button" class="text-link" data-action="start">Add a check-in ${icon('arrow-right', 14)}</button></div>`;
}

function axisFrame(marks, y, format) {
  return marks.map(mark => `<line x1="${LEFT - 3}" y1="${y(mark)}" x2="${RIGHT}" y2="${y(mark)}" class="chart-grid"/><text x="0" y="${y(mark) + 4}" class="chart-axis">${format(mark)}</text>`).join('');
}

// Roughly six date labels, counted back from the most recent day so today is always labelled.
function dayTicks(days, x) {
  const every = Math.max(1, Math.ceil(days.length / 6));
  const labels = [];
  for (let index = days.length - 1; index >= 0; index -= every) {
    const anchor = index === days.length - 1 ? 'end' : index === 0 ? 'start' : 'middle';
    labels.push(`<text x="${x(index)}" y="${H - 6}" text-anchor="${anchor}" class="chart-axis">${readable(days[index])}</text>`);
  }
  return labels.join('');
}

function caption(label, selected, format) {
  return `<div class="chart-caption"><span><i></i>${escape(label)}</span>${selected ? `<span><strong>${escape(format(selected.value))}</strong> · ${escape(selected.title)}</span>` : ''}</div>`;
}

function markButton(id, point, format, isSelected, shape) {
  return `<g class="chart-mark${isSelected ? ' is-selected' : ''}" tabindex="0" role="button" aria-pressed="${isSelected}" data-tr-chart="${id}" data-tr-key="${point.key}" aria-label="${escape(`${point.title}, ${format(point.value)}`)}">
    <title>${escape(`${point.title} · ${format(point.value)}`)}</title>${shape}</g>`;
}

function lineChart(id, label, points, { format, axis, domain, reference }, selectedKey) {
  const values = points.filter(point => Number.isFinite(point.value));
  const [low, high] = domain(values.map(point => point.value));
  const marks = ticks(low, high);
  const [bottom, top] = [marks[0], marks.at(-1)];
  const y = value => TOP + (BASE - TOP) * (1 - (value - bottom) / (top - bottom));
  const x = index => LEFT + 4 + (RIGHT - LEFT - 8) * index / Math.max(points.length - 1, 1);
  const chunks = [];
  points.forEach((point, index) => {
    if (!Number.isFinite(point.value)) return;
    const mark = { ...point, cx: x(index), cy: y(point.value) };
    if (index && Number.isFinite(points[index - 1].value)) chunks.at(-1).push(mark);
    else chunks.push([mark]);
  });
  const selected = values.find(point => point.key === selectedKey) || values.at(-1);
  const paths = chunks.map(chunk => {
    const path = chunk.map((point, index) => `${index ? 'L' : 'M'} ${point.cx.toFixed(1)} ${point.cy.toFixed(1)}`).join(' ');
    return chunk.length < 2 ? '' : `<path class="tr-area" fill="url(#tr-gradient-${id})" d="${path} L ${chunk.at(-1).cx.toFixed(1)} ${BASE} L ${chunk[0].cx.toFixed(1)} ${BASE} Z"/><path class="chart-line" d="${path}"/>`;
  }).join('');
  const dots = chunks.flat().map(point => markButton(id, point, format, point.key === selected.key,
    `<circle cx="${point.cx}" cy="${point.cy}" r="11" fill="transparent"/><circle class="chart-point" cx="${point.cx}" cy="${point.cy}" r="4.3"/>`)).join('');
  return `<div class="chart-main"><svg class="trend-chart tr-chart" viewBox="0 0 ${W} ${H}" role="group" aria-label="${escape(label)}">
      <defs><linearGradient id="tr-gradient-${id}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#dbc7e2" stop-opacity=".68"/><stop offset="1" stop-color="#f6edf6" stop-opacity=".16"/></linearGradient></defs>
      ${axisFrame(marks, y, axis)}
      ${reference !== undefined ? `<line class="tr-reference" x1="${LEFT}" x2="${RIGHT}" y1="${y(reference)}" y2="${y(reference)}"/>` : ''}
      ${paths}${dots}${dayTicks(points.map(point => point.key), x)}
    </svg></div>${caption(label, selected, format)}`;
}

function barChart(id, label, bars, { format, axis, reference, dayLabels }, selectedKey) {
  const values = bars.filter(bar => Number.isFinite(bar.value));
  const marks = ticks(0, Math.max(reference || 0, ...values.map(bar => bar.value)) * 1.08 || 1);
  const top = marks.at(-1);
  const y = value => TOP + (BASE - TOP) * (1 - value / top);
  const slot = (RIGHT - LEFT) / bars.length;
  const width = Math.max(Math.min(slot - 2, slot * 0.72, 38), 1.5);
  const x = index => LEFT + slot * (index + 0.5);
  const selected = values.find(bar => bar.key === selectedKey) || values.at(-1);
  const shapes = bars.map((bar, index) => {
    if (!Number.isFinite(bar.value) || bar.value <= 0) return '';
    const left = x(index) - width / 2;
    const head = y(bar.value);
    const round = Math.min(4, width / 2, BASE - head);
    const d = `M${left} ${BASE}V${head + round}q0 ${-round} ${round} ${-round}h${width - 2 * round}q${round} 0 ${round} ${round}V${BASE}Z`;
    return markButton(id, bar, format, bar.key === selected.key,
      `<rect x="${x(index) - slot / 2}" y="${TOP}" width="${slot}" height="${BASE - TOP}" fill="transparent"/><path class="tr-bar" d="${d}"/>`);
  }).join('');
  const labels = dayLabels ? dayTicks(bars.map(bar => bar.key), x)
    : bars.map((bar, index) => `<text x="${x(index)}" y="${H - 6}" text-anchor="middle" class="chart-axis">${escape(bar.short)}</text>`).join('');
  return `<div class="chart-main"><svg class="trend-chart tr-chart" viewBox="0 0 ${W} ${H}" role="group" aria-label="${escape(label)}">
      ${axisFrame(marks, y, axis)}${shapes}
      ${reference !== undefined ? `<line class="tr-reference" x1="${LEFT}" x2="${RIGHT}" y1="${y(reference)}" y2="${y(reference)}"/>` : ''}
      ${labels}
    </svg></div>${caption(label, selected, format)}`;
}

function donut(label, slices, centre) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  const shown = slices.filter(slice => slice.value > 0);
  const gap = shown.length > 1 ? 0.7 : 0;
  let start = 0;
  const arcs = shown.map(slice => {
    const share = slice.value / total * 100;
    const length = Math.max(share - gap, 0.3);
    const arc = `<circle class="tr-slice" cx="60" cy="60" r="48" pathLength="100" stroke="${slice.color}" stroke-dasharray="${length} ${100 - length}" stroke-dashoffset="${-(start + gap / 2)}"><title>${escape(`${slice.label}: ${Math.round(share)}%${slice.detail ? `, ${slice.detail}` : ''}`)}</title></circle>`;
    start += share;
    return arc;
  }).join('');
  const legend = slices.map(slice => `<li><span class="tr-swatch" aria-hidden="true"><svg viewBox="0 0 10 10" width="10" height="10"><rect width="10" height="10" rx="3" fill="${slice.color}"/></svg></span>
    <span>${escape(slice.label)}${slice.note ? `<small>${escape(slice.note)}</small>` : ''}</span><strong>${total ? Math.round(slice.value / total * 100) : 0}%</strong></li>`).join('');
  return `<div class="tr-donut-wrap">
      <div class="tr-donut"><svg viewBox="0 0 120 120" role="img" aria-label="${escape(label)}"><g transform="rotate(-90 60 60)"><circle class="tr-donut-track" cx="60" cy="60" r="48"/>${arcs}</g></svg>
        <div class="tr-donut-centre" aria-hidden="true"><strong>${escape(centre[0])}</strong><span>${escape(centre[1])}</span></div></div>
      <ul class="tr-legend">${legend}</ul>
    </div>`;
}

function card(id, title, summary, body, { wide = false, note = '' } = {}) {
  return `<section class="surface trend-card tr-card${wide ? ' tr-wide' : ''}" id="tr-${id}" aria-labelledby="tr-${id}-title">
    <div class="trend-top"><div><h2 id="tr-${id}-title">${escape(title)}</h2>${summary ? `<p>${escape(summary)}</p>` : ''}</div></div>
    <div class="tr-body" data-tr-body="${id}">${body}</div>
    ${note ? `<p class="tr-note">${escape(note)}</p>` : ''}
  </section>`;
}

function weekBlocks(days) {
  const blocks = [];
  for (let stop = days.length; stop > 0; stop -= 7) blocks.unshift(days.slice(Math.max(0, stop - 7), stop));
  return blocks;
}

export function mountTrends(root, { entries = [], sample = false, loadAccount = null } = {}) {
  let range = 28;
  const selection = {};
  let account = null;
  let accountState = loadAccount ? 'loading' : 'off';
  const byDate = new Map(entries.map(entry => [entry.date, entry]));

  function days() {
    return Array.from({ length: range }, (_, index) => today(index - range + 1));
  }

  function series(key) {
    return days().map(day => {
      const value = byDate.get(day)?.[key];
      return { key: day, title: readable(day, { weekday: 'short', month: 'short', day: 'numeric' }), value: Number.isFinite(value) ? value : null };
    });
  }

  const charts = {
    sleep() {
      const points = series('sleep');
      const logged = points.filter(point => point.value !== null);
      if (logged.length < 2) return card('sleep', 'Sleep', '', empty('Log your sleep on two different days to see a line here.'));
      const average = logged.reduce((sum, point) => sum + point.value, 0) / logged.length;
      const short = logged.filter(point => point.value < 7).length;
      const summary = `Average ${sleepLabel(average)} over ${logged.length} nights, ${short} under 7 hours. Dashed line: 7 hours.`;
      return card('sleep', 'Sleep', summary, lineChart('sleep', 'Sleep', points, {
        format: sleepLabel, axis: value => `${value}h`, reference: 7,
        domain: values => [Math.max(0, Math.floor(Math.min(7, ...values)) - 1), Math.min(24, Math.ceil(Math.max(7, ...values)) + 1)],
      }, selection.sleep) + table('Sleep by day', ['Day', 'Hours'], points.map(point => [point.title, point.value === null ? 'No entry' : number.format(point.value)])));
    },
    weight() {
      const points = series('weight');
      const logged = points.filter(point => point.value !== null);
      if (logged.length < 2) return card('weight', 'Weight', '', empty('Add your weight in a check-in on two different days to see a line here.'));
      const [first, last] = [logged[0], logged.at(-1)];
      const summary = `${number.format(first.value)} kg on ${readable(first.key)} and ${number.format(last.value)} kg on ${readable(last.key)}, logged on ${logged.length} of ${range} days.`;
      return card('weight', 'Weight', summary, lineChart('weight', 'Weight', points, {
        format: value => `${number.format(value)} kg`, axis: value => `${value}`,
        domain: values => [Math.min(...values) - 0.5, Math.max(...values) + 0.5],
      }, selection.weight) + table('Weight by day', ['Day', 'Kilograms'], points.map(point => [point.title, point.value === null ? 'No entry' : number.format(point.value)])));
    },
    water() {
      const points = series('water');
      const logged = points.filter(point => point.value !== null);
      if (logged.length < 2) return card('water', 'Water', '', empty('Log water on two different days to see your daily intake here.'));
      const average = logged.reduce((sum, point) => sum + point.value, 0) / logged.length;
      const summary = `Average ${number.format(average)} L a day on the ${logged.length} days you logged water.`;
      return card('water', 'Water', summary, barChart('water', 'Water', points, {
        format: value => `${number.format(value)} L`, axis: value => `${value} L`, dayLabels: true,
      }, selection.water) + table('Water by day', ['Day', 'Litres'], points.map(point => [point.title, point.value === null ? 'No entry' : number.format(point.value)])));
    },
    exercise() {
      const target = 150;
      const weeks = weekBlocks(days()).map(block => {
        const minutes = block.map(day => byDate.get(day)?.exerciseMinutes).filter(Number.isFinite);
        return {
          key: block[0], short: readable(block[0]), title: `${readable(block[0])} to ${readable(block.at(-1))}`,
          value: minutes.length ? minutes.reduce((sum, value) => sum + value, 0) : null,
        };
      });
      const active = weeks.filter(week => week.value !== null);
      if (!active.length) return card('exercise', 'Weekly exercise', '', empty('Log exercise minutes in a check-in to compare your weeks here.'));
      const summary = `${active.filter(week => week.value >= target).length} of ${weeks.length} weeks reached ${target} minutes. Dashed line: ${target}-minute weekly guide.`;
      return card('exercise', 'Weekly exercise', summary, barChart('exercise', 'Exercise minutes', weeks, {
        format: value => `${number.format(value)} min`, axis: value => `${value}`, reference: target,
      }, selection.exercise) + table('Exercise minutes by week', ['Week', 'Minutes'], weeks.map(week => [week.title, week.value === null ? 'No entry' : number.format(week.value)])),
      { note: 'Each bar is 7 days, labelled by its first day. WHO guidance suggests at least 150 minutes of moderate activity a week for adults.' });
    },
    symptoms() {
      const counts = new Map(SYMPTOM_GROUPS.map(group => [group.id, 0]));
      let loggedDays = 0;
      for (const day of days()) {
        const symptoms = byDate.get(day)?.symptoms || [];
        if (symptoms.length) loggedDays += 1;
        for (const group of SYMPTOM_GROUPS) {
          if (group.symptoms.some(symptom => symptoms.includes(symptom))) counts.set(group.id, counts.get(group.id) + 1);
        }
      }
      if (!loggedDays) return card('symptoms', 'Symptoms you logged', '', empty('Log symptoms in a check-in to see which kinds come up most often.'));
      const slices = SYMPTOM_GROUPS.map((group, index) => ({
        label: group.label, value: counts.get(group.id), color: SLOTS[index], detail: `${counts.get(group.id)} days`,
        note: `${counts.get(group.id)} ${counts.get(group.id) === 1 ? 'day' : 'days'}`,
      }));
      const top = [...slices].sort((a, b) => b.value - a.value)[0];
      const summary = `Symptoms on ${loggedDays} of ${range} days. ${top.label} came up most, on ${top.value} ${top.value === 1 ? 'day' : 'days'}.`;
      return card('symptoms', 'Symptoms you logged', summary,
        donut(`Share of symptom days by kind. ${summary}`, slices, [String(loggedDays), loggedDays === 1 ? 'day' : 'days'])
        + table('Days each kind of symptom was logged', ['Kind', 'Days'], slices.map(slice => [slice.label, String(slice.value)])),
        { note: 'A day counts once for each kind of symptom logged on it.' });
    },
    energy() {
      if (accountState === 'off' || accountState === 'none') return '';
      if (accountState === 'loading') return card('energy', 'Where your energy came from', '', '<p class="tr-loading" role="status">Loading your meal logs…</p>');
      const share = account.macro_split;
      const summary = `Carbs ${share.carbs}%, protein ${share.protein}% and fat ${share.fat}% of the energy in meals logged on ${account.meal_days} ${account.meal_days === 1 ? 'day' : 'days'}.`;
      const slices = MACROS.map(([key, label], index) => ({ label, value: share[key], color: SLOTS[index] }));
      return card('energy', 'Where your energy came from', summary,
        donut(`Share of energy. ${summary}`, slices, [String(account.meal_days), account.meal_days === 1 ? 'meal day' : 'meal days'])
        + table('Share of energy', ['Nutrient', 'Percent'], slices.map(slice => [slice.label, `${slice.value}%`])),
        { note: 'From the meals saved in your account.' });
    },
  };

  function render(focus) {
    root.innerHTML = `<header class="page-heading tr-heading">
        <div><h1>Trends</h1><p>See how your sleep, body, habits and symptoms change across the days you log.</p></div>
        <label class="range-select"><span class="sr-only">Date range</span><select data-tr-range>${RANGES.map(days => `<option value="${days}"${days === range ? ' selected' : ''}>Last ${days} days</option>`).join('')}</select>${icon('chevron-down', 13)}</label>
      </header>
      ${sample ? '<div class="page-sample-notice"><span></span> You’re viewing example data. Add a check-in to start your own trends.</div>' : ''}
      <div class="tr-grid">${Object.values(charts).map(chart => chart()).join('')}</div>
      <p class="page-footnote">${icon('shield', 15)} Trends are for self-reflection, not a diagnosis. Talk to a doctor about anything that worries you.</p>`;
    if (focus) root.querySelector(focus)?.focus({ preventScroll: true });
  }

  function select(chart, key) {
    selection[chart] = key;
    render(`[data-tr-chart="${chart}"][data-tr-key="${key}"]`);
  }

  root.addEventListener('click', event => {
    const mark = event.target.closest('[data-tr-chart]');
    if (mark && root.contains(mark)) select(mark.dataset.trChart, mark.dataset.trKey);
  });
  root.addEventListener('keydown', event => {
    const mark = event.target.closest?.('[data-tr-chart]');
    if (!mark || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    select(mark.dataset.trChart, mark.dataset.trKey);
  });
  root.addEventListener('change', event => {
    if (!event.target.matches('[data-tr-range]')) return;
    range = Number(event.target.value);
    for (const key of Object.keys(selection)) delete selection[key];
    if (loadAccount) fetchAccount();
    render('[data-tr-range]');
  });

  async function fetchAccount() {
    accountState = 'loading';
    const asked = range;
    try {
      const result = await loadAccount(asked);
      if (asked !== range || !root.isConnected) return;
      account = result;
      accountState = result.meal_days > 0 ? 'ready' : 'none';
    } catch {
      if (asked !== range) return;
      accountState = 'none';
    }
    if (root.isConnected && root.querySelector('.tr-grid')) {
      const focused = document.activeElement?.matches('[data-tr-range]') ? '[data-tr-range]' : null;
      render(focused);
    }
  }

  render();
  if (loadAccount) fetchAccount();
}
