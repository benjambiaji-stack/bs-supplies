const BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

let accessToken = null;
let onAuthLost = null;

export function setAccessToken(t) { accessToken = t; }
export function getAccessToken() { return accessToken; }
export function setOnAuthLost(fn) { onAuthLost = fn; }

let refreshPromise = null;
export async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = fetch(`${BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then(async (r) => {
        if (!r.ok) throw new Error('refresh failed');
        const body = await r.json();
        accessToken = body.data?.token ?? null;
        return accessToken;
      })
      .catch((e) => { accessToken = null; throw e; })
      .finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}

export async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  // 60-second timeout to allow Render free tier to wake up
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);

  try {
    let res = await fetch(`${BASE}${path}`, { 
      credentials: 'include', 
      ...options, 
      headers,
      signal: controller.signal 
    });
    
    clearTimeout(timeoutId);

    if (res.status === 401 && !options._retry) {
      try {
        await refreshAccessToken();
        return api(path, { ...options, _retry: true });
      } catch {
        if (onAuthLost) onAuthLost();
        throw new Error('unauthorized');
      }
    }

    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(body?.message || 'request failed'), { status: res.status, body });
    return body;
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') throw new Error('Server is waking up. Please try again.');
    throw err;
  }
}
