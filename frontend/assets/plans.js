import { addCycleLink, api, localDay, notice, setupLogout, submit } from "./api.js";

const MEALS = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snack" };
const pageNotice = document.querySelector("#plans-notice");
const errorNotice = document.querySelector("#plan-error");
const status = document.querySelector("#plan-status");
const regenerate = document.querySelector("#regenerate");
const weightForm = document.querySelector("#weight-form");
const message = document.querySelector("#plan-message");
const body = document.querySelector("#plan-body");
const tabs = [...document.querySelectorAll('[role="tab"]')];
const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });
const shortDate = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
const date = day => shortDate.format(new Date(`${day}T12:00:00`));

const asked = Number(new URLSearchParams(location.search).get("variant"));
let variant = Number.isInteger(asked) && asked >= 0 && asked <= 1000 ? asked : 0;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function showTab(selected, focus = false) {
  for (const tab of tabs) {
    const active = tab === selected;
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
    document.getElementById(tab.getAttribute("aria-controls")).hidden = !active;
    if (active && focus) tab.focus();
  }
}

tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => showTab(tab));
  tab.addEventListener("keydown", event => {
    const positions = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 };
    if (!(event.key in positions)) return;
    event.preventDefault();
    showTab(tabs[positions[event.key]], true);
  });
});

function dayCard(day) {
  const card = element("article", "wellness-card day-card");
  const title = element("h3", "", day.weekday);
  title.append(element("small", "", date(day.date)));
  card.append(title);
  return card;
}

function mealCard(day, target) {
  const card = dayCard(day);
  for (const [key, label] of Object.entries(MEALS)) {
    const list = element("ul", "plan-items");
    for (const item of day.meals[key]) {
      const row = element("li");
      const tag = element("span", `tag tag-${item.pmos_tag}`, `PCOS/PMOS: ${item.pmos_tag}`);
      tag.title = item.tag_reason;
      row.append(element("strong", "", item.name), element("span", "", `${item.grams} g · ${item.kcal} kcal`), tag);
      list.append(row);
    }
    card.append(element("h4", "", label), list);
  }
  const { totals } = day;
  const footer = element("div", "day-total");
  footer.append(
    element("strong", "", `${number.format(totals.kcal)} of ${number.format(target)} kcal`),
    element("span", "", day.within_target ? "Within 10% of target" : "More than 10% from target"),
    element("small", "", `Protein ${number.format(totals.protein_g)} g · Carbs ${number.format(totals.carbs_g)} g · Fat ${number.format(totals.fat_g)} g · Fibre ${number.format(totals.fibre_g)} g`),
  );
  card.append(footer);
  return card;
}

function exerciseCard(day) {
  const card = dayCard(day);
  const list = element("ul", "plan-items");
  for (const session of day.sessions) {
    const row = element("li");
    const name = session.activity[0].toUpperCase() + session.activity.slice(1);
    row.append(element("strong", "", name), element("span", "", `${session.minutes} min · ${session.intensity}`));
    list.append(row);
  }
  card.append(day.sessions.length ? list
    : element("p", "card-description", day.weekday === "Sunday" ? "Rest, or gentle yoga if you like." : "Rest day."));
  return card;
}

function render(plan) {
  const ok = plan.status === "ok";
  document.querySelector("#plan-week").textContent = `Week of ${date(plan.week_start)}`;
  weightForm.hidden = plan.status !== "needs_weight";
  message.hidden = plan.status !== "adults_only";
  message.textContent = plan.message || "";
  body.hidden = !ok;
  regenerate.hidden = !ok;
  if (!ok) return;

  const warnings = document.querySelector("#plan-warnings");
  warnings.replaceChildren(...plan.warnings.map(text => element("li", "", text)));
  warnings.hidden = !plan.warnings.length;
  document.querySelector("#why-list").replaceChildren(...plan.why.map(text => element("li", "", text)));
  const { entered, removed } = plan.allergies;
  document.querySelector("#allergy-note").textContent =
    `${entered ? `Your allergy note: “${entered}”. ${removed.length ? `Removed: ${removed.join(", ")}.` : "Nothing in it could be matched, so no food was removed for it."}` : ""}`;

  const target = plan.targets.kcal;
  document.querySelector("#meal-target").textContent = `Daily target ${number.format(target)} kcal.`;
  document.querySelector("#meal-days").replaceChildren(...plan.meals.map(day => mealCard(day, target)));

  const exercise = plan.exercise;
  document.querySelector("#exercise-summary").textContent =
    `${exercise.aerobic_minutes} moderate-equivalent aerobic minutes (target ${exercise.target_minutes}${exercise.target_minutes < exercise.goal_minutes ? `, building toward ${exercise.goal_minutes}` : ""}), plus ${exercise.strength_sessions} strength sessions.`;
  document.querySelector("#exercise-safety").textContent = exercise.safety;
  document.querySelector("#exercise-days").replaceChildren(...exercise.days.map(exerciseCard));
}

async function loadPlan() {
  notice(errorNotice);
  try {
    const plan = await api(`/api/plan?week_start=${localDay()}&variant=${variant}`);
    render(plan);
    return plan;
  } catch (error) {
    if (error.status === 401) location.replace("/login.html");
    else if (error.status === 409) location.replace("/onboarding.html");
    else notice(errorNotice, `Could not load your plan. ${error.message}`);
    return null;
  }
}

regenerate.addEventListener("click", () => submit(regenerate, "Regenerating…", async () => {
  const previous = variant;
  variant = (variant + 1) % 1001;
  if (!await loadPlan()) { variant = previous; return; }
  history.replaceState(null, "", `?variant=${variant}`);
  status.textContent = `New plan shown (version ${variant + 1}).`;
}));

weightForm.addEventListener("submit", event => {
  event.preventDefault();
  const button = weightForm.querySelector("button");
  const weight = Number(document.querySelector("#weight-input").value);
  submit(button, "Saving…", async () => {
    notice(errorNotice);
    try {
      // A check-in is saved whole, so keep whatever else is already recorded today.
      const today = localDay();
      const { entries } = await api(`/api/check-ins?end_date=${today}`);
      const { day, ...saved } = entries.find(entry => entry.day === today) || {};
      await api(`/api/check-ins/${today}`, { method: "PUT", data: { ...saved, weight_kg: weight } });
    } catch (error) {
      if (error.status === 401) location.replace("/login.html");
      else notice(errorNotice, `Could not save your weight. ${error.message}`);
      return;
    }
    await loadPlan();
    status.textContent = "Weight saved.";
  });
});

setupLogout(errorNotice);

try {
  const user = await api("/api/me");
  if (!user.profile) {
    location.replace("/onboarding.html");
  } else {
    document.querySelector("#account-avatar").textContent = user.full_name.split(/\s+/).slice(0, 2).map(part => [...part][0]).join("").toUpperCase();
    addCycleLink(user.track);
    await loadPlan();
    notice(pageNotice);
    document.querySelector("#plans-content").hidden = false;
  }
} catch (error) {
  if (error.status === 401) location.replace("/login.html");
  else notice(pageNotice, error.message);
}
