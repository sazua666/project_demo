import { icon, brandMark } from './icons.js';
import { mountCheckin } from './checkin.js';
import { mountCycle } from './cycle.js';
import { mountInsights } from './insights.js';
import { getGuidance } from './guidance.js';
import { parseLogArchive, MAX_LOG_ARCHIVE_BYTES } from './records.js';
import { mountTrends } from './trends.js';
import { mountChat } from './chat.js';
import * as server from './sync.js';

const BRAND = 'PMOS-SAKHI';
const STORAGE_KEY = 'pmos-sakhi-wellness-v1';
const app = document.querySelector('#app');
const nav = [
  ['dashboard', 'Overview', 'home'],
  ['cycle', 'Cycle tracker', 'calendar'],
  ['check-in', 'Daily check-in', 'clipboard'],
  ['insights', 'Your insights', 'sparkles'],
  ['food', 'Food guide', 'plate'],
  ['trends', 'Trends', 'chart'],
  ['chat', 'Ask Sakhi', 'chat'],
];
const extraNav = [
  ['evidence', 'Evidence library', 'book'],
  ['privacy', 'Data & privacy', 'shield'],
];

function today(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function fromDay(day) {
  return new Date(`${day}T12:00:00`);
}

function readable(day, options = { month: 'short', day: 'numeric' }) {
  if (!day || !Number.isFinite(fromDay(day).getTime())) return '—';
  return fromDay(day).toLocaleDateString('en-IN', options);
}

function daysBetween(start, end = today()) {
  return Math.round((fromDay(end) - fromDay(start)) / 86400000);
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && Array.isArray(saved.entries)) return saved;
  } catch {
    return { entries: [], sample: true };
  }
  return { entries: [], sample: true };
}

let state = load();
let routeData = {};
let chartMetric = 'sleep';
let chartRange = 7;
let chartDay = null;
let mobileOpen = false;
let syncActive = false;
let syncSample = false;
let syncEntries = [];
let sessionInfo = null;
let checkingSession = false;
let restoringSync = true;
let writing = false;
let syncMode = 'signin';

const sampleEntry = {
  age: 29, stress: 2, sleep: 7 + 20 / 60, sleepQuality: 'good',
  water: 1.5, steps: 6240, activity: 'moderate', exerciseType: 'Walking',
  exerciseMinutes: 32, weight: 63, height: 164, cycleRegularity: 'regular',
  periodDate: today(-15), previousPeriodDate: today(-44), periodLength: 5,
  symptoms: ['acne', 'mood-changes'], hairAreas: [], redFlags: [],
  pregnancy: 'no', diet: 'vegetarian', foodPreferences: [], notes: '',
};

function samples() {
  const sleep = [7 + 20 / 60, 7.7, 7.15, 6.65, 7.95, 7.65, 6.4, 7.2, 7.45, 6.9, 7.8, 7.35, 6.75, 7.15];
  const stress = [2, 2, 3, 3, 2, 3, 4, 3, 2, 3, 4, 2, 3, 4];
  const water = [1.5, 1.75, 1.5, 1.25, 1.75, 1.5, 1.25, 1.5, 1.5, 1.75, 1.25, 1.5, 1.75, 1.5];
  return sleep.map((hours, index) => ({
    ...sampleEntry,
    date: today(-index),
    sleep: hours,
    stress: stress[index],
    water: water[index],
    steps: index === 0 ? sampleEntry.steps : 4310 + index * 129,
    symptoms: index === 0 ? sampleEntry.symptoms : index % 3 === 0 ? ['cramps'] : [],
  }));
}

const showingSample = () => syncActive ? syncSample : state.sample;
const personalEntries = () => syncActive ? syncEntries : state.entries;
const entries = () => (showingSample() ? samples() : [...personalEntries()].sort((a, b) => b.date.localeCompare(a.date)));

function save(nextState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    state = nextState;
    return true;
  } catch {
    state = nextState;
    return false;
  }
}

function navItem([page, label, name], active) {
  return `<a class="nav-item${active === page ? ' is-active' : ''}" href="#${page}" ${active === page ? 'aria-current="page"' : ''}>${icon(name, 19)}<span>${label}</span></a>`;
}

function currentPage() {
  const page = location.hash.slice(1);
  return [...nav, ...extraNav].some(([id]) => page === id) ? page : 'dashboard';
}

function go(page, data = {}) {
  routeData = { page, ...data };
  mobileOpen = false;
  if (currentPage() === page && location.hash) render();
  else location.hash = page;
}

function showToast(message) {
  const toast = document.querySelector('#toast');
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => { toast.hidden = true; }, 4750);
}

function changeMobile(open) {
  mobileOpen = open;
  app.classList.toggle('menu-open', open);
  const button = document.querySelector('[data-action="menu"]');
  button?.setAttribute('aria-expanded', String(open));
  if (open) document.querySelector('.sidebar .nav-item')?.focus();
  else button?.focus();
}

function render() {
  const page = currentPage();
  if (routeData.page !== page) routeData = {};
  const records = entries();
  const latest = records[0];
  const sample = showingSample();
  const startLabel = personalEntries().find(entry => entry.date === today()) ? 'Edit check-in' : 'Log check-in';
  app.innerHTML = `
    <aside class="sidebar" id="site-sidebar" aria-label="${BRAND}">
      <a class="brand" href="#dashboard" aria-label="${BRAND} home">
        <span class="brand-mark">${brandMark()}</span><span class="brand-word">PMOS-SAKHI<span class="brand-period">.</span></span>
      </a>
      <nav class="primary-nav" aria-label="Main navigation">
        <span class="nav-caption">WORKSPACE</span>
        ${nav.map(item => navItem(item, page)).join('')}
      </nav>
      <nav class="utility-nav" aria-label="Resources">
        <span class="nav-caption">RESOURCES</span>
        ${extraNav.map(item => navItem(item, page)).join('')}
      </nav>
      <div class="sidebar-privacy">
        <span class="privacy-mark">${icon('lock', 16)}</span>
        <div><strong>${syncActive ? 'Server sync on' : 'Browser storage'}</strong><span>${syncActive ? escape(`Signed in as ${sessionInfo?.user?.full_name || 'you'}.`) : 'Logs stay in this browser.'}</span></div>
      </div>
    </aside>
    <button class="mobile-scrim" type="button" aria-label="Close navigation" data-action="close-menu"></button>
    <div class="shell">
      <header class="topbar">
        <div class="topbar-inner">
          <div class="topbar-left">
            <button class="icon-button mobile-menu" type="button" aria-label="Open navigation" aria-controls="site-sidebar" aria-expanded="false" data-action="menu">${icon('menu', 22)}</button>
            <a class="mobile-brand" href="#dashboard" aria-label="${BRAND} home">PMOS-SAKHI<span>.</span></a>
            <span class="top-date">${icon('calendar', 16)} <time datetime="${today()}">${readable(today(), {weekday:'long', month:'long', day:'numeric'})}</time></span>
          </div>
          <div class="topbar-actions">
            ${sample ? `<button type="button" class="sample-badge" data-action="sample-info"><span></span> Sample data</button>` : ''}
            <button class="button button-primary header-log" type="button" data-action="start">${icon('plus', 17)} <span>${startLabel}</span></button>
          </div>
        </div>
      </header>
      <main class="main-content" id="main-content" tabindex="-1"></main>
      <footer class="site-footer"><span>${BRAND} · Cycle &amp; wellness</span><a href="#evidence">How guidance is built ${icon('arrow-up-right', 12)}</a></footer>
    </div>
    <dialog class="aara-dialog" id="aara-dialog"></dialog>
    <div class="toast" id="toast" role="status" hidden></div>
  `;
  app.classList.toggle('menu-open', mobileOpen);
  const content = document.querySelector('#main-content');
  if (page === 'dashboard') mountDashboard(content, records, sample);
  if (page === 'cycle') mountCycle(content, { entries: records, sample, onLog: openCheckin, onView: entry => openCheckin('daily', entry.date) });
  if (page === 'check-in') mountCheckin(content, {
    entry: editableEntry(routeData.date || today()), section: routeData.section,
    lockDate: personalEntries().some(entry => entry.date === (routeData.date || today())),
    storageLabel: syncActive ? 'This check-in will be saved to your server database.' : 'Your check-ins are stored in this browser.',
    onSave: saveCheckin, onCancel: () => go('dashboard'),
  });
  if (['insights', 'food', 'evidence'].includes(page)) {
    const insightEntry = records.find(record => record.date === routeData.entryDate) || latest;
    mountInsights(content, {
      entry: insightEntry,
      entries: records.filter(record => !insightEntry || record.date <= insightEntry.date),
      sample,
      onLog: openCheckin,
      section: { insights: 'overview', food: 'food', evidence: 'sources' }[page],
      onSection: section => {
        const destination = { overview: 'insights', food: 'food', sources: 'evidence' }[section];
        if (destination === currentPage()) return;
        history.replaceState(null, '', `#${destination}`);
        routeData = { page: destination, entryDate: insightEntry?.date };
        for (const link of document.querySelectorAll('.nav-item')) {
          const active = link.hash === `#${destination}`;
          link.classList.toggle('is-active', active);
          if (active) link.setAttribute('aria-current', 'page');
          else link.removeAttribute('aria-current');
        }
        document.title = `${[...nav, ...extraNav].find(item => item[0] === destination)[1]} · ${BRAND}`;
      },
    });
  }
  if (page === 'trends') mountTrends(content, {
    entries: records, sample, onLog: openCheckin,
    // Meal logs live in the account database, so the energy split needs a signed-in account.
    loadAccount: syncActive && !sample ? days => server.accountTrends(today(), days) : null,
  });
  if (page === 'chat') mountChat(content, {
    signedIn: syncActive, track: sessionInfo?.user?.track, access: syncActive ? '' : chatAccess(),
    history: server.chatHistory, send: server.sendChat, onSignedOut: signedOut,
  });
  if (page === 'privacy') mountPrivacy(content);
  document.title = `${[...nav, ...extraNav].find(item => item[0] === page)?.[1] || 'Wellness'} · ${BRAND}`;
  if (routeData.notice) {
    showToast(routeData.notice);
    delete routeData.notice;
  }
}

function editableEntry(date) {
  const existing = personalEntries().find(item => item.date === date);
  if (existing) return { ...existing };
  const previous = [...personalEntries()].filter(item => item.date <= date).sort((a, b) => b.date.localeCompare(a.date))[0] || {};
  const prefilled = {};
  for (const key of ['age','height','weight','diet','foodPreferences','cycleRegularity','periodDate','previousPeriodDate','periodLength']) {
    if (previous[key] !== undefined) prefilled[key] = previous[key];
  }
  return { date, ...prefilled };
}

function openCheckin(section = 'daily', date = today()) {
  go('check-in', { section: typeof section === 'string' ? section : 'daily', date: typeof date === 'string' ? date : today() });
}

async function saveCheckin(entry) {
  const validDate = typeof entry.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(entry.date) ? entry.date : today();
  const nextEntry = { ...entry, date: validDate };
  if (restoringSync || writing) return;
  if (syncActive) {
    writing = true;
    try {
      await server.putEntry(nextEntry);
      syncEntries = [...syncEntries.filter(record => record.date !== validDate), nextEntry];
      syncSample = false;
      go('insights', { entryDate: validDate, notice: 'Check-in saved to your database.' });
    } catch (error) {
      if (error.status === 401) signedOut();
      showToast(error.message);
    } finally {
      writing = false;
    }
    return;
  }
  const persisted = save({ sample: false, entries: [...state.entries.filter(record => record.date !== validDate), nextEntry] });
  go('insights', {
    entryDate: validDate,
    notice: persisted ? 'Check-in saved on this device.' : 'Browser storage is unavailable. This check-in will last for this visit only.',
  });
}

function sleepLabel(value) {
  const minutes = Math.round(value * 60);
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
}

function waterLabel(value) {
  return `${Number((value / 0.25).toFixed(1))} cups`;
}

function metricTile({ title, name, tone, value, detail, section, data }) {
  return `<button class="metric-tile" type="button" data-action="start" data-section="${section || 'daily'}" aria-label="${title}, ${data ? value : 'no entry'}. Edit check-in.">
    <span class="metric-top"><span class="metric-icon ${tone}">${icon(name, 18)}</span><span class="metric-arrow">${icon('arrow-up-right', 15)}</span></span>
    <span class="metric-label">${title}</span><strong class="metric-value">${value}</strong><span class="metric-detail">${detail}</span>
  </button>`;
}

const moods = ['Very low', 'Low', 'Moderate', 'High', 'Very high'];
const qualities = { poor: 'Poor sleep', fair: 'Fair sleep', good: 'Good sleep', great: 'Great sleep' };
const activities = { low: 'Low activity', moderate: 'Moderate activity', high: 'High activity' };

function dashboardMetrics(entry) {
  const present = key => Number.isFinite(entry?.[key]);
  const items = [
    {title:'Sleep',name:'moon',tone:'lavender',data:present('sleep'),value:present('sleep') ? sleepLabel(entry.sleep) : '—',detail:qualities[entry?.sleepQuality] || (present('sleep') ? 'Hours logged' : 'Log hours slept')},
    {title:'Stress',name:'stress',tone:'peach',data:present('stress'),value:present('stress') ? `${entry.stress} / 5` : '—',detail:moods[(entry?.stress || 0) - 1] || 'Log how you feel'},
    {title:'Water intake',name:'droplet',tone:'blue',data:present('water'),value:present('water') ? waterLabel(entry.water) : '—',detail:present('water') ? `${Number(entry.water.toFixed(2))} L logged` : 'Log water in litres'},
    {title:'Steps',name:'steps',tone:'sage',section:'lifestyle',data:present('steps'),value:present('steps') ? entry.steps.toLocaleString('en-IN') : '—',detail:activities[entry?.activity] || (present('steps') ? 'Steps logged' : 'Log your movement')},
  ];
  return items.map(metricTile).join('');
}

function cycleSnapshot(entry) {
  const elapsed = entry?.periodDate ? daysBetween(entry.periodDate) + 1 : null;
  const known = Number.isFinite(elapsed) && elapsed > 0;
  const previousLength = entry?.previousPeriodDate && entry.periodDate ? daysBetween(entry.previousPeriodDate, entry.periodDate) : null;
  const validInterval = Number.isFinite(previousLength) && previousLength > 0;
  const arc = known && validInterval ? Math.min(elapsed / previousLength, 1) * 100 : 0;
  return `<section class="surface cycle-snapshot" aria-labelledby="cycle-snapshot-title">
    <div class="cycle-card-header"><div><h2 id="cycle-snapshot-title">Cycle at a glance</h2><p>Based on dates you log</p></div><a class="icon-button cycle-link" href="#cycle" aria-label="Open cycle tracker">${icon('arrow-up-right', 18)}</a></div>
    <div class="cycle-wheel">
      <svg viewBox="0 0 156 156" aria-hidden="true">
        <circle cx="78" cy="78" r="65" class="wheel-track"/>
        <circle cx="78" cy="78" r="53" class="wheel-inner"/>
        ${arc > 0 ? `<circle cx="78" cy="78" r="65" pathLength="100" stroke-dasharray="${arc} 100" transform="rotate(-90 78 78)" class="wheel-progress"/>` : ''}
        ${arc > 0 ? `<circle cx="78" cy="13" r="4" class="wheel-origin"/>` : ''}
      </svg>
      <div class="cycle-wheel-text"><span>CYCLE DAY</span><strong>${known ? elapsed : '—'}</strong></div>
    </div>
    <div class="cycle-key"><span class="legend-dot"></span>${known ? 'Day 1 is your period start' : 'Add a start date to see your cycle day'}</div>
    <dl class="cycle-facts"><div><dt>Last period start</dt><dd>${readable(entry?.periodDate)}</dd></div><div><dt>Last logged cycle</dt><dd>${validInterval ? `${previousLength} days` : '—'}</dd></div></dl>
    <a href="#cycle" class="button button-outline cycle-cta">Open cycle tracker ${icon('arrow-right', 16)}</a>
  </section>`;
}

function escape(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function insightPreview(entry, records) {
  const guidance = getGuidance(entry || {}, new Date(), records);
  const isFlag = guidance.level === 'urgent' || guidance.level === 'soon';
  const related = isFlag ? guidance.flags[0] : guidance.insights.find(insight => insight.kind !== 'cycle') || guidance.insights[0];
  return `<section class="focus-card${isFlag ? ' focus-flag' : ''}">
    <div class="focus-icon">${icon(isFlag ? 'alert' : 'sparkles', 20)}</div>
    <div>
      <h2>${isFlag ? escape(guidance.title) : 'From your check-in'}</h2>
      <p>${escape(related?.title || 'Log how you feel to get guidance based on your check-in.')}</p>
      <a href="#insights" class="text-link">View your insights ${icon('arrow-right', 14)}</a>
    </div>
  </section>`;
}

const chartConfig = {
  sleep: {label:'Sleep', axes:[4, 6, 8, 10], suffix:'h', format:sleepLabel},
  stress: {label:'Stress', axes:[1, 2, 3, 4, 5], suffix:'', format:value => `${value} / 5`},
  water: {label:'Water', axes:[0, 1, 2, 3], suffix:' L', format:waterLabel},
  steps: {label:'Steps', axes:[0, 4000, 8000, 12000], suffix:'', format:value => `${value.toLocaleString('en-IN')} steps`},
};

function chartMarkup(records) {
  const {label, axes, suffix, format} = chartConfig[chartMetric];
  const dates = Array.from({length: chartRange}, (_, index) => today(index - chartRange + 1));
  const values = dates.map(day => records.find(item => item.date === day)?.[chartMetric] ?? null);
  const peak = Math.max(...values, 0);
  const low = Math.min(axes[0], ...values.filter(Number.isFinite));
  const high = Math.max(axes.at(-1), peak);
  const x = index => 49 + (index / (dates.length - 1)) * 518;
  const y = value => 113 - ((value - low) / (high - low)) * 99;
  const chunks = [];
  values.forEach((value, index) => {
    if (!Number.isFinite(value)) return;
    const last = chunks.at(-1);
    const point = { x: x(index), y: y(value), value, day: dates[index] };
    if (last && Number.isFinite(values[index - 1])) last.push(point);
    else chunks.push([point]);
  });
  const marks = chunks.flat();
  const selected = marks.find(mark => mark.day === chartDay) || marks.at(-1);
  const tickSet = chartRange === 14 ? new Set([0, 2, 4, 6, 8, 10, 13]) : new Set(dates.map((_, index) => index));
  const lines = chunks.map(chunk => {
    if (chunk.length < 2) return '';
    const path = chunk.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
    return `<path class="chart-area" d="${path} L ${chunk.at(-1).x} 114 L ${chunk[0].x} 114 Z"/><path class="chart-line" d="${path}"/>`;
  }).join('');
  return `<section class="surface trend-card" aria-labelledby="trend-title">
    <div class="trend-top"><div><h2 id="trend-title">Wellness trends</h2><p>See your day-to-day changes</p></div>
      <label class="range-select"><span class="sr-only">Date range</span><select data-chart-range><option value="7" ${chartRange === 7 ? 'selected' : ''}>Last 7 days</option><option value="14" ${chartRange === 14 ? 'selected' : ''}>Last 14 days</option></select>${icon('chevron-down', 13)}</label></div>
    <div class="chart-controls" aria-label="Trend metric">${Object.entries(chartConfig).map(([key, option]) => `<button type="button" class="chart-chip${key === chartMetric ? ' selected' : ''}" data-metric="${key}" aria-pressed="${key === chartMetric}">${option.label}</button>`).join('')}</div>
    ${marks.length ? `<div class="chart-main"><svg class="trend-chart" viewBox="0 0 583 146" role="group" aria-label="${label} logged in the last ${chartRange} days">
      <defs><linearGradient id="chart-gradient" x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#dbc7e2" stop-opacity=".68"/><stop offset="1" stop-color="#f6edf6" stop-opacity=".16"/></linearGradient></defs>
      ${axes.map(axis => `<line x1="46" y1="${y(axis)}" x2="569" y2="${y(axis)}" class="chart-grid"/><text x="0" y="${y(axis) + 4}" class="chart-axis">${axis >= 1000 ? `${axis / 1000}k` : `${axis}${suffix}`}</text>`).join('')}
      ${lines}
      ${marks.map(({x: cx, y: cy, day, value}) => `<g class="chart-mark${day === selected.day ? ' is-selected' : ''}" tabindex="0" role="button" aria-pressed="${day === selected.day}" data-chart-day="${day}" aria-label="${readable(day)}, ${format(value)}">
        <title>${readable(day)} · ${format(value)}</title><circle cx="${cx}" cy="${cy}" r="13" fill="transparent"/><circle class="chart-point" cx="${cx}" cy="${cy}" r="4.3"/>
      </g>`).join('')}
      ${dates.map((date, index) => tickSet.has(index) ? `<text x="${x(index)}" y="141" text-anchor="middle" class="chart-axis">${readable(date, chartRange === 7 ? { weekday: 'short' } : {day:'numeric'})}</text>` : '').join('')}
    </svg></div><div class="chart-caption"><span><i></i>${label}</span><span><strong>${format(selected.value)}</strong> · ${readable(selected.day)}</span></div>` :
    `<div class="chart-empty">${icon('chart', 29)}<p>No ${label.toLowerCase()} logged in this range</p><button type="button" class="text-link" data-action="start">Add a check-in ${icon('arrow-right', 14)}</button></div>`}
  </section>`;
}

function mountDashboard(content, records, sample) {
  const latest = records[0];
  const current = latest?.date === today();
  const realToday = !sample && current;
  content.innerHTML = `
    <header class="page-heading dashboard-heading">
      <h1>Wellness overview</h1>
      <p>Track your cycle, notice patterns, and find guidance for how you feel.</p>
    </header>
    <section class="hero" aria-labelledby="hero-title">
      <div class="hero-art" aria-hidden="true"></div>
      <div class="hero-content">
        <span class="hero-kicker">${icon('sparkles', 14)} DAILY CHECK-IN</span>
        <h2 id="hero-title">Get to know <em>your rhythm.</em></h2>
        <p>Log your sleep, stress, and symptoms to see how they change over time.</p>
        <button class="button hero-button" type="button" data-action="start">${icon(realToday ? 'check' : 'plus', 18)} ${realToday ? 'Edit today’s check-in' : 'Start my check-in'}</button>
      </div>
    </section>
    <div class="dashboard-grid">
      <div class="dashboard-primary">
        <section aria-labelledby="snapshot-title">
          <div class="section-heading"><h2 id="snapshot-title">${current || !latest ? 'Today’s snapshot' : 'Latest snapshot'}</h2>${latest ? `<time datetime="${latest.date}">${readable(latest.date, { weekday:'short', month:'short', day:'numeric' })}</time>` : ''}</div>
          <div class="metric-grid">${dashboardMetrics(latest)}</div>
        </section>
        <div class="trend-slot">${chartMarkup(records)}</div>
      </div>
      <aside class="dashboard-rail" aria-label="Cycle and insights">
        ${cycleSnapshot(latest)}
        ${insightPreview(latest, records)}
      </aside>
    </div>
  `;
}

function mountPrivacy(content) {
  const count = personalEntries().length;
  const location = syncActive ? 'your server database' : 'this browser';
  content.innerHTML = `<header class="page-heading"><h1>Data &amp; privacy</h1><p>Choose where your check-ins are saved and manage your records.</p></header>
    <div class="data-grid">
      <section class="surface data-card"><div class="metric-icon lavender">${icon('lock', 20)}</div><h2>${syncActive ? 'Server records' : 'Browser records'}</h2><p>${syncActive ? 'These records sync to your account or private server. Files you download may contain sensitive information.' : 'These records stay in browser storage. Download a copy before clearing site data or switching browsers.'}</p><p class="data-count">${count} personal ${count === 1 ? 'check-in' : 'check-ins'} in ${location}</p>
        <div class="data-actions"><button type="button" class="button button-outline" data-action="export" ${count ? '' : 'disabled'}>${icon('download', 17)} Download my logs</button>
        <label class="button button-outline data-import">${icon('plus', 16)} Import logs<input type="file" accept="application/json,.json" data-import-file aria-label="Import PMOS-SAKHI logs from a JSON file"></label></div>
      </section>
      <section class="surface data-card" id="sync-card">${syncCard()}</section>
      <section class="surface data-card"><div class="metric-icon peach">${icon('chart', 20)}</div><h2>Sample dashboard</h2><p>Explore the app with fictional check-ins. Your personal records stay saved separately.</p><button type="button" class="button button-outline" data-action="toggle-sample">${icon(showingSample() ? 'user' : 'chart', 17)} ${showingSample() ? 'Switch to my dashboard' : 'Show sample dashboard'}</button></section>
      <section class="surface data-card"><div class="metric-icon peach">${icon('trash', 20)}</div><h2>Clear my logs</h2><p>Permanently delete the personal check-ins in ${location}.</p><button type="button" class="button button-danger" data-action="delete" ${count ? '' : 'disabled'}>${icon('trash', 17)} Delete personal logs</button></section>
      ${syncActive ? `<section class="surface data-card"><div class="metric-icon peach">${icon('user', 20)}</div><h2>Delete my account</h2><p>Permanently delete your account, profile, logs and chat history from the server. Check-ins kept in this browser are not affected.</p><button type="button" class="button button-danger" data-action="delete-account">${icon('trash', 17)} Delete my account</button></section>` : ''}
    </div>`;
  if (sessionInfo === null && !checkingSession) refreshSession();
}

// The sign-in or sign-up form, shown in Data & privacy and in Ask Sakhi.
function accountForm() {
  if (syncMode === 'register') {
    return `
      <form class="sync-form" data-sync-form="register">
        <label for="sync-name">Full name</label>
        <input id="sync-name" type="text" name="full_name" autocomplete="name" required maxlength="100">
        <label for="sync-phone">Phone</label>
        <input id="sync-phone" type="tel" name="phone" autocomplete="tel" required maxlength="25" aria-describedby="sync-phone-help">
        <span class="sync-help" id="sync-phone-help">10 to 15 digits.</span>
        <label for="sync-email">Email</label>
        <input id="sync-email" type="email" name="email" autocomplete="email" required maxlength="254">
        <label for="sync-password">Password</label>
        <input id="sync-password" type="password" name="password" autocomplete="new-password" required minlength="8" maxlength="128" aria-describedby="sync-password-help">
        <span class="sync-help" id="sync-password-help">At least 8 characters with uppercase, lowercase, a number and a symbol.</span>
        <label class="sync-check"><input type="checkbox" name="consent" required> I agree to ${BRAND} storing my account details and wellness logs to support self-management.</label>
        <button type="submit" class="button button-primary">Create account and use sync</button>
      </form>
      <button type="button" class="text-link sync-switch" data-action="sync-mode" data-mode="signin">Already have an account? Sign in</button>`;
  }
  return `
      <form class="sync-form" data-sync-form="signin">
        <label for="sync-email">Email</label>
        <input id="sync-email" type="email" name="email" autocomplete="email" required maxlength="254">
        <label for="sync-password">Password</label>
        <input id="sync-password" type="password" name="password" autocomplete="current-password" required maxlength="128">
        <label class="sync-check"><input type="checkbox" name="remember"> Keep me signed in for 30 days</label>
        <button type="submit" class="button button-primary">Sign in and use sync</button>
      </form>
      <button type="button" class="text-link sync-switch" data-action="sync-mode" data-mode="register">New here? Create an account</button>`;
}

// What a signed-out visitor can do from the chat page without leaving it.
function chatAccess() {
  if (sessionInfo === null) return '<p>Checking the connection…</p>';
  if (sessionInfo.enabled === false) return '<p>Server sync is unavailable in this setup, so chat is off.</p>';
  if (sessionInfo.authenticated) return `<button type="button" class="button button-primary" data-action="start-sync">${icon('user', 17)} Use server sync</button>`;
  return accountForm();
}

function syncCard() {
  let details;
  const user = sessionInfo?.user;
  if (syncActive) {
    details = `<p>${user ? `Signed in as <strong>${escape(user.full_name)}</strong> (${escape(user.email)}). ` : ''}New check-ins go to your database. You can use this browser only again at any time.</p>
      <div class="data-actions"><button type="button" class="button button-outline" data-action="stop-sync">Use this browser only</button>
      ${state.entries.length ? '<button type="button" class="button button-outline" data-action="copy-browser">Copy browser logs to server</button>' : ''}</div>`;
  } else if (sessionInfo === null) {
    details = '<p>Checking the connection…</p>';
  } else if (sessionInfo.enabled === false) {
    details = '<p>Server sync is unavailable in this setup. Browser storage and JSON downloads are available.</p>';
  } else if (sessionInfo.authenticated) {
    details = '<p>Activate sync to save new check-ins to your database and access them when you reconnect.</p><button type="button" class="button button-primary" data-action="start-sync">Use server sync</button>';
  } else {
    const intro = syncMode === 'register'
      ? 'Create an account to keep check-ins in your database and chat with Sakhi.'
      : `Sign in to your ${BRAND} account to keep check-ins in your database and chat with Sakhi.`;
    details = `<p>${intro}</p>${accountForm()}`;
  }
  return `<div class="metric-icon sage">${icon('cycle', 20)}</div><h2>Server sync</h2>${details}`;
}

async function refreshSession() {
  checkingSession = true;
  try {
    sessionInfo = await server.getSession();
  } catch {
    sessionInfo = { enabled: false };
  } finally {
    checkingSession = false;
    const card = document.querySelector('#sync-card');
    if (card) card.innerHTML = syncCard();
  }
}

async function startSync() {
  syncEntries = await server.readEntries();
  syncActive = true;
  syncSample = false;
  render();
  showToast('Server sync is on.');
}

async function stopSync() {
  await server.logout();
  sessionInfo = { enabled: true, authenticated: false };
  syncActive = false;
  syncEntries = [];
  render();
  showToast('Now using browser storage.');
}

// The server session ended (expired or signed out elsewhere). Fall back to browser storage,
// but leave an open check-in form alone so unsaved answers are not lost.
function signedOut() {
  sessionInfo = { enabled: true, authenticated: false };
  syncActive = false;
  syncEntries = [];
  if (currentPage() !== 'check-in') render();
}

async function importRecords(records) {
  if (writing) return;
  writing = true;
  try {
    const before = personalEntries().length;
    const merged = syncActive ? await server.mergeEntries(records) : [
      ...state.entries,
      ...records.filter(record => !state.entries.some(existing => existing.date === record.date)),
    ];
    if (syncActive) {
      syncEntries = merged;
      syncSample = false;
    } else if (!save({ sample: false, entries: merged })) {
      render();
      showToast('Browser storage is unavailable. The imported check-ins will last for this visit only.');
      return;
    }
    render();
    const added = Math.max(0, merged.length - before);
    showToast(`${added} ${added === 1 ? 'check-in' : 'check-ins'} added. Existing dates were kept.`);
  } catch (error) {
    showToast(error.message);
  } finally {
    writing = false;
  }
}

function dialog({ title, body, label, action, danger = false }) {
  const modal = document.querySelector('#aara-dialog');
  modal.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${title}</h2><button class="icon-button" type="button" aria-label="Close dialog" data-action="close-dialog">${icon('close', 21)}</button></div><p>${body}</p><div class="dialog-actions"><button class="button button-outline" type="button" data-action="close-dialog">Cancel</button><button class="button ${danger ? 'button-danger' : 'button-primary'}" type="button" data-action="${action}">${label}</button></div>`;
  modal.setAttribute('aria-labelledby', 'dialog-title');
  modal.showModal();
}

function accountDeletionDialog() {
  const modal = document.querySelector('#aara-dialog');
  modal.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">Delete your account?</h2><button class="icon-button" type="button" aria-label="Close dialog" data-action="close-dialog">${icon('close', 21)}</button></div>
    <p>This permanently deletes your account, profile, check-ins, logs and chat history. It cannot be undone.</p>
    <form class="dialog-form" data-delete-account>
      <label for="delete-password">Enter your password to confirm</label>
      <input id="delete-password" type="password" name="password" autocomplete="current-password" required maxlength="128" aria-describedby="delete-error">
      <p class="dialog-error" id="delete-error" role="alert"></p>
      <div class="dialog-actions"><button class="button button-outline" type="button" data-action="close-dialog">Cancel</button><button class="button button-danger" type="submit">${icon('trash', 17)} Delete my account</button></div>
    </form>`;
  modal.setAttribute('aria-labelledby', 'dialog-title');
  modal.showModal();
  modal.querySelector('#delete-password').focus();
}

async function deleteAccount(form) {
  const error = form.querySelector('.dialog-error');
  const button = form.querySelector('[type="submit"]');
  error.textContent = '';
  button.disabled = true;
  try {
    await server.deleteAccount(form.elements.password.value);
    document.querySelector('#aara-dialog').close();
    sessionInfo = { enabled: true, authenticated: false };
    syncActive = false;
    syncSample = false;
    syncEntries = [];
    syncMode = 'signin';
    render();
    showToast('Your account and everything saved in it were deleted.');
  } catch (problem) {
    form.elements.password.value = '';
    error.textContent = problem.message;
    form.elements.password.focus();
    button.disabled = false;
  }
}

function exportLogs() {
  const file = new Blob([JSON.stringify({ entries: personalEntries() }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(file);
  const link = Object.assign(document.createElement('a'), { href: url, download: `pmos-sakhi-logs-${today()}.json` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function redrawChart(focus) {
  const slot = document.querySelector('.trend-slot');
  if (!slot) return;
  slot.innerHTML = chartMarkup(entries());
  if (focus) slot.querySelector(focus)?.focus();
}

app.addEventListener('click', async event => {
  const action = event.target.closest('[data-action]');
  const metric = event.target.closest('[data-metric]');
  const point = event.target.closest('[data-chart-day]');
  if (metric) {
    chartMetric = metric.dataset.metric;
    chartDay = null;
    redrawChart(`[data-metric="${chartMetric}"]`);
  }
  if (point) {
    chartDay = point.dataset.chartDay;
    redrawChart(`[data-chart-day="${chartDay}"]`);
  }
  if (!action) return;
  const name = action.dataset.action;
  if (name === 'menu') changeMobile(!mobileOpen);
  if (name === 'close-menu') changeMobile(false);
  if (name === 'start') openCheckin(action.dataset.section || 'daily');
  if (name === 'sample-info') dialog({ title:'You’re viewing sample data', body:'These fictional check-ins show how the dashboard works. You can switch to your own dashboard at any time.', label:'Switch to my dashboard', action:'toggle-sample' });
  if (name === 'toggle-sample') {
    let persisted = true;
    if (syncActive) syncSample = !syncSample;
    else persisted = save({ ...state, sample: !state.sample });
    render();
    showToast(persisted ? (showingSample() ? 'Showing sample data.' : 'Showing your personal dashboard.') : 'This view will reset when you reload.');
  }
  if (name === 'close-dialog') document.querySelector('#aara-dialog').close();
  if (name === 'export') exportLogs();
  if (name === 'delete') dialog({ title:'Delete your personal logs?', body:syncActive ? 'This permanently removes all your check-ins, logs and chat messages saved in your account database.' : 'This permanently removes all personal check-ins saved in this browser.', label:'Delete logs', action:'confirm-delete', danger:true });
  if (name === 'delete-account') accountDeletionDialog();
  if (name === 'confirm-delete') {
    await perform(async () => {
      let saved = true;
      if (syncActive) {
        await server.clearEntries();
        syncEntries = [];
        syncSample = false;
      } else {
        saved = save({ entries: [], sample: false });
      }
      render();
      showToast(saved ? 'Personal logs deleted.' : 'Browser storage could not be updated.');
    });
  }
  if (name === 'sync-mode') {
    syncMode = action.dataset.mode === 'register' ? 'register' : 'signin';
    const card = document.querySelector('#sync-card');
    if (card) card.innerHTML = syncCard();
    else render();
    document.querySelector('.sync-form input')?.focus();
  }
  if (name === 'start-sync') await perform(startSync);
  if (name === 'stop-sync') await perform(stopSync);
  if (name === 'copy-browser') dialog({ title:'Copy logs to your server?', body:'Your browser records will be sent to the server. Existing server records with the same date will be kept.', label:'Copy logs', action:'confirm-copy' });
  if (name === 'confirm-copy') {
    document.querySelector('#aara-dialog').close();
    await importRecords(state.entries);
  }
});

async function perform(work) {
  if (writing) return;
  writing = true;
  try {
    await work();
  } catch (error) {
    showToast(error.message);
  } finally {
    writing = false;
  }
}

app.addEventListener('submit', async event => {
  if (event.target.matches('[data-delete-account]')) {
    event.preventDefault();
    if (event.target.reportValidity()) await perform(() => deleteAccount(event.target));
    return;
  }
  if (!event.target.matches('.sync-form')) return;
  event.preventDefault();
  const form = event.target;
  if (!form.reportValidity()) return;
  const { elements } = form;
  const submitButton = form.querySelector('[type="submit"]');
  submitButton.disabled = true;
  await perform(async () => {
    try {
      if (form.dataset.syncForm === 'register') {
        await server.register({
          full_name: elements.full_name.value, phone: elements.phone.value, email: elements.email.value,
          password: elements.password.value, consent: elements.consent.checked,
        });
      } else {
        await server.login(elements.email.value, elements.password.value, elements.remember.checked);
      }
      elements.password.value = '';
      syncMode = 'signin';
      await refreshSession();
      await startSync();
    } finally {
      submitButton.disabled = false;
    }
  });
});

app.addEventListener('change', async event => {
  if (event.target.matches('[data-import-file]')) {
    const file = event.target.files[0];
    event.target.value = '';
    if (file) {
      try {
        if (file.size > MAX_LOG_ARCHIVE_BYTES) throw new Error('Choose a PMOS-SAKHI JSON file under 512 KB.');
        const { entries: imported } = parseLogArchive(await file.text());
        await importRecords(imported);
      } catch (error) {
        showToast(error.message);
      }
    }
    return;
  }
  if (!event.target.matches('[data-chart-range]')) return;
  chartRange = Number(event.target.value);
  chartDay = null;
  redrawChart('[data-chart-range]');
});

app.addEventListener('keydown', event => {
  if (event.key === 'Escape' && mobileOpen) changeMobile(false);
  if (!event.target.matches('[data-chart-day]') || !['Enter', ' '].includes(event.key)) return;
  event.preventDefault();
  chartDay = event.target.dataset.chartDay;
  redrawChart(`[data-chart-day="${chartDay}"]`);
});

document.querySelector('.skip-link').addEventListener('click', event => {
  event.preventDefault();
  document.querySelector('#main-content')?.focus();
});

window.addEventListener('hashchange', () => {
  mobileOpen = false;
  render();
  window.scrollTo(0, 0);
  document.querySelector('#main-content')?.focus({ preventScroll:true });
});

// A signed-in account opens straight into its own database; everyone else starts in browser storage.
try {
  sessionInfo = await server.getSession();
  if (sessionInfo.authenticated) {
    syncEntries = await server.readEntries();
    syncActive = true;
  }
} catch {
  sessionInfo ??= { enabled: false };
}
restoringSync = false;
render();
