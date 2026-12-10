export async function api(path, { method = "GET", data } = {}) {
  let response;
  try {
    response = await fetch(path, {
      method,
      credentials: "same-origin",
      headers: data === undefined ? {} : { "Content-Type": "application/json" },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
  } catch {
    throw new Error("Could not reach the server. Please try again.");
  }

  if (response.status === 204) return null;
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(result?.detail || "Something went wrong. Please try again.");
    error.status = response.status;
    throw error;
  }
  return result;
}

// The user's own calendar day as YYYY-MM-DD.
export function localDay(value = new Date()) {
  return [value.getFullYear(), value.getMonth() + 1, value.getDate()]
    .map((part, index) => String(part).padStart(index ? 2 : 4, "0")).join("-");
}

// Cycle tracking is for the PMOS track only, so other users get no link at all.
export function addCycleLink(track) {
  const nav = document.querySelector(".app-nav");
  if (track !== "pmos" || nav.querySelector('a[href="/cycle.html"]')) return;
  const link = document.createElement("a");
  link.href = "/cycle.html";
  link.textContent = "Cycle";
  nav.append(link);
}

export function notice(element, message = "") {
  element.textContent = message;
  element.hidden = !message;
}

export async function submit(button, pendingText, action) {
  if (button.disabled) return;
  const label = button.innerHTML;
  button.disabled = true;
  button.textContent = pendingText;
  try {
    await action();
  } finally {
    button.disabled = false;
    button.innerHTML = label;
  }
}

export function setupLogout(errorNotice) {
  const button = document.querySelector("[data-logout]");
  button.addEventListener("click", () => submit(button, "Logging out…", async () => {
    try {
      await api("/api/auth/logout", { method: "POST", data: {} });
      location.replace("/");
    } catch (error) {
      notice(errorNotice, error.message);
    }
  }));
}

window.addEventListener("pageshow", (event) => {
  if (event.persisted) location.reload();
});
