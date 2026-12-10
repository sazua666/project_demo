import { addCycleLink, api, localDay, notice, setupLogout, submit } from "./api.js";
import { renderDonut } from "./charts.js";

const MEALS = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snack" };
const SEARCH_DELAY = 250;

const pageNotice = document.querySelector("#log-notice");
const status = document.querySelector("#log-status");
const dayInput = document.querySelector("#log-day");
const previous = document.querySelector("#previous-day");
const next = document.querySelector("#next-day");
const mealSelect = document.querySelector("#meal-type");
const searchInput = document.querySelector("#food-search");
const searchStatus = document.querySelector("#search-status");
const results = document.querySelector("#search-results");
const addError = document.querySelector("#add-error");
const loadError = document.querySelector("#load-error");
const meals = document.querySelector("#meals");
const donut = document.querySelector("#donut");
const exerciseForm = document.querySelector("#exercise-form");
const exerciseList = document.querySelector("#exercise-list");
const exerciseEmpty = document.querySelector("#exercise-empty");
const exerciseTotal = document.querySelector("#exercise-total");
const exerciseError = document.querySelector("#exercise-error");
const legend = document.querySelector("#legend");
const longDate = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long" });
const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

let day = localDay();
let dayRequest = 0;
let searchRequest = 0;
let exerciseRequest = 0;
let searchTimer;

function asDate(value) {
  return new Date(`${value}T12:00:00`);
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function handleError(error, show) {
  if (error.status === 401) location.replace("/login.html");
  else if (error.status === 409) location.replace("/onboarding.html");
  else show(error.message);
}

// Meal sections

const sections = Object.fromEntries(Object.entries(MEALS).map(([type, label]) => {
  const section = element("section", "wellness-card meal-card");
  const head = element("header", "wellness-card-head");
  const title = element("h2", "", label);
  title.id = `${type}-title`;
  title.tabIndex = -1;
  const subtotal = element("span", "week-total");
  head.append(title, subtotal);
  const list = element("ul", "food-list");
  const empty = element("p", "card-description");
  section.setAttribute("aria-labelledby", title.id);
  section.append(head, list, empty);
  meals.append(section);
  return [type, { title, subtotal, list, empty }];
}));

function entryItem(entry) {
  const item = element("li", "food-row");
  const copy = element("div", "food-copy");
  copy.append(
    element("strong", "", entry.name),
    element("span", "", `${number.format(entry.quantity_g)} g · ${number.format(entry.kcal)} kcal`),
    element("small", "", `Carbs ${number.format(entry.carbs_g)} g · Protein ${number.format(entry.protein_g)} g · Fat ${number.format(entry.fat_g)} g · Fibre ${number.format(entry.fibre_g)} g`),
  );
  const button = element("button", "button secondary compact", "Delete");
  button.type = "button";
  button.setAttribute("aria-label", `Delete ${entry.name} from ${MEALS[entry.meal_type].toLowerCase()}`);
  button.addEventListener("click", () => submit(button, "Deleting…", () => removeEntry(entry)));
  item.append(copy, button);
  return item;
}

function renderMeals(entries, emptyText) {
  for (const [type, section] of Object.entries(sections)) {
    const own = entries.filter(entry => entry.meal_type === type);
    section.list.replaceChildren(...own.map(entryItem));
    section.subtotal.textContent = `${number.format(own.reduce((sum, entry) => sum + entry.kcal, 0))} kcal`;
    section.empty.textContent = own.length ? "" : emptyText;
    section.empty.hidden = own.length > 0;
  }
}

// Totals and donut

function renderTotals(totals, share) {
  document.querySelector("#total-kcal").textContent = number.format(totals.kcal);
  document.querySelector("#total-fibre").textContent = number.format(totals.fibre_g);

  renderDonut(donut, legend, share, totals);
}

const EMPTY = { entries: [], totals: { kcal: 0, carbs_g: 0, protein_g: 0, fat_g: 0, fibre_g: 0 }, share: { carbs: 0, protein: 0, fat: 0 } };

function renderDayControls() {
  const today = localDay();
  dayInput.max = today;
  dayInput.value = day;
  previous.disabled = day <= dayInput.min;
  next.disabled = day >= today;
  document.querySelector("#totals-day").textContent = day === today ? "Today" : longDate.format(asDate(day));
}

async function loadDay() {
  const request = ++dayRequest;
  const wanted = day;
  loadError.hidden = true;
  meals.setAttribute("aria-busy", "true");
  try {
    const summary = await api(`/api/meals?day=${wanted}`);
    if (request !== dayRequest) return;
    renderMeals(summary.entries, summary.entries.length ? "Nothing here yet." : "Nothing logged yet for this day.");
    renderTotals(summary.totals, summary.kcal_share);
  } catch (error) {
    if (request !== dayRequest) return;
    if (!meals.querySelector("li")) renderMeals([], "Not loaded.");
    handleError(error, message => {
      document.querySelector("#load-error-message").textContent = `Could not load this day. ${message}`;
      loadError.hidden = false;
    });
  }
  meals.setAttribute("aria-busy", "false");
}

// Exercise

function renderExercise(entries, emptyText) {
  exerciseList.replaceChildren(...entries.map(entry => {
    const name = entry.activity[0].toUpperCase() + entry.activity.slice(1);
    const item = element("li", "food-row");
    const copy = element("div", "food-copy");
    copy.append(element("strong", "", name), element("span", "", `${entry.minutes} min · ${entry.intensity}`));
    const button = element("button", "button secondary compact", "Delete");
    button.type = "button";
    button.setAttribute("aria-label", `Delete ${name.toLowerCase()}, ${entry.minutes} minutes`);
    button.addEventListener("click", () => submit(button, "Deleting…", () => removeExercise(entry, name)));
    item.append(copy, button);
    return item;
  }));
  exerciseTotal.textContent = `${entries.reduce((sum, entry) => sum + entry.minutes, 0)} min`;
  exerciseEmpty.textContent = entries.length ? "" : emptyText;
  exerciseEmpty.hidden = entries.length > 0;
}

async function loadExercise() {
  const request = ++exerciseRequest;
  notice(exerciseError);
  try {
    const { entries } = await api(`/api/exercise?day=${day}`);
    if (request === exerciseRequest) renderExercise(entries, "No exercise logged for this day.");
  } catch (error) {
    if (request !== exerciseRequest) return;
    renderExercise([], "");
    handleError(error, message => notice(exerciseError, `Could not load exercise. ${message}`));
  }
}

async function removeExercise(entry, name) {
  try {
    await api(`/api/exercise/${entry.id}`, { method: "DELETE", data: {} });
  } catch (error) {
    if (error.status !== 404) return handleError(error, message => notice(exerciseError, `Could not delete ${name}. ${message}`));
  }
  await loadExercise();
  status.textContent = `Deleted ${name.toLowerCase()}.`;
  document.querySelector("#exercise-title").focus();
}

exerciseForm.addEventListener("submit", event => {
  event.preventDefault();
  const button = exerciseForm.querySelector("button");
  const { activity, minutes, intensity } = Object.fromEntries(new FormData(exerciseForm));
  const target = day;
  submit(button, "Adding…", async () => {
    notice(exerciseError);
    try {
      await api("/api/exercise", { method: "POST", data: { day: target, activity, minutes: Number(minutes), intensity } });
    } catch (error) {
      return handleError(error, message => notice(exerciseError, `Could not add exercise. ${message}`));
    }
    exerciseForm.elements.minutes.value = "";
    if (target === day) await loadExercise();
    status.textContent = `Added ${minutes} minutes of ${activity}.`;
  });
});

function showDay(value) {
  day = value;
  status.textContent = "";
  // Clear first so entries from the previous day are never shown under the new date.
  renderMeals(EMPTY.entries, "Loading…");
  renderTotals(EMPTY.totals, EMPTY.share);
  renderExercise([], "Loading…");
  renderDayControls();
  loadDay();
  loadExercise();
}

function shiftDay(offset) {
  const current = asDate(day);
  showDay(localDay(new Date(current.getFullYear(), current.getMonth(), current.getDate() + offset, 12)));
}

async function removeEntry(entry) {
  try {
    await api(`/api/meals/${entry.id}`, { method: "DELETE", data: {} });
  } catch (error) {
    // A 404 means it was already removed elsewhere, so just refresh.
    if (error.status !== 404) return handleError(error, message => { status.textContent = `Could not delete ${entry.name}. ${message}`; });
  }
  await loadDay();
  status.textContent = `Deleted ${entry.name}.`;
  sections[entry.meal_type].title.focus();
}

// Search and add

function resultItem(food) {
  const item = element("li", "food-result");
  const copy = element("div", "food-copy");
  copy.append(element("strong", "", food.name), element("span", "", `${number.format(food.per_100g.kcal)} kcal per 100 g`));

  const tag = element("p", "tag-line");
  tag.append(element("span", `tag tag-${food.pmos_tag}`, `PCOS/PMOS: ${food.pmos_tag}`), element("small", "", food.tag_reason));
  copy.append(tag);
  if (food.allergen_warning) {
    copy.append(element("p", "allergy-warning", `Contains ${food.matched_allergens.join(" and ")}, which you listed`));
  }

  const form = element("form", "add-form");
  const label = element("label", "field", "Grams");
  const quantity = element("input");
  Object.assign(quantity, { type: "number", min: "0.1", max: "2000", step: "any", required: true, value: food.default_serving_g, inputMode: "decimal" });
  quantity.setAttribute("aria-label", `Grams of ${food.name}`);
  label.append(quantity);
  const button = element("button", "button primary compact", "Add");
  button.type = "submit";
  button.setAttribute("aria-label", `Add ${food.name}`);
  form.append(label, button);
  form.addEventListener("submit", event => {
    event.preventDefault();
    submit(button, "Adding…", () => addEntry(food, Number(quantity.value)));
  });

  item.append(copy, form);
  return item;
}

async function addEntry(food, grams) {
  const meal = mealSelect.value;
  const target = day;
  notice(addError);
  try {
    await api("/api/meals", { method: "POST", data: { day: target, meal_type: meal, food_id: food.id, quantity_g: grams } });
  } catch (error) {
    return handleError(error, message => notice(addError, `Could not add ${food.name}. ${message}`));
  }
  if (target === day) await loadDay();
  status.textContent = `Added ${number.format(grams)} g of ${food.name} to ${MEALS[meal].toLowerCase()}.`;
}

async function search(query) {
  const request = ++searchRequest;
  searchStatus.textContent = "Searching…";
  try {
    const { foods } = await api(`/api/foods?q=${encodeURIComponent(query)}`);
    if (request !== searchRequest) return;
    results.replaceChildren(...foods.map(resultItem));
    searchStatus.textContent = !foods.length ? "No foods in your diet match that search."
      : foods.length === 20 ? "Showing the first 20 matches. Type more to narrow them down."
      : `${foods.length} ${foods.length === 1 ? "food" : "foods"} found.`;
  } catch (error) {
    if (request !== searchRequest) return;
    results.replaceChildren();
    handleError(error, message => { searchStatus.textContent = `Could not search. ${message}`; });
  }
}

searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  notice(addError);
  const query = searchInput.value.trim();
  if (!query) {
    searchRequest++;
    results.replaceChildren();
    searchStatus.textContent = "";
    return;
  }
  searchTimer = setTimeout(() => search(query), SEARCH_DELAY);
});

previous.addEventListener("click", () => shiftDay(-1));
next.addEventListener("click", () => shiftDay(1));
// A half-typed date is ignored here and restored when the field loses focus.
dayInput.addEventListener("change", () => {
  if (dayInput.value >= dayInput.min && dayInput.value <= localDay() && dayInput.value !== day) showDay(dayInput.value);
});
dayInput.addEventListener("blur", renderDayControls);
document.querySelector("#retry-load").addEventListener("click", () => showDay(day));
setupLogout(status);

try {
  const user = await api("/api/me");
  if (!user.profile) {
    location.replace("/onboarding.html");
  } else {
    document.querySelector("#account-avatar").textContent = user.full_name.split(/\s+/).slice(0, 2).map(part => [...part][0]).join("").toUpperCase();
    addCycleLink(user.track);
    notice(pageNotice);
    document.querySelector("#log-content").hidden = false;
    showDay(day);
  }
} catch (error) {
  handleError(error, message => notice(pageNotice, message));
}
