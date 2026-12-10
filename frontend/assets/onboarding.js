import { api, notice, setupLogout, submit } from "./api.js";
import { renderProfile, trackName } from "./profile.js";

const form = document.querySelector("#profile-form");
const fields = form.elements;
const steps = [...form.querySelectorAll(".wizard-step")];
const stepLabels = [...document.querySelectorAll("#step-list li")];
const title = document.querySelector("#step-title");
const description = document.querySelector("#step-description");
const next = document.querySelector("#step-next");
const back = document.querySelector("#step-back");
const errorMessage = document.querySelector("#profile-error");
const loadingMessage = document.querySelector("#setup-notice");
const wizard = document.querySelector("#wizard");
let currentStep = 0;
let track;

function localDate(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, "0")).join("-");
}

const now = new Date();
const firstYear = now.getFullYear() - 121;
const lastDay = new Date(firstYear, now.getMonth() + 1, 0).getDate();
const cutoff = new Date(firstYear, now.getMonth(), Math.min(now.getDate(), lastDay) + 1);
fields.date_of_birth.min = localDate(cutoff);
fields.date_of_birth.max = localDate(now);
fields.last_period.max = localDate(now);
fields.date_of_birth.addEventListener("change", () => {
  fields.last_period.min = fields.date_of_birth.value;
});

function profile() {
  // Other steps are disabled for native validation, so read their saved controls directly.
  const data = {
    track,
    date_of_birth: fields.date_of_birth.value,
    height_cm: Number(fields.height_cm.value),
    gender: fields.gender.value,
    diet: fields.diet.value,
    allergies: fields.allergies.value.trim(),
    food_preferences: [...form.querySelectorAll('[name="food_preferences"]:checked')]
      .filter((input) => !input.disabled).map((input) => input.value),
    activity: fields.activity.value,
  };
  if (track === "general") return { ...data, goal: fields.goal.value };
  return {
    ...data,
    diagnosis: fields.diagnosis.value,
    cycle_pattern: fields.cycle_pattern.value,
    last_period: fields.last_period.value || null,
    symptoms: [...form.querySelectorAll('[name="symptoms"]:checked')].map((input) => input.value),
  };
}

function updateFoodOptions() {
  for (const label of form.querySelectorAll("[data-food]")) {
    const diet = fields.diet.value;
    const allowed = diet === "non-veg" || (diet === "eggetarian" && label.dataset.food === "eggs");
    const input = label.querySelector("input");
    label.hidden = !allowed;
    input.disabled = !allowed;
    if (!allowed) input.checked = false;
  }
}

function showStep(index, focus = true) {
  currentStep = index;
  const info = [
    ["About you", "Start with your date of birth, height and gender."],
    ["Food", "Tell us what you eat and which foods you need to avoid."],
    track === "pmos"
      ? ["Your health", "Share your cycle history, symptoms and usual activity."]
      : ["Your goal", "Choose what you want to work towards and your usual activity."],
    ["Review your profile", "Check your answers before saving your profile."],
  ];
  for (const [stepIndex, step] of steps.entries()) {
    step.hidden = step.disabled = stepIndex !== index;
    const label = stepLabels[stepIndex];
    if (stepIndex === index) label.setAttribute("aria-current", "step");
    else label.removeAttribute("aria-current");
    label.classList.toggle("is-complete", stepIndex < index);
  }
  [title.textContent, description.textContent] = info[index];
  document.querySelector("#step-progress-text").textContent = `Step ${index + 1} of ${steps.length}`;
  document.querySelector("#step-progress").value = index + 1;
  back.hidden = index === 0;
  next.textContent = index === steps.length - 1 ? "Save my profile →" : "Continue →";
  notice(errorMessage);
  if (index === steps.length - 1) renderProfile(document.querySelector("#review"), profile());
  if (focus) title.focus();
}

fields.diet.addEventListener("change", updateFoodOptions);
back.addEventListener("click", () => showStep(currentStep - 1));

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (currentStep < steps.length - 1) {
    showStep(currentStep + 1);
    return;
  }
  notice(errorMessage);
  const data = profile();
  submit(next, "Saving profile…", async () => {
    try {
      const result = await api("/api/profile", { method: "PUT", data });
      location.replace(result.next);
    } catch (error) {
      if (error.status === 401) location.replace("/login.html");
      else if (error.status === 409) location.replace("/dashboard.html");
      else notice(errorMessage, error.message);
    }
  });
});

setupLogout(loadingMessage);

try {
  const user = await api("/api/me");
  if (user.profile) {
    location.replace("/dashboard.html");
  } else if (!user.track) {
    location.replace("/track.html");
  } else {
    track = user.track;
    // The PMOS track is for female and non-binary users, so it has no male option.
    if (track === "pmos") fields.gender.querySelector('option[value="male"]').remove();
    const questions = form.querySelector(`[data-track="${track}"]`);
    questions.hidden = questions.disabled = false;
    document.querySelector("#setup-track").textContent = trackName(track);
    document.querySelector("#track-step-name").textContent = track === "pmos" ? "Your health" : "Your goal";
    document.querySelector("#setup-sidebar").hidden = false;
    wizard.hidden = false;
    notice(loadingMessage);
    showStep(0, false);
  }
} catch (error) {
  if (error.status === 401) location.replace("/login.html");
  else notice(loadingMessage, error.message);
}
