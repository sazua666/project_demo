// Ask Petal: the offline, rule-based chatbot. Answers come from the server; nothing calls an AI model.
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Icon } from '../components/Icon';
import { LogoMark } from '../components/Logo';
import * as api from '../lib/api';
import { useSession } from '../lib/session';
import { AccountAccess } from './AccountForm';
import { useWorkspace } from './WorkspaceContext';

const PROMPTS: Record<string, string[]> = {
  pmos: ['How was my week?', 'How much water did I drink?', 'How much did I sleep?', 'Is there a PCOS diet?'],
  general: ['How was my week?', 'How much water did I drink?', 'How much did I sleep?', 'How much exercise should an adult do each week?'],
};
const SOURCE_MARK = '\n\nSource: ';

type Shown = api.ChatMessage & { key: string };

function Bubble({ role, message, outcome }: api.ChatMessage) {
  const urgent = outcome === 'escalate';
  // Answers saved by earlier builds end with a citation line, which is not shown.
  const mark = outcome === 'faq' ? message.lastIndexOf(SOURCE_MARK) : -1;
  return (
    <li className={`chat-row chat-row--${role}${urgent ? ' chat-row--escalate' : ''}`}>
      {role === 'assistant' && <span className="chat-avatar" aria-hidden="true"><LogoMark size={22} tone="light" /></span>}
      <div className="chat-bubble">
        <span className="chat-who">{role === 'user' ? 'You' : 'Petal'}</span>
        {urgent && <strong className="chat-urgent"><Icon name="alert" size={16} /> Please talk to a doctor</strong>}
        <p className="chat-text">{mark < 0 ? message : message.slice(0, mark)}</p>
      </div>
    </li>
  );
}

function SignedOut() {
  return (
    <>
      <header className="page-heading"><h1>Ask Petal</h1><p>Questions about your last 7 days, food or movement, answered offline from fixed rules.</p></header>
      <section className="surface chat-signin" aria-labelledby="chat-signin-title">
        <span className="chat-empty-icon"><Icon name="chat" size={25} /></span>
        <h2 id="chat-signin-title">Sign in to chat with Petal</h2>
        <p>Petal reads the logs in your account to answer questions about your week, so it needs server sync. Your browser-only check-ins stay where they are.</p>
        <AccountAccess />
      </section>
      <p className="page-footnote"><Icon name="shield" size={15} /> General information and your own logs only, not medical advice. In an emergency call 112.</p>
    </>
  );
}

export function AskPetal() {
  const { syncActive } = useWorkspace();
  return syncActive ? <ChatPanel /> : <SignedOut />;
}

function ChatPanel() {
  const session = useSession();
  const { signedOut } = useWorkspace();
  const track = session.info?.user?.track || 'pmos';
  const [messages, setMessages] = useState<Shown[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const scroller = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLOListElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const scrollMode = useRef<'bottom' | 'question' | null>(null);
  const counter = useRef(0);

  const handleError = (problem: unknown) => {
    if ((problem as api.ApiError).status === 401) {
      signedOut();
      return;
    }
    setError((problem as Error).message);
  };

  useEffect(() => {
    let live = true;
    api.chatHistory()
      .then(history => {
        if (!live) return;
        setMessages(history.map(item => ({ ...item, key: `h${item.id ?? counter.current++}` })));
        scrollMode.current = 'bottom';
      })
      .catch(problem => { if (live) handleError(problem); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);

  useLayoutEffect(() => {
    const box = scroller.current;
    if (!box || !scrollMode.current) return;
    if (scrollMode.current === 'bottom') box.scrollTop = box.scrollHeight;
    else {
      // Start a long reply at its top, so it is read from the beginning.
      const question = log.current?.lastElementChild?.previousElementSibling;
      if (question) box.scrollTop += question.getBoundingClientRect().top - box.getBoundingClientRect().top - 8;
    }
    scrollMode.current = null;
  });

  async function ask(raw: string) {
    const message = raw.trim();
    if (sending || loading || !message) return;
    setError('');
    const pendingKey = `p${counter.current++}`;
    setMessages(current => [...current, { key: pendingKey, role: 'user', message }]);
    if (text.trim() === message) setText('');
    setSending(true);
    scrollMode.current = 'bottom';
    try {
      const { message: asked, reply } = await api.sendChat(message);
      setMessages(current => [
        ...current.filter(item => item.key !== pendingKey),
        { ...asked, key: `m${asked.id ?? counter.current++}` },
        { ...reply, key: `m${reply.id ?? counter.current++}` },
      ]);
      scrollMode.current = 'question';
    } catch (problem) {
      setMessages(current => current.filter(item => item.key !== pendingKey));
      setText(value => value || message);
      handleError(problem);
    } finally {
      setSending(false);
      input.current?.focus({ preventScroll: true });
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    ask(text);
  }

  const busy = sending || loading;
  return (
    <>
      <header className="page-heading"><h1>Ask Petal</h1><p>Questions about your last 7 days, food or movement, answered offline from fixed rules.</p></header>
      <div className="chat-layout">
        <section className="surface chat-panel" aria-label="Chat with Petal">
          <div className="chat-panel-head">
            <span className="brand-mark chat-head-mark" aria-hidden="true"><LogoMark size={26} tone="light" /></span>
            <div><h2>Petal</h2><p>Your wellness companion · works offline</p></div>
          </div>
          <div className="chat-scroll" id="chat-scroll" tabIndex={0} role="region" aria-label="Conversation" ref={scroller}>
            {loading && <p className="chat-status" role="status">Loading your conversation…</p>}
            <div className="chat-welcome" hidden={loading || messages.length > 0}>
              <span className="focus-icon"><Icon name="sparkles" size={20} /></span>
              <div><strong>Namaste! I’m Petal.</strong><p>Ask about your sleep, water or exercise this week, or about food and movement. Try one of the questions below.</p></div>
            </div>
            <ol className="chat-log" role="log" aria-live="polite" aria-relevant="additions" ref={log}>
              {messages.map(({ key, ...item }) => <Bubble key={key} {...item} />)}
            </ol>
            <div className="chat-typing" hidden={!sending}><span className="chat-avatar" aria-hidden="true"><LogoMark size={22} tone="light" /></span><span className="chat-dots" aria-hidden="true"><i /><i /><i /></span><span className="sr-only">Petal is replying</span></div>
          </div>
          <p className="chat-error" role="alert" hidden={!error}>{error}</p>
          <div className="chart-controls chat-prompts" role="group" aria-label="Quick questions">
            {(PROMPTS[track] || PROMPTS.pmos).map(prompt => <button key={prompt} type="button" className="chart-chip" disabled={busy} onClick={() => ask(prompt)}>{prompt}</button>)}
          </div>
          <form className="chat-form" onSubmit={submit}>
            <label htmlFor="chat-input" className="sr-only">Your question</label>
            <input ref={input} id="chat-input" name="message" maxLength={500} autoComplete="off" placeholder="Type your question" required value={text} onChange={event => setText(event.target.value)} />
            <button type="submit" className="button button-primary chat-send" disabled={busy}><Icon name="send" size={17} /><span>Send</span></button>
          </form>
        </section>
        <aside className="chat-rail" aria-label="About Petal">
          <section className="focus-card focus-flag">
            <div className="focus-icon"><Icon name="alert" size={20} /></div>
            <div><h2>In an emergency</h2><p>Call 112 or go to the nearest hospital. If you are thinking of harming yourself, call Tele-MANAS on 14416.</p></div>
          </section>
          <section className="focus-card">
            <div className="focus-icon"><Icon name="sparkles" size={20} /></div>
            <div><h2>How Petal answers</h2><p>It checks for urgent warning signs first, never diagnoses or advises on medicines, then answers from your last 7 days of logs or from its notes.</p>
              <Link to="/dashboard/insights" className="text-link">View your insights <Icon name="arrow-right" size={14} /></Link></div>
          </section>
        </aside>
      </div>
      <p className="page-footnote"><Icon name="shield" size={15} /> General information and your own logs only, not medical advice. Petal matches keywords and can miss things, and its notes are drafts under review.</p>
    </>
  );
}
