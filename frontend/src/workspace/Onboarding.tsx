// The questions asked once, right after an account is created. The profile page shows and edits the answers.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { Icon, type IconName } from '../components/Icon';
import * as api from '../lib/api';
import { safeNext } from '../lib/navigation';
import { toAnswers, toProfile, type Answers } from '../lib/profile';
import { AboutFields, FoodFields, HealthFields } from './ProfileFields';
import { PageHeader } from './ui/PageHeader';
import { ErrorState, LoadingState } from './ui/States';
import { useMe } from './useMe';

const steps: { heading: string; intro: string; icon: IconName; Fields: typeof AboutFields }[] = [
  { heading: 'About you', intro: 'A few basics to start with.', icon: 'user', Fields: AboutFields },
  { heading: 'Your health', intro: 'Answer with what you know today.', icon: 'heart', Fields: HealthFields },
  { heading: 'Food and activity', intro: 'What a usual week looks like for you.', icon: 'apple', Fields: FoodFields },
];

export function Onboarding() {
  const { me, error, load } = useMe();
  if (error) return <section className="glass status-panel"><ErrorState message={error} onRetry={load} /></section>;
  if (!me) return <LoadingState label="Loading your profile…" />;
  if (me.profile) return <Navigate to="/dashboard/profile" replace />;
  return <Steps track={me.track} />;
}

function Steps({ track }: { track: string | null }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [answers, setAnswers] = useState<Answers>(() => toAnswers(null, track));
  const [active, setActive] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (!moved.current) return;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [active]);

  function show(step: number) {
    moved.current = true;
    setError('');
    setActive(step);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (active < steps.length - 1) return show(active + 1);
    setBusy(true);
    setError('');
    try {
      await api.saveProfile(toProfile(answers));
      navigate(next, { replace: true, state: { notice: 'Your profile is saved.' } });
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  }

  const { heading: title, intro, icon, Fields } = steps[active];
  return (
    <article className="ci-page pf-page">
      <PageHeader title="Set up your profile" intro="Three short steps. Only you can see your answers, and you can change them at any time." />
      <form className="ci-form" onSubmit={submit}>
        <header className="ci-section-heading">
          <div className="ci-eyebrow">Step {active + 1} of {steps.length}</div>
          <div className="ci-progress" role="progressbar" aria-label="Profile progress" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={active + 1}>
            {steps.map((step, index) => <span key={step.heading} className={index <= active ? 'is-done' : undefined} />)}
          </div>
        </header>
        <section className="glass panel" aria-labelledby="onboarding-step">
          <div className="ci-panel-header">
            <span className="icon-tile" aria-hidden="true"><Icon name={icon} size={22} /></span>
            <div><h2 id="onboarding-step" className="section-title" tabIndex={-1} ref={heading}>{title}</h2><p className="ci-field-help">{intro}</p></div>
          </div>
          <Fields answers={answers} onChange={setAnswers} />
        </section>
        <p className="form-error" role="alert">{error}</p>
        <div className="ci-actions">
          {active > 0
            ? <button className="button button-quiet" type="button" onClick={() => show(active - 1)}><Icon name="back" size={16} /> Previous</button>
            : <Link className="button button-quiet" to={next}>Skip for now</Link>}
          <button className="button button-primary" type="submit" disabled={busy}>{active < steps.length - 1 ? 'Continue' : 'Save and finish'} <Icon name="arrow-right" size={16} /></button>
        </div>
      </form>
    </article>
  );
}
