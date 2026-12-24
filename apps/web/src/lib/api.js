const BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

let accessToken = null;
let onAuthLost = null;

export function setAccessToken(t) { accessToken = t; }
export function getAccessToken() { return accessToken; }
export function setOnAuthLost(fn) { onAuthLost = fn; }

// Serialize refresh calls. The server rotates the refresh token on every use —
// two concurrent refresh calls using the same token trigger theft detection.
let refreshPromise = null;

export function refreshAccessToken() {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const r = await fetch(`${BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!r.ok) throw new Error('refresh failed');
      const body = await r.json();
      accessToken = body.data?.token ?? null;
      return accessToken;
    } catch (e) {
      accessToken = null;
      throw e;
    }
  })();
  // Keep the promise cached for 500ms after it resolves so concurrent callers
  // share the same result instead of firing a second refresh.
  refreshPromise.finally(() => {
    setTimeout(() => { refreshPromise = null; }, 5000);
  });
  return refreshPromise;
}

export async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);

  try {
    let res = await fetch(`${BASE}${path}`, {
      credentials: 'include',
      ...options,
      headers,
      signal: controller.signal,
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

