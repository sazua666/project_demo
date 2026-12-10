const dayFormatter = new Intl.DateTimeFormat('en-IN', { dateStyle: 'full', timeZone: 'UTC' });
const monthFormatter = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const shortFormatter = new Intl.DateTimeFormat('en-IN', { month: 'short', day: 'numeric', timeZone: 'UTC' });

const symptomLabels = {
  spotting: 'Spotting',
  cramps: 'Cramps',
  'breast-tenderness': 'Breast tenderness',
  acne: 'Acne',
  bloating: 'Bloating',
  headache: 'Headache',
  fatigue: 'Fatigue',
  'mood-changes': 'Mood changes',
  'oily-skin': 'Oily skin',
  'dry-skin': 'Dry skin',
  'oily-hair': 'Oily hair',
  'dry-hair': 'Dry hair',
  'hair-fall': 'Hair fall',
  hirsutism: 'Excess facial or body hair',
  'painful-periods': 'Painful periods'
};

const paths = {
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  drop: '<path d="M12 2.7C10.5 5.2 5 11 5 15.5a7 7 0 0 0 14 0C19 11 13.5 5.2 12 2.7Z"/>',
  edit: '<path d="m13.5 6.5 4 4M4 20l4-.7L20 7a2.8 2.8 0 0 0-4-4L4.7 15Z"/>',
  journal: '<rect x="6" y="3" width="14" height="18" rx="2"/><path d="M3 8h5M3 13h5M3 18h5M11 8h5M11 12h5"/>'
};

function icon(name, size = 20) {
  return `<svg aria-hidden="true" focusable="false" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
}

function dateKey(date) {
  return date.toISOString().slice(0, 10);
}

function parseDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && dateKey(date) === value ? date : null;
}

function todayKey() {
  const now = new Date();
  return dateKey(new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())));
}

function addDays(date, days) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + days));
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function recordedPeriods(entries, today) {
  const starts = new Map();
  for (const entry of entries) {
    if (parseDate(entry.previousPeriodDate) && !starts.has(entry.previousPeriodDate)) {
      starts.set(entry.previousPeriodDate, null);
    }
    if (parseDate(entry.periodDate) && starts.get(entry.periodDate) == null) {
      const length = Number(entry.periodLength);
      starts.set(entry.periodDate, Number.isInteger(length) && length > 0 ? Math.min(length, 90) : null);
    }
  }
  const periodDates = new Map();
  for (const [start, length] of starts) {
    for (let offset = 0; offset < (length || 1); offset++) {
      const date = dateKey(addDays(parseDate(start), offset));
      if (date > today) break;
      if (!periodDates.has(date) || offset === 0) periodDates.set(date, offset + 1);
    }
  }
  return periodDates;
}

function symptomsFor(entry) {
  return (entry.symptoms || []).map(id => symptomLabels[id]).filter(Boolean);
}

function markerSummary(entry) {
  return [
    entry.sleep != null && `${Number(entry.sleep.toFixed(1))} h sleep`,
    entry.stress != null && `Stress ${entry.stress}/5`,
    entry.steps != null && `${new Intl.NumberFormat('en-IN').format(entry.steps)} steps`,
    entry.water != null && `${entry.water} L water`
  ].filter(Boolean);
}

export function mountCycle(root, { entries = [], sample = false, onLog, onView } = {}) {
  const page = document.createElement('div');
  page.className = 'cycle-page';
  root.replaceChildren(page);
  const today = todayKey();
  const records = entries.filter(entry => parseDate(entry.date)).sort((a, b) => b.date.localeCompare(a.date));
  const entryByDate = new Map(records.map(entry => [entry.date, entry]));
  const periods = recordedPeriods(records, today);
  let selected = today;
  let visible = parseDate(selected);

  function calendar() {
    const monthStart = new Date(Date.UTC(visible.getUTCFullYear(), visible.getUTCMonth(), 1));
    const monthEnd = new Date(Date.UTC(visible.getUTCFullYear(), visible.getUTCMonth() + 1, 0));
    const leading = (monthStart.getUTCDay() + 6) % 7;
    const count = Math.ceil((leading + monthEnd.getUTCDate()) / 7) * 7;
    const dates = Array.from({ length: count }, (_, index) => {
      const day = index - leading + 1;
      if (day <= 0 || day > monthEnd.getUTCDate()) return '<span class="cycle-cell-blank"></span>';
      const date = addDays(monthStart, day - 1);
      const key = dateKey(date);
      const entry = entryByDate.has(key);
      const period = periods.has(key);
      const classes = ['cycle-day', entry && 'cycle-day--logged', period && 'cycle-day--period', key === today && 'cycle-day--today'].filter(Boolean).join(' ');
      const label = [dayFormatter.format(date), period && 'Period recorded', entry && 'Check-in logged'].filter(Boolean).join(', ');
      return `<button type="button" class="${classes}" data-cycle-date="${key}" aria-label="${label}" aria-pressed="${key === selected}" ${key === today ? 'aria-current="date"' : ''}>
        <span>${day}</span><span class="cycle-day-dot" aria-hidden="true"></span>
      </button>`;
    }).join('');

    return `<section class="cycle-card cycle-calendar" aria-labelledby="cycle-month">
      <header class="cycle-card-header">
        <h2 id="cycle-month" aria-live="polite">${monthFormatter.format(visible)}</h2>
        <div class="cycle-calendar-controls">
          <button type="button" class="cycle-icon-button" aria-label="Previous month" data-cycle-month="-1">${icon('left', 16)}</button>
          <button type="button" class="cycle-icon-button" aria-label="Next month" data-cycle-month="1">${icon('right', 16)}</button>
        </div>
      </header>
      <div class="cycle-grid">
        ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => `<span class="cycle-weekday">${day}</span>`).join('')}
        ${dates}
      </div>
      <div class="cycle-legend">
        <span><i class="cycle-legend-period"></i> Period recorded</span>
        <span><i class="cycle-legend-log"></i> Check-in</span>
        <button type="button" class="cycle-today-link" data-cycle-today>Today</button>
      </div>
    </section>`;
  }

  function details() {
    const entry = entryByDate.get(selected);
    const markers = entry ? markerSummary(entry) : [];
    const symptoms = entry ? symptomsFor(entry) : [];
    const recordedDay = periods.get(selected);
    const selectedDate = parseDate(selected);
    const canLog = selected <= today;
    const body = entry ? `
      ${symptoms.length ? `<h3>Symptoms logged</h3><div class="cycle-tags">${symptoms.map(symptom => `<span>${symptom}</span>`).join('')}</div>` : '<p class="cycle-muted">No symptoms logged on this check-in.</p>'}
      ${markers.length ? `<h3>Daily markers</h3><ul class="cycle-marker-list">${markers.map(marker => `<li>${escapeHtml(marker)}</li>`).join('')}</ul>` : ''}
      ${entry.notes ? `<h3>Notes</h3><p class="cycle-note">${escapeHtml(entry.notes)}</p>` : ''}
      ${!sample ? `<button type="button" class="cycle-secondary-button" data-cycle-view="${selected}">${icon('edit', 16)} Edit check-in</button>` : ''}
    ` : `
      <p class="cycle-muted">${canLog ? 'No check-in for this day yet.' : 'You can log a check-in when this day arrives.'}</p>
      ${canLog ? `<button type="button" class="cycle-secondary-button" data-cycle-add="${selected}">${icon('plus', 17)} Add check-in</button>` : ''}
    `;

    return `<section class="cycle-card cycle-detail" aria-labelledby="cycle-selected-title">
      <div class="cycle-detail-icon">${icon('calendar')}</div>
      <h2 id="cycle-selected-title">${selected === today ? 'Today' : shortFormatter.format(selectedDate)}</h2>
      <p class="cycle-selected-date">${dayFormatter.format(selectedDate)}</p>
      ${recordedDay ? `<div class="cycle-period-callout">${icon('drop', 15)} ${recordedDay === 1 ? 'Period start recorded' : `Recorded period · Day ${recordedDay}`}</div>` : ''}
      <div class="cycle-detail-body" aria-live="polite">${body}</div>
    </section>`;
  }

  function history() {
    const content = records.length ? records.map(entry => {
      const symptoms = symptomsFor(entry);
      const markers = markerSummary(entry);
      const date = parseDate(entry.date);
      const line = [...symptoms, ...markers].slice(0, 4).join(' · ') || 'Check-in saved';
      return `<button class="cycle-history-row" type="button" data-cycle-history="${entry.date}">
        <span class="cycle-row-icon">${icon('journal', 17)}</span>
        <span class="cycle-row-text"><strong>${dayFormatter.format(date)}</strong><span>${escapeHtml(line)}</span></span>
        ${icon('right', 18)}
      </button>`;
    }).join('') : `<div class="cycle-empty-history"><span class="cycle-row-icon">${icon('journal', 19)}</span><div><strong>Your check-ins will appear here</strong><p>Add your first entry to start building a record.</p></div></div>`;
    return `<section class="cycle-card cycle-history" aria-labelledby="cycle-history-title">
      <div class="cycle-card-header"><h2 id="cycle-history-title">Check-in history</h2>${records.length ? `<span class="cycle-record-count">${records.length} ${records.length === 1 ? 'entry' : 'entries'}</span>` : ''}</div>
      <div class="cycle-history-rows">${content}</div>
    </section>`;
  }

  function render(focusSelector) {
    page.innerHTML = `      <header class="cycle-page-header">
        <div><h1>Cycle journal</h1><p>See your recorded periods, symptoms and daily check-ins.</p></div>
        <button type="button" class="cycle-primary-button" data-cycle-log>${icon('plus', 18)} Log a check-in</button>
      </header>
      ${sample ? '<div class="cycle-sample-notice"><span></span> You’re viewing example data. Add a check-in to start your own journal.</div>' : ''}
      <div class="cycle-layout">${calendar()}${details()}</div>
      ${history()}`;
    if (focusSelector) root.querySelector(focusSelector)?.focus({ preventScroll: true });
  }

  function select(date, focusSelector) {
    selected = date;
    visible = parseDate(date);
    render(focusSelector);
  }

  function moveMonth(offset) {
    const nextMonth = new Date(Date.UTC(visible.getUTCFullYear(), visible.getUTCMonth() + offset, 1));
    const todayDate = parseDate(today);
    const isCurrentMonth = nextMonth.getUTCFullYear() === todayDate.getUTCFullYear()
      && nextMonth.getUTCMonth() === todayDate.getUTCMonth();
    select(isCurrentMonth ? today : dateKey(nextMonth), `[data-cycle-month="${offset}"]`);
  }

  page.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || !root.contains(button)) return;
    if (button.dataset.cycleDate) {
      select(button.dataset.cycleDate, `[data-cycle-date="${button.dataset.cycleDate}"]`);
    } else if (button.dataset.cycleMonth) {
      moveMonth(Number(button.dataset.cycleMonth));
    } else if ('cycleToday' in button.dataset) {
      select(today, '[data-cycle-today]');
    } else if ('cycleLog' in button.dataset) {
      onLog?.('cycle', today);
    } else if (button.dataset.cycleAdd) {
      onLog?.('cycle', button.dataset.cycleAdd);
    } else if (button.dataset.cycleView) {
      onView?.(entryByDate.get(button.dataset.cycleView));
    } else if (button.dataset.cycleHistory) {
      const date = button.dataset.cycleHistory;
      select(date, `[data-cycle-date="${date}"]`);
      root.querySelector('.cycle-layout')?.scrollIntoView({ block: 'nearest' });
    }
  });

  page.addEventListener('keydown', event => {
    const date = event.target.dataset?.cycleDate;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (!date || !step) return;
    event.preventDefault();
    const next = dateKey(addDays(parseDate(date), step));
    select(next, `[data-cycle-date="${next}"]`);
  });

  render();
}
