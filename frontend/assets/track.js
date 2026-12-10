import { api, notice, setupLogout, submit } from "./api.js";

const form = document.querySelector("#track-form");
const message = document.querySelector("#track-error");
const next = document.querySelector("#track-next");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

form.querySelectorAll(".petals").forEach((flower) => {
  flower.querySelectorAll("i").forEach((petal, index) => petal.style.setProperty("--i", index));
});

setupLogout(message);
form.addEventListener("change", () => notice(message));

form.addEventListener("submit", (event) => {
  event.preventDefault();
  notice(message);
  const track = form.elements.track.value;
  if (!track) {
    notice(message, "Choose a wellness track.");
    form.querySelector("input").focus();
    return;
  }
  submit(next, "Saving…", async () => {
    try {
      const result = await api("/api/track", { method: "PUT", data: { track } });
      if (!reducedMotion.matches) {
        document.body.classList.add("is-leaving");
        await new Promise((resolve) => window.setTimeout(resolve, 380));
      }
      location.replace(result.next);
    } catch (error) {
      if (error.status === 401) location.replace("/login.html");
      else if (error.status === 409) location.replace("/dashboard.html");
      else notice(message, error.message);
    }
  });
});

try {
  const user = await api("/api/me");
  if (user.profile) location.replace("/dashboard.html");
  else if (user.track) form.elements.track.value = user.track;
} catch (error) {
  if (error.status === 401) location.replace("/login.html");
  else notice(message, error.message);
} finally {
  notice(document.querySelector("#track-loading"));
  next.disabled = false;
}
