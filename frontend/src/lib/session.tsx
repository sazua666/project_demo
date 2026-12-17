import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as api from './api';
import type { SessionInfo } from './types';

type Session = {
  info: SessionInfo | null; // null while the first check is running
  refresh: () => Promise<SessionInfo>;
  signIn: (email: string, password: string, remember: boolean) => Promise<SessionInfo>;
  register: (details: api.Registration) => Promise<SessionInfo>;
  signOut: () => Promise<void>;
  markSignedOut: () => void;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [info, setInfo] = useState<SessionInfo | null>(null);

  const refresh = useCallback(async () => {
    let next: SessionInfo;
    try {
      next = await api.getSession();
    } catch {
      next = { enabled: false, authenticated: false, user: null };
    }
    setInfo(next);
    return next;
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const value = useMemo<Session>(() => ({
    info,
    refresh,
    async signIn(email, password, remember) {
      await api.login(email, password, remember);
      return refresh();
    },
    async register(details) {
      await api.register(details);
      return refresh();
    },
    async signOut() {
      await api.logout();
      setInfo({ enabled: true, authenticated: false, user: null });
    },
    markSignedOut() {
      setInfo({ enabled: true, authenticated: false, user: null });
    },
  }), [info, refresh]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession must be used inside SessionProvider');
  return session;
}

export const DEMO_ACCOUNT = { email: 'demo.pmos@example.test', password: 'Demo-pass-123!' };
