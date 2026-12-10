import { addCycleLink, api, localDay, notice, setupLogout, submit } from "./api.js";
import { EDGE, HEIGHT, frame, svg } from "./charts.js";

// Same values and wording as the onboarding form.
const SYMPTOMS = {
  acne: "Acne", "hair-changes": "Hair changes", cramps: "Cramps", fatigue: "Fatigue",
  "mood-changes": "Mood changes", bloating: "Bloating",
};
const DAYS = 28;
const SHOWN_CYCLES = 12;
const FLOWS = { light: "Light flow", medium: "Medium flow", heavy: "Heavy flow" };

const pageNotice = document.querySelector("#cycle-notice");
const status = document.querySelector("#cycle-status");
const pageError = document.querySelector("#page-error");
const periodForm = document.querySelector("#period-form");
const periodTitle = document.querySelector("#period-title");
const periodError = document.querySelector("#period-error");
const periodList = document.querySelector("#period-list");
const cancelEdit = document.querySelector("#cancel-edit");
const bleedingNote = document.querySelector("#bleeding-note");
const chartBody = document.querySelector("#cycle-chart");
const symptomForm = document.querySelector("#symptom-form");
const symptomRows = document.querySelector("#symptom-rows");
const symptomDay = document.querySelector("#symptom-day");
const symptomError = document.querySelector("#symptom-error");
const symptomLoading = document.querySelector("#symptom-loading");
const heatmap = document.querySelector("#heatmap-scroll");

const shortDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
const monthName = new Intl.DateTimeFormat("en-IN", { month: "short" });
const fullDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });
const asDate = day => new Date(`${day}T12:00:00`);

let insights;
let dayRequest = 0;
let drawnWidth = 0;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function handleError(error, target) {
  if (error.status === 401) location.replace("/login.html");
  else if (error.status === 403) location.replace("/dashboard.html");
  else if (error.status === 409) location.replace("/onboarding.html");
  else notice(target, error.message);
}

// Periods

function showBleedingNote() {
  bleedingNote.hidden = !(insights?.bleeding.show || periodForm.elements.flow.value === "heavy");
}

function resetPeriodForm() {
  periodForm.reset();
  periodForm.elements.start_date.readOnly = false;
  periodTitle.textContent = "Log a period";
  cancelEdit.hidden = true;
  showBleedingNote();
}

function editPeriod(period) {
  const { elements } = periodForm;
  elements.start_date.value = period.start_date;
  elements.end_date.value = period.end_date ?? "";
  elements.flow.value = period.flow ?? "";
  // The start date identifies the entry, so changing it would create a second one.
  elements.start_date.readOnly = true;
  periodTitle.textContent = `Edit the period from ${fullDate.format(asDate(period.start_date))}`;
  cancelEdit.hidden = false;
  notice(periodError);
  showBleedingNote();
  elements.end_date.focus();
}

function periodItem(period) {
  const started = fullDate.format(asDate(period.start_date));
  const item = element("li", "food-row");
  const copy = element("div", "food-copy");
  copy.append(
    element("strong", "", period.end_date ? `${started} to ${fullDate.format(asDate(period.end_date))}` : `Started ${started}`),
    element("span", "", [
      period.days ? `${period.days} ${period.days === 1 ? "day" : "days"}` : "End date not logged",
      FLOWS[period.flow] ?? "Flow not set",
    ].join(" · ")),
  );
  const actions = element("div", "row-actions");
  const edit = element("button", "button secondary compact", "Edit");
  edit.type = "button";
  edit.setAttribute("aria-label", `Edit the period from ${started}`);
  edit.addEventListener("click", () => editPeriod(period));
  const remove = element("button", "button secondary compact", "Delete");
  remove.type = "button";
  remove.setAttribute("aria-label", `Delete the period from ${started}`);
  remove.addEventListener("click", () => submit(remove, "Deleting…", async () => {
    try {
      await api(`/api/cycles/${period.id}`, { method: "DELETE", data: {} });
      resetPeriodForm();
      await loadCycles();
      status.textContent = `Deleted the period from ${started}.`;
      periodTitle.focus();
    } catch (error) {
      handleError(error, periodError);
    }
  }));
  actions.append(edit, remove);
  item.append(copy, actions);
  return item;
}

// Insights

function table(caption, headings, rows) {
  const node = document.createElement("table");
  node.createCaption().textContent = caption;
  const head = node.createTHead().insertRow();
  for (const heading of headings) {
    const cell = element("th", "", heading);
    cell.scope = "col";
    head.append(cell);
  }
  const body = node.createTBody();
  for (const [name, ...values] of rows) {
    const row = body.insertRow();
    const cell = element("th", "", name);
    cell.scope = "row";
    row.append(cell);
    for (const value of values) row.insertCell().textContent = value;
  }
  return node;
}

const LENGTH_WORDS = { short: "short", long: "long", typical: "" };

function drawChart() {
  drawnWidth = chartBody.clientWidth;
  const key = document.querySelector("#band-key");
  key.hidden = !insights.cycles.length;
  if (!insights.cycles.length) {
    chartBody.replaceChildren();
    return;
  }
  const { min_days: low, max_days: high } = insights.typical_range;
  // Only as many bars as can carry readable labels at this width.
  const room = Math.max(1, Math.floor((Math.max(chartBody.clientWidth, 240) - EDGE.left - EDGE.right) / 34));
  const shown = insights.cycles.slice(-Math.min(room, SHOWN_CYCLES));
  key.textContent = `Shaded band: ${low} to ${high} days.${shown.length < insights.cycles.length ? ` Showing the last ${shown.length} cycles.` : ""}`;

  const top = Math.max(high, ...shown.map(cycle => cycle.days)) * 1.2;
  const summary = shown.map(cycle => `${cycle.days} days from ${shortDate.format(asDate(cycle.start_date))}`).join(", ");
  const { chart, y, width, inner } = frame(chartBody, `Cycle lengths in days: ${summary}.`, 0, top, { bottom: 38 });
  chart.append(svg("rect", { class: "typical-band", x: EDGE.left, width: inner, y: y(high), height: y(low) - y(high) }));
  for (const edge of [low, high]) {
    chart.append(svg("line", { class: "band-edge", x1: EDGE.left, x2: width - EDGE.right, y1: y(edge), y2: y(edge) }));
  }

  const slot = inner / shown.length;
  const bar = Math.min(slot * 0.6, 44);
  shown.forEach((cycle, index) => {
    const x = EDGE.left + slot * (index + 0.5);
    const [barTop, base] = [y(cycle.days), y(0)];
    const round = Math.min(4, bar / 2);
    const shape = svg("path", {
      class: cycle.position === "typical" ? "series-bar" : "series-bar outside",
      d: `M${x - bar / 2} ${base}V${barTop + round}q0 ${-round} ${round} ${-round}h${bar - 2 * round}q${round} 0 ${round} ${round}V${base}Z`,
    });
    const started = shortDate.format(asDate(cycle.start_date));
    shape.append(svg("title", {}, `From ${started}: ${cycle.days} days`));
    const word = LENGTH_WORDS[cycle.position];
    const value = svg("text", { class: "value", x, y: barTop - (word ? 18 : 5), "text-anchor": "middle" }, cycle.days);
    if (word) value.append(svg("tspan", { x, dy: 13 }, word));
    const date = asDate(cycle.start_date);
    const label = svg("text", { x, y: HEIGHT - 20, "text-anchor": "middle" }, date.getDate());
    label.append(svg("tspan", { x, dy: 13 }, monthName.format(date)));
    chart.append(shape, value, label);
  });
}

function renderInsights() {
  document.querySelector("#flag-list").replaceChildren(...insights.flags.map(flag => element("li", "", flag.message)));
  const message = document.querySelector("#insight-message");
  message.textContent = insights.message ?? "";
  message.hidden = !insights.message;
  const stats = document.querySelector("#stats");
  stats.hidden = !insights.stats;
  stats.replaceChildren(...(insights.stats ? [
    ["Cycles", insights.stats.count, ""], ["Average", insights.stats.mean, " days"],
    ["Spread (SD)", insights.stats.sd, " days"], ["Shortest", insights.stats.min, " days"],
    ["Longest", insights.stats.max, " days"],
  ].map(([term, value, unit]) => {
    const group = element("div");
    const detail = element("dd");
    detail.append(element("strong", "", value), unit);
    group.append(element("dt", "", term), detail);
    return group;
  }) : []));
  document.querySelector("#cycle-table").replaceChildren(...(insights.cycles.length ? [table(
    "Cycle lengths", ["Cycle started", "Days", "Compared with 21 to 35 days"],
    insights.cycles.map(cycle => [fullDate.format(asDate(cycle.start_date)), cycle.days, LENGTH_WORDS[cycle.position] || "inside"]),
  )] : []));
  bleedingNote.textContent = insights.bleeding.note;
  showBleedingNote();
  drawChart();
}

async function loadCycles() {
  const empty = document.querySelector("#period-empty");
  let periods;
  try {
    [{ periods }, insights] = await Promise.all([api("/api/cycles"), api("/api/cycle-insights")]);
  } catch (error) {
    // After a first successful load, keep what is on screen.
    if (!insights) {
      notice(empty, "Periods could not be loaded.");
      notice(document.querySelector("#insight-message"), "Cycle lengths could not be loaded.");
    }
    throw error;
  }
  periodList.replaceChildren(...periods.reverse().map(periodItem));
  notice(empty, periods.length ? "" : "No periods logged yet.");
  renderInsights();
}

periodForm.elements.flow.addEventListener("change", showBleedingNote);
cancelEdit.addEventListener("click", () => {
  notice(periodError);
  resetPeriodForm();
  periodTitle.focus();
});
periodForm.addEventListener("submit", event => {
  event.preventDefault();
  const button = periodForm.querySelector("[type=submit]");
  const { start_date, end_date, flow } = periodForm.elements;
  const data = { start_date: start_date.value, end_date: end_date.value || null, flow: flow.value || null };
  submit(button, "Saving…", async () => {
    try {
      notice(periodError);
      await api("/api/cycles", { method: "POST", data });
      resetPeriodForm();
      await loadCycles();
      status.textContent = `Saved the period from ${fullDate.format(asDate(data.start_date))}.`;
    } catch (error) {
      handleError(error, periodError);
    }
  });
});

// Symptoms

for (const [name, label] of Object.entries(SYMPTOMS)) {
  const row = element("fieldset", "symptom-row");
  row.append(element("legend", "", label));
  const choices = element("div", "severity");
  for (let value = 0; value <= 5; value += 1) {
    const choice = element("label");
    const input = element("input");
    Object.assign(input, { type: "radio", name, value });
    choice.append(input, element("span", "", value));
    choices.append(choice);
  }
  row.append(choices);
  symptomRows.append(row);
}

function checkDay(logged) {
  for (const input of symptomRows.querySelectorAll("input")) input.checked = logged[input.name] === Number(input.value);
}

function setSymptomsDisabled(disabled) {
  for (const control of symptomForm.querySelectorAll("input, button")) control.disabled = disabled;
}

// The form stays disabled until the chosen day has loaded, so a save cannot overwrite it blindly.
async function loadDay() {
  const request = ++dayRequest;
  const day = symptomDay.value;
  setSymptomsDisabled(true);
  checkDay({});
  notice(symptomError);
  symptomLoading.hidden = false;
  try {
    const { days } = await api(`/api/symptoms?start=${day}&end=${day}`);
    if (request !== dayRequest) return;
    checkDay(days[0]?.symptoms ?? {});
    setSymptomsDisabled(false);
  } catch (error) {
    if (request === dayRequest) handleError(error, symptomError);
  }
  if (request === dayRequest) symptomLoading.hidden = true;
}

async function saveDay(button, symptoms, done) {
  const day = symptomDay.value;
  await submit(button, "Saving…", async () => {
    try {
      notice(symptomError);
      await api(`/api/symptoms/${day}`, { method: "PUT", data: { symptoms } });
      if (symptomDay.value === day) checkDay(symptoms);
      await loadHeatmap();
      status.textContent = `${done} for ${fullDate.format(asDate(day))}.`;
    } catch (error) {
      handleError(error, symptomError);
    }
  });
}

symptomForm.addEventListener("submit", event => {
  event.preventDefault();
  const symptoms = Object.fromEntries([...symptomRows.querySelectorAll("input:checked")].map(input => [input.name, Number(input.value)]));
  saveDay(symptomForm.querySelector("[type=submit]"), symptoms, Object.keys(symptoms).length ? "Symptoms saved" : "Symptoms cleared");
});
document.querySelector("#clear-day").addEventListener("click", event => saveDay(event.currentTarget, {}, "Symptoms cleared"));
symptomDay.addEventListener("change", () => {
  if (symptomDay.value >= symptomDay.min && symptomDay.value <= symptomDay.max) loadDay();
});

// Heatmap

async function loadHeatmap() {
  const dates = Array.from({ length: DAYS }, (_, index) => {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() - (DAYS - 1 - index));
    return date;
  });
  let days;
  try {
    ({ days } = await api(`/api/symptoms?start=${localDay(dates[0])}&end=${localDay(dates.at(-1))}`));
  } catch (error) {
    if (!heatmap.querySelector("table")) heatmap.replaceChildren(element("p", "card-description", "Symptoms could not be loaded."));
    throw error;
  }
  if (!days.some(entry => Object.keys(entry.symptoms).length)) {
    heatmap.replaceChildren(element("p", "card-description", "No symptoms logged in the last 28 days. Save a day to start the grid."));
    return;
  }
  const logged = Object.fromEntries(days.map(entry => [entry.day, entry.symptoms]));

  const node = element("table", "heatmap");
  node.append(element("caption", "sr-only", "Symptom scores from 0 to 5 for each of the last 28 days"));
  const head = node.createTHead().insertRow();
  const corner = element("th", "", "Symptom");
  corner.scope = "col";
  head.append(corner);
  dates.forEach((date, index) => {
    const cell = element("th");
    cell.scope = "col";
    // The month is shown on the first column and where it changes.
    const month = element("span", index === 0 || date.getDate() === 1 ? "" : "sr-only", ` ${monthName.format(date)}`);
    cell.append(month, element("br"), String(date.getDate()));
    head.append(cell);
  });
  const body = node.createTBody();
  for (const [name, label] of Object.entries(SYMPTOMS)) {
    const row = body.insertRow();
    const title = element("th", "", label);
    title.scope = "row";
    row.append(title);
    for (const date of dates) {
      const value = logged[localDay(date)]?.[name];
      const cell = row.insertCell();
      if (value === undefined) {
        cell.className = "empty";
        const dash = element("span", "", "–");
        dash.setAttribute("aria-hidden", "true");
        cell.append(dash, element("span", "sr-only", "not logged"));
      } else {
        cell.className = `sev-${value}`;
        cell.textContent = value;
      }
    }
  }
  heatmap.replaceChildren(node);
  heatmap.scrollLeft = heatmap.scrollWidth;
}

new ResizeObserver(() => {
  if (insights && chartBody.clientWidth !== drawnWidth) requestAnimationFrame(drawChart);
}).observe(chartBody);
setupLogout(pageError);

try {
  const user = await api("/api/me");
  if (!user.profile) {
    location.replace("/onboarding.html");
  } else if (user.track !== "pmos") {
    location.replace("/dashboard.html");
  } else {
    document.querySelector("#account-avatar").textContent = user.full_name.split(/\s+/).slice(0, 2).map(part => [...part][0]).join("").toUpperCase();
    addCycleLink(user.track);
    const today = localDay();
    for (const input of document.querySelectorAll("input[type=date]")) input.max = today;
    symptomDay.value = today;
    notice(pageNotice);
    document.querySelector("#cycle-content").hidden = false;
    await Promise.all([loadCycles(), loadDay(), loadHeatmap()]);
  }
} catch (error) {
  // pageError sits inside the content, which is still hidden if the account check failed.
  handleError(error, document.querySelector("#cycle-content").hidden ? pageNotice : pageError);
}
