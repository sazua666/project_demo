// Browser side of the PMOSathi API. The browser only ever calls /api/*.
import type { Profile } from './profile';
import type { Entry, SessionInfo } from './types';

export class ApiError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

async function api<T>(path: string, { method = 'GET', body }: { method?: string; body?: unknown } = {}): Promise<T> {
  const sending = method !== 'GET';
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: sending ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' },
      // Every state-changing route checks for a JSON body, so send an empty object when there is nothing else.
      body: sending ? JSON.stringify(body ?? {}) : undefined,
    });
  } catch {
    throw new ApiError('Could not reach the PMOSathi server. Check that it is running and try again.');
  }
  if (response.status === 204) return null as T;
  const result = response.headers.get('content-type')?.includes('application/json') ? await response.json().catch(() => null) : null;
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('auth/')) {
      throw new ApiError('Your session ended. Sign in again from My Dashboard to save your changes.', 401);
    }
    if (response.status === 429) throw new ApiError('Too many attempts. Wait a few minutes and try again.', 429);
    if (response.status === 404 && result === null) throw new ApiError('Server sync is unavailable at this address.', 404);
    throw new ApiError(result?.detail || 'The server could not complete that request. Your unsaved changes are still open.', response.status);
  }
  if (result === null) throw new ApiError('Server sync is unavailable at this address.');
  return result as T;
}

export type Registration = { full_name: string; phone: string; email: string; password: string; consent: boolean };
export type ChatMessage = { id?: number; role: 'user' | 'assistant'; message: string; outcome?: string | null };
export type AccountTrends = { meal_days: number; macro_split: { carbs: number; protein: number; fat: number } };

export const getSession = () => api<SessionInfo>('session');
// A public PCOS research dataset, as group totals. Open to everyone.
export type PcosSample = {
  women: number; with_pcos: number; without_pcos: number;
  signs: { label: string; with_pcos: number; without_pcos: number }[];
  amh_median: { with_pcos: number; without_pcos: number };
};
export const pcosSample = () => api<PcosSample>('research/pcos-sample');
export const login = (email: string, password: string, remember: boolean) => api<{ next: string }>('auth/login', { method: 'POST', body: { email, password, remember } });
export const register = (details: Registration) => api<{ next: string }>('auth/register', { method: 'POST', body: details });
export const logout = () => api<null>('auth/logout', { method: 'POST' });
export const deleteAccount = (password: string) => api<null>('account', { method: 'DELETE', body: { password } });
export type AccountDetails = { full_name: string; phone: string; email: string };
// The current password confirms the change.
export const updateAccount = (details: AccountDetails & { password: string }) => api<AccountDetails>('account', { method: 'PUT', body: details });
// The onboarding answers. profile is null until they are saved for the first time; saving again replaces them.
export type Me = { full_name: string; email: string; track: string | null; profile: Profile | null; allergens: string[] };
export const getMe = () => api<Me>('me');
// The weekly plan (backend/services/plan_engine.py). Targets, meals and exercise come only with status "ok".
export type PlannedSession = { kind: 'aerobic' | 'strength'; activity: string; minutes: number; intensity: 'moderate' | 'vigorous' };
export type PlannedItem = { food_id: number; name: string; grams: number; kcal: number };
export type PlannedDay = {
  date: string; weekday: string; meals: Record<'breakfast' | 'lunch' | 'dinner' | 'snack', PlannedItem[]>;
  totals: { kcal: number; carbs_g: number; protein_g: number; fat_g: number; fibre_g: number };
};
export type WeekPlan = { week_start: string; variant: number } & (
  | { status: 'adults_only'; message: string }
  | { status: 'needs_weight' }
  | {
    status: 'ok'; targets: { kcal: number }; meals: PlannedDay[]; why: string[]; warnings: string[];
    exercise: { target_minutes: number; days: { date: string; weekday: string; sessions: PlannedSession[] }[]; safety: string };
  }
);
export const getWeekPlan = (weekStart: string, variant: number) => api<WeekPlan>(`plan?week_start=${weekStart}&variant=${variant}`);
export const saveProfile = (profile: Profile) => api<{ next: string }>('profile', { method: 'PUT', body: profile });
export const changePassword = (password: string, newPassword: string) => api<null>('account/password', { method: 'PUT', body: { password, new_password: newPassword } });
export const readEntries = async () => (await api<{ entries: Entry[] }>('entries')).entries;
export const putEntry = (entry: Entry) => api<Entry>(`entries/${encodeURIComponent(entry.date)}`, { method: 'PUT', body: entry });
export const clearEntries = () => api<null>('entries', { method: 'DELETE' });
export const mergeEntries = async (entries: Entry[]) => (await api<{ entries: Entry[] }>('entries/import', { method: 'POST', body: { entries } })).entries;
// Rewrites the demo account's logs so they end on this browser's current day. The server refuses every other account.
export const resetDemo = async (today: string, onlyIfOld = false) => (await api<{ entries: Entry[] }>('demo/reset', { method: 'POST', body: { today, only_if_old: onlyIfOld } })).entries;
export const chatHistory = async () => (await api<{ messages: ChatMessage[] }>('chat/history')).messages;
export const sendChat = (message: string) => api<{ message: ChatMessage; reply: ChatMessage }>('chat', { method: 'POST', body: { message } });
export const accountTrends = (endDate: string, days: number) => api<AccountTrends>(`trends?end_date=${endDate}&days=${days}`);

// Bloom Circle. Reading and writing both need a signed-in account.
export type Topic = { id: string; label: string };
export type Post = {
  id: number; topic: string; title: string; body: string; nickname: string; created_at: string;
  hearts: number; replies: number; hearted: boolean; mine: boolean;
};
export type Reply = { id: number; body: string; nickname: string; created_at: string; mine: boolean };
export type Held = { held: true; message: string };

export const communityPosts = (topic: string, before?: number) => {
  const query = new URLSearchParams();
  if (topic) query.set('topic', topic);
  if (before) query.set('before', String(before));
  const text = query.toString();
  return api<{ posts: Post[]; next_before: number | null; topics: Topic[] }>(`community/posts${text ? `?${text}` : ''}`);
};
export const communityPost = (id: number) => api<{ post: Post; replies: Reply[] }>(`community/posts/${id}`);
export const communityMe = () => api<{ nickname: string }>('community/me');
export const createPost = (topic: string, title: string, body: string) =>
  api<{ held: false; post: Post } | Held>('community/posts', { method: 'POST', body: { topic, title, body } });
export const deletePost = (id: number) => api<null>(`community/posts/${id}`, { method: 'DELETE' });
export const createReply = (postId: number, body: string) =>
  api<{ held: false; reply: Reply } | Held>(`community/posts/${postId}/replies`, { method: 'POST', body: { body } });
export const deleteReply = (id: number) => api<null>(`community/replies/${id}`, { method: 'DELETE' });
export const heart = (postId: number, on: boolean) =>
  api<{ hearts: number; hearted: boolean }>(`community/posts/${postId}/heart`, { method: on ? 'PUT' : 'DELETE' });
export const report = (target: { post_id: number } | { reply_id: number }, reason: string) =>
  api<{ reported: boolean }>('community/reports', { method: 'POST', body: { ...target, reason } });
