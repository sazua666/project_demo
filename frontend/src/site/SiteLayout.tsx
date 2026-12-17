import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import { useSession } from '../lib/session';

const links = [
  { to: '/', label: 'Home', end: true },
  { to: '/lifestyle', label: 'Lifestyle', end: false },
  { to: '/dashboard/bloom-circle', label: 'Bloom Circle', end: false },
];

function ScrollManager({ main }: { main: React.RefObject<HTMLElement | null> }) {
  const location = useLocation();
  const first = useRef(true);
  useEffect(() => {
    if (location.hash) {
      const target = document.getElementById(location.hash.slice(1));
      if (target) {
        target.scrollIntoView({ block: 'start' });
        return;
      }
    }
    window.scrollTo(0, 0);
    if (first.current) first.current = false;
    else main.current?.focus({ preventScroll: true });
  }, [location.pathname, location.hash, main]);
  return null;
}

function SiteHeader() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const session = useSession();
  useEffect(() => setOpen(false), [location.pathname]);
  const signedIn = session.info?.authenticated;

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-4 px-5">
        <Link to="/" state={{ intro: true }} aria-label="PMOSathi home" className="shrink-0"><Logo size={38} textClass="text-[29px]" /></Link>
        <nav aria-label="Site" className="hidden items-center gap-1 md:flex">
          {links.map(link => (
            <NavLink key={link.to} to={link.to} end={link.end}
              className={({ isActive }) => `rounded-full px-4 py-2 text-[15px] font-semibold transition-colors ${isActive ? 'bg-lavender text-plum' : 'text-ink/75 hover:bg-white hover:text-plum'}`}>
              {link.label}
            </NavLink>
          ))}
          <NavLink to="/dashboard" className={({ isActive }) => `ml-3 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[15px] font-semibold text-paper shadow-sm transition-colors ${isActive ? 'bg-plum-soft' : 'bg-plum hover:bg-plum-soft'}`}>
            <Icon name="user" size={17} /> My Dashboard
            {signedIn && <span className="ml-0.5 h-2 w-2 rounded-full bg-peach" aria-label="signed in" />}
          </NavLink>
        </nav>
        <button type="button" className="grid h-11 w-11 place-items-center rounded-full text-plum hover:bg-lavender md:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen(value => !value)}>
          <Icon name={open ? 'close' : 'menu'} size={22} />
        </button>
      </div>
      {open && (
        <nav id="site-menu" aria-label="Site" className="border-t border-line bg-paper px-5 pb-5 pt-3 md:hidden">
          {links.map(link => (
            <NavLink key={link.to} to={link.to} end={link.end} className={({ isActive }) => `block rounded-xl px-4 py-3 text-base font-semibold ${isActive ? 'bg-lavender text-plum' : 'text-ink'}`}>{link.label}</NavLink>
          ))}
          <Link to="/dashboard" className="mt-2 flex items-center justify-center gap-2 rounded-full bg-plum px-5 py-3 font-semibold text-paper"><Icon name="user" size={17} /> My Dashboard</Link>
        </nav>
      )}
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="mt-auto bg-plum-deep text-paper/85">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo size={40} tone="light" textClass="text-[30px]" />
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-paper/75">Your companion for PMOS, formerly PCOS: track your cycle, notice patterns, and find kind company along the way.</p>
          <p className="mt-6 text-sm font-bold text-paper">Disclaimer</p>
          <p className="mt-1 max-w-md text-[13px] leading-relaxed text-paper/65">PMOSathi gives guideline-informed information for self-management. It does not diagnose, prescribe or replace a doctor. Bloom Circle is peer support, not medical advice.</p>
        </div>
        <div>
          <p className="eyebrow text-peach">Explore</p>
          <ul className="mt-4 space-y-2.5 text-[15px]">
            <li><Link className="hover:text-white" to="/lifestyle">Lifestyle guide</Link></li>
            <li><Link className="hover:text-white" to="/dashboard/bloom-circle">Bloom Circle</Link></li>
            <li><Link className="hover:text-white" to="/dashboard">My Dashboard</Link></li>
            <li><Link className="hover:text-white" to="/dashboard/evidence">Evidence library</Link></li>
            <li><Link className="hover:text-white" to="/credits">Photo credits</Link></li>
          </ul>
        </div>
        <div>
          <p className="eyebrow text-peach">Need help now?</p>
          <ul className="mt-4 space-y-2.5 text-[15px]">
            <li>Emergency: call <strong className="text-white">112</strong></li>
            <li>Mental health support: Tele-MANAS <strong className="text-white">14416</strong></li>
            <li className="text-[13px] text-paper/60">If something feels urgent, contact a doctor or go to the nearest hospital.</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-6xl px-5 py-5 text-[13px] text-paper/55">© 2026 PMOSathi · A BCA final-year project prototype.</p>
      </div>
    </footer>
  );
}

export function SiteLayout() {
  const main = useRef<HTMLElement>(null);
  return (
    <div className="site-root">
      <a className="skip-link" href="#site-main" onClick={event => { event.preventDefault(); main.current?.focus(); }}>Skip to content</a>
      <ScrollManager main={main} />
      <SiteHeader />
      <main id="site-main" tabIndex={-1} ref={main} className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
