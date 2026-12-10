import { addCycleLink, api, localDay, notice, setupLogout } from "./api.js";
import { EDGE, HEIGHT, MACROS, frame, renderDonut, svg } from "./charts.js";

const DAYS = 28;
const pageNotice = document.querySelector("#trends-notice");
const errorNotice = document.querySelector("#trends-error");
const grid = document.querySelector("#trend-grid");
const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });
const shortDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
const date = day => shortDate.format(new Date(`${day}T12:00:00`));
const sum = values => values.reduce((total, value) => total + value, 0);
let data;
let drawnWidth = 0;

// A dashed target line; its meaning is written above the chart so it never collides with data.
function reference(chart, y, width, value) {
  chart.append(svg("line", { class: "reference", x1: EDGE.left, x2: width - EDGE.right, y1: y(value), y2: y(value) }));
}

function dayLabels(chart, days, x) {
  // Every 7th day, counted back from the most recent one.
  for (let index = days.length - 1; index >= 0; index -= 7) {
    const anchor = index === days.length - 1 ? "end" : index === 0 ? "start" : "middle";
    chart.append(svg("text", { x: x(index), y: HEIGHT - 8, "text-anchor": anchor }, date(days[index].day)));
  }
}

function lineChart(body, label, days, key, unit, limits, guide) {
  const values = days.map(item => item[key]).filter(value => value !== null);
  const { chart, y, width, inner } = frame(body, label, ...limits(values));
  const x = index => EDGE.left + 4 + (inner - 8) * index / (days.length - 1);
  if (guide !== undefined) reference(chart, y, width, guide);
  dayLabels(chart, days, x);

  // A missing day ends the current segment, so gaps stay visible.
  let path = "";
  let joined = false;
  days.forEach((item, index) => {
    if (item[key] === null) { joined = false; return; }
    path += `${joined ? "L" : "M"}${x(index).toFixed(1)} ${y(item[key]).toFixed(1)} `;
    joined = true;
  });
  chart.append(svg("path", { class: "series-line", d: path.trim() }));
  days.forEach((item, index) => {
    if (item[key] === null) return;
    const point = svg("g", { class: "point" });
    point.append(
      svg("circle", { class: "hit", cx: x(index), cy: y(item[key]), r: 9 }),
      svg("circle", { class: "dot", cx: x(index), cy: y(item[key]), r: 3.5 }),
      svg("title", {}, `${date(item.day)}: ${number.format(item[key])} ${unit}`),
    );
    chart.append(point);
  });
}

function barChart(body, label, items, unit, { guide, labelDays, valueLabels }) {
  const highest = Math.max(guide || 0, ...items.map(item => item.value ?? 0));
  const { chart, y, width, inner } = frame(body, label, 0, highest * 1.08 || 1);
  const slot = inner / items.length;
  const bar = Math.max(Math.min(slot * 0.7, 56), 2);
  const x = index => EDGE.left + slot * (index + 0.5);
  const values = [];
  items.forEach((item, index) => {
    if (item.value === null) return;
    const left = x(index) - bar / 2;
    const [top, base] = [y(item.value), y(0)];
    const round = Math.min(4, bar / 2, base - top);
    const shape = svg("path", {
      class: "series-bar",
      d: `M${left} ${base}V${top + round}q0 ${-round} ${round} ${-round}h${bar - 2 * round}q${round} 0 ${round} ${round}V${base}Z`,
    });
    shape.append(svg("title", {}, `${item.title}: ${number.format(item.value)} ${unit}`));
    chart.append(shape);
    if (valueLabels) values.push(svg("text", { class: "value", x: x(index), y: top - 4, "text-anchor": "middle" }, number.format(item.value)));
  });
  if (guide !== undefined) reference(chart, y, width, guide);
  chart.append(...values);
  if (labelDays) dayLabels(chart, labelDays, x);
  else items.forEach((item, index) => chart.append(svg("text", { x: x(index), y: HEIGHT - 8, "text-anchor": "middle" }, item.label)));
}

function table(caption, headings, rows) {
  const node = document.createElement("table");
  node.createCaption().textContent = caption;
  const head = node.createTHead().insertRow();
  for (const heading of headings) {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.textContent = heading;
    head.append(cell);
  }
  const body = node.createTBody();
  for (const [name, ...values] of rows) {
    const row = body.insertRow();
    const cell = document.createElement("th");
    cell.scope = "row";
    cell.textContent = name;
    row.append(cell);
    for (const value of values) row.insertCell().textContent = value;
  }
  return node;
}

// Shows either the chart with its summary and table, or a friendly empty state.
function card(id, enough, { summary, empty, draw, caption, headings, rows }) {
  const section = document.querySelector(`#${id}`);
  const body = section.querySelector(".chart-body");
  const message = section.querySelector(".chart-empty");
  section.querySelector(".chart-summary").textContent = enough ? summary() : "";
  message.textContent = enough ? "" : empty;
  message.hidden = enough;
  body.hidden = !enough;
  section.querySelector(".chart-key")?.toggleAttribute("hidden", !enough);
  section.querySelector(".chart-table").replaceChildren(...(enough ? [table(caption, headings, rows())] : []));
  if (enough) draw(body, `${section.querySelector("h2").textContent}. ${summary()}`);
}

const entryText = value => value === null ? "No entry" : number.format(value);

function dailyRows(key) {
  return data.days.map(item => [date(item.day), entryText(item[key])]);
}

function render() {
  drawnWidth = grid.clientWidth;
  const logged = key => data.days.filter(item => item[key] !== null);
  const weights = logged("weight_kg");
  card("weight", weights.length >= 2, {
    summary: () => {
      const [first, last] = [weights[0], weights.at(-1)];
      return `${number.format(first.weight_kg)} kg on ${date(first.day)} and ${number.format(last.weight_kg)} kg on ${date(last.day)}, logged on ${weights.length} of ${DAYS} days.`;
    },
    empty: "Add your weight in the check-in on two different days to see a line here.",
    draw: (body, label) => lineChart(body, label, data.days, "weight_kg", "kg", values => [Math.min(...values) - 0.5, Math.max(...values) + 0.5]),
    caption: "Weight by day", headings: ["Day", "Kilograms"], rows: () => dailyRows("weight_kg"),
  });

  const nights = logged("sleep_hours");
  card("sleep", nights.length >= 2, {
    summary: () => `Average ${number.format(sum(nights.map(item => item.sleep_hours)) / nights.length)} hours over ${nights.length} nights, ${nights.filter(item => item.sleep_hours < 7).length} of them under 7 hours.`,
    empty: "Add your sleep in the check-in on two different days to see a line here.",
    draw: (body, label) => lineChart(body, label, data.days, "sleep_hours", "hours",
      values => [Math.max(0, Math.floor(Math.min(7, ...values)) - 1), Math.min(24, Math.ceil(Math.max(7, ...values)) + 1)],
      7),
    caption: "Sleep by day", headings: ["Day", "Hours"], rows: () => dailyRows("sleep_hours"),
  });

  const target = data.exercise_target_minutes;
  const active = data.weeks.filter(week => week.minutes !== null);
  card("exercise", active.length >= 2, {
    summary: () => `${active.filter(week => week.minutes >= target).length} of ${data.weeks.length} weeks reached ${target} minutes.`,
    empty: "Log exercise in two different weeks to compare them here.",
    draw: (body, label) => barChart(body, label,
      data.weeks.map(week => ({ value: week.minutes, label: date(week.start), title: `${date(week.start)} to ${date(week.end)}` })),
      "minutes", { guide: target, valueLabels: true }),
    caption: "Moderate-equivalent exercise minutes by week", headings: ["Week", "Minutes"],
    rows: () => data.weeks.map(week => [`${date(week.start)} to ${date(week.end)}`, entryText(week.minutes)]),
  });

  const meals = logged("kcal");
  card("energy", meals.length >= 2, {
    summary: () => `Average ${Math.round(sum(meals.map(item => item.kcal)) / meals.length).toLocaleString("en-IN")} kcal on the ${meals.length} days with meals logged.`,
    empty: "Log meals on two different days to see your daily energy here.",
    draw: (body, label) => barChart(body, label,
      data.days.map(item => ({ value: item.kcal, title: date(item.day) })), "kcal", { labelDays: data.days }),
    caption: "Energy logged by day", headings: ["Day", "kcal"], rows: () => dailyRows("kcal"),
  });

  const share = data.macro_split;
  card("macros", data.meal_days >= 2, {
    summary: () => `Carbs ${share.carbs}%, protein ${share.protein}% and fat ${share.fat}% of the energy logged on ${data.meal_days} days.`,
    empty: "Log meals on two different days to see your carbs, protein and fat split here.",
    draw: () => renderDonut(document.querySelector("#donut"), document.querySelector("#legend"), share),
    caption: "Share of energy", headings: ["Nutrient", "Percent"],
    rows: () => Object.entries(MACROS).map(([name, label]) => [label, `${share[name]}%`]),
  });
}

// Charts are drawn at their real width so the text stays readable on small screens.
new ResizeObserver(() => {
  if (data && grid.clientWidth !== drawnWidth) requestAnimationFrame(render);
}).observe(grid);
setupLogout(errorNotice);

try {
  const user = await api("/api/me");
  if (!user.profile) {
    location.replace("/onboarding.html");
  } else {
    document.querySelector("#account-avatar").textContent = user.full_name.split(/\s+/).slice(0, 2).map(part => [...part][0]).join("").toUpperCase();
    addCycleLink(user.track);
    const trends = await api(`/api/trends?end_date=${localDay()}&days=${DAYS}`);
    document.querySelector("#trends-range").textContent = `${date(trends.start_date)} to ${date(trends.end_date)}`;
    notice(pageNotice);
    document.querySelector("#trends-content").hidden = false;
    data = trends;
    render();
  }
} catch (error) {
  if (error.status === 401) location.replace("/login.html");
  else notice(pageNotice, `Could not load your trends. ${error.message}`);
}
