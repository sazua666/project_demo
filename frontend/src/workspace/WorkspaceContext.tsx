// Workspace state: browser storage or server sync, the sample dashboard, toasts and dialogs.
// This replaces the module-level variables of the original app.js; the behaviour is the same.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import * as api from '../lib/api';
import { today } from '../lib/dates';
import { useSession } from '../lib/session';
import type { Entry } from '../lib/types';

const STORAGE_KEY = 'pmosathi-wellness-v1';
const OLD_STORAGE_KEY = 'pmos-sakhi-wellness-v1'; // saved by the app before it was renamed

type LocalState = { entries: Entry[]; sample: boolean };

export type DialogState =
  | null
  | { kind: 'confirm'; title: string; body: string; label: string; danger?: boolean; onConfirm: () => void | Promise<void> }
  | { kind: 'delete-account' }
  | { kind: 'edit-profile' };

function load(): LocalState {
  for (const key of [STORAGE_KEY, OLD_STORAGE_KEY]) {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || 'null');
      if (saved && Array.isArray(saved.entries)) return { entries: saved.entries, sample: Boolean(saved.sample) };
    } catch {
      return { entries: [], sample: true };
    }
  }
  return { entries: [], sample: true };
}

function sampleEntries(): Entry[] {
  const base: Omit<Entry, 'date'> = {
    age: 29, stress: 2, sleep: 7 + 20 / 60, sleepQuality: 'good',
    water: 1.5, steps: 6240, activity: 'moderate', exerciseType: 'Walking',
    exerciseMinutes: 32, weight: 63, height: 164, cycleRegularity: 'regular',
    periodDate: today(-15), previousPeriodDate: today(-44), periodLength: 5,
    symptoms: ['acne', 'mood-changes'], hairAreas: [], redFlags: [],
    pregnancy: 'no', diet: 'vegetarian', foodPreferences: [], notes: '',
  };
  const sleep = [7 + 20 / 60, 7.7, 7.15, 6.65, 7.95, 7.65, 6.4, 7.2, 7.45, 6.9, 7.8, 7.35, 6.75, 7.15];
  const stress = [2, 2, 3, 3, 2, 3, 4, 3, 2, 3, 4, 2, 3, 4];
  const water = [1.5, 1.75, 1.5, 1.25, 1.75, 1.5, 1.25, 1.5, 1.5, 1.75, 1.25, 1.5, 1.75, 1.5];
  const minutes = [32, 20, 25, 18, 40, 15, 30, 22, 35, 12, 28, 18, 30, 25];
  return sleep.map((hours, index) => ({
    ...base,
    date: today(-index),
    sleep: hours,
    stress: stress[index],
    water: water[index],
    exerciseMinutes: minutes[index],
    steps: index === 0 ? base.steps : 4310 + index * 129,
    symptoms: index === 0 ? base.symptoms : index % 3 === 0 ? ['cramps'] : [],
  }));
}

type Workspace = {
  records: Entry[];
  personalEntries: Entry[];
  sample: boolean;
  syncActive: boolean;
  syncFailed: boolean;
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
  toggleSample: () => void;
  deleteLogs: () => Promise<void>;
  startSync: () => Promise<void>;
  stopSync: () => Promise<void>;
  signedOut: () => void;
  announceSync: () => void;
  deleteAccount: (password: string) => Promise<void>;
};

const WorkspaceContext = createContext<Workspace | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const session = useSession();
  const [local, setLocal] = useState<LocalState>(load);
  const [syncEntries, setSyncEntries] = useState<Entry[] | null>(null);
  const [syncSample, setSyncSample] = useState(false);
  const [syncFailed, setSyncFailed] = useState(false);
  const [loadingSync, setLoadingSync] = useState(false);
  const [syncMode, setSyncMode] = useState<'signin' | 'register'>('signin');
  const [toast, setToast] = useState<{ message: string; id: number } | null>(null);
  const [dialog, setDialog] = useState<DialogState>(null);
  const writing = useRef(false);
  const announce = useRef(false);
  const toastTimer = useRef<number | undefined>(undefined);

  const authenticated = session.info?.authenticated === true;
  const syncActive = authenticated && syncEntries !== null;
  const restoring = session.info === null || (authenticated && syncEntries === null && !syncFailed);

  const showToast = useCallback((message: string) => {
    setToast({ message, id: Date.now() });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4750);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  // A signed-in account opens straight into its own database; everyone else uses browser storage.
  const loadServerEntries = useCallback(async () => {
    setLoadingSync(true);
    try {
      const entries = await api.readEntries();
      setSyncEntries(entries);
      setSyncSample(false);
      setSyncFailed(false);
      if (announce.current) showToast('Server sync is on.');
    } catch (error) {
      setSyncFailed(true);
      if ((error as api.ApiError).status === 401) session.markSignedOut();
      showToast((error as Error).message);
    } finally {
      announce.current = false;
      setLoadingSync(false);
    }
  }, [session, showToast]);

  useEffect(() => {
    if (authenticated && syncEntries === null && !syncFailed && !loadingSync) loadServerEntries();
    if (!authenticated && session.info !== null && syncEntries !== null) setSyncEntries(null);
  }, [authenticated, syncEntries, syncFailed, loadingSync, loadServerEntries, session.info]);

  const save = useCallback((next: LocalState) => {
    setLocal(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return true;
    } catch {
      return false;
    }
  }, []);

  const personalEntries = useMemo(() => (syncActive ? syncEntries ?? [] : local.entries), [syncActive, syncEntries, local.entries]);
  const sample = syncActive ? syncSample : local.sample;
  const records = useMemo(
    () => (sample ? sampleEntries() : [...personalEntries].sort((a, b) => b.date.localeCompare(a.date))),
    [sample, personalEntries],
  );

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
        setSyncSample(false);
        if (notice) showToast(notice);
        else go('insights', { entryDate: validDate, notice: 'Check-in saved to your database.' });
      } catch (error) {
        if ((error as api.ApiError).status === 401) signedOut();
        showToast((error as Error).message);
      } finally {
        writing.current = false;
      }
      return;
    }
    const persisted = save({ sample: false, entries: [...local.entries.filter(record => record.date !== validDate), nextEntry] });
    const message = persisted ? notice ?? 'Check-in saved on this device.' : 'Browser storage is unavailable. This check-in will last for this visit only.';
    if (notice) showToast(message);
    else go('insights', { entryDate: validDate, notice: message });
  }, [restoring, syncActive, go, signedOut, showToast, save, local.entries]);

  const importRecords = useCallback(async (incoming: Entry[]) => perform(async () => {
    const before = personalEntries.length;
    let merged: Entry[];
    if (syncActive) {
      merged = await api.mergeEntries(incoming);
      setSyncEntries(merged);
      setSyncSample(false);
    } else {
      merged = [...local.entries, ...incoming.filter(record => !local.entries.some(existing => existing.date === record.date))];
      if (!save({ sample: false, entries: merged })) {
        showToast('Browser storage is unavailable. The imported check-ins will last for this visit only.');
        return;
      }
    }
    const added = Math.max(0, merged.length - before);
    showToast(`${added} ${added === 1 ? 'check-in' : 'check-ins'} added. Existing dates were kept.`);
  }), [perform, personalEntries.length, syncActive, local.entries, save, showToast]);

  const toggleSample = useCallback(() => {
    let persisted = true;
    const next = !sample;
    if (syncActive) setSyncSample(next);
    else persisted = save({ ...local, sample: next });
    showToast(persisted ? (next ? 'Showing sample data.' : 'Showing your personal dashboard.') : 'This view will reset when you reload.');
  }, [sample, syncActive, save, local, showToast]);

  const deleteLogs = useCallback(() => perform(async () => {
    let saved = true;
    if (syncActive) {
      await api.clearEntries();
      setSyncEntries([]);
      setSyncSample(false);
    } else {
      saved = save({ entries: [], sample: false });
    }
    showToast(saved ? 'Personal logs deleted.' : 'Browser storage could not be updated.');
  }), [perform, syncActive, save, showToast]);

  const startSync = useCallback(() => perform(async () => {
    announce.current = true;
    setSyncFailed(false);
    setSyncEntries(null);
  }), [perform]);

  const stopSync = useCallback(() => perform(async () => {
    await session.signOut();
    setSyncEntries(null);
    showToast('Now using browser storage.');
  }), [perform, session, showToast]);

  const deleteAccount = useCallback(async (password: string) => {
    await api.deleteAccount(password);
    session.markSignedOut();
    setSyncEntries(null);
    setSyncSample(false);
    setSyncMode('signin');
    showToast('Your account and everything saved in it were deleted.');
  }, [session, showToast]);

  const value: Workspace = {
    records,
    personalEntries,
    sample,
    syncActive,
    syncFailed,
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
    toggleSample,
    deleteLogs,
    startSync,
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
