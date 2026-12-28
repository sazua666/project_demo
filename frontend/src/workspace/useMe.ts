// Loads the signed-in account's saved onboarding answers.
import { useCallback, useEffect, useState } from 'react';
import * as api from '../lib/api';
import { useWorkspace } from './WorkspaceContext';

export function useMe() {
  const { signedOut } = useWorkspace();
  const [me, setMe] = useState<api.Me | null>(null);
  const [error, setError] = useState('');

  // An ended session sends the person to sign in; any other problem is returned as text to show.
  const explain = useCallback((problem: unknown): string => {
    if ((problem as api.ApiError).status === 401) signedOut();
    return (problem as Error).message;
  }, [signedOut]);

  const load = useCallback(() => {
    setError('');
    api.getMe().then(setMe, problem => setError(explain(problem)));
  }, [explain]);

  // Once per visit: saving updates the copy held here.
  useEffect(load, []);

  return { me, setMe, error, load, explain };
}
