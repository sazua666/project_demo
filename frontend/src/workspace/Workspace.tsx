// The signed-in (or browser-only) workspace: the original PMOS app, now as React components.
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { LogoMark } from '../components/Logo';
import * as api from '../lib/api';
import { readable, today } from '../lib/dates';
import { getGuidance } from '../lib/guidance';
import { firstName } from '../lib/overview';
import { useSession } from '../lib/session';
import { setTheme, useTheme } from '../lib/theme';
import { WorkspaceProvider, useWorkspace } from './WorkspaceContext';
import { usePopover } from './usePopover';
import { Overview } from './Overview';
import { CycleTracker } from './CycleTracker';
import { CheckIn } from './CheckIn';
import { Insights } from './Insights';
import { InsightsHub } from './InsightsHub';
import { Trends } from './Trends';
import { AskPetal } from './AskPetal';
import { DataPrivacy } from './DataPrivacy';
import { BloomCircle } from '../community/BloomCircle';
import { PostPage } from '../community/PostPage';
import { signInLink } from '../community/shared';
import { ErrorState, LoadingState } from './ui/States';

const BRAND = 'PMOSathi';

type NavItem = { id: string; label: string; icon: IconName };
const nav: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: 'house' },
  { id: 'cycle', label: 'Cycle tracker', icon: 'calendar' },
  { id: 'check-in', label: 'Daily check-in', icon: 'heart' },
  { id: 'insights', label: 'Your insights', icon: 'bars' },
  { id: 'food', label: 'Food guide', icon: 'apple' },
  { id: 'chat', label: 'Ask Petal', icon: 'chat' },
  { id: 'bloom-circle', label: 'Bloom Circle', icon: 'users' },
  { id: 'evidence', label: 'Evidence library', icon: 'book' },
  { id: 'privacy', label: 'Data & privacy', icon: 'shield' },
];
const SECTIONS = nav.map(item => item.id);

export function WorkspacePage() {
  // /dashboard/bloom-circle/:postId has no :section part.
  const { section = 'bloom-circle', postId } = useParams();
  if (section === 'trends') return <Navigate to="/dashboard/insights?view=trends" replace />; // its address before it moved
  if (!SECTIONS.includes(section)) return <Navigate to="/dashboard/overview" replace />;
  return (
    <WorkspaceProvider>
      <WorkspaceLayout section={section} postId={postId} />
    </WorkspaceProvider>
  );
}

// The dashboard's own wordmark: PMO + Sathi. The public pages use components/Logo.
function BrandWord() {
  return <span className="brand-word">PMO<em>Sathi</em></span>;
}

function NavLinkItem({ item, active }: { item: NavItem; active: string }) {
  const isActive = active === item.id;
  return (
    <Link className={`nav-item${isActive ? ' is-active' : ''}`} to={`/dashboard/${item.id}`} aria-current={isActive ? 'page' : undefined} title={item.label}>
      <Icon name={item.icon} size={21} /><span>{item.label}</span>
    </Link>
  );
}

function WorkspaceLayout({ section, postId }: { section: string; postId?: string }) {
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
  const logoTone = useTheme() === 'dark' ? 'light' : 'default';

  // Before the first paint, so the dashboard background never flashes in late.
  useLayoutEffect(() => {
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
    const item = nav.find(entry => entry.id === section);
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

  const loggedToday = workspace.records.some(entry => entry.date === today());
  const name = firstName(session.info?.user?.full_name);

  return (
    <div className={`ws-app${mobileOpen ? ' menu-open' : ''}`}>
      <a className="skip-link" href="#main-content" onClick={event => { event.preventDefault(); main.current?.focus(); }}>Skip to content</a>
      <aside className="sidebar glass" id="site-sidebar" aria-label={BRAND} ref={sidebar}>
        <Link className="brand" to="/" state={{ intro: true }} aria-label={`${BRAND} home page`}>
          <LogoMark size={50} tone={logoTone} />
          <span className="brand-text"><BrandWord /><span className="brand-tagline">Track • Care • Thrive</span></span>
        </Link>
        <nav className="nav-scroll" aria-label="Main navigation">
          {nav.map(item => <NavLinkItem key={item.id} item={item} active={section} />)}
        </nav>
        <ProfileMenu name={name} onSignOut={signOut} />
      </aside>
      <button className="mobile-scrim" type="button" aria-label="Close navigation" onClick={() => changeMobile(false)} />
      <div className="shell">
        <header className="topbar">
          <div className="topbar-left">
            <button ref={menuButton} className="icon-button" type="button" aria-label="Open navigation" aria-controls="site-sidebar" aria-expanded={mobileOpen} onClick={() => changeMobile(!mobileOpen)}>
              <Icon name="menu" size={22} />
            </button>
            <Link className="mobile-brand" to="/" state={{ intro: true }} aria-label={`${BRAND} home page`}><LogoMark size={28} tone={logoTone} /><BrandWord /></Link>
          </div>
          <div className="topbar-actions">
            {section !== 'overview' && section !== 'check-in' && (
              <button className="button button-primary header-log" type="button" onClick={() => workspace.openCheckin('daily')}>
                <Icon name={loggedToday ? 'edit' : 'plus'} size={17} /> <span>{loggedToday ? 'Edit' : 'Log'} check-in</span>
              </button>
            )}
            <span className="top-date"><Icon name="calendar-plain" size={18} /> <time dateTime={today()}>{readable(today(), { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</time></span>
            <ThemeSwitch />
            <Reminders />
            <TopProfile name={name} onSignOut={signOut} />
          </div>
        </header>
        <main className="main-content" id="main-content" tabIndex={-1} ref={main}>
          <Section section={section} postId={postId} />
        </main>
        <footer className="site-footer">
          <span>{BRAND} · Cycle &amp; wellness</span>
          <Link to="/dashboard/evidence">How guidance is built <Icon name="arrow-up-right" size={13} /></Link>
        </footer>
      </div>
      <WorkspaceDialog />
      <div className="toast" role="status" hidden={!workspace.toast}>{workspace.toast?.message}</div>
    </div>
  );
}

function Section({ section, postId }: { section: string; postId?: string }) {
  const location = useLocation();
  const session = useSession();
  const { restoring, syncError, retrySync } = useWorkspace();
  // Wait for the account's own data, so a signed-in person never sees the logs kept in this browser.
  if (restoring) return <LoadingState label="Loading your dashboard…" />;
  if (syncError) return <section className="glass status-panel"><ErrorState message={syncError} onRetry={retrySync} /></section>;
  const state = (location.state ?? {}) as { section?: string; date?: string; entryDate?: string };
  switch (section) {
    case 'bloom-circle':
      if (!session.info?.authenticated) return <Navigate to={signInLink(location.pathname)} replace />;
      return postId ? <PostPage /> : <BloomCircle />;
    case 'cycle': return <CycleTracker />;
    case 'check-in': return <CheckIn key={`${state.date || today()}-${location.key}`} section={state.section} date={state.date} />;
    case 'insights': {
      const view = new URLSearchParams(location.search).get('view');
      if (view === 'trends') return <Trends />;
      return view === 'insights' ? <Insights page="insights" entryDate={state.entryDate} /> : <InsightsHub />;
    }
    case 'food': case 'evidence': return <Insights page={section} />;
    case 'chat': return <AskPetal />;
    case 'privacy': return <DataPrivacy />;
    default: return <Overview />;
  }
}

function Avatar({ name }: { name: string }) {
  return <span className="ws-avatar" aria-hidden="true">{name ? name[0].toUpperCase() : <Icon name="user" size={18} />}</span>;
}

// Light or dark: a small pill with a sun and a moon. It sits in the top bar, or in the account menu on phones,
// where the bar has no room. Until it is used, the dashboard follows the system's setting.
function ThemeSwitch({ inMenu }: { inMenu?: boolean }) {
  const dark = useTheme() === 'dark';
  return (
    <button type="button" role="switch" aria-checked={dark} aria-label="Dark mode" title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={inMenu ? 'ws-menu-item ws-theme-row' : 'ws-theme'} onClick={() => setTheme(dark ? 'light' : 'dark')}>
      {inMenu && <><Icon name="moon" size={17} /> Dark mode</>}
      <span className="ws-theme-pill" aria-hidden="true"><Icon name="sun" size={16} /><Icon name="moon" size={16} /></span>
    </button>
  );
}

// The account menu, opened from the foot of the sidebar or the avatar at the top right: the profile details,
// Edit profile, dark mode (on phones), Data & privacy, and log in or out.
function AccountMenu({ menu, id, up, onSignOut }: { menu: ReturnType<typeof usePopover>; id: string; up?: boolean; onSignOut: () => void }) {
  const { setDialog, askResetDemo } = useWorkspace();
  const session = useSession();
  const user = session.info?.user;
  const close = () => menu.setOpen(false);
  return (
    <div ref={menu.panel} id={id} className={`ws-popover${up ? ' ws-popover-up' : ''}`}>
      {user ? (
        <dl className="ws-details">
          <div><dt>Name</dt><dd>{user.full_name}</dd></div>
          <div><dt>Email</dt><dd>{user.email}</dd></div>
          <div><dt>Phone</dt><dd>{user.phone}</dd></div>
        </dl>
      ) : (
        <dl className="ws-details"><div><dt>Not signed in</dt><dd>Logs stay in this browser.</dd></div></dl>
      )}
      {user && <button type="button" className="ws-menu-item" onClick={() => { close(); setDialog({ kind: 'edit-profile' }); }}><Icon name="edit" size={17} /> Edit profile</button>}
      <ThemeSwitch inMenu />
      <Link to="/dashboard/privacy" className="ws-menu-item" onClick={close}><Icon name="shield" size={17} /> Data &amp; privacy</Link>
      {session.info?.demo && <button type="button" className="ws-menu-item" onClick={() => { close(); askResetDemo(); }}><Icon name="cycle" size={17} /> Reset demo</button>}
      {user
        ? <button type="button" className="ws-menu-item" onClick={() => { close(); onSignOut(); }}><Icon name="arrow-left" size={17} /> Log out</button>
        : <Link to="/dashboard" className="ws-menu-item" onClick={close}><Icon name="user" size={17} /> Sign in</Link>}
    </div>
  );
}

function TopProfile({ name, onSignOut }: { name: string; onSignOut: () => void }) {
  const menu = usePopover();
  return (
    <div className="top-profile">
      <button ref={menu.button} type="button" className="top-avatar" aria-label="Your profile" aria-expanded={menu.open} aria-controls="ws-top-profile" onClick={menu.toggle}><Avatar name={name} /></button>
      {menu.open && <AccountMenu menu={menu} id="ws-top-profile" onSignOut={onSignOut} />}
    </div>
  );
}

function ProfileMenu({ name, onSignOut }: { name: string; onSignOut: () => void }) {
  const { restoring } = useWorkspace();
  const user = useSession().info?.user;
  const menu = usePopover();
  return (
    <div className="ws-profile">
      {menu.open && <AccountMenu menu={menu} id="ws-profile-menu" up onSignOut={onSignOut} />}
      <button ref={menu.button} type="button" className="ws-profile-button" aria-expanded={menu.open} aria-controls="ws-profile-menu" onClick={menu.toggle}>
        <Avatar name={name} />
        <span className="ws-profile-text"><strong>{restoring ? 'Loading…' : name || 'Guest'}</strong><span>{restoring ? '' : user ? 'Your profile' : 'Browser only'}</span></span>
        <Icon name="chevron-down" size={16} />
      </button>
    </div>
  );
}

// The bell: reminders worked out from the logs (today's check-in, a care flag). The count is in the label.
function Reminders() {
  const { records, restoring, syncError, openCheckin, go } = useWorkspace();
  const panel = usePopover();
  const latest = records[0];
  const guidance = latest ? getGuidance(latest, new Date(), records) : null;
  const items: { id: string; icon: IconName; text: string; label: string; action: () => void }[] = [];
  if (!restoring && !syncError && !records.some(entry => entry.date === today())) {
    items.push({ id: 'check-in', icon: 'clipboard', text: 'Today’s check-in is waiting.', label: 'Start check-in', action: () => openCheckin('daily') });
  }
  if (guidance && (guidance.level === 'urgent' || guidance.level === 'soon')) {
    items.push({ id: 'care', icon: 'alert', text: guidance.title, label: 'View insights', action: () => go('insights?view=insights') });
  }
  return (
    <div className="ws-bell-wrap">
      <button ref={panel.button} type="button" className="icon-button ws-bell" aria-expanded={panel.open} aria-controls="ws-reminders"
        aria-label={items.length ? `Reminders, ${items.length} new` : 'Reminders, none'} onClick={panel.toggle}>
        <Icon name="bell" size={21} />{items.length > 0 && <span className="ws-bell-dot" />}
      </button>
      {panel.open && (
        <div ref={panel.panel} id="ws-reminders" className="ws-popover" role="region" aria-label="Reminders">
          <p className="ws-popover-title">Reminders</p>
          {items.length ? (
            <ul className="ws-reminder-list">{items.map(item => (
              <li key={item.id}><Icon name={item.icon} size={18} />
                <span>{item.text}<button type="button" className="text-link" onClick={() => { panel.setOpen(false); item.action(); }}>{item.label} <Icon name="arrow-right" size={13} /></button></span>
              </li>
            ))}</ul>
          ) : <p>You’re all caught up.</p>}
        </div>
      )}
    </div>
  );
}

function WorkspaceDialog() {
  const { dialog, setDialog, deleteAccount, showToast } = useWorkspace();
  const session = useSession();
  const user = session.info?.user;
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
      modal.querySelector('input')?.focus(); // a form starts in its first field
    }
    if (!dialog && modal.open) modal.close();
  }, [dialog]);

  // Both forms send the password; a wrong one clears that field and shows the server's message.
  async function submit(event: FormEvent<HTMLFormElement>, work: (value: (name: string) => string) => Promise<void>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity() || busy) return;
    setBusy(true);
    setError('');
    try {
      await work(name => (form.elements.namedItem(name) as HTMLInputElement).value);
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

  async function saveProfile(value: (name: string) => string) {
    await api.updateAccount({ full_name: value('full_name'), phone: value('phone'), email: value('email'), password: value('password') });
    await session.refresh();
    showToast('Your profile is saved.');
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
          <form className="dialog-form" onSubmit={event => submit(event, value => deleteAccount(value('password')))}>
            <label htmlFor="delete-password">Enter your password to confirm</label>
            <input ref={password} id="delete-password" type="password" name="password" autoComplete="current-password" required maxLength={128} aria-describedby="delete-error" />
            <p className="form-error" id="delete-error" role="alert">{error}</p>
            <div className="dialog-actions">
              <button className="button button-outline" type="button" onClick={close}>Cancel</button>
              <button className="button button-danger" type="submit" disabled={busy}><Icon name="trash" size={17} /> Delete my account</button>
            </div>
          </form>
        </>
      )}
      {dialog?.kind === 'edit-profile' && user && (
        <>
          <div className="dialog-head"><h2 id="dialog-title">Edit profile</h2><button className="icon-button" type="button" aria-label="Close dialog" onClick={close}><Icon name="close" size={21} /></button></div>
          <form className="dialog-form" onSubmit={event => submit(event, saveProfile)}>
            <label htmlFor="profile-name">Full name</label>
            <input id="profile-name" type="text" name="full_name" autoComplete="name" required maxLength={100} defaultValue={user.full_name} />
            <label htmlFor="profile-phone">Phone</label>
            <input id="profile-phone" type="tel" name="phone" autoComplete="tel" required maxLength={25} defaultValue={user.phone} />
            <label htmlFor="profile-email">Email</label>
            <input id="profile-email" type="email" name="email" autoComplete="email" required maxLength={254} defaultValue={user.email} />
            <label htmlFor="profile-password">Current password, to confirm the change</label>
            <input ref={password} id="profile-password" type="password" name="password" autoComplete="current-password" required maxLength={128} aria-describedby="profile-error" />
            <p className="form-error" id="profile-error" role="alert">{error}</p>
            <div className="dialog-actions">
              <button className="button button-outline" type="button" onClick={close}>Cancel</button>
              <button className="button button-primary" type="submit" disabled={busy}>Save changes</button>
            </div>
          </form>
        </>
      )}
    </dialog>
  );
}
