// Browser side of the PMOS-SAKHI account API. The browser only ever calls /api/*.

async function api(path, { method = 'GET', body } = {}) {
  const sending = method !== 'GET';
  let response;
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
    throw new Error('Could not reach the PMOS-SAKHI server. Check that it is running and try again.');
  }
  if (response.status === 204) return null;
  const result = response.headers.get('content-type')?.includes('application/json') ? await response.json().catch(() => null) : null;
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('auth/')) {
      throw Object.assign(new Error('Your session ended. Sign in again in Data & privacy to save your changes.'), { status: 401 });
    }
    if (response.status === 429) throw new Error('Too many attempts. Wait a few minutes and try again.');
    if (response.status === 404 && result === null) throw new Error('Server sync is unavailable at this address.');
    throw Object.assign(new Error(result?.detail || 'The server could not complete that request. Your unsaved changes are still open.'), { status: response.status });
  }
  if (result === null) throw new Error('Server sync is unavailable at this address.');
  return result;
}

export const getSession = () => api('session');
export const login = (email, password, remember) => api('auth/login', { method: 'POST', body: { email, password, remember } });
export const register = details => api('auth/register', { method: 'POST', body: details });
export const logout = () => api('auth/logout', { method: 'POST' });
export const deleteAccount = password => api('account', { method: 'DELETE', body: { password } });
export const readEntries = async () => (await api('entries')).entries;
export const putEntry = entry => api(`entries/${encodeURIComponent(entry.date)}`, { method: 'PUT', body: entry });
export const clearEntries = () => api('entries', { method: 'DELETE' });
export const mergeEntries = async entries => (await api('entries/import', { method: 'POST', body: { entries } })).entries;
export const chatHistory = async () => (await api('chat/history')).messages;
export const sendChat = message => api('chat', { method: 'POST', body: { message } });
export const accountTrends = (endDate, days) => api(`trends?end_date=${endDate}&days=${days}`);
