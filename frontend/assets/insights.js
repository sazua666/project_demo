import { getGuidance, sources } from './guidance.js';
import { icon } from './icons.js';

const tabs = [
  { id: 'overview', label: 'Your guidance', icon: 'sparkles' },
  { id: 'food', label: 'Indian food ideas', icon: 'plate' },
  { id: 'sources', label: 'Research library', icon: 'book' },
];

const kinds = {
  cycle: { label: 'Cycle', icon: 'cycle' },
  sleep: { label: 'Sleep', icon: 'moon' },
  stress: { label: 'Stress', icon: 'heart' },
  movement: { label: 'Movement', icon: 'activity' },
  hydration: { label: 'Hydration', icon: 'droplet' },
  skin: { label: 'Skin and hair', icon: 'sparkles' },
  general: { label: 'Wellbeing', icon: 'heart' },
};

const statusIcons = { urgent: 'alert', soon: 'heart', routine: 'sparkles', insufficient: 'shield' };
const referenceNumbers = new Map(sources.map((source, index) => [source.id, index + 1]));
const missingEntry = { symptoms: [], hairAreas: [], redFlags: [], foodPreferences: [] };

function escape(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function dateLabel(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return '';
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(date);
}

function references(ids = []) {
  const links = [...new Set(ids)].filter((id) => referenceNumbers.has(id)).map((id) => {
    const number = referenceNumbers.get(id);
    return `<button type="button" class="aara-reference-button" data-ins-source="${escape(id)}" aria-label="Read source ${number}">${number}</button>`;
  });
  return links.length ? `<span class="aara-references" aria-label="Supporting sources">${links.join('')}</span>` : '';
}

function statusPanel(result, date) {
  const level = Object.hasOwn(statusIcons, result.level) ? result.level : 'insufficient';
  return `<section class="aara-ins-status aara-ins-status--${level}" aria-labelledby="aara-ins-status-title"${level === 'urgent' ? ' role="alert"' : ''}>
    <span class="aara-ins-status-icon">${icon(statusIcons[level], 23)}</span>
    <div>
      ${date ? `<p class="aara-ins-status-date">Check-in from ${escape(date)}</p>` : ''}
      <h2 id="aara-ins-status-title">${escape(result.title)}</h2>
      <p>${escape(result.description)}</p>
    </div>
  </section>`;
}

function flagCards(flags) {
  if (!flags.length) return '';
  return `<section class="aara-ins-section" aria-labelledby="aara-ins-flags">
    <div class="aara-ins-section-heading"><h2 id="aara-ins-flags">What prompted this guidance</h2></div>
    <div class="aara-ins-flags">${flags.map((flag) => `<article class="aara-ins-flag">
      <span class="aara-ins-flag-icon">${icon('alert', 18)}</span>
      <div><h3>${escape(flag.title)} ${references(flag.sourceIds)}</h3><p>${escape(flag.body)}</p></div>
    </article>`).join('')}</div>
  </section>`;
}

function measurements(result) {
  const stats = [];
  if (Number.isFinite(result.cycleDays)) {
    stats.push({ icon: 'cycle', label: 'Time between period starts', value: result.cycleDays, unit: 'days' });
  }
  if (Number.isFinite(result.bmi)) {
    stats.push({ icon: 'activity', label: 'BMI from your measurements', value: result.bmi.toFixed(1), unit: 'kg/m²' });
  }
  if (!stats.length) return '';
  return `<div class="aara-ins-measurements" aria-label="Calculated measurements">${stats.map((stat) => `
    <article class="aara-ins-measurement">
      <span class="aara-ins-card-icon">${icon(stat.icon, 18)}</span>
      <div><p>${stat.label}</p><strong>${stat.value}</strong> <span class="aara-ins-measurement-unit">${stat.unit}</span></div>
    </article>`).join('')}</div>`;
}

function guidanceCards(insights) {
  if (!insights.length) return '';
  return `<section class="aara-ins-section" aria-labelledby="aara-ins-lifestyle">
    <div class="aara-ins-section-heading"><h2 id="aara-ins-lifestyle">Everyday next steps</h2></div>
    <div class="aara-ins-cards">${insights.map((insight) => {
      const kind = Object.hasOwn(kinds, insight.kind) ? kinds[insight.kind] : kinds.general;
      return `<article class="aara-ins-card">
        <div class="aara-ins-card-label"><span class="aara-ins-card-icon">${icon(kind.icon, 18)}</span> ${kind.label}</div>
        <h3>${escape(insight.title)}</h3>
        <p>${escape(insight.body)}</p>
        ${references(insight.sourceIds)}
      </article>`;
    }).join('')}</div>
  </section>`;
}

function visitCard(sample) {
  return `<section class="aara-ins-visit" aria-labelledby="aara-ins-visit-heading">
    <span class="aara-ins-card-icon">${icon('heart', 21)}</span>
    <div>
      <h2 id="aara-ins-visit-heading">Prepare for a clinician visit</h2>
      <p>Bring the dates, symptoms and measurements you’ve logged. A short record can help you explain what has changed.</p>
      <details><summary>Questions you could ask</summary><ul>
        <li>Which of these changes should I track more closely?</li>
        <li>What could explain this pattern, and would any tests help?</li>
        <li>Which symptoms should prompt an earlier visit?</li>
      </ul></details>
    </div>
    <button type="button" class="aara-ins-button aara-ins-button--quiet" data-ins-download>${sample ? 'Download sample summary' : 'Download visit summary'} ${icon('download', 15)}</button>
  </section>`;
}

function emptyState() {
  return `<section class="aara-ins-empty">
    <span class="aara-ins-empty-icon">${icon('sparkles', 25)}</span>
    <h2>Start with what you know</h2>
    <p>A check-in can be as simple as a symptom or how you slept. Add more details whenever you’re ready.</p>
    <button type="button" class="aara-ins-button" data-ins-log>${icon('plus', 17)} Start a check-in</button>
  </section>`;
}

function mealPanel(meals, entry, urgent) {
  if (urgent) {
    return `<section class="aara-ins-section" aria-labelledby="aara-ins-food">
      <div class="aara-ins-section-heading"><h2 id="aara-ins-food">Indian food ideas</h2><p>Follow the care guidance above first.</p></div>
    </section>`;
  }
  const diets = { vegetarian: 'vegetarian', vegan: 'vegan', eggetarian: 'eggetarian', 'non-vegetarian': 'non-vegetarian' };
  const diet = Object.hasOwn(diets, entry?.diet) ? diets[entry.diet] : '';
  return `<section class="aara-ins-section" aria-labelledby="aara-ins-food">
    <div class="aara-ins-food-intro">
      <div>
        <h2 id="aara-ins-food">A balanced plate, with familiar food.</h2>
        <p>${diet ? `These meal ideas reflect your ${diet} preference.` : 'Explore familiar meals and flexible ways to build a balanced plate.'} Adapt portions and ingredients to your appetite, allergies and dietary needs.</p>
      </div>
      <span class="aara-ins-food-icon">${icon('plate', 39)}</span>
    </div>
    ${meals.length ? `<div class="aara-ins-meals">${meals.map((meal) => `<article class="aara-ins-card aara-ins-meal">
      <div class="aara-ins-card-label"><span class="aara-ins-card-icon">${icon('plate', 17)}</span> ${escape(meal.label)}</div>
      <h3>${escape(meal.title)}</h3><p>${escape(meal.body)}</p>${references(meal.sourceIds)}
    </article>`).join('')}</div>` : `<div class="aara-ins-empty"><p>Add your food preferences in a check-in to see meal ideas.</p><button type="button" class="aara-ins-button" data-ins-log>${icon('plus', 17)} Start a check-in</button></div>`}
  </section>`;
}

function libraryPanel() {
  return `<section class="aara-ins-section" aria-labelledby="aara-ins-library">
    <div class="aara-ins-section-heading">
      <h2 id="aara-ins-library">PCOS/PMOS research and diagnosis</h2>
      <p>The guidelines and research on PCOS/PMOS behind this app. Source numbers on your guidance cards link here.</p>
    </div>
    <details class="aara-ins-method">
      <summary>How guidance is generated</summary>
      <p>PMOS-SAKHI checks your reported symptoms against care rules first. For example, sudden severe pelvic pain triggers emergency guidance. Persistent cycle changes or coarse hair growth with irregular periods can prompt a clinician visit.</p>
      <p>Habit suggestions use the logs you enter, and meal ideas use your food preferences. Period starts are used to calculate past intervals. The rules have not been clinically validated for use as a diagnostic or prediction tool.</p>
    </details>
    <div class="aara-ins-card aara-ins-diagnosis">
      <h3>How PCOS/PMOS is diagnosed ${references(['cycles'])}</h3>
      <p>In adults, a clinician looks for at least two of these three, after ruling out other causes:</p>
      <ul>
        <li>Irregular or absent ovulation, usually noticed as irregular cycles</li>
        <li>Higher androgen levels, shown by coarse hair growth, acne or hair thinning, or by a blood test</li>
        <li>Polycystic ovaries on ultrasound, or a raised anti-Müllerian hormone (AMH) level</li>
      </ul>
      <p>With both irregular cycles and signs of higher androgens, a scan or AMH test is not needed. Teenagers need both of those, and ultrasound and AMH are not used for them.</p>
      <p>Only a clinician can diagnose PCOS/PMOS. This app does not.</p>
    </div>
    <ol class="aara-ins-library">${sources.map((source, index) => {
      const authors = Array.isArray(source.authors) ? source.authors.join(', ') : source.authors;
      const details = [authors, source.journal, source.year].filter(Boolean).join(' · ');
      const url = /^https:\/\//i.test(source.url) ? source.url : '';
      return `<li class="aara-ins-library-card" data-ins-source-card="${escape(source.id)}" tabindex="-1">
        <span class="aara-ins-library-number">${index + 1}</span>
        <div><h3>${escape(source.title)}</h3>${details ? `<p class="aara-ins-library-meta">${escape(details)}</p>` : ''}
        <p>${escape(source.summary)}</p>
        ${url ? `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">Read source ${icon('arrow-up-right', 14)}</a>` : ''}</div>
      </li>`;
    }).join('')}</ol>
  </section>`;
}

function downloadVisitSummary(entry, entries, result, sample) {
  const labels = {
    'hair-fall': 'Hair shedding', hirsutism: 'Coarse or excess hair growth',
    'heavy-bleeding': 'Heavy bleeding', 'heavy-bleeding-with-symptoms': 'Heavy bleeding with dizziness, chest pain or shortness of breath',
    fainting: 'Fainting', 'severe-pelvic-pain': 'Severe pelvic pain', 'fever-pelvic-pain': 'Fever with pelvic pain',
    'possible-pregnancy-with-pain-or-bleeding': 'Possible pregnancy with pain or bleeding', 'rapid-hair-growth': 'Rapid increase in coarse hair growth',
  };
  const readable = (values) => values?.map((value) => labels[value] || value.replaceAll('-', ' ')).join(', ');
  const logsByDate = new Map(entries.filter((item) => item?.date).map((item) => [item.date, item]));
  if (entry?.date) logsByDate.set(entry.date, entry);
  const logs = [...logsByDate.values()].sort((first, second) => second.date.localeCompare(first.date)).slice(0, 7);
  const recordLines = (item) => [
    dateLabel(item.date),
    item.periodDate && `Latest period start — ${dateLabel(item.periodDate)}`,
    item.previousPeriodDate && `Previous period start — ${dateLabel(item.previousPeriodDate)}`,
    item.cycleRegularity && `Cycle pattern — ${item.cycleRegularity}`,
    Number.isFinite(item.periodLength) && `Bleeding duration — ${item.periodLength} days`,
    item.symptoms?.length && `Symptoms — ${readable(item.symptoms)}`,
    item.hairAreas?.length && `Hair growth areas — ${readable(item.hairAreas)}`,
    item.redFlags?.length && `Symptoms relevant to urgency — ${readable(item.redFlags)}`,
    Number.isFinite(item.sleep) && `Sleep — ${item.sleep} hours`,
    Number.isFinite(item.stress) && `Stress — ${item.stress} out of 5`,
    Number.isFinite(item.weight) && `Weight — ${item.weight} kg`,
    Number.isFinite(item.height) && `Height — ${item.height} cm`,
    item.notes && `Notes — ${item.notes.trim()}`,
  ].filter(Boolean).join('\n');
  const content = [
    `PMOS-SAKHI ${sample ? 'sample ' : ''}clinician visit summary`,
    'Self-reported check-in records. Share only the details you are comfortable discussing.',
    `Latest check-in guidance\n${result.title}\n${result.description}`,
    ...result.flags.map((flag) => `${flag.title}\n${flag.body}`),
    ...logs.map(recordLines),
    'Questions to ask\nWhich changes should I track more closely?\nWhat could explain this pattern, and would any tests help?\nWhich symptoms should prompt an earlier visit?',
  ].join('\n\n');
  const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = sample ? 'pmos-sakhi-sample-visit-summary.txt' : 'pmos-sakhi-visit-summary.txt';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function mountInsights(root, { entry, entries = [], sample = false, onLog, onSection, section = 'overview' } = {}) {
  if (!tabs.some((tab) => tab.id === section)) section = 'overview';
  const result = getGuidance(entry ?? missingEntry, new Date(), entries);
  const date = dateLabel(entry?.date);
  const isActionable = result.level === 'urgent' || result.level === 'soon';
  const description = date && !isActionable
    ? `Based on your check-in from ${date}.`
    : 'Guidance for your cycle, habits and symptoms.';
  const wrapper = document.createElement('div');
  wrapper.className = 'aara-insights';
  wrapper.innerHTML = `<header class="aara-ins-heading">
    <h1>Your insights</h1><p>${escape(description)}</p>
  </header>
  ${isActionable ? statusPanel(result, date) : ''}
  <div class="aara-ins-tabs" role="tablist" aria-label="Explore your insights">${tabs.map((tab) => `
    <button type="button" role="tab" id="aara-ins-tab-${tab.id}" aria-controls="aara-ins-panel" data-ins-tab="${tab.id}">${icon(tab.icon, 18)} ${tab.label}</button>`).join('')}
  </div>
  <div class="aara-ins-panel" id="aara-ins-panel" role="tabpanel" tabindex="0"></div>
  <p class="aara-ins-footnote">${icon('shield', 15)} Educational guidance based on your entries. A clinician can assess symptoms and make a diagnosis.</p>`;
  root.replaceChildren(wrapper);
  const panel = wrapper.querySelector('.aara-ins-panel');

  function showSection(next, focus = false, notify = true) {
    section = next;
    for (const tab of wrapper.querySelectorAll('[data-ins-tab]')) {
      const isActive = tab.dataset.insTab === next;
      tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
      tab.tabIndex = isActive ? 0 : -1;
      if (isActive && focus) tab.focus();
    }
    panel.setAttribute('aria-labelledby', `aara-ins-tab-${next}`);
    if (next === 'food') panel.innerHTML = mealPanel(result.meals, entry, result.level === 'urgent');
    else if (next === 'sources') panel.innerHTML = libraryPanel();
    else panel.innerHTML = `
      ${flagCards(result.flags)}
      ${entry ? measurements(result) : ''}
      ${result.level === 'insufficient' ? emptyState() : ''}
      ${guidanceCards(result.insights)}
      ${entry && result.level !== 'insufficient' ? visitCard(sample) : ''}`;
    if (notify) onSection?.(next);
  }

  wrapper.addEventListener('click', (event) => {
    const control = event.target.closest('button');
    if (!control) return;
    if (control.dataset.insTab) showSection(control.dataset.insTab);
    if (control.hasAttribute('data-ins-log')) onLog?.();
    if (control.hasAttribute('data-ins-download')) downloadVisitSummary(entry, entries, result, sample);
    if (control.dataset.insSource) {
      showSection('sources');
      const sourceCard = [...panel.querySelectorAll('[data-ins-source-card]')].find((card) => card.dataset.insSourceCard === control.dataset.insSource);
      sourceCard?.focus({ preventScroll: true });
      sourceCard?.scrollIntoView({ block: 'center' });
    }
  });

  wrapper.querySelector('.aara-ins-tabs').addEventListener('keydown', (event) => {
    const current = tabs.findIndex((tab) => tab.id === section);
    let next;
    if (event.key === 'ArrowRight') next = (current + 1) % tabs.length;
    if (event.key === 'ArrowLeft') next = (current - 1 + tabs.length) % tabs.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = tabs.length - 1;
    if (next === undefined) return;
    event.preventDefault();
    showSection(tabs[next].id, true);
  });

  showSection(section, false, false);
}
