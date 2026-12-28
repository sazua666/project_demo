// Light and dark mode for the dashboard. The current theme is <html data-theme>, which the stylesheets read.
// public/assets/theme.js sets it before the first paint; this module changes it afterwards.
import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';
export const THEME_KEY = 'pmosathi-theme';

// A saved choice wins. Without one, the dashboard follows the system.
export function resolveTheme(saved: string | null, systemDark: boolean): Theme {
  if (saved === 'dark' || saved === 'light') return saved;
  return systemDark ? 'dark' : 'light';
}

const listeners = new Set<() => void>();
const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)');

function savedTheme(): string | null {
  try { return localStorage.getItem(THEME_KEY); } catch { return null; }
}

function current(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function apply(theme: Theme) {
  if (theme === current()) return;
  const change = () => {
    document.documentElement.dataset.theme = theme;
    listeners.forEach(listener => listener());
  };
  // Cross-fade the whole page: gradients and glass cannot be animated with CSS transitions.
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (document.startViewTransition && !still && !document.hidden) document.startViewTransition(change).ready.catch(() => {}); // skipped when another change follows
  else change();
}

export function setTheme(theme: Theme) {
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* storage is blocked: the choice lasts until reload */ }
  apply(theme);
}

// Follow the system until a choice is saved, and choices made in other tabs.
const sync = () => apply(resolveTheme(savedTheme(), systemDark().matches));
const onStorage = (event: StorageEvent) => { if (event.key === THEME_KEY || event.key === null) sync(); };

function subscribe(listener: () => void) {
  if (!listeners.size) {
    systemDark().addEventListener('change', sync);
    window.addEventListener('storage', onStorage);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    systemDark().removeEventListener('change', sync);
    window.removeEventListener('storage', onStorage);
  };
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, current);
}
