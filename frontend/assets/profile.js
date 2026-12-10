const labels = {
  veg: "Vegetarian", eggetarian: "Eggetarian", "non-veg": "Non-vegetarian",
  vegetables: "Vegetables", pulses: "Pulses", grains: "Grains", dairy: "Dairy", eggs: "Eggs", meat: "Meat",
  "mostly-seated": "Mostly seated", light: "Lightly active", moderate: "Moderately active", "very-active": "Very active",
  "fat-loss": "Fat loss", maintain: "Maintain", "muscle-gain": "Muscle gain", "eat-healthier": "Eat healthier",
  diagnosed: "Diagnosed with PCOS/PMOS", suspected: "Suspected", "not-diagnosed": "No diagnosis",
  female: "Female", male: "Male", "non-binary": "Non-binary",
  "prefer-not-to-say": "Prefer not to say", regular: "Usually regular", irregular: "Irregular",
  absent: "No recent periods", unsure: "Not sure",
  acne: "Acne", "hair-changes": "Hair changes", cramps: "Cramps", fatigue: "Fatigue",
  "mood-changes": "Mood changes", bloating: "Bloating",
};
const formatDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" });

export function trackName(track) {
  return track === "pmos" ? "PMOS track" : "General wellness";
}

export function profileLabel(value) {
  return labels[value] || value;
}

function items(values) {
  return values.map((item) => labels[item]).join(", ") || "None selected";
}

export function renderProfile(container, profile) {
  const sections = [
    ["About you", [
      ["Date of birth", formatDate.format(new Date(profile.date_of_birth))],
      ["Height", `${profile.height_cm} cm`],
      ...(profile.gender ? [["Gender", labels[profile.gender]]] : []), // profiles saved before gender was added
    ]],
    ["Food", [
      ["Diet", labels[profile.diet]],
      ["Preferences", items(profile.food_preferences)],
      ["Allergies", profile.allergies || "None entered"],
    ]],
  ];
  const trackDetails = profile.track === "pmos"
    ? ["Your health", [
      ["Diagnosis status", labels[profile.diagnosis]],
      ["Cycle pattern", labels[profile.cycle_pattern]],
      ["Last period start", profile.last_period ? formatDate.format(new Date(profile.last_period)) : "None entered"],
      ["Symptoms", items(profile.symptoms)],
    ]]
    : ["Your goal", [["Main goal", labels[profile.goal]]]];
  trackDetails[1].push(["Activity level", labels[profile.activity]]);
  sections.push(trackDetails);

  container.replaceChildren();
  for (const [title, rows] of sections) {
    const section = document.createElement("section");
    const heading = document.createElement("h3");
    heading.textContent = title;
    const list = document.createElement("dl");
    for (const [term, value] of rows) {
      const row = document.createElement("div");
      const label = document.createElement("dt");
      label.textContent = term;
      const description = document.createElement("dd");
      description.textContent = value;
      row.append(label, description);
      list.append(row);
    }
    section.append(heading, list);
    container.append(section);
  }
}
