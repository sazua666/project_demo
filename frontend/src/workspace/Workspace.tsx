// The signed-in (or browser-only) workspace: the original PMOS app, now as React components.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { LogoMark } from '../components/Logo';
import { readable, today } from '../lib/dates';
import { useSession } from '../lib/session';
import { WorkspaceProvider, useWorkspace } from './WorkspaceContext';
import { Overview } from './Overview';
import { CycleTracker } from './CycleTracker';
import { CheckIn } from './CheckIn';
import { Insights } from './Insights';
import { Trends } from './Trends';
import { AskSakhi } from './AskSakhi';
import { DataPrivacy } from './DataPrivacy';

export const BRAND = 'PMOSathi';

type NavItem = { id: string; label: string; icon: IconName; to?: string };
const nav: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: 'home' },
  { id: 'cycle', label: 'Cycle tracker', icon: 'calendar' },
  { id: 'check-in', label: 'Daily check-in', icon: 'clipboard' },
  { id: 'insights', label: 'Your insights', icon: 'sparkles' },
  { id: 'food', label: 'Food guide', icon: 'plate' },
  { id: 'trends', label: 'Trends', icon: 'chart' },
  { id: 'chat', label: 'Ask Sakhi', icon: 'chat' },
];
const extraNav: NavItem[] = [
  { id: 'evidence', label: 'Evidence library', icon: 'book' },
  { id: 'bloom', label: 'Bloom Circle', icon: 'flower', to: '/bloom-circle' },
  { id: 'privacy', label: 'Data & privacy', icon: 'shield' },
];
export const SECTIONS = [...nav, ...extraNav].filter(item => !item.to).map(item => item.id);

export function WorkspacePage() {
  const { section = 'overview' } = useParams();
  if (!SECTIONS.includes(section)) return <Navigate to="/dashboard/overview" replace />;
  return (
    <WorkspaceProvider>
      <WorkspaceLayout section={section} />
    </WorkspaceProvider>
  );
}

function NavLinkItem({ item, active }: { item: NavItem; active: string }) {
  const isActive = active === item.id;
  return (
    <Link className={`nav-item${isActive ? ' is-active' : ''}`} to={item.to ?? `/dashboard/${item.id}`} aria-current={isActive ? 'page' : undefined}>
      <Icon name={item.icon} size={19} /><span>{item.label}</span>
    </Link>
  );
}

function WorkspaceLayout({ section }: { section: string }) {
  const workspace = useWorkspace();
  const session = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const main = useRef<HTMLElement>(null);
  const firstRender = useRef(true);
  const { showToast } = workspace;

  useEffect(() => {
    document.documentElement.classList.add('ws-mode');
    return () => document.documentElement.classList.remove('ws-mode');
  }, []);

  // A new section starts at the top, with keyboard focus on the page content.
  useEffect(() => {
    setMobileOpen(false);
    // Switching insight tabs keeps focus on the tab, as before.
    const keepFocus = (location.state as { keepFocus?: boolean } | null)?.keepFocus;
    if (firstRender.current) {
      firstRender.current = false;
    } else if (!keepFocus) {
      window.scrollTo(0, 0);
      main.current?.focus({ preventScroll: true });
    }
    const item = [...nav, ...extraNav].find(entry => entry.id === section);
    document.title = `${item?.label || 'Wellness'} · ${BRAND}`;
    const notice = (location.state as { notice?: string } | null)?.notice;
    if (notice) showToast(notice);
  }, [section, location.key, location.state, showToast]);

  function changeMobile(open: boolean) {
    setMobileOpen(open);
    if (open) window.setTimeout(() => sidebar.current?.querySelector<HTMLElement>('.nav-item')?.focus(), 0);
    else menuButton.current?.focus();
  }

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') changeMobile(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  async function signOut() {
    await workspace.stopSync();
    navigate('/dashboard');
  }

  const startLabel = workspace.personalEntries.some(entry => entry.date === today()) ? 'Edit check-in' : 'Log check-in';
  const user = session.info?.user;

  return (
    <div className={`ws-app${mobileOpen ? ' menu-open' : ''}`}>
      <a className="skip-link" href="#main-content" onClick={event => { event.preventDefault(); main.current?.focus(); }}>Skip to content</a>
      <aside className="sidebar" id="site-sidebar" aria-label={BRAND} ref={sidebar}>
        <Link className="brand" to="/" aria-label={`${BRAND} home page`}>
          <span className="brand-mark"><LogoMark size={27} tone="light" /></span>
          <span className="brand-word">PMOSathi<span className="brand-period">.</span></span>
        </Link>
        <nav className="primary-nav" aria-label="Main navigation">
          <span className="nav-caption">WORKSPACE</span>
          {nav.map(item => <NavLinkItem key={item.id} item={item} active={section} />)}
        </nav>
        <nav className="utility-nav" aria-label="Resources">
          <span className="nav-caption">RESOURCES</span>
          {extraNav.map(item => <NavLinkItem key={item.id} item={item} active={section} />)}
        </nav>
        <div className="sidebar-privacy">
          <span className="privacy-mark"><Icon name="lock" size={16} /></span>
          <div>
            <strong>{workspace.restoring ? 'Checking sign-in' : workspace.syncActive ? 'Server sync on' : 'Browser storage'}</strong>
            <span>{workspace.restoring ? 'One moment…' : workspace.syncActive ? `Signed in as ${user?.full_name || 'you'}.` : 'Logs stay in this browser.'}</span>
            {workspace.syncActive && <button type="button" className="text-link sidebar-signout" onClick={signOut}>Sign out</button>}
          </div>
        </div>
      </aside>
      <button className="mobile-scrim" type="button" aria-label="Close navigation" onClick={() => changeMobile(false)} />
      <div className="shell">
        <header className="topbar">
          <div className="topbar-inner">
            <div className="topbar-left">
              <button ref={menuButton} className="icon-button mobile-menu" type="button" aria-label="Open navigation" aria-controls="site-sidebar" aria-expanded={mobileOpen} onClick={() => changeMobile(!mobileOpen)}>
                <Icon name="menu" size={22} />
              </button>
              <Link className="mobile-brand" to="/dashboard/overview" aria-label={`${BRAND} overview`}>PMOSathi<span>.</span></Link>
              <span className="top-date"><Icon name="calendar" size={16} /> <time dateTime={today()}>{readable(today(), { weekday: 'long', month: 'long', day: 'numeric' })}</time></span>
            </div>
            <div className="topbar-actions">
              {workspace.sample && !workspace.restoring && (
                <button type="button" className="sample-badge" onClick={() => workspace.setDialog({
                  kind: 'confirm', title: 'You’re viewing sample data',
                  body: 'These fictional check-ins show how the dashboard works. You can switch to your own dashboard at any time.',
                  label: 'Switch to my dashboard', onConfirm: workspace.toggleSample,
                })}><span /> Sample data</button>
              )}
              <button className="button button-primary header-log" type="button" onClick={() => workspace.openCheckin('daily')}>
                <Icon name="plus" size={17} /> <span>{startLabel}</span>
              </button>
            </div>
          </div>
        </header>
        <main className="main-content" id="main-content" tabIndex={-1} ref={main}>
          <Section section={section} />
        </main>
        <footer className="site-footer">
          <span>{BRAND} · Cycle &amp; wellness</span>
          <Link to="/dashboard/evidence">How guidance is built <Icon name="arrow-up-right" size={12} /></Link>
        </footer>
      </div>
      <WorkspaceDialog />
      <div className="toast" role="status" hidden={!workspace.toast}>{workspace.toast?.message}</div>
    </div>
  );
}

function Section({ section }: { section: string }) {
  const location = useLocation();
  const { restoring } = useWorkspace();
  // Wait for the sign-in check, so a signed-in person never sees browser or sample data first.
  if (restoring) return <p className="page-loading" role="status">Loading your dashboard…</p>;
  const state = (location.state ?? {}) as { section?: string; date?: string; entryDate?: string };
  switch (section) {
    case 'cycle': return <CycleTracker />;
    case 'check-in': return <CheckIn key={`${state.date || today()}-${location.key}`} section={state.section} date={state.date} />;
    case 'insights': case 'food': case 'evidence':
      return <Insights page={section} entryDate={state.entryDate} />;
    case 'trends': return <Trends />;
    case 'chat': return <AskSakhi />;
    case 'privacy': return <DataPrivacy />;
    default: return <Overview />;
  }
}

function WorkspaceDialog() {
  const { dialog, setDialog, deleteAccount } = useWorkspace();
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const password = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const modal = ref.current;
    if (!modal) return;
    if (dialog && !modal.open) {
      setError('');
      modal.showModal();
      if (dialog.kind === 'delete-account') password.current?.focus();
    }
    if (!dialog && modal.open) modal.close();
  }, [dialog]);

  async function confirmDeletion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity() || busy) return;
    setBusy(true);
    setError('');
    try {
      await deleteAccount(password.current?.value ?? '');
      setDialog(null);
    } catch (problem) {
      if (password.current) {
        password.current.value = '';
        password.current.focus();
      }
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const close = () => setDialog(null);
  return (
    <dialog className="aara-dialog" ref={ref} aria-labelledby="dialog-title" onClose={() => { if (dialog) setDialog(null); }}>
      {dialog?.kind === 'confirm' && (
        <>
          <div className="dialog-head"><h2 id="dialog-title">{dialog.title}</h2><button className="icon-button" type="button" aria-label="Close dialog" onClick={close}><Icon name="close" size={21} /></button></div>
          <p>{dialog.body}</p>
          <div className="dialog-actions">
            <button className="button button-outline" type="button" onClick={close}>Cancel</button>
            <button className={`button ${dialog.danger ? 'button-danger' : 'button-primary'}`} type="button" onClick={() => { const action = dialog.onConfirm; close(); action(); }}>{dialog.label}</button>
          </div>
        </>
      )}
      {dialog?.kind === 'delete-account' && (
        <>
          <div className="dialog-head"><h2 id="dialog-title">Delete your account?</h2><button className="icon-button" type="button" aria-label="Close dialog" onClick={close}><Icon name="close" size={21} /></button></div>
          <p>This permanently deletes your account, profile, check-ins, logs, chat history and Bloom Circle posts. It cannot be undone.</p>
          <form className="dialog-form" onSubmit={confirmDeletion}>
            <label htmlFor="delete-password">Enter your password to confirm</label>
            <input ref={password} id="delete-password" type="password" name="password" autoComplete="current-password" required maxLength={128} aria-describedby="delete-error" />
            <p className="dialog-error" id="delete-error" role="alert">{error}</p>
            <div className="dialog-actions">
              <button className="button button-outline" type="button" onClick={close}>Cancel</button>
              <button className="button button-danger" type="submit" disabled={busy}><Icon name="trash" size={17} /> Delete my account</button>
            </div>
          </form>
        </>
      )}
    </dialog>
  );
}
