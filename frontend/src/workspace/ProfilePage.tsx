// Your profile: the account details and onboarding answers. ?edit=1 opens the forms that change them.
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import * as api from '../lib/api';
import { onboardingLink } from '../lib/navigation';
import { describe, toAnswers, toProfile, type Group, type Profile, type Row } from '../lib/profile';
import { useSession } from '../lib/session';
import type { SessionUser } from '../lib/types';
import { AboutFields, FoodFields, HealthFields } from './ProfileFields';
import { PageHeader } from './ui/PageHeader';
import { ErrorState, LoadingState } from './ui/States';
import { useMe } from './useMe';
import { useWorkspace } from './WorkspaceContext';

const PAGE = '/dashboard/profile';
const icons: Record<Group['id'], IconName> = { about: 'user', health: 'heart', food: 'apple' };

export function ProfilePage() {
  const [params] = useSearchParams();
  const user = useSession().info?.user;
  const { me, setMe, error, load, explain } = useMe();
  if (error) return <section className="glass status-panel"><ErrorState message={error} onRetry={load} /></section>;
  if (!me || !user) return <LoadingState label="Loading your profile…" />;
  return params.has('edit')
    ? <EditProfile user={user} me={me} explain={explain} onSaved={profile => setMe({ ...me, track: profile.track, profile })} />
    : <Details user={user} profile={me.profile} />;
}

function Details({ user, profile }: { user: SessionUser; profile: Profile | null }) {
  return (
    <article>
      <PageHeader title="Your profile" intro="Your account and the answers you gave when you set it up.">
        <Link className="button button-primary" to={`${PAGE}?edit=1`}><Icon name="edit" size={17} /> Edit profile</Link>
      </PageHeader>
      <div className="pf-grid">
        <Card title="Account" icon="lock" rows={[['Name', user.full_name], ['Email', user.email], ['Phone', user.phone]]} />
        {profile
          ? describe(profile).map(group => <Card key={group.id} title={group.title} icon={icons[group.id]} rows={group.rows} />)
          : (
            <section className="glass panel">
              <CardHead title="Complete your profile" icon="clipboard" />
              <p>You have not answered the setup questions yet. They cover your health, food and activity, and take about a minute.</p>
              <Link className="button button-primary pf-start" to={onboardingLink(PAGE)}>Complete your profile <Icon name="arrow-right" size={16} /></Link>
            </section>
          )}
      </div>
    </article>
  );
}

function CardHead({ title, icon }: { title: string; icon: IconName }) {
  return <div className="ci-panel-header"><span className="icon-tile" aria-hidden="true"><Icon name={icon} size={22} /></span><h2 className="section-title">{title}</h2></div>;
}

function Card({ title, icon, rows }: { title: string; icon: IconName; rows: Row[] }) {
  return (
    <section className="glass panel">
      <CardHead title={title} icon={icon} />
      <dl className="pf-rows">
        {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd className={value ? undefined : 'pf-blank'}>{value || 'Not added'}</dd></div>)}
      </dl>
    </section>
  );
}

type EditProps = { user: SessionUser; me: api.Me; explain: (problem: unknown) => string; onSaved: (profile: Profile) => void };

function EditProfile({ user, me, explain, onSaved }: EditProps) {
  const session = useSession();
  const { showToast } = useWorkspace();
  const [answers, setAnswers] = useState(() => toAnswers(me.profile, me.track));

  async function saveAccount(form: FormData) {
    const value = (name: string) => String(form.get(name));
    await api.updateAccount({ full_name: value('full_name'), phone: value('phone'), email: value('email'), password: value('password') });
    await session.refresh();
    showToast('Your account details are saved.');
  }

  async function saveAnswers() {
    const profile = toProfile(answers);
    await api.saveProfile(profile);
    onSaved(profile);
    showToast('Your health and lifestyle details are saved.');
    await session.refresh(); // Ask Petal reads the track from the session
  }

  async function savePassword(form: FormData) {
    await api.changePassword(String(form.get('password')), String(form.get('new_password')));
    showToast('Your password is changed. Other devices have been signed out.');
  }

  const switching = me.profile && me.profile.track !== answers.track;
  return (
    <article className="ci-page pf-page">
      <PageHeader title="Edit profile" intro="Each part has its own save button." back={{ to: PAGE, label: 'Back to your profile' }} />
      <div className="ci-form">
        <EditCard id="answers" title="Health and lifestyle" icon="heart" action="Save health and lifestyle" explain={explain} onSave={saveAnswers}>
          <AboutFields answers={answers} onChange={setAnswers} />
          {switching && (
            <p className="estimate-note" role="status"><Icon name="info" size={17} />
              {answers.track === 'general'
                ? 'Saving on the General wellness track removes your diagnosis, cycle pattern, last period and symptoms from your profile. Your logged periods and check-ins stay.'
                : 'Saving on the PCOS/PMOS track removes your goal from your profile. Your check-ins stay.'}</p>
          )}
          <HealthFields answers={answers} onChange={setAnswers} />
          <FoodFields answers={answers} onChange={setAnswers} />
        </EditCard>
        <EditCard id="account" title="Account details" icon="user" action="Save account details" explain={explain} onSave={saveAccount}>
          <div className="ci-fields">
            <TextField id="account-name" label="Full name" name="full_name" autoComplete="name" maxLength={100} defaultValue={user.full_name} />
            <TextField id="account-phone" label="Phone" name="phone" type="tel" autoComplete="tel" maxLength={25} defaultValue={user.phone} />
            <TextField id="account-email" label="Email" name="email" type="email" autoComplete="email" maxLength={254} defaultValue={user.email}
              readOnly={session.info?.demo} help={session.info?.demo ? 'The demo account’s email cannot be changed.' : undefined} />
            <TextField id="account-password" label="Current password, to confirm the change" name="password" type="password" autoComplete="current-password" maxLength={128} />
          </div>
        </EditCard>
        {session.info?.demo ? (
          <section className="glass panel"><CardHead title="Change password" icon="lock" /><p>The demo account’s password cannot be changed.</p></section>
        ) : (
          <EditCard id="password" title="Change password" icon="lock" action="Change password" explain={explain} onSave={savePassword}>
            <div className="ci-fields">
              <TextField id="password-current" label="Current password" name="password" type="password" autoComplete="current-password" maxLength={128} />
              <TextField id="password-new" label="New password" name="new_password" type="password" autoComplete="new-password" minLength={8} maxLength={128}
                help="At least 8 characters with uppercase, lowercase, a number and a symbol." />
            </div>
          </EditCard>
        )}
      </div>
    </article>
  );
}

function TextField({ id, label, help, ...input }: { id: string; label: string; help?: string } & React.ComponentProps<'input'>) {
  return (
    <div className="ci-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="text" required aria-describedby={help ? `${id}-help` : undefined} {...input} />
      {help && <span className="ci-field-help" id={`${id}-help`}>{help}</span>}
    </div>
  );
}

// One part of the page with its own form. Password fields are emptied after every try, and a problem is shown by the button.
function EditCard({ id, title, icon, action, explain, onSave, children }: {
  id: string; title: string; icon: IconName; action: string; explain: EditProps['explain']; onSave: (form: FormData) => Promise<void>; children: ReactNode;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await onSave(new FormData(form));
    } catch (problem) {
      setError(explain(problem));
    } finally {
      form.querySelectorAll<HTMLInputElement>('input[type="password"]').forEach(input => { input.value = ''; });
      setBusy(false);
    }
  }

  return (
    <form className="glass panel" aria-label={title} onSubmit={submit}>
      <CardHead title={title} icon={icon} />
      {children}
      <p className="form-error" id={`${id}-error`} role="alert">{error}</p>
      <div className="pf-save"><button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Saving…' : action}</button></div>
    </form>
  );
}
