// Workspace state: browser storage or server sync, toasts and dialogs.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import * as api from '../lib/api';
import { today } from '../lib/dates';
import { useSession } from '../lib/session';
import type { Entry } from '../lib/types';

const STORAGE_KEY = 'pmosathi-wellness-v1';
const OLD_STORAGE_KEY = 'pmos-sakhi-wellness-v1'; // saved by the app before it was renamed

export type DialogState =
  | null
  | { kind: 'confirm'; title: string; body: string; label: string; danger?: boolean; onConfirm: () => void | Promise<void> }
  | { kind: 'delete-account' }
  | { kind: 'edit-profile' };

function load(): Entry[] {
  for (const key of [STORAGE_KEY, OLD_STORAGE_KEY]) {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || 'null');
      if (saved && Array.isArray(saved.entries)) return saved.entries;
    } catch {
      return [];
    }
  }
  return [];
}

// The demo account's logs run from 104 days ago to today. Yesterday's copy starts a day early.
function demoIsStale(entries: Entry[]): boolean {
  const first = today(-104);
  return entries.length > 0 && !entries.some(entry => entry.date === first && entry.periodDate === first);
}

type Workspace = {
  records: Entry[]; // newest first
  syncActive: boolean;
  syncError: string;
  restoring: boolean;
  syncMode: 'signin' | 'register';
  setSyncMode: (mode: 'signin' | 'register') => void;
  toast: { message: string; id: number } | null;
  showToast: (message: string) => void;
  dialog: DialogState;
  setDialog: (dialog: DialogState) => void;
  go: (section: string, state?: Record<string, unknown>) => void;
  openCheckin: (section?: string, date?: string) => void;
  saveCheckin: (entry: Entry, notice?: string) => Promise<void>;
  importRecords: (records: Entry[]) => Promise<void>;
  deleteLogs: () => Promise<void>;
  retrySync: () => void;
  askResetDemo: () => void;
  stopSync: () => Promise<void>;
  signedOut: () => void;
  announceSync: () => void;
  deleteAccount: (password: string) => Promise<void>;
};

const WorkspaceContext = createContext<Workspace | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const session = useSession();
  const [local, setLocal] = useState<Entry[]>(load);
  const [syncEntries, setSyncEntries] = useState<Entry[] | null>(null);
  const [syncError, setSyncError] = useState('');
  const [loadingSync, setLoadingSync] = useState(false);
  const [syncMode, setSyncMode] = useState<'signin' | 'register'>('signin');
  const [toast, setToast] = useState<{ message: string; id: number } | null>(null);
  const [dialog, setDialog] = useState<DialogState>(null);
  const writing = useRef(false);
  const announce = useRef(false);
  const toastTimer = useRef<number | undefined>(undefined);

  const authenticated = session.info?.authenticated === true;
  const syncActive = authenticated && syncEntries !== null;
  const restoring = session.info === null || (authenticated && syncEntries === null && !syncError);

  const showToast = useCallback((message: string) => {
    setToast({ message, id: Date.now() });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4750);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  // A signed-in account opens straight into its own database; everyone else uses browser storage.
  // The demo account's data is brought up to today first, so it never looks old.
  const loadServerEntries = useCallback(async () => {
    setLoadingSync(true);
    try {
      const entries = await api.readEntries();
      setSyncEntries(session.info?.demo && demoIsStale(entries) ? await api.resetDemo(today()) : entries);
      if (announce.current) showToast('Server sync is on.');
    } catch (error) {
      setSyncError((error as Error).message);
      if ((error as api.ApiError).status === 401) {
        session.markSignedOut();
        showToast((error as Error).message);
      }
    } finally {
      announce.current = false;
      setLoadingSync(false);
    }
  }, [session, showToast]);

  useEffect(() => {
    if (authenticated && syncEntries === null && !syncError && !loadingSync) loadServerEntries();
    if (!authenticated && session.info !== null) {
      setSyncEntries(null);
      setSyncError('');
    }
  }, [authenticated, syncEntries, syncError, loadingSync, loadServerEntries, session.info]);

  const save = useCallback((next: Entry[]) => {
    setLocal(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ entries: next }));
      return true;
    } catch {
      return false;
    }
  }, []);

  const records = useMemo(() => [...(syncEntries ?? local)].sort((a, b) => b.date.localeCompare(a.date)), [syncEntries, local]);

  const go = useCallback((section: string, state?: Record<string, unknown>) => {
    navigate(`/dashboard/${section}`, { state });
  }, [navigate]);

  const openCheckin = useCallback((section: string = 'daily', date: string = today()) => {
    go('check-in', { section: typeof section === 'string' ? section : 'daily', date: typeof date === 'string' ? date : today() });
  }, [go]);

  const signedOut = useCallback(() => {
    session.markSignedOut();
    setSyncEntries(null);
  }, [session]);

  const perform = useCallback(async (work: () => Promise<void>) => {
    if (writing.current) return;
    writing.current = true;
    try {
      await work();
    } catch (error) {
      showToast((error as Error).message);
    } finally {
      writing.current = false;
    }
  }, [showToast]);

  // With a notice the page stays put and shows it; otherwise the check-in's guidance opens.
  const saveCheckin = useCallback(async (entry: Entry, notice?: string) => {
    const validDate = typeof entry.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(entry.date) ? entry.date : today();
    const nextEntry = { ...entry, date: validDate };
    if (restoring || writing.current) return;
    if (syncActive) {
      writing.current = true;
      try {
        await api.putEntry(nextEntry);
        setSyncEntries(current => [...(current ?? []).filter(record => record.date !== validDate), nextEntry]);
        if (notice) showToast(notice);
        else go('insights?view=insights', { entryDate: validDate, notice: 'Check-in saved to your database.' });
      } catch (error) {
        if ((error as api.ApiError).status === 401) signedOut();
        showToast((error as Error).message);
      } finally {
        writing.current = false;
      }
      return;
    }
    const persisted = save([...local.filter(record => record.date !== validDate), nextEntry]);
    const message = persisted ? notice ?? 'Check-in saved on this device.' : 'Browser storage is unavailable. This check-in will last for this visit only.';
    if (notice) showToast(message);
    else go('insights?view=insights', { entryDate: validDate, notice: message });
  }, [restoring, syncActive, go, signedOut, showToast, save, local]);

  const importRecords = useCallback(async (incoming: Entry[]) => perform(async () => {
    const before = records.length;
    let merged: Entry[];
    if (syncActive) {
      merged = await api.mergeEntries(incoming);
      setSyncEntries(merged);
    } else {
      merged = [...local, ...incoming.filter(record => !local.some(existing => existing.date === record.date))];
      if (!save(merged)) {
        showToast('Browser storage is unavailable. The imported check-ins will last for this visit only.');
        return;
      }
    }
    const added = Math.max(0, merged.length - before);
    showToast(`${added} ${added === 1 ? 'check-in' : 'check-ins'} added. Existing dates were kept.`);
  }), [perform, records.length, syncActive, local, save, showToast]);

  const deleteLogs = useCallback(() => perform(async () => {
    let saved = true;
    if (syncActive) {
      await api.clearEntries();
      setSyncEntries([]);
    } else {
      saved = save([]);
    }
    showToast(saved ? 'Personal logs deleted.' : 'Browser storage could not be updated.');
  }), [perform, syncActive, save, showToast]);

  const askResetDemo = useCallback(() => setDialog({
    kind: 'confirm', title: 'Reset the demo?', label: 'Reset demo',
    body: 'This replaces every check-in, log and chat message in the demo account with the original data, ending today.',
    onConfirm: () => perform(async () => {
      setSyncEntries(await api.resetDemo(today()));
      go('overview', { notice: 'The demo is back to its original data.' });
    }),
  }), [perform, go]);

  const stopSync = useCallback(() => perform(async () => {
    await session.signOut();
    setSyncEntries(null);
    showToast('Now using browser storage.');
  }), [perform, session, showToast]);

  const deleteAccount = useCallback(async (password: string) => {
    await api.deleteAccount(password);
    session.markSignedOut();
    setSyncEntries(null);
    setSyncMode('signin');
    showToast('Your account and everything saved in it were deleted.');
  }, [session, showToast]);

  const value: Workspace = {
    records,
    syncActive,
    syncError,
    restoring,
    syncMode,
    setSyncMode,
    toast,
    showToast,
    dialog,
    setDialog,
    go,
    openCheckin,
    saveCheckin,
    importRecords,
    deleteLogs,
    retrySync: () => setSyncError(''),
    askResetDemo,
    stopSync,
    signedOut,
    announceSync: () => { announce.current = true; },
    deleteAccount,
  };

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): Workspace {
  const workspace = useContext(WorkspaceContext);
  if (!workspace) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return workspace;
}
