import { addCycleLink, api, notice, submit } from "./api.js";
import { profileLabel, renderProfile, trackName } from "./profile.js";

const message = document.querySelector("#dashboard-notice");
const entries = new Map();
const pending = new Map();
const tabs = [...document.querySelectorAll('[role="tab"]')];
const saveStatus = document.querySelector("#save-status");
const saveError = document.querySelector("#save-error");
const loadError = document.querySelector("#checkin-load-error");
const dayButtons = new Map();
const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });
const weekdayFormat = new Intl.DateTimeFormat("en-IN", { weekday: "short" });
const fullDateFormat = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
let today;
let selectedDay;
let days = [];
let ready = false;
let saving = false;
let leaving = false;
let deleting = false;
let saveFailed = false;
let savedOnce = false;
let savingPromise = Promise.resolve();
let currentUser;

function localDay(value = new Date()) {
  return [value.getFullYear(), value.getMonth() + 1, value.getDate()]
    .map((part, index) => String(part).padStart(index ? 2 : 4, "0")).join("-");
}

function asDate(day) {
  return new Date(`${day}T12:00:00`);
}

function emptyEntry() {
  return { water_glasses: 0, mood: null, habits: [] };
}

function showTab(view, focus = false) {
  for (const tab of tabs) {
    const selected = tab.id === `${view}-tab`;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    document.getElementById(tab.getAttribute("aria-controls")).hidden = !selected;
    if (selected && focus) tab.focus();
  }
  history.replaceState(null, "", view === "profile" ? "#profile" : location.pathname);
}

tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => showTab(tab.id === "profile-tab" ? "profile" : "overview"));
  tab.addEventListener("keydown", (event) => {
    const positions = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 };
    if (!(event.key in positions)) return;
    event.preventDefault();
    const next = tabs[positions[event.key]];
    showTab(next.id === "profile-tab" ? "profile" : "overview", true);
  });
});
document.querySelector("#view-profile").addEventListener("click", () => showTab("profile", true));
document.querySelector("#start-checkin").addEventListener("click", () => {
  selectedDay = today;
  if (ready) renderCheckins();
  document.querySelector("#checkin-title").scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  document.querySelector("#checkin-title").focus({ preventScroll: true });
});

function renderStatus() {
  saveStatus.textContent = !ready ? "Loading check-ins…" : saveFailed ? "Changes not saved" : saving || pending.size ? "Saving changes…" : savedOnce ? "All changes saved" : "Ready when you are";
  saveError.hidden = !saveFailed;
}

function renderCheckins() {
  const entry = entries.get(selectedDay) || emptyEntry();
  const todayEntry = entries.get(today) || emptyEntry();
  const blocked = !ready || leaving || deleting;
  document.querySelector("#mood-controls").disabled = blocked;
  document.querySelector("#habit-controls").disabled = blocked;
  document.querySelector("#water-minus").disabled = blocked || entry.water_glasses === 0;
  document.querySelector("#water-plus").disabled = blocked || entry.water_glasses >= 30;
  document.querySelector("#clear-mood").disabled = blocked;
  document.querySelector("#metric-controls").disabled = blocked;
  document.querySelectorAll("#metric-controls input").forEach(input => { input.value = entry[input.name] ?? ""; });
  document.querySelector("#selected-day-label").textContent = selectedDay === today ? "Today’s check-in" : `${dateFormat.format(asDate(selectedDay))} · check-in`;
  document.querySelector("#water-day-label").textContent = selectedDay === today ? "Your glasses of water today." : `Your glasses of water on ${dateFormat.format(asDate(selectedDay))}.`;
  document.querySelectorAll('[name="mood"]').forEach(input => { input.checked = input.value === entry.mood; });
  document.querySelectorAll('[name="habit"]').forEach(input => { input.checked = entry.habits.includes(input.value); });
  const moodMessages = { low: "Thanks for checking in. Take today at your pace.", okay: "A moment to notice how you feel.", good: "A good moment, noted.", great: "A little brightness in your day." };
  document.querySelector("#mood-caption").textContent = moodMessages[entry.mood] || "Choose the feeling that fits.";
  document.querySelector("#clear-mood").hidden = !entry.mood;
  document.querySelector("#water-count").textContent = entry.water_glasses;
  document.querySelectorAll("#water-drops svg").forEach((drop, index) => drop.classList.toggle("is-filled", index < entry.water_glasses));
  document.querySelector("#daily-complete").firstChild.textContent = todayEntry.habits.length;
  const ring = document.querySelector("#daily-ring");
  ring.style.setProperty("--progress", todayEntry.habits.length / 3 * 100);
  ring.setAttribute("aria-label", `${todayEntry.habits.length} of 3 daily moments complete today`);
  document.querySelector("#ring-caption").textContent = todayEntry.habits.length === 3 ? "Three little moments, just for you." : "Today · Your pace. Your progress.";

  let total = 0;
  let water = 0;
  let activeDays = 0;
  for (const day of days) {
    const item = entries.get(day) || emptyEntry();
    total += item.habits.length;
    water += item.water_glasses;
    activeDays += Number(Boolean(item.mood || item.habits.length || item.water_glasses));
    const button = dayButtons.get(day);
    button.disabled = blocked;
    button.setAttribute("aria-pressed", String(day === selectedDay));
    button.setAttribute("aria-label", `${fullDateFormat.format(asDate(day))}: ${item.habits.length} of 3 moments, ${item.water_glasses} glasses of water${item.mood ? `, feeling ${item.mood}` : ""}`);
    button.style.setProperty("--completed", item.habits.length);
    button.querySelector(".day-count").textContent = item.habits.length;
  }
  document.querySelector("#week-total").textContent = `${total} ${total === 1 ? "moment" : "moments"}`;
  document.querySelector("#week-caption").textContent = activeDays ? `${activeDays} ${activeDays === 1 ? "day" : "days"} checked in · ${water} ${water === 1 ? "glass" : "glasses"} logged` : "No check-ins yet. Start with today.";
  renderStatus();
}

function buildWeek() {
  const chart = document.querySelector("#week-chart");
  chart.replaceChildren();
  dayButtons.clear();
  for (const day of days) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "week-day";
    button.dataset.day = day;
    if (day === today) button.setAttribute("aria-current", "date");
    const weekday = document.createElement("span");
    weekday.textContent = weekdayFormat.format(asDate(day));
    const bar = document.createElement("span");
    bar.className = "day-bar";
    bar.setAttribute("aria-hidden", "true");
    const fill = document.createElement("span");
    fill.className = "day-bar-fill";
    bar.append(fill);
    const count = document.createElement("span");
    count.className = "day-count";
    button.append(weekday, bar, count);
    button.addEventListener("click", () => { selectedDay = day; renderCheckins(); });
    dayButtons.set(day, button);
    chart.append(button);
  }
}

async function loadCheckins() {
  ready = false;
  loadError.hidden = true;
  if (days.length) renderCheckins();
  else renderStatus();
  const end = localDay();
  try {
    const result = await api(`/api/check-ins?end_date=${end}`);
    entries.clear();
    for (const { day, ...entry } of result.entries) entries.set(day, entry);
    today = selectedDay = end;
    const now = asDate(today);
    days = Array.from({ length: 7 }, (_, index) => localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + index, 12)));
    savedOnce = result.entries.length > 0;
    buildWeek();
    ready = true;
    document.querySelector("#dashboard-date").dateTime = today;
    document.querySelector("#dashboard-date").textContent = fullDateFormat.format(now);
    document.querySelector("#dashboard-overview").setAttribute("aria-busy", "false");
    renderCheckins();
  } catch (error) {
    if (error.status === 401) location.replace("/login.html");
    else {
      document.querySelector("#checkin-load-message").textContent = `Could not load your check-ins. ${error.message}`;
      loadError.hidden = false;
      saveStatus.textContent = "Check-ins unavailable";
      document.querySelector("#dashboard-overview").setAttribute("aria-busy", "false");
    }
  }
}

// The API returns nothing until there are enough logged days for the rules to say something.
let insightRequest = 0;

async function loadInsights() {
  const request = ++insightRequest;
  const empty = document.querySelector("#insight-status");
  const problem = document.querySelector("#insight-error");
  try {
    const result = await api(`/api/insights?end_date=${localDay()}`);
    if (request !== insightRequest) return;
    document.querySelector("#insight-list").replaceChildren(...result.insights.map(insight => {
      const item = document.createElement("li");
      const title = document.createElement("strong");
      const text = document.createElement("p");
      const basis = document.createElement("small");
      title.textContent = insight.title;
      text.textContent = insight.text;
      basis.textContent = `Based on ${insight.sample}. ${insight.caveat}`;
      item.append(title, text, basis);
      return item;
    }));
    problem.hidden = true;
    notice(empty, result.insights.length ? "" : "No patterns to show yet. They need at least 14 logged days in the last 28, with enough entries of each kind.");
  } catch (error) {
    if (request !== insightRequest || error.status === 401) return;
    document.querySelector("#insight-list").replaceChildren();
    problem.textContent = `Could not load your insights. ${error.message}`;
    problem.hidden = false;
    notice(empty);
  }
}

async function flushChanges() {
  saving = true;
  saveFailed = false;
  renderStatus();
  try {
    while (pending.size && !deleting) {
      const [day, entry] = pending.entries().next().value;
      pending.delete(day);
      try {
        await api(`/api/check-ins/${day}`, { method: "PUT", data: entry });
        savedOnce = true;
      } catch (error) {
        // Keep the most recent edit if the user changed this day during the request.
        if (!pending.has(day)) pending.set(day, entry);
        if (error.status === 401) { leaving = true; location.replace("/login.html"); }
        else {
          saveFailed = true;
          document.querySelector("#save-error-message").textContent = `Your latest changes haven’t been saved. ${error.message}`;
        }
        break;
      }
    }
  } finally {
    saving = false;
    renderStatus();
    if (!saveFailed && !leaving) loadInsights();
  }
}

function saveChanges() {
  if (!saving && !deleting) savingPromise = flushChanges();
  return savingPromise;
}

function updateEntry(changes) {
  if (!ready || leaving || deleting) return;
  const entry = { ...(entries.get(selectedDay) || emptyEntry()), ...changes };
  entries.set(selectedDay, entry);
  pending.set(selectedDay, { ...entry, habits: [...entry.habits] });
  renderCheckins();
  saveChanges();
}

document.querySelector("#mood-controls").addEventListener("change", event => updateEntry({ mood: event.target.value }));
document.querySelector("#habit-controls").addEventListener("change", () => updateEntry({ habits: [...document.querySelectorAll('[name="habit"]:checked')].map(input => input.value) }));
document.querySelector("#clear-mood").addEventListener("click", () => updateEntry({ mood: null }));
document.querySelector("#metric-controls").addEventListener("change", ({ target }) => { if (target.reportValidity()) updateEntry({ [target.name]: target.value === "" ? null : Number(target.value) }); });
document.querySelector("#water-plus").addEventListener("click", () => updateEntry({ water_glasses: Math.min(30, (entries.get(selectedDay)?.water_glasses || 0) + 1) }));
document.querySelector("#water-minus").addEventListener("click", () => updateEntry({ water_glasses: Math.max(0, (entries.get(selectedDay)?.water_glasses || 0) - 1) }));
document.querySelector("#retry-save").addEventListener("click", saveChanges);
document.querySelector("#retry-load").addEventListener("click", event => submit(event.currentTarget, "Loading…", loadCheckins));

document.querySelector("[data-logout]").addEventListener("click", event => submit(event.currentTarget, "Logging out…", async () => {
  leaving = true;
  if (ready) renderCheckins();
  try {
    await saveChanges();
    if (pending.size) throw new Error("Your changes are not saved yet. Retry saving before logging out.");
    await api("/api/auth/logout", { method: "POST", data: {} });
    location.replace("/");
  } catch (error) {
    notice(message, error.message);
    leaving = false;
    if (ready) renderCheckins();
  }
}));

window.addEventListener("beforeunload", event => {
  if (!leaving && !deleting && (pending.size || saving)) { event.preventDefault(); event.returnValue = ""; }
});
window.addEventListener("focus", () => {
  if (ready && today !== localDay() && !pending.size && !saving && !deleting && !leaving) loadCheckins();
});

document.querySelector("#download-profile").addEventListener("click", () => {
  if (!currentUser) return;
  const file = new Blob([JSON.stringify(currentUser, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = "pmos-profile.json";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
});

const deleteDialog = document.querySelector("#delete-profile-dialog");
const deleteForm = document.querySelector("#delete-profile-form");
const deleteButton = document.querySelector("#confirm-delete-profile");
const cancelDelete = document.querySelector("#cancel-delete-profile");
const deleteError = document.querySelector("#delete-profile-error");

document.querySelector("#delete-profile").addEventListener("click", () => {
  notice(deleteError);
  deleteDialog.showModal();
});
cancelDelete.addEventListener("click", () => deleteDialog.close());
deleteDialog.addEventListener("cancel", (event) => {
  if (deleteButton.disabled) event.preventDefault();
});
deleteForm.addEventListener("submit", (event) => {
  event.preventDefault();
  submit(deleteButton, "Deleting…", async () => {
    notice(deleteError);
    cancelDelete.disabled = true;
    deleteForm.setAttribute("aria-busy", "true");
    deleting = true;
    try {
      await savingPromise;
      await api("/api/profile", { method: "DELETE", data: {} });
      pending.clear();
      leaving = true;
      location.replace("/login.html");
    } catch (error) {
      if (error.status === 401) location.replace("/login.html");
      else notice(deleteError, error.message);
    } finally {
      deleting = false;
      cancelDelete.disabled = false;
      deleteForm.removeAttribute("aria-busy");
    }
  });
});

try {
  const user = await api("/api/me");
  if (!user.profile) {
    location.replace("/onboarding.html");
  } else {
    currentUser = user;
    addCycleLink(user.track);
    document.querySelector("#dashboard-date").dateTime = localDay();
    document.querySelector("#dashboard-date").textContent = fullDateFormat.format(new Date());
    document.querySelector("#dashboard-track").textContent = trackName(user.track);
    document.querySelector("#greeting").textContent = `Welcome, ${user.full_name.split(/\s+/)[0]}.`;
    document.querySelector("#account-avatar").textContent = user.full_name.split(/\s+/).slice(0, 2).map(part => [...part][0]).join("").toUpperCase();
    document.querySelector("#profile-focus").textContent = [user.track === "pmos" ? "PMOS wellness" : profileLabel(user.profile.goal), profileLabel(user.profile.diet), profileLabel(user.profile.activity)].join(" · ");
    renderProfile(document.querySelector("#dashboard-profile"), user.profile);
    for (let index = 0; index < 8; index++) {
      const drop = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      drop.classList.add("wellness-icon");
      const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
      use.setAttribute("href", "/assets/wellness-icons.svg#drop");
      drop.append(use);
      document.querySelector("#water-drops").append(drop);
    }
    notice(message);
    document.querySelector("#dashboard-content").hidden = false;
    showTab(location.hash === "#profile" ? "profile" : "overview");
    await Promise.all([loadCheckins(), loadInsights()]);
  }
} catch (error) {
  if (error.status === 401) location.replace("/login.html");
  else notice(message, error.message);
}
