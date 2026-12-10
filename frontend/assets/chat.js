import { addCycleLink, api, notice, setupLogout, submit } from "./api.js";

const PROMPTS = {
  pmos: ["How was my week?", "How much water did I drink?", "Is there a PCOS diet?"],
  general: ["How was my week?", "How much water did I drink?", "How much exercise should an adult do each week?"],
};
const SOURCE_MARK = "\n\nSource: ";

const pageNotice = document.querySelector("#chat-notice");
const errorNotice = document.querySelector("#chat-error");
const log = document.querySelector("#chat-log");
const scroller = document.querySelector("#chat-scroll");
const empty = document.querySelector("#chat-empty");
const form = document.querySelector("#chat-form");
const input = document.querySelector("#chat-input");
const send = form.querySelector("[type=submit]");
const chips = document.querySelector("#prompts");

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function bubble({ role, message, outcome }) {
  const urgent = outcome === "escalate";
  const item = element("li", `bubble ${role}${urgent ? " escalate" : ""}`);
  item.append(element("span", "who", role === "user" ? "You" : "Companion"));
  if (urgent) item.append(element("strong", "urgent", "Please talk to a doctor"));
  // Answers saved by earlier builds end with a citation line, which is not shown.
  const mark = outcome === "faq" ? message.lastIndexOf(SOURCE_MARK) : -1;
  item.append(element("p", "", mark < 0 ? message : message.slice(0, mark)));
  return item;
}

function show(messages) {
  log.append(...messages.map(bubble));
  empty.hidden = log.childElementCount > 0;
}

function handleError(error, target) {
  if (error.status === 401) location.replace("/login.html");
  else if (error.status === 409) location.replace("/onboarding.html");
  else notice(target, error.message);
}

let sending = false;

async function ask(text) {
  if (sending || !text.trim()) return;
  sending = true;
  for (const chip of chips.children) chip.disabled = true;
  await submit(send, "Sending…", async () => {
    try {
      notice(errorNotice);
      const { message, reply } = await api("/api/chat", { method: "POST", data: { message: text } });
      show([message, reply]);
      // Start the reply at the top of the box, so a long one is read from its beginning.
      scroller.scrollTop += log.lastElementChild.previousElementSibling.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
      if (input.value === text) input.value = "";
    } catch (error) {
      handleError(error, errorNotice);
    }
  });
  for (const chip of chips.children) chip.disabled = false;
  sending = false;
  input.focus();
}

form.addEventListener("submit", event => {
  event.preventDefault();
  ask(input.value);
});
setupLogout(errorNotice);

try {
  const user = await api("/api/me");
  if (!user.profile) {
    location.replace("/onboarding.html");
  } else {
    document.querySelector("#account-avatar").textContent = user.full_name.split(/\s+/).slice(0, 2).map(part => [...part][0]).join("").toUpperCase();
    addCycleLink(user.track);
    for (const text of PROMPTS[user.track]) {
      const chip = element("button", "", text);
      chip.type = "button";
      chip.addEventListener("click", () => ask(text));
      chips.append(chip);
    }
    const { messages } = await api("/api/chat/history");
    notice(pageNotice);
    document.querySelector("#chat-content").hidden = false;
    show(messages);
    scroller.scrollTop = scroller.scrollHeight;
  }
} catch (error) {
  handleError(error, pageNotice);
}
