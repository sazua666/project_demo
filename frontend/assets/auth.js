import { api, notice, submit } from "./api.js";

const panels = {
  login: document.querySelector("#login-panel"),
  register: document.querySelector("#register-panel"),
};
const switches = [...document.querySelectorAll("[data-mode]")];
const login = document.querySelector("#login-form");
const registration = document.querySelector("#register-form");
const loginNotice = document.querySelector("#login-notice");
const registerNotice = document.querySelector("#register-notice");
const account = document.querySelector("#account-step");
const consent = document.querySelector("#consent-step");
const registerButton = document.querySelector("#register-submit");
const password = registration.elements.password;
const strength = document.querySelector("#strength");
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const phonePattern = /^\+?[0-9]{10,15}$/;
const touched = new WeakSet();
const veil = document.querySelector("#account-veil");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
veil.querySelectorAll("i").forEach((petal, index) => petal.style.setProperty("--i", index));

function selectMode(mode, focus = true) {
  for (const [key, panel] of Object.entries(panels)) panel.hidden = key !== mode;
  for (const button of switches) button.setAttribute("aria-pressed", button.dataset.mode === mode);
  document.title = `${mode === "login" ? "Log in" : "Create account"} | PMOS Wellness Companion`;
  if (focus) panels[mode].querySelector("h1").focus();
}

function showSignupStep(details) {
  account.hidden = !details;
  consent.hidden = details;
  document.querySelector("#register-step").textContent = details ? "Step 1 of 2" : "Step 2 of 2";
  document.querySelector("#register-heading").textContent = details ? "Create your account" : "Almost there";
  document.querySelector("#register-subtitle").textContent = details
    ? "Start with a few account details."
    : "Review how we use your information, then create your account.";
  registerButton.innerHTML = details ? 'Continue <span aria-hidden="true">→</span>' : 'Create account <span aria-hidden="true">→</span>';
  notice(registerNotice);
  document.querySelector("#register-heading").focus();
}

function passwordScore(value) {
  return Number([...value].length >= 8) +
    [/[A-Z]/, /[a-z]/, /[0-9]/, /[^A-Za-z0-9\s]/].filter((rule) => rule.test(value)).length;
}

function validate(input) {
  const value = input.value.trim();
  switch (input.name) {
    case "email":
      return emailPattern.test(value) ? "" : "Enter a valid email address.";
    case "full_name":
      return [...value].length >= 2 && /\p{L}/u.test(value) ? "" : "Enter your full name.";
    case "phone":
      return phonePattern.test(value.replace(/[\s()\-]/g, "")) ? "" : "Use 10 to 15 digits with an optional +.";
    case "password":
      if (input.form === login) return input.value ? "" : "Enter your password.";
      return passwordScore(input.value) === 5 ? "" : "Your password must meet all the requirements below.";
    case "confirmation":
      return input.value && input.value === password.value ? "" : "Re-enter the same password.";
    default:
      return "";
  }
}

function fieldError(input, message) {
  const error = document.getElementById(`${input.id}-error`);
  if (!error) return;
  notice(error, message);
  input.setAttribute("aria-invalid", Boolean(message));
  const hints = [input.id === "reg-password" ? "password-rules" : "", message ? error.id : ""].filter(Boolean);
  if (hints.length) input.setAttribute("aria-describedby", hints.join(" "));
  else input.removeAttribute("aria-describedby");
}

function checkFields(container) {
  const invalid = [];
  for (const input of container.querySelectorAll("input[id]")) {
    touched.add(input);
    const message = validate(input);
    fieldError(input, message);
    if (message) invalid.push(input);
  }
  invalid[0]?.focus();
  return invalid.length === 0;
}

for (const button of switches) {
  button.addEventListener("click", () => selectMode(button.dataset.mode));
}

for (const toggle of document.querySelectorAll(".password-toggle")) {
  toggle.addEventListener("click", () => {
    const input = document.getElementById(toggle.getAttribute("aria-controls"));
    const visible = input.type === "password";
    input.type = visible ? "text" : "password";
    toggle.textContent = visible ? "Hide" : "Show";
    toggle.setAttribute("aria-label", visible ? "Hide password" : "Show password");
  });
}

for (const container of [login, account]) {
  container.addEventListener("focusout", ({ target }) => {
    if (!(target instanceof HTMLInputElement) || !target.id) return;
    touched.add(target);
    fieldError(target, validate(target));
  });
  container.addEventListener("input", ({ target }) => {
    if (touched.has(target)) fieldError(target, validate(target));
    if (target === password) {
      strength.value = passwordScore(password.value);
      const confirmation = registration.elements.confirmation;
      if (touched.has(confirmation)) fieldError(confirmation, validate(confirmation));
    }
  });
}

const consentError = document.querySelector("#reg-consent-error");
registration.addEventListener("change", ({ target }) => {
  if (target.name === "consent" && target.checked) consentError.hidden = true;
});

// Shows the "account ready" screen, then continues to the track page once it has played.
function playAccountCreated(next) {
  if (reducedMotion.matches) {
    location.replace(next);
    return new Promise(() => {});
  }
  veil.hidden = false;
  return new Promise((resolve) => window.setTimeout(() => {
    location.replace(next);
    resolve();
  }, 2600));
}

document.querySelector("#back-to-account").addEventListener("click", () => showSignupStep(true));
document.querySelector("#recovery").addEventListener("click", () => document.querySelector("#recovery-dialog").showModal());

login.addEventListener("submit", (event) => {
  event.preventDefault();
  notice(loginNotice);
  if (!checkFields(login)) return;
  const data = {
    email: login.elements.email.value.trim(),
    password: login.elements.password.value,
    remember: login.elements.remember.checked,
  };
  submit(login.querySelector("[type=submit]"), "Logging in…", async () => {
    try {
      const result = await api("/api/auth/login", { method: "POST", data });
      location.replace(result.next);
    } catch (error) {
      notice(loginNotice, error.message);
    }
  });
});

registration.addEventListener("submit", (event) => {
  event.preventDefault();
  notice(registerNotice);
  if (!account.hidden) {
    if (checkFields(account)) showSignupStep(false);
    return;
  }

  const fields = registration.elements;
  consentError.hidden = fields.consent.checked;
  if (!consentError.hidden) {
    fields.consent.focus();
    return;
  }

  const data = {
    full_name: fields.full_name.value.trim(),
    email: fields.email.value.trim(),
    phone: fields.phone.value.trim(),
    password: fields.password.value,
    consent: fields.consent.checked,
  };
  submit(registerButton, "Creating account…", async () => {
    try {
      const result = await api("/api/auth/register", { method: "POST", data });
      await playAccountCreated(result.next);
    } catch (error) {
      if (error.status === 409) {
        showSignupStep(true);
        fields.email.focus();
      }
      notice(registerNotice, error.message);
    }
  });
});
