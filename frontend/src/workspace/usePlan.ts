// Today's plan and the weekly plan behind it. Insights, the Overview and the Food guide share it, so they always agree.
import { useEffect, useState } from 'react';
import * as api from '../lib/api';
import { today } from '../lib/dates';
import { dayPlan, mondayOf } from '../lib/plan';
import { useWorkspace } from './WorkspaceContext';

type Saved = { me: api.Me; week: api.WeekPlan | null }; // week is null until the profile is complete

export function usePlan(variant = 0) {
  const { records, syncActive, signedOut } = useWorkspace();
  const [saved, setSaved] = useState<Saved | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  // Without an account the plan uses the check-ins in this browser. A session can end while the page is open, so its profile is dropped.
  useEffect(() => {
    if (!syncActive) {
      setSaved(null);
      setError('');
      return;
    }
    let live = true;
    const load = async () => {
      const me = await api.getMe();
      return { me, week: me.profile && await api.getWeekPlan(mondayOf(today()), variant) };
    };
    load().then(
      result => { if (live) { setSaved(result); setError(''); } },
      (problem: api.ApiError) => {
        if (!live) return;
        if (problem.status === 401) signedOut();
        setError(problem.message);
      },
    );
    return () => { live = false; };
  }, [syncActive, records, variant, attempt]);

  const day = today();
  const week = saved?.week ?? null;
  const sessions = week?.status === 'ok' ? week.exercise.days.find(item => item.date === day)?.sessions : null;
  return {
    signedIn: syncActive,
    // No suggestions before the profile has loaded: its allergies decide which dishes are safe.
    ready: !syncActive || saved !== null,
    error, week,
    me: saved?.me ?? null,
    plan: dayPlan({ records, profile: saved?.me.profile, allergens: saved?.me.allergens, sessions, day }),
    retry: () => { setError(''); setAttempt(count => count + 1); },
  };
}

export type Plan = ReturnType<typeof usePlan>;
