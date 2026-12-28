// My Dashboard: sign in or create an account. A signed-in visitor goes straight to the workspace.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import { Logo, LogoMark } from '../components/Logo';
import { PasswordInput } from '../components/PasswordInput';
import { onboardingLink, safeNext } from '../lib/navigation';
import { DEMO_ACCOUNT, useSession } from '../lib/session';


const inside: { icon: IconName; text: string }[] = [
  { icon: 'calendar', text: 'Cycle tracker and a one-minute daily check-in' },
  { icon: 'alert', text: 'Clear signs for when to see a doctor' },
  { icon: 'chart', text: 'Trends for sleep, weight, water, exercise and symptoms' },
  { icon: 'chat', text: 'Ask Petal, an offline assistant that never diagnoses' },
  { icon: 'flower', text: 'Post and reply in Bloom Circle under a nickname' },
];

export function DashboardEntry() {
  const session = useSession();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [mode, setMode] = useState<'signin' | 'register'>(params.get('mode') === 'register' ? 'register' : 'signin');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [justSignedIn, setJustSignedIn] = useState(false);
  const email = useRef<HTMLInputElement>(null);
  const password = useRef<HTMLInputElement>(null);
  const submitButton = useRef<HTMLButtonElement>(null);

  useEffect(() => { document.title = 'My Dashboard · PMOSathi'; }, []);

  if (session.info?.authenticated && !justSignedIn) return <Navigate to={next} replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity() || busy) return;
    const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
    setBusy(true);
    setError('');
    try {
      setJustSignedIn(true);
      if (mode === 'register') {
        await session.register({
          full_name: field('full_name').value, phone: field('phone').value, email: field('email').value,
          password: field('password').value, consent: field('consent').checked,
        });
      } else {
        await session.signIn(field('email').value, field('password').value, field('remember').checked);
      }
      navigate(mode === 'register' ? onboardingLink(next) : next, { replace: true });
    } catch (problem) {
      setJustSignedIn(false);
      field('password').value = '';
      setError((problem as Error).message);
      field('password').focus();
    } finally {
      setBusy(false);
    }
  }

  function useDemo() {
    setMode('signin');
    setError('');
    window.setTimeout(() => {
      if (email.current) email.current.value = DEMO_ACCOUNT.email;
      if (password.current) password.current.value = DEMO_ACCOUNT.password;
      submitButton.current?.focus();
    }, 0);
  }

  const tab = (value: 'signin' | 'register', label: string) => (
    <button type="button" role="tab" aria-selected={mode === value} onClick={() => { setMode(value); setError(''); }}
      className={`flex-1 rounded-full px-4 py-2.5 text-[15px] font-semibold transition ${mode === value ? 'bg-paper text-plum shadow-sm' : 'text-muted hover:text-plum'}`}>{label}</button>
  );

  return (
    <section className="bg-gradient-to-br from-canvas via-lavender/50 to-rose-soft/60 px-5 py-14 md:py-20" aria-labelledby="auth-title">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-[30px] bg-paper shadow-2xl shadow-plum/10 ring-1 ring-line md:grid-cols-[1fr_1.1fr]">
        <div className="hero-band relative hidden flex-col justify-between overflow-hidden p-10 text-paper md:flex">
          <LogoMark size={320} tone="light" className="pointer-events-none absolute -bottom-20 -right-20 opacity-[.08]" />
          <div className="relative">
            <Logo size={42} tone="light" textClass="text-[32px]" />
            <h1 id="auth-title" className="mt-10 font-serif text-[52px] leading-none">My Dashboard</h1>
            <p className="mt-4 text-[16px] leading-relaxed text-paper/80">Your private PMOS workspace. Sign in to keep your logs safe in your account.</p>
          </div>
          <ul className="relative mt-10 space-y-3">
            {inside.map(item => (
              <li key={item.text} className="flex items-center gap-3 text-[15px] text-paper/90">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/12 ring-1 ring-white/20"><Icon name={item.icon} size={17} /></span>{item.text}
              </li>
            ))}
          </ul>
        </div>
        <div className="p-7 sm:p-10">
          <h1 className="font-serif text-[42px] leading-none text-plum md:hidden">My Dashboard</h1>
          {session.info === null ? (
            <p className="mt-6 text-muted" role="status">Checking your sign-in…</p>
          ) : session.info.enabled === false ? (
            <div className="mt-6 space-y-4">
              <p className="text-ink/85">The PMOSathi server could not be reached, so accounts are unavailable right now.</p>
              <Link to="/dashboard/overview" className="inline-flex items-center gap-2 rounded-full bg-plum px-5 py-3 font-semibold text-paper">Continue without an account <Icon name="arrow-right" size={16} /></Link>
            </div>
          ) : (
            <>
              <div role="tablist" aria-label="Sign in or create an account" className="mt-6 flex gap-1 rounded-full bg-lavender/70 p-1 md:mt-0">
                {tab('signin', 'Sign in')}{tab('register', 'Create account')}
              </div>

              {mode === 'signin' && (
                <div className="mt-6 rounded-2xl bg-peach-soft/70 p-4 ring-1 ring-peach/40">
                  <p className="text-[14px] font-bold text-plum">Try the demo account</p>
                  <p className="mt-1 text-[13px] text-ink/75">{DEMO_ACCOUNT.email} · {DEMO_ACCOUNT.password}</p>
                  <button type="button" onClick={useDemo} className="mt-3 inline-flex items-center gap-2 rounded-full bg-plum px-4 py-2 text-[14px] font-semibold text-paper hover:bg-plum-soft"><Icon name="sparkles" size={15} /> Use demo account</button>
                </div>
              )}

              <form className="mt-6 space-y-4" onSubmit={submit} noValidate={false}>
                {mode === 'register' && (
                  <>
                    <label className="block"><span className="mb-1.5 block text-[14px] font-semibold">Full name</span><input className="field" name="full_name" type="text" autoComplete="name" required maxLength={100} /></label>
                    <label className="block"><span className="mb-1.5 block text-[14px] font-semibold">Phone</span><input className="field" name="phone" type="tel" autoComplete="tel" required maxLength={25} aria-describedby="phone-help" /><span id="phone-help" className="mt-1 block text-[12px] text-muted">10 to 15 digits.</span></label>
                  </>
                )}
                <label className="block"><span className="mb-1.5 block text-[14px] font-semibold">Email</span><input ref={email} className="field" name="email" type="email" autoComplete="email" required maxLength={254} /></label>
                <div>
                  <label htmlFor="auth-password" className="mb-1.5 block text-[14px] font-semibold">Password</label>
                  <PasswordInput ref={password} id="auth-password" className="field" name="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} required minLength={mode === 'register' ? 8 : undefined} maxLength={128} aria-describedby={mode === 'register' ? 'password-help' : undefined} />
                  {mode === 'register' && <span id="password-help" className="mt-1 block text-[12px] text-muted">At least 8 characters with uppercase, lowercase, a number and a symbol.</span>}
                </div>
                {mode === 'register' ? (
                  <label className="flex items-start gap-2.5 text-[14px] text-ink/80"><input className="mt-1 accent-plum" type="checkbox" name="consent" required /> I agree to PMOSathi storing my account details and wellness logs to support self-management.</label>
                ) : (
                  <label className="flex items-center gap-2.5 text-[14px] text-ink/80"><input className="accent-plum" type="checkbox" name="remember" /> Keep me signed in for 30 days</label>
                )}
                <p role="alert" className="text-[14px] font-semibold text-[#8c2949]" hidden={!error}>{error}</p>
                <button ref={submitButton} type="submit" disabled={busy}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-plum px-6 py-3.5 text-[16px] font-bold text-paper shadow-md shadow-plum/20 transition hover:bg-plum-soft">
                  {busy ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'} <Icon name="arrow-right" size={17} />
                </button>
              </form>
              <div className="mt-7 border-t border-line pt-6">
                <Link to="/dashboard/overview" className="inline-flex items-center gap-2 text-[15px] font-bold text-rose hover:text-plum">Continue without an account <Icon name="arrow-right" size={15} /></Link>
                <p className="mt-1 text-[13px] text-muted">Your check-ins stay in this browser. Ask Petal and Bloom Circle need an account.</p>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
