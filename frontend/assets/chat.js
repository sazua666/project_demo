// Ask Sakhi: the offline, rule-based chatbot. Answers come from the server; nothing calls an AI model.
import { icon, brandMark } from './icons.js';

const PROMPTS = {
  pmos: ['How was my week?', 'How much water did I drink?', 'How much did I sleep?', 'Is there a PCOS diet?'],
  general: ['How was my week?', 'How much water did I drink?', 'How much did I sleep?', 'How much exercise should an adult do each week?'],
};
const SOURCE_MARK = '\n\nSource: ';

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function bubble({ role, message, outcome }) {
  const urgent = outcome === 'escalate';
  const item = element('li', `chat-row chat-row--${role}${urgent ? ' chat-row--escalate' : ''}`);
  if (role === 'assistant') {
    const avatar = element('span', 'chat-avatar');
    avatar.setAttribute('aria-hidden', 'true');
    avatar.innerHTML = brandMark();
    item.append(avatar);
  }
  const body = element('div', 'chat-bubble');
  body.append(element('span', 'chat-who', role === 'user' ? 'You' : 'Sakhi'));
  if (urgent) {
    const label = element('strong', 'chat-urgent');
    label.innerHTML = icon('alert', 16);
    label.append(' Please talk to a doctor');
    body.append(label);
  }
  // Answers saved by earlier builds end with a citation line, which is not shown.
  const mark = outcome === 'faq' ? message.lastIndexOf(SOURCE_MARK) : -1;
  body.append(element('p', 'chat-text', mark < 0 ? message : message.slice(0, mark)));
  item.append(body);
  return item;
}

// `access` is the sign-in form built by app.js; its events are handled there.
function signedOutView(root, access) {
  root.innerHTML = `<header class="page-heading"><h1>Ask Sakhi</h1><p>Questions about your last 7 days, food or movement, answered offline from fixed rules.</p></header>
    <section class="surface chat-signin" aria-labelledby="chat-signin-title">
      <span class="chat-empty-icon">${icon('chat', 25)}</span>
      <h2 id="chat-signin-title">Sign in to chat with Sakhi</h2>
      <p>Sakhi reads the logs in your account to answer questions about your week, so it needs server sync. Your browser-only check-ins stay where they are.</p>
      ${access}
    </section>
    <p class="page-footnote">${icon('shield', 15)} General information and your own logs only, not medical advice. In an emergency call 112.</p>`;
}

export function mountChat(root, { signedIn = false, access = '', track = 'pmos', history, send, onSignedOut } = {}) {
  if (!signedIn) {
    signedOutView(root, access);
    return;
  }
  root.innerHTML = `<header class="page-heading"><h1>Ask Sakhi</h1><p>Questions about your last 7 days, food or movement, answered offline from fixed rules.</p></header>
    <div class="chat-layout">
      <section class="surface chat-panel" aria-label="Chat with Sakhi">
        <div class="chat-panel-head">
          <span class="brand-mark chat-head-mark" aria-hidden="true">${brandMark()}</span>
          <div><h2>Sakhi</h2><p>Your wellness companion · works offline</p></div>
        </div>
        <div class="chat-scroll" id="chat-scroll" tabindex="0" role="region" aria-label="Conversation">
          <p class="chat-status" id="chat-status" role="status">Loading your conversation…</p>
          <div class="chat-welcome" id="chat-welcome" hidden>
            <span class="focus-icon">${icon('sparkles', 20)}</span>
            <div><strong>Namaste! I’m Sakhi.</strong><p>Ask about your sleep, water or exercise this week, or about food and movement. Try one of the questions below.</p></div>
          </div>
          <ol class="chat-log" id="chat-log" role="log" aria-live="polite" aria-relevant="additions"></ol>
          <div class="chat-typing" id="chat-typing" hidden><span class="chat-avatar" aria-hidden="true">${brandMark()}</span><span class="chat-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="sr-only">Sakhi is replying</span></div>
        </div>
        <p class="chat-error" id="chat-error" role="alert" hidden></p>
        <div class="chart-controls chat-prompts" id="chat-prompts" role="group" aria-label="Quick questions"></div>
        <form class="chat-form" id="chat-form">
          <label for="chat-input" class="sr-only">Your question</label>
          <input id="chat-input" name="message" maxlength="500" autocomplete="off" placeholder="Type your question" required>
          <button type="submit" class="button button-primary chat-send">${icon('send', 17)}<span>Send</span></button>
        </form>
      </section>
      <aside class="chat-rail" aria-label="About Sakhi">
        <section class="focus-card focus-flag">
          <div class="focus-icon">${icon('alert', 20)}</div>
          <div><h2>In an emergency</h2><p>Call 112 or go to the nearest hospital. If you are thinking of harming yourself, call Tele-MANAS on 14416.</p></div>
        </section>
        <section class="focus-card">
          <div class="focus-icon">${icon('sparkles', 20)}</div>
          <div><h2>How Sakhi answers</h2><p>It checks for urgent warning signs first, never diagnoses or advises on medicines, then answers from your last 7 days of logs or from its notes.</p>
          <a href="#insights" class="text-link">View your insights ${icon('arrow-right', 14)}</a></div>
        </section>
      </aside>
    </div>
    <p class="page-footnote">${icon('shield', 15)} General information and your own logs only, not medical advice. Sakhi matches keywords and can miss things, and its notes are drafts under review.</p>`;

  const log = root.querySelector('#chat-log');
  const scroller = root.querySelector('#chat-scroll');
  const status = root.querySelector('#chat-status');
  const welcome = root.querySelector('#chat-welcome');
  const typing = root.querySelector('#chat-typing');
  const errorBox = root.querySelector('#chat-error');
  const form = root.querySelector('#chat-form');
  const input = root.querySelector('#chat-input');
  const sendButton = form.querySelector('[type="submit"]');
  const chips = root.querySelector('#chat-prompts');
  let sending = false;

  function showError(message = '') {
    errorBox.textContent = message;
    errorBox.hidden = !message;
  }

  function handleError(error) {
    if (error.status === 401) {
      onSignedOut?.();
      return;
    }
    showError(error.message);
  }

  for (const text of PROMPTS[track] || PROMPTS.pmos) {
    const chip = element('button', 'chart-chip', text);
    chip.type = 'button';
    chip.addEventListener('click', () => ask(text));
    chips.append(chip);
  }

  function setBusy(busy) {
    sending = busy;
    sendButton.disabled = busy;
    for (const chip of chips.children) chip.disabled = busy;
    typing.hidden = !busy;
  }

  async function ask(text) {
    const message = text.trim();
    if (sending || !message) return;
    showError();
    welcome.hidden = true;
    const pending = bubble({ role: 'user', message });
    log.append(pending);
    if (input.value.trim() === message) input.value = '';
    setBusy(true);
    scroller.scrollTop = scroller.scrollHeight;
    try {
      const { message: asked, reply } = await send(message);
      pending.replaceWith(bubble(asked));
      log.append(bubble(reply));
      // Start a long reply at its top, so it is read from the beginning.
      const question = log.lastElementChild.previousElementSibling;
      scroller.scrollTop += question.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 8;
    } catch (error) {
      pending.remove();
      welcome.hidden = log.childElementCount > 0;
      if (!input.value) input.value = message;
      handleError(error);
    } finally {
      if (root.isConnected) {
        setBusy(false);
        input.focus({ preventScroll: true });
      }
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    ask(input.value);
  });

  setBusy(true);
  typing.hidden = true;
  history().then(messages => {
    if (!root.isConnected) return;
    status.remove();
    log.append(...messages.map(bubble));
    welcome.hidden = messages.length > 0;
    scroller.scrollTop = scroller.scrollHeight;
  }).catch(error => {
    if (!root.isConnected) return;
    status.remove();
    welcome.hidden = false;
    handleError(error);
  }).finally(() => {
    if (root.isConnected) setBusy(false);
    if (root.isConnected) typing.hidden = true;
  });
}
