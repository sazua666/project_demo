// The sign-in or sign-up form inside the workspace, shown in Data & privacy and in Ask Petal.
import { useState, type FormEvent } from 'react';
import { Icon } from '../components/Icon';
import { useSession } from '../lib/session';
import { useWorkspace } from './WorkspaceContext';

export function AccountForm() {
  const { syncMode, setSyncMode, announceSync, showToast } = useWorkspace();
  const session = useSession();
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity() || busy) return;
    const field = (name: string) => (form.elements.namedItem(name) as HTMLInputElement);
    setBusy(true);
    announceSync();
    try {
      if (syncMode === 'register') {
        await session.register({
          full_name: field('full_name').value, phone: field('phone').value, email: field('email').value,
          password: field('password').value, consent: field('consent').checked,
        });
      } else {
        await session.signIn(field('email').value, field('password').value, field('remember').checked);
      }
      setSyncMode('signin');
    } catch (error) {
      field('password').value = '';
      showToast((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function switchMode(mode: 'signin' | 'register') {
    setSyncMode(mode);
    window.setTimeout(() => document.querySelector<HTMLInputElement>('.sync-form input')?.focus(), 0);
  }

  if (syncMode === 'register') {
    return (
      <>
        <form className="sync-form" onSubmit={submit}>
          <label htmlFor="sync-name">Full name</label>
          <input id="sync-name" type="text" name="full_name" autoComplete="name" required maxLength={100} />
          <label htmlFor="sync-phone">Phone</label>
          <input id="sync-phone" type="tel" name="phone" autoComplete="tel" required maxLength={25} aria-describedby="sync-phone-help" />
          <span className="sync-help" id="sync-phone-help">10 to 15 digits.</span>
          <label htmlFor="sync-email">Email</label>
          <input id="sync-email" type="email" name="email" autoComplete="email" required maxLength={254} />
          <label htmlFor="sync-password">Password</label>
          <input id="sync-password" type="password" name="password" autoComplete="new-password" required minLength={8} maxLength={128} aria-describedby="sync-password-help" />
          <span className="sync-help" id="sync-password-help">At least 8 characters with uppercase, lowercase, a number and a symbol.</span>
          <label className="sync-check"><input type="checkbox" name="consent" required /> I agree to PMOSathi storing my account details and wellness logs to support self-management.</label>
          <button type="submit" className="button button-primary" disabled={busy}>Create account and use sync</button>
        </form>
        <button type="button" className="text-link sync-switch" onClick={() => switchMode('signin')}>Already have an account? Sign in</button>
      </>
    );
  }
  return (
    <>
      <form className="sync-form" onSubmit={submit}>
        <label htmlFor="sync-email">Email</label>
        <input id="sync-email" type="email" name="email" autoComplete="email" required maxLength={254} />
        <label htmlFor="sync-password">Password</label>
        <input id="sync-password" type="password" name="password" autoComplete="current-password" required maxLength={128} />
        <label className="sync-check"><input type="checkbox" name="remember" /> Keep me signed in for 30 days</label>
        <button type="submit" className="button button-primary" disabled={busy}>Sign in and use sync</button>
      </form>
      <button type="button" className="text-link sync-switch" onClick={() => switchMode('register')}>New here? Create an account</button>
    </>
  );
}

// What a signed-out visitor can do on a page that needs an account, without leaving it.
export function AccountAccess() {
  const session = useSession();
  const { startSync } = useWorkspace();
  if (session.info === null) return <p>Checking the connection…</p>;
  if (session.info.enabled === false) return <p>Server sync is unavailable in this setup, so chat is off.</p>;
  if (session.info.authenticated) return <button type="button" className="button button-primary" onClick={startSync}><Icon name="user" size={17} /> Use server sync</button>;
  return <AccountForm />;
}
